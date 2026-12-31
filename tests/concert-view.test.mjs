import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {activeShow, midnight} from '../src/world.ts'

// Run the real show panel, room clock, HUD and optional signal path. No media,
// network, external runtime, or WebRTC connection is required to watch a show.
const stub=source=>({url:'data:text/javascript,'+encodeURIComponent(source),shortCircuit:true})
const hook=registerHooks({resolve(id,ctx,next){
  if(id.endsWith('.css'))return stub('')
  if(id==='./connection')return stub('export const local=false')
  if(id==='./showPlayer')return stub('export function videoTrial(){return {active:false,close(){},start(){throw Error("no trial consent")}}} export function showPlayer(){return {tick(){}, close(){}, setVolume(){}, schedule(){}, open(){throw Error("no playback consent")}}}')
  return next(id.startsWith('.')&&!/\.[a-z]+$/.test(id)?id+'.ts':id,ctx)
}})
const {panels}=await import('../src/ui.ts')
const {concert}=await import('../src/city/concert.ts')
hook.deregister()

function mount(t,{city=true,host=true}={}){
  const elements=new Map(),signals=[]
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
    document:{querySelectorAll:()=>[],getElementById:element},matchMedia:()=>({matches:false}),
    RTCPeerConnection:class{constructor(){assert.fail('connection without consent')}},
  })){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key]})
  }
  let now=midnight-3600_000
  const room={city,canHost:host,connected:true,others:new Map(),me:{id:host?0:1},
    now:()=>now,signal:m=>signals.push(m),preview:0,presenter:0,previewLength:60000,
    beginShow(length){
      room.preview=now+5000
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
  return {element,room,signals,markup,tick}
}

test('the show is a passive status, with optional direct sync collapsed and off',t=>{
  const {element,room,signals,markup,tick}=mount(t)
  assert.match(markup,/<span id="event" role="status"/)
  assert.doesNotMatch(markup,/id="(?:watch|go-lookout|sea-view|face-show|opening-view)"/)
  assert.equal(element('event').onclick,undefined)
  assert.match(markup,/<details id="p2p-box">\s*<summary>進階設定/)
  assert.doesNotMatch(markup,/本機音檔|type="file"/)
  assert.match(markup,/試播/)
  assert.match(markup,/留俾1月1號/)
  assert.equal(element('trial-video').disabled,true)
  assert.match(markup,/STUN/)
  assert.match(markup,/IP 位址/)
  assert.doesNotMatch(markup,/<input [^>]*id="use-rtc"[^>]*checked/)
  element('startShow').onclick()
  assert.ok(room.preview)
  tick(room.preview-5000)
  assert.match(element('event').textContent,/倒數/)
  tick(room.preview)
  tick(room.preview+23000)
  assert.equal(element('event').hidden,false)
  assert.deepEqual(signals,[])
  const direct=element('use-rtc')
  direct.checked=true;direct.onchange()
  direct.checked=false;direct.onchange()
  assert.deepEqual(signals.map(m=>m.enabled),[true,false])
  tick(room.preview+room.previewLength)
  assert.equal(element('event').hidden,true)
})

for(const variant of ['guest','owner','classic'])test('scheduled countdown never steers the '+variant+' view',t=>{
  const {element,room,signals,tick}=mount(t,{city:variant!=='classic',host:variant!=='guest'})
  if(variant==='classic')element('startShow').onclick()
  room.newYearVideo='test_A-B123'
  for(const delta of [-10000,-1,0,100,10000,899999,900000])tick(midnight+delta)
  assert.equal(element('event').hidden,true)
  assert.deepEqual(signals,[])
})
