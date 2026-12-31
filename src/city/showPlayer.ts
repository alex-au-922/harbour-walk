import { $, toast } from '../ui'
import { icon } from '../icons'
import { minuteClock } from './programme'

type Player = {
  getCurrentTime():number
  getDuration():number
  getPlayerState():number
  seekTo(seconds:number,allowSeekAhead:boolean):void
  setVolume(value:number):void
  playVideo():void
  pauseVideo():void
  destroy():void
}
type API = {
  Player:new (frame:HTMLIFrameElement, options:{
    events:{
      onReady:(event:{target:Player})=>void
      onError:(event:{data:number})=>void
      onStateChange:(event:{data:number})=>void
      onAutoplayBlocked:()=>void
    }
  })=>Player
}
let loading:Promise<API>|undefined

// This path runs only after the current visitor chooses YouTube.
function loadAPI() {
  const w=window as Window & {YT?:API; onYouTubeIframeAPIReady?:()=>void}
  if(w.YT?.Player)return Promise.resolve(w.YT)
  if(loading)return loading
  loading=new Promise<API>((resolve,reject)=>{
    const script=document.createElement('script')
    const failed=()=>{
      clearTimeout(timeout)
      script.remove()
      loading=undefined
      reject(new Error('YouTube API unavailable'))
    }
    const timeout=window.setTimeout(failed,14000)
    w.onYouTubeIframeAPIReady=()=>{
      clearTimeout(timeout)
      if(w.YT?.Player)resolve(w.YT)
      else failed()
    }
    script.referrerPolicy='strict-origin-when-cross-origin'
    script.src='https://www.youtube.com/iframe_api'
    script.onerror=failed
    document.head.append(script)
  })
  return loading
}

export type Source={video:string}

// The check uses exactly the same visible, privacy-enhanced embed as the
// performance. Loading the API, or receiving onReady alone, proves nothing.
function embed(media:HTMLElement,id:string,title:string){
  if(!/^[a-zA-Z0-9_-]{11}$/.test(id))throw new Error('Invalid video ID')
  const frame=document.createElement('iframe')
  const params=new URLSearchParams({enablejsapi:'1',playsinline:'1',origin:location.origin,controls:'1'})
  frame.src='https://www.youtube-nocookie.com/embed/'+id+'?'+params
  frame.referrerPolicy='strict-origin-when-cross-origin'
  frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.title=title
  media.append(frame)
  return frame
}

export function videoProblem(code:number){
  switch(code){
    case 2:return '影片連結有誤，請重新貼上。'
    case 5:return '呢個瀏覽器播唔到條片，請換瀏覽器再試。'
    case 100:return '搵唔到條片，可能已移除或設為私人。'
    case 101:case 150:return '呢條片唔准嵌入播放，請換另一條。'
    case 153:return 'YouTube 驗證唔到網站來源，請檢查瀏覽器私隱設定。'
    default:return 'YouTube 播唔到呢條片（'+code+'）。'
  }
}

