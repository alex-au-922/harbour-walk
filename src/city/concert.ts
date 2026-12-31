import { $, toast } from '../ui'
import { activeShow, canPreview, liveLength, midnight } from '../world'
import { icon } from '../icons'
import type { CityControls } from './controller'
import { SignalHub } from './signal'
import { parseLength, minuteClock, youtubeId } from './programme'
import { showPlayer, videoTrial, type Source } from './showPlayer'
import './concert.css'

type Display = ReturnType<typeof activeShow>
const input=(id:string)=>$<HTMLInputElement>(id)

export function concert(c:CityControls){
  const room=c.room
  const panel=$<HTMLDialogElement>('display')
  panel.setAttribute('aria-labelledby','concert-title')
  const title=panel.querySelector('h1')!
  title.id='concert-title'
  title.innerHTML='維港煙花 <span>2027</span>'
  const start=$<HTMLButtonElement>('startShow')
  start.insertAdjacentHTML('beforebegin',`
    <section id="show-setup" aria-label="匯演設定">
      <div class="concert-row">
        <b>時長</b>
        <div id="length-options" role="group" aria-label="常用時長">
          ${[1,5,15].map(n=>`<button data-length="${n}">${n} 分鐘</button>`).join('')}
        </div>
        <div class="edit-time">
          <input id="show-min" aria-label="分鐘" inputmode="numeric" maxlength="2" value="15" />分
          <input id="show-sec" aria-label="秒" inputmode="numeric" maxlength="2" value="00" />秒
        </div>
      </div>
      <div id="video-select">
        <div class="concert-row">
          <label for="show-url"><b>配樂</b></label>
          <input id="show-url" aria-label="YouTube 影片網址" type="url" autocomplete="off" spellcheck="false" maxlength="2048" placeholder="YouTube 連結（可留空）" />
          <button id="trial-video" type="button" aria-controls="trial-media" aria-pressed="false" disabled>試播</button>
        </div>
        <small id="trial-note" role="status" aria-live="polite" hidden></small>
        <div id="trial-media" hidden></div>
        <small id="video-help" hidden>試播只會喺你部機連接 YouTube。請揀有權分享嘅影片。</small>
        <button id="reserve-year" class="wide" hidden>留俾1月1號</button>
      </div>
    </section>
    <section id="show-live" hidden aria-label="匯演進度">
      <div class="concert-row"><b id="elapsed"></b><progress id="show-progress" aria-label="匯演進度"></progress><span id="total"></span></div>
      <button id="join-video" class="wide gold" hidden>一齊播 YouTube</button>
      <small id="video-consent" hidden>可以選擇連接 YouTube 播放呢條片，或者淨係睇煙花。</small>
    </section>
    <section id="reserved-year" hidden>
      <b>1月1號凌晨 12 點配樂</b>
      <label><input id="follow-year" type="checkbox"> 倒數時連接 YouTube，一齊播呢條片</label>
      <small id="reserved-id"></small>
      <button id="remove-year" class="wide" hidden>移除配樂</button>
    </section>
    <small id="reserve-warning" role="status" hidden></small>
    <details id="p2p-box">
      <summary>進階設定 · 同朋友直接同步</summary>
      <label><input id="use-rtc" type="checkbox" autocomplete="off"> 同房朋友直接連線 <span id="direct-status" aria-live="polite"></span></label>
      <small id="direct-hint">唔開都會跟房間時間一齊播。雙方都開啟後，WebRTC 只會傳準備同播放指令，唔傳聲畫。連線時會聯絡 Cloudflare 嘅 STUN 服務，對方可能會見到你嘅 IP 位址。</small>
    </details>
    <div id="concert-error" role="alert" hidden></div>
  `)
  start.insertAdjacentHTML('afterend','<button id="stop-show" class="wide" hidden>停止全房匯演</button>')
  $('event').insertAdjacentHTML('afterend','<button id="music-invite" hidden>一齊播 YouTube</button>')
  const minute=input('show-min'), second=input('show-sec'), link=input('show-url')
  const direct=input('use-rtc')
  const error=$('concert-error')
  const timeOptions=[...panel.querySelectorAll<HTMLButtonElement>('[data-length]')]
  const player=showPlayer(()=>room.now())
  const trialButton=$<HTMLButtonElement>('trial-video')
  const trial=videoTrial($('trial-media'),trialButton,$('trial-note'))
  panel.addEventListener('close',()=>trial.close())
  let epoch=0, presenter=-1, lastSecond=-1, offerDismissed=0
  let pending:{source?:Source;requestedAt:number}|undefined
  const peers=new Set<number>()
  function warn(value=''){
    error.hidden=!value
    error.textContent=value
  }
  function updateSetup(){
    warn()
    const duration=parseLength(minute.value,second.value)
    for(const button of timeOptions)
      button.setAttribute('aria-pressed',String(duration===Number(button.dataset.length)*60000))
    updateLink()
    start.innerHTML=icon('spark')+(room.solo?'開始匯演':'全房一齊開始')+(duration?'　'+minuteClock(duration):'')
  }
  function updateLink(){
    const empty=!link.value.trim()
    trialButton.disabled=empty
    $('video-help').hidden=empty
    $('reserve-year').hidden=empty||!canReserve
    updateWarning()
  }
  function updateWarning(){
    const risk=canReserve&&!epoch&&!room.solo&&room.closesAt>0&&room.closesAt<midnight+liveLength
    const el=$('reserve-warning')
    el.hidden=!risk||(!room.newYearVideo&&!link.value.trim())
    if(!el.hidden){
      const time=new Date(room.closesAt+8*3600000).toISOString()
      el.textContent='間房會喺'+(time.slice(8,10)==='31'?'今日':'1月1號')+' '+time.slice(11,16)+' 關閉。想睇足全程，請喺選單延至 00:15 之後。'
    }
  }
  link.oninput=()=>{trial.close();warn();updateLink()}
  trialButton.onclick=()=>{
    if(trial.active)return trial.close()
    warn()
    const video=youtubeId(link.value)
    if(!video)return trial.close('請貼一條 YouTube 影片連結，播放清單唔適用。','error')
    void trial.start(video)
  }
  minute.oninput=second.oninput=updateSetup
  second.onblur=()=>{if(/^\d$/.test(second.value))second.value=second.value.padStart(2,'0')}
  for(const button of timeOptions)button.onclick=()=>{
    minute.value=button.dataset.length!
    second.value='00'
    updateSetup()
  }
  function configure(){
    if(!room.canHost)trial.close()
    $('showInfo').textContent=room.canHost?'大家可以自己揀位置，一路行一路睇。':
      room.connected?'等房主開始匯演。開場後，你可以一齊聽配樂，或者淨係睇煙花。':'連接房間中…'
    $('show-setup').hidden=!room.canHost
    start.hidden=!room.canHost
    $('show-live').hidden=true
    $('stop-show').hidden=true
    $('music-invite').hidden=true
    $('p2p-box').hidden=room.solo||!room.canHost
    $('direct-status').textContent=''
    updateSetup()
  }
  function updateDirect(){
    $('direct-status').textContent=!direct.checked?'':peers.size?'已直連 '+peers.size+' 人':'跟房間時間'
  }
  const follow=input('follow-year')
  let nextVideo:string|undefined, approved:string|undefined, offer:string|undefined
  let canReserve=false, lastClose=-1
  $('reserve-year').onclick=()=>{
    const video=youtubeId(link.value)
    if(!video)return warn('請貼一條 YouTube 影片連結，播放清單唔適用。')
    if(!room.setNewYearTrack(video))return warn('未能預留配樂，請檢查房間連線同時間。')
    approved=video
    follow.checked=video===room.newYearVideo
    trial.close()
    link.value=''
    updateSetup()
  }
  $('remove-year').onclick=()=>{
    if(!room.setNewYearTrack(null))return warn('未能移除配樂，請檢查房間連線同時間。')
    approved=undefined
    follow.checked=false
  }
  follow.onchange=()=>{approved=follow.checked?room.newYearVideo:undefined}
  function reservation(now:number){
    const before=now<midnight-10000
    const current=before?room.newYearVideo:undefined
    const allow=before&&room.canHost
    const hidden=!current||!!epoch
    if(current===nextVideo&&allow===canReserve&&lastClose===room.closesAt&&hidden===$('reserved-year').hidden)return
    lastClose=room.closesAt
    if(current!==nextVideo){
      if(current!==approved&&before)approved=undefined
      follow.checked=!!current&&approved===current
      $('reserved-id').textContent=current?'影片 '+current+'。今次房間有效，換片要重新確認。':''
      nextVideo=current
    }
    canReserve=allow
    updateLink()
    $('remove-year').hidden=!allow
    $('reserved-year').hidden=hidden
  }
  const hub=new SignalHub(m=>room.signal(m),()=>room.now(),(cmd,id)=>{
    peers.add(id)
    updateDirect()
    // Clock state from the room has priority. Commands never grant media consent.
    if(cmd==='prepare'||cmd==='play')player.schedule()
  },[{urls:'stun:stun.cloudflare.com:3478'}],id=>{
    peers.delete(id)
    updateDirect()
  })
  function sync(){
    peers.clear()
    if(epoch && direct.checked && room.connected && presenter>=0 && epoch===room.preview)
      hub.start(room.me.id,room)
    else hub.stop()
    updateDirect()
  }
  direct.onchange=sync
  room.onSignal=m=>{
    if(m.type==='signal')hub.receive(m)
    if(m.type==='left'){
      hub.left(m.id)
      peers.delete(m.id)
      updateDirect()
    }
    if(m.type==='reset'){
      approved=undefined
      follow.checked=false
      trial.close()
      player.close()
      pending=undefined
      start.disabled=false
      hub.stop()
      peers.clear()
      presenter=-1
      updateDirect()
    }
    if(m.type==='show-error'){
      if(m.reason==='storage'){
        pending=undefined
        start.disabled=false
        return toast('未能儲存煙花設定，請稍後再試。')
      }
      if(m.reason==='reservation'){
        approved=undefined
        follow.checked=false
        return toast('1月1號煙花已開始倒數，未能更改配樂。')
      }
      pending=undefined
      start.disabled=false
      toast('房間已經有匯演，或者時間撞正1月1號零時煙花。')
    }
  }
  start.onclick=()=>{
    if(pending||!room.canHost)return
    const length=parseLength(minute.value,second.value)
    if(!length)return warn('請填 1 分鐘至 30 分鐘，秒數由 00 到 59。')
    const video=youtubeId(link.value)
    if(link.value.trim()&&!video)return warn('請貼一條 YouTube 影片連結，或者留空。')
    if(!canPreview(room.now(),length,video))return warn('會撞正1月1號零時煙花，請縮短時長。')
    if(!room.beginShow(length,video))return
    trial.close()
    pending={source:video?{video}:undefined,requestedAt:performance.now()}
    start.disabled=true
    panel.close()
    c.releaseKeys()
  }
  $('stop-show').onclick=()=>{
    if(!room.canHost||epoch!==room.preview||room.me.id!==presenter)return
    room.endShow()
    panel.close()
  }
  function joinVideo(){
    const display=activeShow(room.now(),room.preview,room.previewLength,room.newYearVideo)
    if(!display||display.start!==epoch||!offer||offer!==(epoch===midnight?room.newYearVideo:room.video))return
    offerDismissed=epoch
    panel.close()
    void player.open({video:offer},epoch,display.length)
    $('music-invite').hidden=true
  }
  $('music-invite').onclick=()=>{
    offerDismissed=epoch
    $('music-invite').hidden=true
    $('fire').click()
  }
  $('join-video').onclick=joinVideo
  $('fire').addEventListener('click',()=>{
    c.releaseKeys()
    panel.scrollTop=0
  })
  function change(display:Display){
    trial.close()
    hub.stop()
    player.close()
    peers.clear()
    start.disabled=false
    const request=pending
    pending=undefined
    epoch=display?.start??0
    offer=undefined
    presenter=-1
    lastSecond=-1
    if(!display){
      link.value=''
      configure()
      return
    }
    const preview=epoch===room.preview
    presenter=preview?room.presenter:-1
    const video=offer=epoch===midnight?room.newYearVideo:preview?room.video:undefined
    $('show-setup').hidden=true
    $('show-live').hidden=false
    $('join-video').hidden=$('video-consent').hidden=!video
    $('video-consent').textContent=video?'連接 YouTube 播放影片 '+video+'，只會喺你部機開播放器。':''
    $('total').textContent=minuteClock(display.length)
    $('showInfo').textContent='你可以自己揀位置同角度，亦可以一路行一路睇。'
    $('stop-show').hidden=!room.canHost||presenter!==room.me.id
    $('p2p-box').hidden=room.solo||presenter<0
    $('music-invite').hidden=!video||presenter===room.me.id||epoch===offerDismissed
    warn()
    sync()
    const choice=request?.source
    if(epoch===midnight && video && approved===video){
      $('music-invite').hidden=true
      void player.open({video},epoch,display.length)
    } else if(choice&&presenter===room.me.id&&choice.video===video){
      void player.open(choice,epoch,display.length)
    }
    link.value=''
  }
  configure()
  let role=''
  function tick(now:number,display:Display){
    const state=room.canHost?'host':room.connected?'guest':'offline'
    if(state!==role){
      role=state
      if(!display)configure()
    }
    if(pending&&performance.now()-pending.requestedAt>12000){
      pending=undefined
      start.disabled=false
      toast('未收到開場確認，請檢查房間連線。')
    }
    if(epoch!==(display?.start??0)||(epoch===midnight&&offer!==room.newYearVideo))change(display)
    reservation(now)
    if(!display)return
    if(epoch===room.preview && presenter!==room.presenter && room.connected){
      presenter=room.presenter
      $('stop-show').hidden=!room.canHost||presenter!==room.me.id
      $('p2p-box').hidden=presenter<0
      sync()
    }
    player.tick(now)
    const sec=Math.floor((now-epoch)/1000)
    if(sec===lastSecond)return
    lastSecond=sec
    $('elapsed').textContent=sec<0?'倒數 '+(-sec):minuteClock(sec*1000)
    const bar=$<HTMLProgressElement>('show-progress')
    bar.max=display.length
    bar.value=Math.max(0,now-epoch)
  }
  return { tick, setVolume(value:number){player.setVolume(value);trial.setVolume(value)}, close(){hub.stop();trial.close();player.close()} }
}
