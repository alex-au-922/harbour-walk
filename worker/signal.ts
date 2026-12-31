import { palette } from '../src/world.ts'

export type SignalState = {
  preview: number
  previewLength: number
  presenter: number
  video?: string
}
type Peer = { city?: boolean; p: { id: number }; sync?: number; expires?: number }
type Description = { type: 'offer' | 'answer'; sdp: string }
type Signal = { type: 'signal'; from: number; to: number; show: number } &
  ({ ready: true } | { sdp: Description })

export function seat(id: unknown): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < palette.length
}

export function currentPreview(state: SignalState, now: number) {
  const { preview, previewLength, presenter, video } = state
  return seat(presenter) && Number.isSafeInteger(preview) && preview > 0 &&
    Number.isSafeInteger(previewLength) && previewLength > 0 && now < preview + previewLength &&
    (video === undefined || (typeof video === 'string' && /^[\w-]{11}$/.test(video)))
}

// Accept a single WebRTC data section (RFC 8841). No audio, video, second
// stream, trickled candidates or client-supplied metadata are relayed.
export function description(value: unknown): Description | null {
  if (!value || typeof value !== 'object') return null
  const { type, sdp } = value as Partial<Description>
  if ((type !== 'offer' && type !== 'answer') || typeof sdp !== 'string' || sdp.length > 8192 ||
      /[^\x20-\x7e\r\n]/.test(sdp) || /\r(?!\n)/.test(sdp)) return null
  const lines = sdp.trimEnd().split(/\r?\n/)
  if (lines[0] !== 'v=0' || !lines.every(line => /^[a-z]=/.test(line))) return null
  const media = lines.filter(line => line.startsWith('m='))
  if (media.length !== 1 ||
      !/^m=application \d{1,5} (UDP|TCP)\/DTLS\/SCTP webrtc-datachannel$/.test(media[0]) ||
      !lines.some(line => /^a=sctp-port:\d{1,5}$/.test(line))) return null
  return { type, sdp }
}

// The room resolves both sessions from its own live sockets. Never copy a
// claimed sender, store a description or broadcast it to other participants.
export function relaySignal(
  message: unknown, sender: Peer, target: Peer, state: SignalState, now: number,
): Signal | null {
  if (!message || typeof message !== 'object' || !currentPreview(state, now)) return null
  const m = message as Record<string, unknown>
  const from = sender.p.id, to = target.p.id, show = state.preview
  if (!sender.city || !target.city || sender.sync !== show || target.sync !== show ||
      (sender.expires ?? Infinity) <= now || (target.expires ?? Infinity) <= now ||
      m.type !== 'signal' || m.show !== show || m.to !== to ||
      !seat(from) || !seat(to) || from === to) return null
  const presenting = from === state.presenter
  if (!presenting && to !== state.presenter) return null
  if (m.ready === true && !presenting && m.sdp === undefined)
    return { type: 'signal', from, to, show, ready: true }
  const sdp = description(m.sdp)
  if (m.ready !== undefined || sdp?.type !== (presenting ? 'offer' : 'answer')) return null
  const signal: Signal = { type: 'signal', from, to, show, sdp }
  return JSON.stringify(signal).length <= 8192 ? signal : null
}
