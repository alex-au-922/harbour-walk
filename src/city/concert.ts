import { $, toast } from '../ui'
import { activeShow, canPreview, liveLength, midnight, videoId } from '../world'
import { icon } from '../icons'
import { gamePrivacy, videoTerms } from '../nickname'
import type { CityControls } from './controller'
import { parseLength, minuteClock, youtubeId } from './programme'
import { showPlayer, videoTrial } from './showPlayer'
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
          <input id="show-url" aria-label="YouTube 影片網址，留空用原創配樂" type="url" autocomplete="off" spellcheck="false" maxlength="2048" placeholder="留空用原創配樂" />
          <button id="trial-video" type="button" aria-controls="trial-media" aria-describedby="video-help" aria-pressed="false" disabled>試播</button>
        </div>
        <small id="trial-note" role="status" aria-live="polite" hidden></small>
        <div id="trial-media" hidden></div>
        <small id="default-track">預設配樂係原創純音樂。想改用 YouTube，就貼上影片連結。全房會跟房主揀嘅配樂自動播放。</small>
        <div id="video-help" class="music-notice" hidden>試播只會喺你部機連接 YouTube。正式開場前每部機都會自動連接。請揀有權分享嘅影片。撳「試播」、預留影片或用影片開場，即表示你同意本遊戲私隱說明同${videoTerms}。</div>
        <button id="reserve-year" class="wide" hidden>留俾1月1號</button>
      </div>
    </section>
    <section id="show-live" hidden aria-label="匯演進度">
      <div class="concert-row"><b id="elapsed"></b><progress id="show-progress" aria-label="匯演進度"></progress><span id="total"></span></div>
      <small id="show-track"></small>
    </section>
    <section id="reserved-year" hidden>
      <b>1月1號凌晨 12 點配樂</b>
      <small id="reserved-id"></small>
      <button id="remove-year" class="wide" hidden>改用預設配樂</button>
    </section>
    <small id="reserve-warning" role="status" hidden></small>
    <div id="concert-error" role="alert" hidden></div>
  `)
  start.insertAdjacentHTML('afterend',`<button id="stop-show" class="wide" hidden>停止全房匯演</button>${gamePrivacy}`)
  const minute=input('show-min'), second=input('show-sec'), link=input('show-url')
  const error=$('concert-error')
  const timeOptions=[...panel.querySelectorAll<HTMLButtonElement>('[data-length]')]
  const player=showPlayer(()=>room.now())
  const trialButton=$<HTMLButtonElement>('trial-video')
  const trial=videoTrial($('trial-media'),trialButton,$('trial-note'))
  panel.addEventListener('close',()=>trial.close())
  let epoch=0, presenter=-1, lastSecond=-1
  let requestedAt:number|undefined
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
    if(!room.canHost)return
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
      room.connected?'等房主開始匯演。配樂會自動跟房主播放，你可以喺選單調低音量或靜音。':'連接房間中…'
    $('show-setup').hidden=!room.canHost
    start.hidden=!room.canHost
    $('show-live').hidden=true
    $('stop-show').hidden=true
    updateSetup()
  }
  let nextVideo:string|undefined, track:string|undefined
  let canReserve=false, lastClose=-1
  $('reserve-year').onclick=()=>{
    if(!room.canHost)return
    const video=youtubeId(link.value)
    if(!video)return warn('請貼一條 YouTube 影片連結，播放清單唔適用。')
    if(!room.setNewYearTrack(video))return warn('未能預留配樂，請檢查房間連線同時間。')
    trial.close()
    link.value=''
    updateSetup()
  }
  $('remove-year').onclick=()=>{
    if(!room.canHost)return
    if(!room.setNewYearTrack(null))return warn('未能移除配樂，請檢查房間連線同時間。')
  }
  function reservation(now:number){
    const before=now<midnight-10000
    const current=before&&videoId(room.newYearVideo)?room.newYearVideo:undefined
    const allow=before&&room.canHost
    const hidden=!current||!!epoch
    if(current===nextVideo&&allow===canReserve&&lastClose===room.closesAt&&hidden===$('reserved-year').hidden)return
    lastClose=room.closesAt
    if(current!==nextVideo){
      $('reserved-id').textContent=current?'YouTube · '+current+'。零時會跟煙花自動播放。':''
      nextVideo=current
    }
    canReserve=allow
    updateLink()
    $('remove-year').hidden=!allow
    $('reserved-year').hidden=hidden
  }
  room.onShowEvent=m=>{
    if(m.type==='reset'){
      trial.close()
      player.close()
      requestedAt=undefined
      start.disabled=false
      epoch=0
      track=undefined
      presenter=-1
      $('show-live').hidden=true
      $('reserved-year').hidden=true
    }
    if(m.type==='show-error'){
      if(m.reason==='storage'){
        requestedAt=undefined
        start.disabled=false
        return toast('未能儲存煙花設定，請稍後再試。')
      }
      if(m.reason==='reservation'){
        return toast('1月1號煙花已開始倒數，未能更改配樂。')
      }
      requestedAt=undefined
      start.disabled=false
      toast('房間已經有匯演，或者時間撞正1月1號零時煙花。')
    }
  }
  start.onclick=()=>{
    if(requestedAt!==undefined||!room.canHost)return
    const length=parseLength(minute.value,second.value)
    if(!length)return warn('請填 1 分鐘至 30 分鐘，秒數由 00 到 59。')
    const video=youtubeId(link.value)
    if(link.value.trim()&&!video)return warn('請貼一條 YouTube 影片連結，或者留空。')
    if(!canPreview(room.now(),length,video))return warn('會撞正1月1號零時煙花，請縮短時長。')
    if(!room.beginShow(length,video))return
    trial.close()
    requestedAt=performance.now()
    start.disabled=true
    panel.close()
    c.releaseKeys()
  }
  $('stop-show').onclick=()=>{
    if(!room.canHost||epoch!==room.preview||room.me.id!==presenter)return
    room.endShow()
    panel.close()
  }
  $('fire').addEventListener('click',()=>{
    c.releaseKeys()
    panel.scrollTop=0
  })
  function announced(display:Display){
    if(!display)return
    const id=display.start===midnight?room.newYearVideo:room.video
    return videoId(id)?id:undefined
  }
  function change(display:Display){
    trial.close()
    player.close()
    start.disabled=false
    requestedAt=undefined
    epoch=display?.start??0
    track=undefined
    presenter=-1
    lastSecond=-1
    if(!display){
      link.value=''
      configure()
      return
    }
    const preview=epoch===room.preview
    presenter=preview?room.presenter:-1
    const video=track=announced(display)
    $('show-setup').hidden=true
    $('show-live').hidden=false
    $('show-track').textContent=(video?'YouTube · '+video:'預設配樂 · 原創純音樂')+'。配樂會跟煙花自動播放，音量同靜音可以喺選單調整。'
    $('total').textContent=minuteClock(display.length)
    $('showInfo').textContent='你可以自己揀位置同角度，亦可以一路行一路睇。'
    $('stop-show').hidden=!room.canHost||presenter!==room.me.id
    warn()
    // Both the initial room snapshot and later updates carry the host's
    // video ID and the same start time. The local score handles an empty ID.
    if(video)void player.open({video},epoch,display.length)
    link.value=''
  }
  configure()
  let role=''
  function tick(now:number,display:Display){
    const state=room.canHost?'host':room.connected?'guest':'offline'
    if(state!==role){
      role=state
      if(!display||state==='offline')configure()
    }
    if(requestedAt!==undefined&&performance.now()-requestedAt>12000){
      requestedAt=undefined
      start.disabled=false
      toast('未收到開場確認，請檢查房間連線。')
    }
    if(state==='offline')return
    if(epoch!==(display?.start??0)||track!==announced(display))change(display)
    reservation(now)
    if(!display)return
    if(epoch===room.preview && presenter!==room.presenter && room.connected){
      presenter=room.presenter
      $('stop-show').hidden=!room.canHost||presenter!==room.me.id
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
  return { tick, setVolume(value:number){player.setVolume(value);trial.setVolume(value)}, close(){trial.close();player.close()} }
}
