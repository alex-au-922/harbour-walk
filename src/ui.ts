import { icon } from './icons'
import { type Room, local } from './connection'
import { type Controls } from './controls'
import { midnight, shortLength, activeShow, liveLength } from './world'
import { acts, skyCue } from './score'

export const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E
let timer = 0
export function toast(message: string) {
  clearTimeout(timer)
  $('toast').textContent = message
  timer = window.setTimeout(() => {
    $('toast').textContent = ''
  }, 2600)
}
export function status(message: string) {
  $('status').hidden = !message
  $('status').textContent = message
}

export function panels(room: Room, controls: Pick<Controls,'home'|'board'|'findSeat'|'portrait'|'sound'|'plaza'|'first'|'reduced'>, snapshot: () => void) {
  const dialogs = [...document.querySelectorAll('dialog')]
  const close = () =>
    dialogs.forEach((d) => {
      if (d.open) d.close()
    })
  for (const d of dialogs) {
    d.querySelector<HTMLButtonElement>('.close')!.onclick = close
    d.addEventListener('click', (e) => {
      const r = d.getBoundingClientRect()
      if (
        e.target === d &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      )
        close()
    })
  }
  function show(id: string) {
    close()
    $<HTMLDialogElement>(id).showModal()
  }
  $('invite').onclick = () => {
    $('roomName').textContent = room.name
    $('newRoom').hidden = room.restricted || !room.connected
    $('inviteInfo').textContent = room.solo&&!import.meta.env.DEV
      ? '你而家係單人模式，冇連接房間。用以下連結開多人版，再同朋友入同一間房。'
      : import.meta.env.DEV
      ? '呢個係單人開發版。多人預覽請用 npm run preview。'
      : local
        ? '呢條本機連結可以喺同一部機開多個分頁試玩。朋友要喺自己部機加入，房主需要先部署到 Cloudflare。'
        : '朋友要有邀請連結同 32 位房間密碼先入到房。後入房都睇到之前嘅訊息，關房後連結同密碼會失效。'
    const link = $<HTMLInputElement>('link')
    link.value = location.origin + location.pathname + room.shareQuery
    $('copy').textContent = '複製房間連結'
    $('copy').hidden = link.hidden = import.meta.env.DEV
    show('invitePanel')
  }
  $('newRoom').onclick = () => {
    const fresh=new URLSearchParams(room.shareQuery)
    fresh.delete('join')
    location.assign('/r/' + crypto.randomUUID() + (fresh.size?'?'+fresh:''))
  }
  $('copy').onclick = async () => {
    const link = $<HTMLInputElement>('link')
    try {
      await navigator.clipboard.writeText(link.value)
      $('copy').textContent = '已複製連結'
    } catch {
      link.select()
      $('copy').textContent = '請手動複製上面條連結'
    }
  }
  const refreshSound = controls.sound.onChange = (on:boolean) => {
    const b = $('sound')
    b.innerHTML = icon(on ? 'sound' : 'muted')
    b.setAttribute('aria-pressed', String(on))
    b.title = on ? '關閉環境聲' : '開啟環境聲'
    b.setAttribute('aria-label', b.title)
  }
  refreshSound(controls.sound.enabled)
  $('sound').onclick = async () => {
    const toggle=$<HTMLButtonElement>('sound')
    if(toggle.disabled)return
    toggle.disabled=true
    try {
      await controls.sound.toggle()
    } catch {
      toast('呢個瀏覽器未能播放環境聲')
    } finally {toggle.disabled=false}
  }
  $('help').onclick = () => {
    $('find').hidden = room.me.aboard
    $('find').textContent = room.me.seat >= 0 ? '起身' : '搵位坐'
    $('board').textContent = room.me.aboard ? '上岸' : room.city ? '搭天星小輪過海' : '上船睇夜景'
    show('controls')
  }
  $('plaza').onclick = () => {
    close()
    controls.plaza()
  }
  $('return').onclick = () => {
    close()
    controls.home()
  }
  $('find').onclick = () => {
    close()
    controls.findSeat()
  }
  $('board').onclick = () => {
    close()
    controls.board()
  }
  $('camera').onclick = () => {
    $('portrait').textContent = room.city ? '廣角合照' : room.me.aboard ? '以鐘樓做背景合照' : '轉到合照角度'
    $('first').setAttribute('aria-pressed', String(controls.first))
    $('third').setAttribute('aria-pressed', String(!controls.first))
    show('photos')
  }
  $('portrait').onclick = () => {
    close()
    controls.portrait()
  }
  $('first').onclick = () => {
    controls.first = true
    close()
  }
  $('third').onclick = () => {
    controls.first = false
    close()
  }
  $('clean').onclick = () => {
    close()
    $('hud').hidden = true
  }
  $('shoot').onclick = () => {
    close()
    snapshot()
  }
  const motion = $<HTMLInputElement>('motion')
  motion.checked = controls.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  motion.onchange = () => {
    controls.reduced = motion.checked
  }
  $('fire').onclick = () => show('display')
  $('startShow').onclick = () => {
    close()
    if (!activeShow(room.now(), room.preview, room.previewLength)) room.action('show')
  }
  const title = $('showInfo').textContent
  let last = '',
    lastCount = -1,
    lastState = ''
  return (now: number) => {
    const display = activeShow(now, room.preview, room.previewLength, room.newYearVideo)
    const n = room.connected ? room.others.size + 1 : 0
    if (n !== lastCount) {
      $('count').textContent = n ? n + ' / 8 人' : room.solo ? '單人漫遊' : '未連線'
      lastCount = n
    }
    const until = midnight - now
    const countdown = until > 0 && until <= shortLength + (room.city ? 15000 : 5000)
    const panel = display ? 'on' : countdown ? 'count' : 'off'
    if (panel !== lastState) {
      $('fire').setAttribute('aria-pressed', String(!!display))
      $('showInfo').textContent = display
        ? '匯演進行中，大家可以自己揀位置同角度。'
        : countdown
          ? '1月1號零時煙花就嚟開始。'
          : room.city && !room.canHost ? '等房主開始匯演。配樂會自動跟房主播放，可以喺選單調音量或靜音。' : title
      $('startShow').hidden = !!display || countdown || (room.city && !room.canHost)
      $('schedule').hidden = now > midnight + liveLength
      lastState = panel
    }
    let text = ''
    if (display) {
      const elapsed = (now - display.start) / display.length
      text = elapsed < 0 ? '準備放煙花' : acts[Math.min(4, Math.floor(elapsed * 5))]
      const cue = skyCue((now - display.start) / 1000, display.length)
      if (cue) text = cue === 2027 ? '2027 新年快樂！' : '煙花倒數　' + cue
    } else if (countdown) text = '零時倒數　' + Math.ceil(until / 1000)
    if (text !== last) {
      $('event').textContent = text
      $('event').hidden = !text
      last = text
    }
    return display
  }
}
