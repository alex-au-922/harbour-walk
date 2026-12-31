import { currentPreview, description, seat, type SignalState } from '../../worker/signal.ts'

type Command = 'prepare' | 'play' | 'ready'
type Timer = ReturnType<typeof setTimeout>
type Link = {
  peer: number
  pc: RTCPeerConnection
  channel?: RTCDataChannel
  timeout?: Timer
  gathering?: Timer
  play?: Timer
  prepared?: boolean
  confirmed?: boolean
}
const label = 'harbour-sync-v1'

// Optional, short-lived command links. Room state and the room clock remain
// authoritative even when the browser cannot establish a direct connection.
export class SignalHub {
  private readonly send: (message: unknown) => void
  private readonly now: () => number
  private readonly command: (cmd: Command, peer: number) => void
  private readonly links = new Map<number, Link>()
  private state?: SignalState
  private id = -1
  private retry?: Timer
  private expiry?: Timer

  constructor(
    send: (message: unknown) => void,
    now: () => number,
    onCommand: (cmd: Command, peer: number) => void,
    private readonly iceServers: RTCIceServer[] = [],
    private readonly onDrop?: (peer:number)=>void,
  ) {
    this.send = send
    this.now = now
    this.command = onCommand
  }

  // Called after explicit consent, with values from the current hello/state.
  start(myId: number, state: SignalState) {
    if (!seat(myId) || !currentPreview(state, this.now()) || typeof RTCPeerConnection !== 'function') {
      this.stop()
      return false
    }
    const { preview, previewLength, presenter, video } = state
    if (this.id === myId && this.state?.preview === preview && this.state.presenter === presenter &&
        this.state.previewLength === previewLength && this.state.video === video) return true
    this.stop()
    this.id = myId
    const session = this.state = { preview, previewLength, presenter, video }
    this.send({ type: 'sync', enabled: true, show: preview })
    this.expiry = setTimeout(() => this.stop(), preview + previewLength - this.now())
    if (myId !== presenter) {
      // Both clients can opt in at the same instant. Retry the introduction
      // briefly in case it reached the room before the presenter was ready.
      let attempts = 0
      const introduce = () => {
        if (session !== this.state || this.links.has(presenter) || !currentPreview(session, this.now())) return
        this.send({ type: 'signal', to: presenter, show: preview, ready: true })
        if (++attempts < 5) this.retry = setTimeout(introduce, 400 * attempts)
      }
      introduce()
    }
    return true
  }

  stop() {
    const old = this.state
    this.state = undefined
    this.id = -1
    clearTimeout(this.retry)
    clearTimeout(this.expiry)
    for (const link of this.links.values()) this.drop(link)
    if (old) this.send({ type: 'sync', enabled: false, show: old.preview })
  }

  left(id: number) {
    if (id === this.state?.presenter) this.stop()
    else this.drop(this.links.get(id))
  }

  receive(message: unknown) {
    const state = this.state
    if (!state || !currentPreview(state, this.now()) || !message || typeof message !== 'object') return
    const m = message as Record<string, unknown>
    const peer = m.from, host = this.id === state.presenter
    if (m.type !== 'signal' || m.show !== state.preview || m.to !== this.id ||
        !seat(peer) || peer === this.id || (!host && peer !== state.presenter)) return
    const link = this.links.get(peer)
    if (m.ready === true && host && !link && m.sdp === undefined) {
      void this.connect(peer)
      return
    }
    const sdp = description(m.sdp)
    if (!sdp || m.ready !== undefined) return
    if (!host && !link && sdp.type === 'offer') void this.connect(peer, sdp)
    else if (host && link && sdp.type === 'answer' && link.pc.signalingState === 'have-local-offer')
      void link.pc.setRemoteDescription(sdp).then(() => this.deadline(link), () => this.drop(link))
  }

  private active(link: Link) {
    return this.links.get(link.peer) === link && !!this.state && currentPreview(this.state, this.now())
  }

  // Give signaling and connection checks separate bounded waits. A slow
  // offer and answer must not consume the time needed to open the channel.
  private deadline(link: Link) {
    if (!this.active(link) || link.channel?.readyState === 'open') return
    clearTimeout(link.timeout)
    link.timeout = setTimeout(() => this.drop(link), 9000)
  }