// This local check has no Room instance. Invalidate all outstanding callbacks
// on replacement, dismissal, room reset or an incoming scheduled show.
export function videoTrial(media:HTMLElement,button:HTMLButtonElement,message:HTMLElement){
  let pending=0,active=false,deadline=0,fallback=0,finish=0,volume=55,success=''
  let framePlayer:Player|undefined,ready:Player|undefined
  const note=(text:string,kind='')=>{
    message.textContent=text
    message.hidden=!text
    message.dataset.state=kind
  }
  function close(text='',kind=''){
    pending++
    active=false
    clearTimeout(deadline)
    clearTimeout(fallback)
    clearTimeout(finish)
    success=''
    const old=framePlayer
    ready=framePlayer=undefined
    try{old?.destroy()}catch{ /* frame already removed */ }
    media.replaceChildren()
    media.hidden=true
    button.textContent='試播'
    button.setAttribute('aria-pressed','false')
    note(text,kind)
  }
  function setVolume(value:number){
    volume=Math.min(100,Math.max(0,Math.round(value)))
    ready?.setVolume(volume)
  }
  async function start(id:string){
    close()
    const current=pending
    if(!/^[a-zA-Z0-9_-]{11}$/.test(id))return close('請貼一條 YouTube 影片連結。','error')
    active=true
    button.textContent='停止'
    button.setAttribute('aria-pressed','true')
    note('正在連接 YouTube…')
    const prompt=()=>{
      if(current!==pending)return
      clearTimeout(deadline)
      clearTimeout(fallback)
      note('請撳影片上嘅播放掣試播。')
    }
    try{
      const api=await loadAPI()
      if(current!==pending)return
      media.hidden=false
      const frame=embed(media,id,'YouTube 配樂試播')
      media.scrollIntoView({block:'nearest'})
      deadline=window.setTimeout(()=>{
        if(current===pending)close('YouTube 連線逾時，請再試。','error')
      },18000)
      framePlayer=new api.Player(frame,{events:{
        onReady:({target})=>{
          if(current!==pending)return
          ready=target
          setVolume(volume)
          if(document.hidden)return close()
          const box=frame.getBoundingClientRect()
          const visible=Math.min(innerHeight,box.bottom)-Math.max(0,box.top)
          if(visible<=box.height/2)return prompt()
          fallback=window.setTimeout(prompt,4500)
          target.playVideo()
        },
        onAutoplayBlocked:prompt,
        onError:({data})=>{if(current===pending)close(videoProblem(data),'error')},
        onStateChange:({data})=>{
          if(current!==pending||!ready)return
          if(data===0&&success)return close(success,'ok')
          if(data!==1||success)return
          clearTimeout(fallback)
          clearTimeout(deadline)
          const length=ready.getDuration()
          const duration=length>0&&Number.isFinite(length)?' · '+minuteClock(length*1000):''
          success='試播成功，呢部機播到'+duration+'。'
          note(success,'ok')
          finish=window.setTimeout(()=>{if(current===pending)close(success,'ok')},4500)
        }
      }})
    }catch{if(current===pending)close('YouTube 未能載入，請檢查網絡再試。','error')}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)close()})
  window.addEventListener('pagehide',()=>close())
  return {start,close,setVolume,get active(){return active}}
}

