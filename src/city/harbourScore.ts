import {activeShow,liveLength,midnight,videoId} from '../world.ts'
import type {Room} from '../connection.ts'

type Clock=Pick<Room,'now'|'solo'|'connected'|'ended'|'preview'|'previewLength'|'video'|'newYearVideo'>
type Delivery={data?:Uint8Array<ArrayBuffer>;n:number;timer:number}
type Voice={node:AudioBufferSourceNode;gain:GainNode;epoch:number;start:number;end:number}
const maxSize=4*1024*1024
const validSize=(n:number)=>Number.isInteger(n)&&n>0&&n<=maxSize

// A streaming response need not declare its length. Stop reading at the same
// bound used on the socket, and never try to decode a truncated response.
async function readLocal(response:Response){
  const length=response.headers.get('Content-Length')
  const expected=length===null?undefined:Number(length)
  if(response.status!==200||!response.body||expected!==undefined&&!validSize(expected)){
    await response.body?.cancel()
    return
  }
  const reader=response.body.getReader(),bytes=new Uint8Array(expected??maxSize)
  let size=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    if(value.length>bytes.length-size){await reader.cancel();return}
    bytes.set(value,size)
    size+=value.length
  }
  if(size&&(expected===undefined||size===expected))
    return size===bytes.length?bytes.buffer:bytes.buffer.slice(0,size)
}

