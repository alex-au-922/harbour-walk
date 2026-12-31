import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {activeShow, liveLength, midnight, showLead} from '../src/world.ts'
import {chooseNickname} from '../src/nickname.ts'

// Exercise the real show panel and clock with a local recording stand-in.
// No external player, media request or room connection is created here.
const stub=source=>({url:'data:text/javascript,'+encodeURIComponent(source),shortCircuit:true})
const hook=registerHooks({resolve(id,ctx,next){
  if(id.endsWith('.css'))return stub('')
  if(id==='./connection')return stub('export const local=false')
  if(id==='./showPlayer')return stub(`
    export function videoTrial(){
      const media=document.media
      return {active:false,close(){},start(id){media.trials.push(id)},setVolume(v){media.trialVolume=v}}
    }
    export function showPlayer(){
      const media=document.media
      return {
        tick(){},close(){media.live=undefined},setVolume(v){media.volume=v},
        open({video},start,length){
          media.live={video,start,length}
          media.cues.push(media.live)
        }
      }
    }
  `)
  return next(id.startsWith('.')&&!/\.[a-z]+$/.test(id)?id+'.ts':id,ctx)
}})
const {panels}=await import('../src/ui.ts')
const {concert}=await import('../src/city/concert.ts')
hook.deregister()

function mount(t,{city=true,host=true}={}){
  const elements=new Map(),media={trials:[],cues:[]}
  let markup=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const element=id=>{
    if(!elements.has(id))elements.set(id,{
      textContent:'',checked:false,value:id==='show-min'?'15':id==='show-sec'?'00':'',
      close(){},showModal(){},setAttribute(){},addEventListener(){},querySelector:element,querySelectorAll:()=>[],
      insertAdjacentHTML(_,template){markup+=template},
    })
    return elements.get(id)
  }
  for(const [key,value] of Object.entries({
    document:{querySelectorAll:()=>[],getElementById:element,media},matchMedia:()=>({matches:false}),
    window:{setTimeout(){return 0}},
  })){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key]})
  }
  let now=midnight-3600_000
  const room={city,canHost:host,connected:true,others:new Map(),me:{id:host?0:1},
    now:()=>now,preview:0,presenter:0,previewLength:60000,
    setNewYearTrack(video){
      assert.ok(host)
      room.newYearVideo=video??undefined
      return true
    },
    beginShow(length,video){
      assert.ok(host)
      room.video=video
      room.preview=now+showLead(video)
      room.previewLength=length
      return true
    },
    action(name){assert.equal(name,'show');this.beginShow(60000)},
  }
  const forbid=()=>assert.fail('show moved the camera or the player')
  const controls={room,sound:{enabled:false},releaseKeys(){},watch:forbid,seaView:forbid,home:forbid}
  const hud=panels(room,controls,()=>{})
  const panel=city?concert(controls):null
  t.after(()=>panel?.close())
  const tick=at=>{
    now=at
    const display=hud(now)
    assert.deepEqual(display,activeShow(now,room.preview,room.previewLength,room.newYearVideo))
    panel?.tick(now,display)
  }
  tick(now)
  return {element,room,media,markup,tick,panel}
}

const video='test_A-B123',other='Second-ABC1'

function checkNotice(markup){
  for(const href of ['https://www.youtube.com/t/terms','https://policies.google.com/privacy?hl=zh-HK']){
    assert.ok(markup.includes('href="'+href+'" target="_blank" rel="noopener noreferrer"'))
  }
  assert.match(markup,/<details class="game-privacy">\s*<summary>本遊戲私隱說明<\/summary>/)
  for(const token of ['關房','清除','Cloudflare','Cookie','影片 ID','YouTube API','聯絡房主'])assert.ok(markup.includes(token))
  assert.doesNotMatch(markup,/<(?:iframe|script|link)\b[^>]*(?:youtube|google)\./i)
}

