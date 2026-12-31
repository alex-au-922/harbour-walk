import './chat.css'
import { Vector3, type Object3D } from 'three'
import { $, toast } from '../ui'
import { icon } from '../icons'
import { palette, type Person } from '../world'
import { chatText } from '../../worker/chat'
import { ChatHistory, type Page } from './chatHistory.ts'
import type { CityControls } from './controller'
import type { ChatLine } from '../connection'

type Actors = ReadonlyMap<number, { model: { root: Object3D }; p: Person }>
type Bubble = { node: HTMLElement; x: number; y: number; width: number; height: number }
type Line = { id: number; at: number; bubble: Bubble }

// Player names and messages always go into isolated text nodes.
export function chat(c:CityControls){
  const {room,camera}=c
  const hud=$('hud')
  hud.insertAdjacentHTML('beforeend', `
    <div id="chat-bubbles" aria-hidden="true"></div>
    <div id="chat-dock">
      <div id="chat-preview" role="status" hidden></div>
      <section id="chat-panel" aria-labelledby="chat-title" hidden>
        <div class="chat-head">
          <div><strong id="chat-title">房間聊天</strong> <bdi id="chat-me"></bdi></div>
          <button type="button" id="chat-close" aria-label="收起聊天" title="收起聊天 Esc">${icon('close')}</button>
        </div>
        <div id="chat-log" role="log" aria-live="polite" tabindex="0" aria-label="聊天紀錄"></div>
        <nav id="chat-pages" aria-label="翻查聊天" hidden>
          <button id="chat-older" type="button">↑ 較早</button>
          <button id="chat-newer" type="button">較新 ↓</button>
          <button id="chat-latest" type="button">最新訊息 ↓</button>
        </nav>
        <small id="chat-hint" role="status"></small>
      </section>
      <form id="chat-form" autocomplete="off">
        <button id="chat-open" type="button" title="聊天紀錄 Enter" aria-label="聊天紀錄"
          aria-expanded="false" aria-controls="chat-panel" aria-keyshortcuts="Enter">
          <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"
            stroke-linejoin="round" stroke-linecap="round">
            <path d="M7 3.8h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-6l-5.5 3.3v-3.6a4 4 0 0 1-2.5-3.7v-6a4 4 0 0 1 4-4Z"/>
            <path d="M7.5 10.8h.1m4.35 0h.1m4.35 0h.1" stroke-width="2.5"/>
          </svg>
        </button>
        <label for="chat-input">
          <input id="chat-input" type="text" enterkeyhint="send" aria-label="輸入訊息" dir="auto"
            autocomplete="off" placeholder="同朋友講兩句…" aria-controls="chat-panel" aria-describedby="chat-count"/>
          <small id="chat-count" hidden></small>
        </label>
        <button id="chat-send" type="submit" aria-label="傳送" title="傳送 Enter">
          <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.1" fill="none"
            stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>
        </button>
      </form>
      <button id="chat-gestures" type="button" aria-controls="gestures" aria-expanded="false" aria-label="動作">
        ${icon('wave')}<span>動作</span>
      </button>
    </div>`)
  const dock=$('chat-dock'),open=$('chat-open'),panel=$('chat-panel'),log=$('chat-log')
  const input=$<HTMLInputElement>('chat-input'),preview=$('chat-preview')
  const hint=$('chat-hint'),count=$('chat-count'),bubbles=$('chat-bubbles')
  const move=$('chat-gestures'),gestures=$('gestures')
  const pages=$('chat-pages')
  const older=$<HTMLButtonElement>('chat-older')
  const newer=$<HTMLButtonElement>('chat-newer')
  const latest=$<HTMLButtonElement>('chat-latest')
  const info=room.solo?'單人預覽 · 只有你睇到':'後入房嘅朋友都睇到之前嘅訊息，散房就清空。'
  const lines:Line[]=[]
  let history=new ChatHistory()
  let pending:{page:Page;before?:number;step:boolean}|undefined
  let pageTimer=0,nextPageAt=0
  const clock=new Intl.DateTimeFormat('zh-HK',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  let composing=false,confirmed=-Infinity,nextSend=0,hintTimer=0
  let reading:{row:HTMLElement;offset:number}|undefined
  gestures.hidden=true
  dock.append(gestures)
  hint.textContent=info
  if(room.solo)input.placeholder='試吓打句訊息…'

  function measure(){
    const text=chatText(input.value)??input.value.trim().normalize('NFC')
    const length=[...text].length
    count.hidden=length<120
    count.textContent=length+'/160'
    input.setAttribute('aria-invalid',String(length>160))
    dock.classList.toggle('has-text',!!text)
  }
  const atEnd=()=>log.scrollTop+log.clientHeight>=log.scrollHeight-12
  // A keyboard or a rotation can change the height of every line before
  // the resize event. Remember which message was at the top when the
  // reader scrolled. Otherwise keep the newest message in view.
  function remember(){
    reading=undefined
    if(panel.hidden||atEnd()||!log.childElementCount)return
    let lo=0,hi=log.childElementCount
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if((log.children[mid] as HTMLElement).offsetTop<=log.scrollTop)lo=mid
      else hi=mid
    }
    const row=log.children[lo] as HTMLElement
    reading={row,offset:log.scrollTop-row.offsetTop}
  }
  function size(){
    const viewport=window.visualViewport
    const height=viewport?.height??innerHeight
    const lift=Math.max(0,innerHeight-height-(viewport?.offsetTop??0))
    dock.classList.toggle('compact',height<355)
    dock.style.setProperty('--chat-height',height+'px')
    dock.style.setProperty('--chat-lift',lift+'px')
    if(!panel.hidden){
      log.scrollTop=reading&&log.contains(reading.row)?
        reading.row.offsetTop+Math.min(reading.offset,reading.row.clientHeight-1):log.scrollHeight
    }
  }
  function hidePreview(){
    preview.hidden=true
    preview.replaceChildren()
  }
  function hideGestures(){
    gestures.hidden=true
    move.setAttribute('aria-expanded','false')
  }
  function close(){
    hideGestures()
    if(panel.hidden)return
    panel.hidden=true
    reading=undefined
    open.setAttribute('aria-expanded','false')
    input.blur()
    composing=false
    clearTimeout(hintTimer)
    hint.classList.remove('warning')
    hint.textContent=info
  }
  function show(write=true){
    if(hud.hidden||!$('loading').hidden||document.querySelector('dialog[open]'))return
    if(panel.hidden){
      c.releaseKeys()
      hideGestures()
      hidePreview()
      panel.hidden=false
      open.setAttribute('aria-expanded','true')
      $('chat-me').textContent=room.me.nickname??''
      open.classList.remove('unread')
      measure()
      size()
      if(!room.solo&&(!history.ready||history.away))fetchPage('latest')
      if(!history.away)history.unread=false
      buttons()
      log.scrollTop=log.scrollHeight
    }
    if(write)input.focus({preventScroll:true})
  }
  function error(reason:string){
    if(panel.hidden)return toast(reason)
    clearTimeout(hintTimer)
    hint.classList.add('warning')
    hint.textContent=reason
    hintTimer=window.setTimeout(()=>{
      hint.classList.remove('warning')
      hint.textContent=info
    },2500)
  }
  open.onclick=()=>panel.hidden?show(false):close()
  $('chat-close').onclick=()=>{close();open.focus({preventScroll:true})}
  move.onclick=()=>{
    if(!gestures.hidden)return hideGestures()
    c.releaseKeys()
    close()
    hidePreview()
    gestures.hidden=false
    move.setAttribute('aria-expanded','true')
  }
  gestures.addEventListener('click',e=>{
    if(e.target instanceof Element&&e.target.closest('[data-action]'))hideGestures()
  })
  input.onfocus=()=>show(false)
  input.oninput=measure
  input.addEventListener('compositionstart',()=>{composing=true})
  input.addEventListener('compositionend',()=>{
    composing=false
    confirmed=performance.now()
    measure()
  })
  dock.onkeydown=e=>{
    if(e.isComposing||composing||e.keyCode===229){e.stopPropagation();return}
    if(e.key==='Escape'&&(!panel.hidden||!gestures.hidden)){
      e.preventDefault()
      e.stopPropagation()
      const target=gestures.hidden?open:move
      close()
      target.focus({preventScroll:true})
      return
    }
    if(e.target===input||panel.contains(e.target as Node)){
      e.stopPropagation()
      if(e.key==='Enter'&&e.repeat)e.preventDefault()
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.repeat||e.isComposing||e.keyCode===229||
       e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return
    if(e.target instanceof HTMLElement&&(e.target.isContentEditable||
       e.target.closest('input,textarea,select,a,summary,button:focus-visible,dialog')))return
    e.preventDefault()
    show()
  })
  const outside=(e:Event)=>{
    if(e.target instanceof Node&&!dock.contains(e.target))close()
  }
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('focusin',outside)
  window.visualViewport?.addEventListener('resize',size)
  window.visualViewport?.addEventListener('scroll',size)
  window.addEventListener('resize',()=>{
    size()
    for(const line of lines)line.bubble.width=0
  })

  const invalid='請輸入 1 至 160 個字'
  const rate='慢慢嚟，隔一秒再傳送'
  $<HTMLFormElement>('chat-form').onsubmit=e=>{
    e.preventDefault()
    const now=performance.now()
    if(composing||now-confirmed<80)return
    const text=chatText(input.value)
    if(!text)return error(invalid)
    if(now<nextSend)return error(rate)
    if(!room.say(text))return error('未連接房間，請稍後再試')
    nextSend=now+1000
    input.value=''
    measure()
    input.focus({preventScroll:true})
  }

  function row({id,n,text,at,left,nickname}:ChatLine,showTime=true){
    const el=document.createElement('div')
    el.className='chat-line'
    el.dataset.n=String(n)
    el.style.setProperty('--speaker','#'+palette[id].toString(16).padStart(6,'0'))
    const who=document.createElement('b'),name=document.createElement('bdi')
    const message=document.createElement('bdi')
    message.className='chat-message'
    name.textContent=nickname??(room.solo?'預覽':id===0?'房主':!left&&id===room.me.id?'我':'朋友 '+(id+1))
    who.append(name)
    const role=left?(id===0?'離線':'已離開'):nickname&&id===room.me.id?'我':nickname&&id===0?'房主':''
    if(role){
      const badge=document.createElement('small')
      badge.textContent=role
      who.append(badge)
    }
    message.textContent=text
    el.append(who,message)
    if(showTime){
      const time=document.createElement('time')
      time.dateTime=new Date(at).toISOString()
      time.textContent=clock.format(at)
      el.append(time)
    }
    return el
  }
  function buttons(){
    pages.hidden=room.solo||!(history.away||history.more||history.unread)
    older.hidden=!history.more
    newer.hidden=!history.newer
    latest.hidden=!(history.away||history.unread)
    older.disabled=newer.disabled=latest.disabled=!!pending
    latest.textContent=history.unread?'有新訊息 ↓':'最新訊息 ↓'
    log.setAttribute('aria-busy',String(!!pending))
  }
  function fetchPage(page:Page,step=false){
    if(pending||room.solo)return
    const before=history.before(page)
    if(page!=='latest'&&before===undefined)return
    const job=pending={page,before,step}
    buttons()
    const request=()=>{
      if(pending!==job)return
      if(!room.earlierChat(before)){pending=undefined;buttons()}
    }
    const delay=nextPageAt-performance.now()
    if(delay>0)pageTimer=window.setTimeout(request,Math.ceil(delay))
    else request()
  }
  function bottom(){
    reading=undefined
    log.scrollTop=log.scrollHeight
    history.unread=false
    buttons()
  }
  older.onclick=()=>fetchPage('older',true)
  newer.onclick=()=>fetchPage('newer',true)
  latest.onclick=()=>history.away?fetchPage('latest'):bottom()
  log.onscroll=()=>{
    remember()
    if(panel.hidden||pending)return
    if(log.scrollTop<14&&history.more)fetchPage('older')
    else if(atEnd()&&history.newer)fetchPage('newer')
    else if(atEnd()&&!history.away&&history.unread)bottom()
  }
  function remove(i:number){
    lines[i].bubble.node.remove()
    lines.splice(i,1)
  }
  function reset(){
    close()
    hidePreview()
    open.classList.remove('unread')
    while(lines.length)remove(lines.length-1)
    log.replaceChildren()
    history=new ChatHistory()
    pending=undefined
    clearTimeout(pageTimer)
    nextPageAt=0
    buttons()
    input.value=''
    measure()
    nextSend=0
  }
  window.addEventListener('pagehide',reset)
  room.onChat=event=>{
    if(event.type==='reset')return reset()
    if(event.type==='ready'){
      $('chat-me').textContent=room.me.nickname??''
      if(!panel.hidden&&!history.ready)fetchPage('latest')
      return
    }
    if(event.type==='chat-error'){
      if(event.reason==='page'){
        pending=undefined
        nextPageAt=performance.now()+260
        buttons()
        return error('請稍等一陣再翻頁')
      }
      return error(event.reason==='rate'?rate:invalid)
    }
    if(event.type==='chat-history'){
      if(!pending||pending.before!==event.before)return
      nextPageAt=performance.now()+255
      const {page,step}=pending
      pending=undefined
      // Anchor an existing line, not a page height. Earlier pages may
      // contain multi-line messages and different-height nicknames.
      const old=page==='older'?log.firstElementChild:log.lastElementChild
      const anchor=old instanceof HTMLElement?old:undefined
      const n=anchor?.dataset.n,offset=anchor?anchor.offsetTop-log.scrollTop:0
      history.load(page,event.messages,event.more)
      log.replaceChildren(...history.rows.map(line=>row(line)))
      buttons()
      const keep=n&&page!=='latest'?log.querySelector<HTMLElement>('[data-n="'+n+'"]'):null
      if(!keep)log.scrollTop=log.scrollHeight
      else if(step)log.scrollTop=keep.offsetTop-(page==='older'?log.clientHeight-8:0)
      else log.scrollTop=keep.offsetTop-offset
      remember()
      return
    }
    if(event.type==='owner-returned'||event.type==='left'){
      const left=event.type==='left'
      const id=left?event.id:0
      if(left){
        if(lines.at(-1)?.id===id)hidePreview()
        for(let i=lines.length-1;i>=0;i--)if(lines[i].id===id)remove(i)
      }
      history.rows.forEach((line,i)=>{
        if(line.id!==id||!!line.left===left)return
        if(left)line.left=true
        else delete line.left
        log.children[i]?.replaceWith(row(line))
      })
      return
    }
    const {id,text,at}=event
    if(!Number.isInteger(id)||!palette[id]||typeof text!=='string'||!Number.isSafeInteger(at))return
    const follow=panel.hidden||(atEnd()&&pending?.page!=='older')
    if(history.append(event,follow||room.solo)){
      log.append(row(event))
      if(log.childElementCount>history.rows.length)log.firstElementChild?.remove()
      buttons()
      if(follow)log.scrollTop=log.scrollHeight
    }else buttons()
    if(panel.hidden){
      if(id!==room.me.id)open.classList.add('unread')
      if(gestures.hidden){
        preview.replaceChildren(row(event,false))
        preview.hidden=false
      }
    }
    for(let i=lines.length-1;i>=0;i--)if(lines[i].id===id)remove(i)
    const bubble=document.createElement('div')
    bubble.className='chat-bubble'
    bubble.hidden=true
    if(event.nickname){
      const who=document.createElement('bdi')
      who.className='bubble-name'
      who.textContent=event.nickname
      bubble.append(who)
    }
    const label=document.createElement('bdi')
    label.textContent=text
    bubble.append(label)
    bubbles.append(bubble)
    lines.push({id,at,bubble:{node:bubble,x:0,y:0,width:0,height:0}})
  }

  const point = new Vector3()
  const visible: Bubble[] = []
  return (now: number, slots: Actors) => {
    if (!lines.length) return
    if (!preview.hidden && now >= lines.at(-1)!.at + 6000) hidePreview()
    // Follow actual interpolated models, including the moving ferry. Project
    // into the HUD so chat never becomes part of a saved postcard.
    visible.length = 0
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i]
      const bubble = line.bubble
      const { node } = bubble
      if (now >= line.at + 6000) {
        remove(i)
        continue
      }
      const actor = slots.get(line.id)
      if (!actor?.model.root.visible || c.altitude || hud.hidden || c.fitting ||
          actor.model.root.position.distanceToSquared(camera.position) > 22 * 22) {
        node.hidden = true
        continue
      }
      const { p, model } = actor
      const seated = p.seat >= 0 || p.aboard, bird = p.avatar === 'penguin'
      const jump = (now - p.jump) / 790
      point.copy(model.root.position)
      point.y += bird ? (seated ? 1.92 : 1.5) : seated && !p.aboard ? 1.66 : 2.02
      if (!seated && jump > 0 && jump < 1) point.y += 3.28 * jump * (1 - jump)
      point.project(camera)
      const tip = Math.round((point.x + 1) * innerWidth / 2)
      const y = Math.round((1 - point.y) * innerHeight / 2)
      if (Math.abs(point.z) > 1 || tip < 15 || tip > innerWidth - 15 || y < 76 || y > innerHeight) {
        node.hidden = true
        continue
      }
      // Measure only on first appearance or resize. Prefer the newest speaker
      // where two projected messages would obscure one another.
      if (!bubble.width) {
        node.hidden = false
        bubble.width = node.offsetWidth
        bubble.height = node.offsetHeight
      }
      const margin = Math.ceil(bubble.width / 2) + 6
      const x = Math.max(margin, Math.min(innerWidth - margin, tip))
      node.hidden = visible.some(b => Math.abs(b.x - x) < (b.width + bubble.width) / 2 + 4 &&
        b.y > y - bubble.height - 10 && y > b.y - b.height - 10)
      if (!node.hidden) {
        visible.push(bubble)
        if (x !== bubble.x || y !== bubble.y) {
          bubble.x = x
          bubble.y = y
          node.style.transform = 'translate(' + x + 'px,' + y + 'px)'
        }
        node.style.setProperty('--chat-tail', (tip - x) + 'px')
      }
    }
  }
}