export function showPlayer(now:()=>number) {
  const dock=document.createElement('aside')
  dock.id='music-dock'
  dock.hidden=true
  dock.setAttribute('aria-label','匯演播放器')
  dock.innerHTML=`<div id="music-tools">
    <span id="music-status" role="status"></span>
    <button id="music-follow">跟返進度</button>
    <button id="music-close" aria-label="關閉我嘅播放器">${icon('close')}</button>
  </div><div id="music-media"></div>`
  document.body.appendChild(dock)
  const media=$('music-media')
  const status=$('music-status')
  const follow=$<HTMLButtonElement>('music-follow')
  let epoch=0, end=0, token=0, autoplay=false, retry=false, holding=false
  let video:Player|undefined, prepared:Player|undefined
  let lastSecond=-1, timer=0, deadline=0
  let source:Source|undefined
  let volume=55
  function setVolume(value:number){
    volume=Math.max(0,Math.min(100,Math.round(value)))
    video?.setVolume(volume)
  }
  function note(value:string){ if(status.textContent!==value)status.textContent=value }
  function close() {
    epoch=end=0
    token++
    clearTimeout(timer)
    clearTimeout(deadline)
    autoplay=retry=holding=false
    source=undefined
    lastSecond=-1
    try{prepared?.destroy()}catch{ /* detached frame */ }
    prepared=video=undefined
    media.replaceChildren()
    dock.hidden=true
  }
  function prompt(value='撳掣跟返進度'){
    retry=true
    note(value)
  }
  function error(value:string){
    close()
    toast(value)
  }
  const ready=()=>!!video
  function align(){
    if(!epoch||now()<epoch||now()>=end)return
    if(document.hidden){autoplay=false;return prompt()}
    // Follow can be tapped while a late join is still loading. Keep one
    // pending request and read the clock again when the player is ready.
    if(!ready()){
      autoplay=true
      retry=false
      return note('影片載入中')
    }
    autoplay=false
    const time=(now()-epoch)/1000
    const length=video?.getDuration()??0
    if(length>0&&time>=length)return prompt('已播完')
    retry=false
    const current=token
    if(video) {
      if(Math.abs(video.getCurrentTime()-time)>.35)video.seekTo(time,true)
      video.playVideo()
      clearTimeout(timer)
      timer=window.setTimeout(()=>{
        if(current===token&&video&&video.getPlayerState()!==1)prompt()
      },3500)
    }
  }
  function schedule(){
    if(!epoch||!autoplay||!ready())return
    clearTimeout(timer)
    const remaining=epoch-now()
    if(remaining>0)timer=window.setTimeout(schedule,remaining)
    else align()
  }
  function playing(){
    // Native controls remain available during the lead-in. Hold an
    // early play at the gate, then seek using the room clock on cue.
    if(now()<epoch){
      holding=true
      video?.pauseVideo()
      autoplay=!document.hidden
      schedule()
      return
    }
    autoplay=retry=holding=false
    clearTimeout(timer)
    note('YouTube')
  }
  function stopped(ended:boolean){
    // The pause we requested may arrive asynchronously. It must not
    // cancel the pending start, unlike a visitor pausing mid-show.
    if(holding&&!ended){holding=false;return}
    autoplay=false
    clearTimeout(timer)
    prompt(ended?'已播完':'已暫停')
  }
  async function open(choice:Source,start:number,length:number){
    close()
    const current=token
    epoch=start
    end=start+length
    source=choice
    autoplay=true
    dock.hidden=false
    follow.disabled=now()<epoch
    note('載入中…')
    try{
      const api=await loadAPI()
      if(current!==token)return
      const frame=embed(media,choice.video,'YouTube 匯演配樂')
      deadline=window.setTimeout(()=>{
        if(current===token&&!video)error('YouTube 連線逾時，煙花會繼續。')
      },18000)
      prepared=new api.Player(frame,{events:{
        onReady:({target})=>{
          if(current!==token)return
          clearTimeout(deadline)
          video=target
          setVolume(volume)
          schedule()
        },
        onAutoplayBlocked:()=>{if(current===token)prompt()},
        onError:({data})=>{
          if(current!==token)return
          error(videoProblem(data)+'煙花會繼續。')
        },
        onStateChange:({data})=>{
          if(current!==token)return
          if(data===1)playing()
          if(data===2||data===0)stopped(data===0)
        }
      }})
    }catch{if(current===token)error('YouTube 未能載入，煙花會繼續。')}
  }
  function tick(time:number){
    if(!epoch)return
    if(time>=end)return close()
    const sec=Math.floor((time-epoch)/1000)
    if(sec===lastSecond)return
    lastSecond=sec
    follow.disabled=sec<0
    if(autoplay&&sec<0)note(minuteClock(-sec*1000)+' 後開始')
    if(autoplay&&sec>=0)schedule()
    if(sec<0||retry||autoplay)return
    const playing=video?.getPlayerState()===1
    if(!playing)return
    const elapsed=video?.getCurrentTime()??0
    // Respect intentional seeks, ad breaks, pauses and local volume choices.
    if(Math.abs(elapsed-sec)>2)note('可校準進度')
    else note('YouTube')
  }
  $('music-close').onclick=close
  follow.onclick=align
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&epoch){
      autoplay=false
      video?.pauseVideo()
      prompt()
    }
  })
  window.addEventListener('pagehide',close)
  return {open,close,tick,schedule,setVolume,get source(){return source}}
}