for(const host of [true,false])test('the '+(host?'host':'guest')+' sees terms before entering and can review privacy during the show',async t=>{
  const {markup,media,element}=mount(t,{host})
  const before=Object.getOwnPropertyDescriptor(globalThis,'location')
  Object.defineProperty(globalThis,'location',{configurable:true,value:{search:host?'':'?join=test'}})
  t.after(()=>before?Object.defineProperty(globalThis,'location',before):delete globalThis.location)
  const dialog={setAttribute(){},showModal(){},close(){},remove(){},
    querySelector:id=>!host||id!=='#room-code'?element(id):null}
  document.body={append(){}}
  document.createElement=()=>dialog
  element('input').focus=()=>{}
  element('small').classList={toggle(){}}
  const join=chooseNickname()
  const entry=dialog.innerHTML
  checkNotice(entry)
  assert.match(entry,/撳「入房」即表示你同意[^<]*<a href="https:\/\/www\.youtube\.com\//)
  assert.ok(entry.indexOf('id="join-terms"')<entry.indexOf('type="submit"'))
  assert.equal(entry.includes('id="room-code"'),!host)
  assert.doesNotMatch(entry,/type="checkbox"/)
  element('input').value='海風'
  if(!host)element('#room-code').value='Aa1b'.repeat(8)
  element('form').onsubmit({preventDefault(){}})
  await join
  checkNotice(markup)
  assert.ok(markup.indexOf('class="game-privacy"')>markup.indexOf('id="stop-show"'))
  assert.deepEqual(media.trials,[])
  assert.deepEqual(media.cues,[])
})
test('the host has the only track controls and an empty URL leaves playback to the original score',t=>{
  const {element,room,media,markup,tick}=mount(t)
  assert.match(markup,/<span id="event" role="status"/)
  assert.doesNotMatch(markup,/id="(?:watch|go-lookout|sea-view|face-show|opening-view|join-video|follow-year|music-invite|use-rtc|p2p-box)"/)
  assert.equal(element('event').onclick,undefined)
  assert.doesNotMatch(markup,/本機音檔|type="file"|同朋友直接同步/)
  assert.match(markup,/留空用原創配樂/)
  assert.match(markup,/預設配樂/)
  assert.match(markup,/試播/)
  assert.match(markup,/留俾1月1號/)
  assert.equal(element('trial-video').disabled,true)
  element('startShow').onclick()
  assert.ok(room.preview)
  tick(room.preview-5000)
  assert.match(element('event').textContent,/倒數/)
  assert.match(element('show-track').textContent,/原創純音樂/)
  tick(room.preview)
  tick(room.preview+23000)
  assert.equal(element('event').hidden,false)
  tick(room.preview+room.previewLength)
  assert.equal(element('event').hidden,true)
  tick(midnight)
  assert.deepEqual(media.cues,[])
})

test('a host trial stays local and the manual room cue uses just the validated ID',t=>{
  const {element,room,media,tick,panel}=mount(t)
  const url=element('show-url')
  url.value='https://youtu.be/'+video+'?si=private&t=90'
  url.oninput()
  assert.equal(element('video-help').hidden,false)
  assert.deepEqual(media.trials,[])
  panel.setVolume(27)
  assert.equal(media.volume,27)
  assert.equal(media.trialVolume,27)
  element('trial-video').onclick()
  assert.deepEqual(media.trials,[video])
  assert.equal(room.video,undefined)
  const now=room.now()
  element('startShow').onclick()
  assert.equal(room.preview,now+10000)
  assert.equal(room.video,video)
  tick(now)
  tick(now+1000)
  tick(room.preview)
  assert.deepEqual(media.cues,[{video,start:room.preview,length:900000}])
  assert.equal(element('stop-show').hidden,false)
  panel.setVolume(0)
  assert.equal(media.volume,0)
  assert.equal(room.video,video)
})

for(const offset of [-10000,28200])test('a guest automatically follows the room cue at '+offset+' ms, including reconnect',t=>{
  const {element,room,media,tick}=mount(t,{host:false})
  assert.equal(element('show-setup').hidden,true)
  element('show-url').value='https://youtu.be/'+video
  for(const id of ['trial-video','reserve-year','remove-year','startShow'])element(id).onclick()
  assert.deepEqual(media.trials,[])
  assert.equal(room.preview,0)
  const start=room.now()+10000
  Object.assign(room,{preview:start,previewLength:60000,video})
  tick(start+offset)
  assert.deepEqual(media.cues,[{video,start,length:60000}])
  assert.equal(element('stop-show').hidden,true)
  room.connected=false
  room.onShowEvent({type:'reset'})
  tick(start+offset+500)
  assert.equal(media.live,undefined)
  room.connected=true
  tick(start+offset+1000)
  assert.deepEqual(media.cues,[{video,start,length:60000},{video,start,length:60000}])
  room.video=other
  tick(start+offset+1200)
  assert.deepEqual(media.live,{video:other,start,length:60000})
  room.video='https://example.invalid'
  tick(start+offset+1250)
  assert.equal(media.live,undefined)
  assert.equal(media.cues.length,3)
  tick(start+60000)
  assert.equal(element('event').hidden,true)
})

test('only the latest reserved video cues ten seconds before midnight, even with a stale manual video',t=>{
  const {element,room,media,tick}=mount(t,{host:false})
  room.newYearVideo=video
  tick(midnight-60000)
  assert.match(element('reserved-id').textContent,/test_A-B123/)
  assert.equal(element('remove-year').hidden,true)
  room.newYearVideo=other
  room.video=video
  tick(midnight-10001)
  assert.deepEqual(media.cues,[])
  for(const d of [-10000,-1,0,1000,899999])tick(midnight+d)
  assert.deepEqual(media.cues,[{video:other,start:midnight,length:liveLength}])
  tick(midnight+liveLength)
  assert.equal(media.live,undefined)
})

test('the host can undo a reservation and errors release the pending start',t=>{
  const {element,room,media,tick}=mount(t)
  element('show-url').value='https://youtu.be/'+video
  element('reserve-year').onclick()
  tick(midnight-60000)
  assert.equal(room.newYearVideo,video)
  assert.equal(element('remove-year').hidden,false)
  element('remove-year').onclick()
  assert.equal(room.newYearVideo,undefined)
  room.beginShow=()=>true
  tick(midnight-50000)
  room.onShowEvent({type:'show-error',reason:'reservation'})
  assert.match(element('toast').textContent,/未能更改/)
  tick(midnight+liveLength)
  element('startShow').onclick()
  assert.equal(element('startShow').disabled,true)
  room.onShowEvent({type:'show-error',reason:'storage'})
  assert.equal(element('startShow').disabled,false)
  assert.match(element('toast').textContent,/儲存/)
  assert.deepEqual(media.cues,[])
})

for(const variant of ['guest','owner','classic'])test('scheduled countdown never steers the '+variant+' view',t=>{
  const {element,room,media,tick}=mount(t,{city:variant!=='classic',host:variant!=='guest'})
  if(variant==='classic')element('startShow').onclick()
  room.newYearVideo=video
  for(const delta of [-10000,-1,0,100,10000,899999,900000])tick(midnight+delta)
  assert.equal(element('event').hidden,true)
  assert.equal(media.cues.length,variant==='classic'?0:1)
})