// The two-minute instrumental is the same file for every room. Its transport
// carries no user-supplied URLs or audio. The room clock alone cues playback.
export class HarbourScore {
  private ctx?:AudioContext
  private master?:GainNode
  private music?:AudioBuffer
  private voice?:Voice
  private level=.55
  private ready=false
  private hidden=false
  private readonly events=new AbortController()
  private transfer?:Delivery
  private request?:AbortController
  private pending?:ArrayBuffer
  private decoding=false
  private retryAt=0
  private fromSocket=false
  private generation=0
  constructor(private room:Clock){
    // The ambience context can be suspended by the two environmental sliders.
    // Unlock this independent bus in the same nickname confirmation gesture.
    const signal=this.events.signal
    const unlock=()=>{
      if(this.hidden||document.hidden||signal.aborted)return
      try{
        if(!this.ctx){
          const c=this.ctx=new AudioContext()
          this.master=c.createGain()
          this.master.gain.value=this.level
          this.master.connect(c.destination)
          c.onstatechange=()=>this.tick()
        }
        if(this.ctx.state!=='running')void this.ctx.resume().then(()=>this.tick()).catch(()=>{})
        else this.tick()
      }catch{/* Retry on the next user gesture if audio is unavailable now. */}
    }
    for(const type of ['pointerup','keydown','click','touchend'])
      window.addEventListener(type,unlock,{capture:true,signal})
    document.addEventListener('visibilitychange',()=>document.hidden?this.stop():unlock(),{signal})
    window.addEventListener('pagehide',()=>{this.hidden=true;this.stop()},{signal})
    window.addEventListener('pageshow',()=>{this.hidden=false;unlock()},{signal})
    unlock()
  }
  admit(send?:()=>void){
    if(this.ready||this.events.signal.aborted)return
    this.ready=true
    if(this.music||this.pending){this.tick();return}
    if(!send){void this.local();return}
    this.transfer={n:0,timer:window.setTimeout(()=>void this.local(),12000)}
    send()
  }
  private resetTransfer(){
    if(this.transfer)clearTimeout(this.transfer.timer)
    this.transfer=undefined
  }
  header(size:number){
    const t=this.transfer
    if(!t)return
    if(t.data||!validSize(size)){void this.local();return}
    t.data=new Uint8Array(size)
  }
  fragment(bytes:ArrayBuffer){
    const t=this.transfer
    if(!t)return
    if(!t.data||!bytes.byteLength||bytes.byteLength>131072||bytes.byteLength>t.data.length-t.n){
      void this.local();return
    }
    t.data.set(new Uint8Array(bytes),t.n)
    t.n+=bytes.byteLength
    if(t.n===t.data.length){
      this.resetTransfer()
      this.receive(t.data.buffer,true)
    }
  }
  private async local(){
    this.resetTransfer()
    if(!this.ready||this.request)return
    const request=this.request=new AbortController()
    const timer=window.setTimeout(()=>request.abort(),20000)
    try{
      const response=await fetch('/harbour-lights.mp3',{signal:request.signal,mode:'same-origin',redirect:'error'})
      const bytes=await readLocal(response)
      if(!request.signal.aborted&&bytes)this.receive(bytes,false)
    }catch{/* The show, chat and room movement continue without sound. */}
    finally{
      clearTimeout(timer)
      if(this.request===request){
        this.request=undefined
        this.retryAt=this.room.now()+15000
      }
    }
  }
  private receive(bytes:ArrayBuffer,socket:boolean){
    this.pending=bytes
    this.fromSocket=socket
    this.tick()
  }
  private async decode(c:AudioContext,bytes:ArrayBuffer){
    const generation=this.generation
    this.pending=undefined
    this.decoding=true
    try{
      const music=await c.decodeAudioData(bytes)
      if(generation!==this.generation)return
      if(!(music.duration>0))throw Error('Empty score')
      this.music=music
    }catch{
      if(generation!==this.generation)return
      if(this.fromSocket)void this.local()
      else this.retryAt=this.room.now()+15000
    }finally{
      if(generation===this.generation){this.decoding=false;this.tick()}
    }
  }
  setVolume(value:number){
    if(!Number.isFinite(value))return
    this.level=Math.min(100,Math.max(0,value))/100
    if(this.master&&this.ctx){
      const a=this.master.gain,t=this.ctx.currentTime
      a.cancelScheduledValues(t)
      if(this.level)a.setTargetAtTime(this.level,t,.018)
      else a.setValueAtTime(0,t)
    }
  }
  tick(now=this.room.now(),display=activeShow(now,this.room.preview,this.room.previewLength,this.room.newYearVideo)){
    const c=this.ctx
    if(!this.ready||this.room.ended||(!this.room.solo&&!this.room.connected)||!c||
      c.state!=='running'||this.hidden||document.hidden)return this.stop()
    // The no-video countdown is not an active visual show until midnight.
    // Schedule the audio clock in advance, independently of frame delivery.
    const year=display?.start===midnight||(!display&&now>=midnight-10000&&now<midnight)
    if(!display&&!year||videoId(year?this.room.newYearVideo:this.room.video))return this.stop()
    if(!this.music){
      // Keep only the compressed file between admission and the first show.
      if(this.pending)void this.decode(c,this.pending)
      else if(!this.decoding&&!this.transfer&&!this.request&&now>=this.retryAt)void this.local()
      return
    }
    const epoch=display?.start??midnight
    const t=c.currentTime,start=t+(epoch-now)*.001
    const end=start+(display?.length??liveLength)*.001
    if(end<=t)return this.stop()
    if(this.voice&&this.voice.epoch===epoch&&Math.abs(this.voice.start-start)<.12&&Math.abs(this.voice.end-end)<.12)return
    this.stop()
    const node=c.createBufferSource(),gain=c.createGain()
    node.buffer=this.music
    node.loop=true
    node.loopEnd=Math.min(120,this.music.duration)
    node.connect(gain).connect(this.master!)
    const at=Math.max(t,start),rise=at+Math.min(.16,(end-at)*.25)
    const level=.68*Math.min(1,(end-rise)/2)
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(level,rise)
    gain.gain.setValueAtTime(level,Math.max(rise,end-2))
    gain.gain.linearRampToValueAtTime(0,end)
    this.voice={node,gain,epoch,start,end}
    node.onended=()=>{
      if(this.voice?.node===node)this.voice=undefined
      node.disconnect();gain.disconnect()
    }
    node.start(at,(at-start)%node.loopEnd)
    node.stop(end)
  }
  private stop(){
    const current=this.voice
    if(!current)return
    this.voice=undefined
    current.node.stop()
    current.node.disconnect()
    current.gain.disconnect()
  }
  disconnect(){
    this.ready=false
    this.generation++
    this.decoding=false
    this.resetTransfer()
    this.request?.abort()
    this.request=undefined
    this.stop()
  }
  close(){
    this.disconnect()
    this.events.abort()
    this.pending=this.music=undefined
    if(this.ctx){
      this.ctx.onstatechange=null
      if(this.ctx.state!=='closed')void this.ctx.close().catch(()=>{})
    }
  }
}