  private drop(link?: Link) {
    if (!link || this.links.get(link.peer) !== link) return
    this.links.delete(link.peer)
    this.onDrop?.(link.peer)
    clearTimeout(link.timeout)
    clearTimeout(link.gathering)
    clearTimeout(link.play)
    link.pc.onicecandidate = link.pc.onicegatheringstatechange = null
    link.channel?.close()
    link.pc.close()
  }

  private async connect(peer: number, offer?: RTCSessionDescriptionInit) {
    let pc: RTCPeerConnection
    try {
      pc = new RTCPeerConnection({ iceServers: this.iceServers })
    } catch {
      return
    }
    const link: Link = { peer, pc }
    this.links.set(peer, link)
    const drop = () => this.drop(link)
    this.deadline(link)
    pc.ontrack = drop
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') drop()
    }
    pc.ondatachannel = e => this.attach(link, e.channel)
    try {
      if (offer) await pc.setRemoteDescription(offer)
      else this.attach(link, pc.createDataChannel(label))
      if (!this.active(link)) return drop()
      await pc.setLocalDescription()
      if (!this.active(link)) return drop()
      // One bounded offer/answer per link, with candidates gathered in-band.
      const announce = () => {
        if (!this.active(link)) return drop()
        const sdp = description(pc.localDescription)
        // The 2.2 s timer normally sends a partial description. If the first
        // candidate is still pending we cannot add it later via trickle ICE.
        if (sdp && pc.iceGatheringState !== 'complete' && !/^a=candidate:/m.test(sdp.sdp)) {
          pc.onicecandidate = announce
          return
        }
        pc.onicecandidate = pc.onicegatheringstatechange = null
        clearTimeout(link.gathering)
        const signal = { type: 'signal', to: peer, show: this.state!.preview, sdp }
        if (!sdp || JSON.stringify({ ...signal, from: this.id }).length > 8192) return drop()
        this.send(signal)
        if (sdp.type === 'answer') this.deadline(link)
      }
      if (pc.iceGatheringState === 'complete') announce()
      else {
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') announce()
        }
        link.gathering = setTimeout(announce, 2200)
      }
    } catch {
      drop()
    }
  }

  // Match canonical packets exactly. No peer can supply a URL, move the
  // scheduled time, change the chosen item or send an arbitrary player action.
  private packet(cmd: Command) {
    const { preview, previewLength, video } = this.state!
    return JSON.stringify({ cmd, show: preview, length: previewLength, video: video ?? null })
  }

  private attach(link: Link, channel: RTCDataChannel) {
    if (!this.active(link) || link.channel || channel.label !== label) {
      channel.close()
      return
    }
    link.channel = channel
    const host = this.id === this.state!.presenter
    const drop = () => this.drop(link)
    const send = (cmd: Command) => {
      if (!this.active(link) || channel.readyState !== 'open') return drop()
      try { channel.send(this.packet(cmd)) } catch { drop() }
    }
    channel.onerror = channel.onclose = drop
    const opened = () => {
      clearTimeout(link.timeout)
      if (!this.active(link)) return drop()
      if (host && !link.prepared) {
        link.prepared = true
        send('prepare')
        if (this.active(link))
          link.play = setTimeout(() => send('play'), Math.max(0, this.state!.preview - this.now()))
      }
    }
    channel.onopen = opened
    channel.onmessage = e => {
      if (!this.active(link) || typeof e.data !== 'string' || e.data.length > 160) return drop()
      if (host && link.prepared && !link.confirmed && e.data === this.packet('ready')) {
        link.confirmed = true
        this.command('ready', link.peer)
      } else if (!host && !link.prepared && e.data === this.packet('prepare')) {
        link.prepared = true
        this.command('prepare', link.peer)
        send('ready')
      } else if (!host && link.prepared && !link.confirmed && e.data === this.packet('play')) {
        link.confirmed = true
        // A fast presenter clock must never cause an early local start.
        const play = () => {
          if (!this.active(link)) return
          const remaining = this.state!.preview - this.now()
          if (remaining > 0) link.play = setTimeout(play, remaining)
          else this.command('play', link.peer)
        }
        play()
      } else drop()
    }
    if (channel.readyState === 'open') opened()
  }
}
