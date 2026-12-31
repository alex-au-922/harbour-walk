import { $, toast } from '../ui'
import { icon } from '../icons'
import { mountCredits } from './credits.ts'
import project from '../../LICENSE?raw'
import thirdParty from '../../THIRD_PARTY_NOTICES.txt?raw'
import mediaPipe from '../../docs/LICENSE-MEDIAPIPE.txt?raw'
import './credits.css'
import { local } from '../connection'
import { midnight } from '../world'
import { cacheInfo,clearWaterfront,megabytes } from './cache'
import { closingTime, dayMs, hkDay, hkTime } from './roomClock'
import type { CityControls } from './controller'
import type { concert } from './concert'
import './menu.css'

export function settings(c:CityControls,show:ReturnType<typeof concert>,stop:()=>void){
  const {room,sound}=c
  const hud=$('hud')
  for(const id of ['city-tools','stick','jump','home','instructions','wave'])$(id).hidden=true
  hud.querySelector('header')!.hidden=true
  hud.insertAdjacentHTML('beforeend',`
    <button id="menu" class="round" title="選單" aria-label="選單" aria-haspopup="dialog" aria-controls="settings" aria-expanded="false">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round"><path d="M3 5.5h18M3 12h18M3 18.5h18"/></svg>
    </button>`)
  const panel=document.createElement('dialog')
  panel.id='settings'
  panel.setAttribute('aria-labelledby','settings-heading')
  panel.innerHTML=`
    <div class="setting-title"><h1 id="settings-heading">選單</h1><span id="my-role"></span><button id="close-settings" aria-label="收起選單" autofocus>${icon('close')}</button></div>
    <div class="room-overview">
      <div id="room-bar"><span id="where"></span></div>
      <section id="room-clock" aria-label="關房時間" hidden>
        <div class="deadline-line">
          <time id="room-deadline" aria-live="polite"></time><small>香港時間</small>
          <small id="host-status" aria-live="polite"></small>
          <button id="edit-deadline" aria-controls="deadline-editor" aria-expanded="false">更改</button>
        </div>
        <small id="new-year-deadline" hidden>除夕 18:00 起新開嘅房預設至少開到元旦 00:30。房主可自行更改。</small>
        <form id="deadline-editor" aria-label="更改關房時間" novalidate hidden>
          <select id="close-day" aria-label="關房日期"></select>
          <input id="close-time" aria-label="關房時間（香港時間）" type="time" step="60" required>
          <button type="submit" id="save-deadline">儲存</button>
          <small id="deadline-hint" role="status"></small>
        </form>
      </section>
    </div>
    <div id="choices"><button type="button" id="open-credits">${icon('heart')}</button></div>
    <section id="host-invitation" hidden aria-label="邀請朋友">
      <span>房間密碼</span>
      <button type="button" id="reveal-secret" aria-controls="room-secret" aria-expanded="false">顯示</button>
      <button type="button" id="copy-secret" aria-label="複製房間密碼">複製密碼</button>
      <output id="room-secret" hidden></output>
      <small id="invite-note" role="status"></small>
    </section>
    <section id="volume" aria-label="個人音量">
      <div class="volume-line"><span id="amb-switch"></span><label for="ambient-volume">環境聲</label>
        <input type="range" id="ambient-volume" min="0" max="100" value="55"><output for="ambient-volume">55%</output></div>
      <div class="volume-line"><button id="voice-mute" aria-label="人聲靜音" title="人聲靜音" aria-pressed="false">${icon('sound')}</button><label for="voice-volume">人聲</label>
        <input type="range" id="voice-volume" min="0" max="100" value="55"><output for="voice-volume">55%</output></div>
      <div class="volume-line"><button id="music-mute" aria-label="配樂靜音" title="配樂靜音" aria-pressed="false">${icon('sound')}</button><label for="music-volume">配樂</label>
        <input type="range" id="music-volume" min="0" max="100" value="55"><output for="music-volume">55%</output></div>
    </section>
    <details id="render-options"><summary>畫面動態</summary></details>
    <div class="storage"><button id="clear-cache">清除快取</button><small aria-live="polite" id="cache-status"></small></div>
    <div id="room-tools"></div>
    <section id="confirm-exit" hidden><p>即時關房會令全部人離開，清除聊天紀錄，舊連結亦會失效。</p>
      <button id="cancel-exit">取消</button><button id="confirm-close">確認關房</button></section>`
  document.body.append(panel)
  const menu=$('menu'),section=$('choices')
  const button=(id:string)=>$<HTMLButtonElement>(id)
  $('where').append($('here'))
  $('room-bar').append($('count'))
  const shut=()=>{
    panel.close()
    menu.setAttribute('aria-expanded','false')
    // Return keyboard input to the game. Otherwise Escape followed by
    // Enter reopens the menu instead of opening chat.
    if (document.activeElement===menu) menu.blur()
  }
  panel.oncancel=e=>{e.preventDefault();shut()}
  const row=(id:string,label:string,key:string)=>{
    const b=button(id)
    const glyph=b.querySelector('svg,i')
    b.className='setting'
    b.replaceChildren()
    if(glyph)b.append(glyph)
    const text=document.createElement('span')
    text.textContent=label
    b.append(text)
    b.setAttribute('aria-label',label)
    b.title=key?label+' · '+key:label
    if(key){
      const hint=document.createElement('kbd')
      hint.textContent=key
      b.append(hint)
    }
    b.addEventListener('click',shut,{capture:true})
    section.append(b)
    return b
  }
  row('open-map','地圖','M')
  row('outfit','角色','G')
  row('viewpoint','第一身','V')
  row('aerial','鳥瞰','B')
  row('fire','煙花匯演','')
  row('camera','相機','')
  const help=row('help','玩法','')
  mountCredits(row('open-credits','鳴謝',''),icon('close'),{project,thirdParty,mediaPipe})
  const copy=row('invite','複製連結','')
  const secret=$('room-secret'),copySecret=button('copy-secret'),invitation=$('host-invitation'),note=$('invite-note')
  const reveal=button('reveal-secret')
  const showCode=(visible:boolean)=>{
    const code=visible&&room.connected&&room.host&&room.roomCode
    secret.textContent=code||''
    secret.hidden=!code
    reveal.textContent=code?'隱藏':'顯示'
    reveal.setAttribute('aria-expanded',String(!!code))
  }
  reveal.onclick=()=>showCode(secret.hidden)
  copySecret.onclick=async()=>{
    if(!room.connected||!room.host||!room.roomCode)return
    try{
      await navigator.clipboard.writeText(room.roomCode)
      note.textContent='已複製密碼，請私下交畀朋友。'
    }catch{
      showCode(true)
      const range=document.createRange()
      range.selectNodeContents(secret)
      const selection=window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      note.textContent='請長按或選取上面嘅 32 位密碼複製。'
    }
  }
  const fallback=copy.onclick
  copy.removeEventListener('click',shut,{capture:true})
  copy.onclick=async e=>{
    if(!room.connected||!room.visit)return toast('等連上房間先可以複製連結')
    const link=location.origin+location.pathname+room.shareQuery
    try{
      await navigator.clipboard.writeText(link)
      const result=local?'已複製本機連結，只限同一部機使用。':'已複製連結，密碼要分開傳送。'
      if(!invitation.hidden)note.textContent=result
      else {shut();toast(result)}
    }catch{shut();fallback?.call(copy,e)}
  }
  $('amb-switch').append($('sound'))
  const tone=$<HTMLInputElement>('ambient-volume'),music=$<HTMLInputElement>('music-volume')
  const showLevel=(el:HTMLInputElement)=>{el.nextElementSibling!.textContent=el.value+'%'}
  const voice=$<HTMLInputElement>('voice-volume'),mute=button('voice-mute')
  const mix=sound.onMixChange=()=>{
    tone.value=String(sound.volume)
    voice.value=String(sound.voiceVolume)
    showLevel(tone)
    showLevel(voice)
    const muted=sound.voiceVolume===0
    mute.innerHTML=icon(muted?'muted':'sound')
    mute.title=muted?'恢復人聲':'人聲靜音'
    mute.setAttribute('aria-label',mute.title)
    mute.setAttribute('aria-pressed',String(muted))
  }
  mix()
  tone.oninput=()=>{void sound.setVolume(+tone.value).catch(()=>toast('呢個瀏覽器未能播放環境聲'))}
  const voiceError=()=>toast('呢個瀏覽器未能播放人聲')
  voice.oninput=()=>{void sound.setVoiceVolume(+voice.value).catch(voiceError)}
  mute.onclick=()=>{void sound.toggleVoice().catch(voiceError)}
  let beforeMute=55
  music.oninput=()=>{
    showLevel(music)
    show.setVolume(+music.value)
    const muted=+music.value===0
    if(!muted)beforeMute=+music.value
    const b=$('music-mute')
    b.innerHTML=icon(muted?'muted':'sound')
    b.title=muted?'恢復配樂':'配樂靜音'
    b.setAttribute('aria-label',b.title)
    b.setAttribute('aria-pressed',String(muted))
  }
  $('music-mute').onclick=()=>{
    music.value=String(+music.value===0?beforeMute:0)
    music.dispatchEvent(new Event('input'))
  }
  $('render-options').append($('motion').closest('label')!)
  const purge=button('clear-cache')
  let purged=false
  function storage(){
    const {saved,total}=cacheInfo()
    purge.disabled=!saved
    $('cache-status').textContent=saved?megabytes(saved)+(saved<total?' · 部分已儲存':''):purged?'已清除，下次入場重新下載':'只用記憶體，下次入場重新下載'
  }
  purge.onclick=async()=>{
    purge.disabled=true
    try{await clearWaterfront();purged=true;storage()}
    catch{purge.disabled=false;$('cache-status').textContent='未能清除，請再試'}
  }
  const clock=$('room-clock'),deadline=$<HTMLTimeElement>('room-deadline'),presence=$('host-status')
  const edit=button('edit-deadline'),editor=$<HTMLFormElement>('deadline-editor')
  const day=$<HTMLSelectElement>('close-day'),time=$<HTMLInputElement>('close-time'),hint=$('deadline-hint')
  const save=button('save-deadline')
  function dates(today:number,selected:string){
    // Keep the chosen calendar date if the menu stays open past midnight.
    day.replaceChildren(new Option('今日',String(today)),new Option('聽日',String(today+dayMs)))
    day.value=selected
  }
  function draft(){
    hint.textContent='可以揀未來 24 小時內嘅時間。'
    // Keep seconds on a server-provided deadline until its minute actually changes.
    save.disabled=Number(day.value)===hkDay(room.closesAt)&&time.value===hkTime(room.closesAt)
  }
  function editing(open:boolean){
    editor.hidden=!open
    edit.setAttribute('aria-expanded',String(open))
    edit.textContent=open?'取消':'更改'
    if(!open)return
    dates(hkDay(room.now()),String(hkDay(room.closesAt)))
    time.value=hkTime(room.closesAt)
    draft()
    day.focus()
  }
  edit.onclick=()=>editing(editor.hidden)
  editor.oninput=draft
  editor.onsubmit=e=>{
    e.preventDefault()
    if(!room.canHost||room.solo||save.disabled)return
    const at=closingTime(Number(day.value),time.value,room.now())
    if(typeof at==='string'){hint.textContent=at;return}
    if(!room.setCloseAt(at)){hint.textContent='未能儲存，請再試。';return}
    editing(false)
    edit.focus()
  }
  function updateClock(){
    clock.hidden=room.solo||!room.closesAt
    if(clock.hidden)return
    const today=hkDay(room.now())
    $('new-year-deadline').hidden=!room.host||today!==midnight-dayMs
    deadline.dateTime=new Date(room.closesAt).toISOString()
    deadline.textContent=(hkDay(room.closesAt)>today?'聽日 ':'今日 ')+hkTime(room.closesAt)+' 關房'
    presence.hidden=room.host||!room.connected
    presence.textContent=room.hostOnline?'房主在線':'房主離線'
    edit.hidden=!room.host
    edit.disabled=!room.canHost
    if(!room.canHost)editing(false)
    if(!editor.hidden&&Number(day.options[0].value)!==today){
      dates(today,day.value)
      draft()
    }
  }
  room.onDeadline=()=>{if(panel.open)updateClock()}
  const tools=$('room-tools')
  tools.append(help)
  tools.insertAdjacentHTML('beforeend','<button id="leave-open">離開但唔關房</button><button id="leave-room"></button>')
  const leave=button('leave-room'),leaveOpen=button('leave-open')
  leaveOpen.onclick=()=>room.leaveOpen()
  leave.onclick=()=>{
    if(room.host){$('confirm-exit').hidden=false;button('cancel-exit').focus()}
    else room.leave()
  }
  $('cancel-exit').onclick=()=>{$('confirm-exit').hidden=true;leave.focus()}
  $('confirm-close').onclick=()=>{if(room.canHost&&!room.solo)room.leave()}
  function state(){
    $('my-role').textContent=room.solo?'單人':!room.connected?'連接中':room.host?'房主':'訪客'
    copy.disabled=!room.connected||!room.visit
    const code=room.connected&&room.host&&!room.solo?room.roomCode:undefined
    if(!code||invitation.hidden){
      showCode(false)
      note.textContent='請分開傳送連結同 32 位密碼。'
    }
    invitation.hidden=!code
    copy.hidden=room.solo
    updateClock()
    leaveOpen.hidden=room.solo||!room.host
    leave.hidden=room.solo
    leave.disabled=room.host&&!room.canHost
    leave.textContent=room.host?'即時關房':'離開房間'
    if(!room.canHost)$('confirm-exit').hidden=true
    $('viewpoint').querySelector('span')!.textContent=c.first?'第三身':'第一身'
    $('viewpoint').setAttribute('aria-label',c.first?'轉第三身':'轉第一身')
    $('aerial').querySelector('span')!.textContent=c.altitude?'返回地面':'鳥瞰'
    storage()
  }
  menu.onclick=()=>{
    if(panel.open||room.ended)return
    c.releaseKeys()
    $('confirm-exit').hidden=true
    editing(false)
    state()
    menu.setAttribute('aria-expanded','true')
    panel.showModal()
    panel.scrollTop=0
  }
  $('close-settings').onclick=shut
  panel.onclose=()=>{
    menu.setAttribute('aria-expanded','false')
    showCode(false)
    invitation.hidden=true
  }
  panel.onclick=e=>{
    const box=panel.getBoundingClientRect()
    if(e.target===panel&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))shut()
  }
  // Ensure a guest can't keep playing a local copy or hearing a running player
  // after the host closes a visit. Stale links never create a successor room.
  const ended=room.onEnded=message=>{
    c.releaseKeys()
    show.close()
    sound.close()
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d=>d.close())
    hud.hidden=true
    $('loading').hidden=true
    $('world').hidden=true
    const last=document.createElement('dialog')
    last.id='room-ended'
    last.setAttribute('aria-label','已離開房間')
    last.innerHTML='<h1></h1><p>可以關閉呢個分頁。</p>'
    last.querySelector('h1')!.textContent=message
    last.oncancel=e=>e.preventDefault()
    document.body.append(last)
    last.showModal()
    stop()
  }
  if(room.ended)ended(room.ended)
  let previous=''
  return ()=>{
    if(!panel.open)return
    const value=room.connected+' '+room.host+' '+room.others.size+' '+hkDay(room.now())
    if(value!==previous){state();previous=value}
  }
}
