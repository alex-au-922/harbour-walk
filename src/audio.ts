const mixKey='harbour.sound'
const percentage=(value:number,fallback:number)=>Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):fallback

// Synthesised sea wash, steps and firework reports plus a local CC0 crowd recording.
export class Ambience {
  private ctx?: AudioContext
  private noise?: AudioBuffer
  private master?: GainNode
  private crowdBus?: GainNode
  private lastAmbient=55
  private lastVoice=55
  volume=55
  voiceVolume=55
  enabled=false
  onMixChange?: ()=>void
  constructor(){
    try{
      const saved=JSON.parse(window.localStorage.getItem(mixKey)??'null')
      if(!saved)return
      this.volume=percentage(saved.ambient,55)
      this.voiceVolume=percentage(saved.voice,55)
      this.lastAmbient=this.volume||percentage(saved.lastAmbient,55)||55
      this.lastVoice=this.voiceVolume||percentage(saved.lastVoice,55)||55
    }catch{/* Storage can be unavailable in a private browsing context. */}
  }
  private nextBoom = 0
  private voices?: [GainNode, GainNode]
  private density = 0
  private gesture?: AbortController
  onChange?: (on:boolean)=>void
  // On iOS the first resume must be issued in the input gesture, before
  // loading the scene. A nickname confirmation is already such a gesture.
  enableOnVisit(confirmed:boolean) {
    if (this.ctx?.state==='running' || this.gesture || (!this.volume&&!this.voiceVolume)) return
    const controller = this.gesture = new AbortController()
    const begin = (event?: Event) => {
      if (event?.target instanceof Element && event.target.closest('#sound,#ambient-volume,#voice-volume,#voice-mute')) return
      if(this.volume||this.voiceVolume)void this.play().catch(()=>{})
    }
    for(const type of ['pointerup','keydown','click']){
      window.addEventListener(type,begin,{signal:controller.signal,capture:true})
    }
    if (confirmed) begin()
  }
  private stopListening(){
    this.gesture?.abort()
    this.gesture=undefined
  }
  // Two detuned, offset loops share the same decoded, non-musical field
  // recording. The distant bed only enters when several groups are near.
  private async attachCrowd(c:AudioContext, bus:GainNode) {
    const response=await fetch(new URL('./city/quay-talk.mp3',import.meta.url))
    if (!response.ok) return
    const buffer=await c.decodeAudioData(await response.arrayBuffer())
    if(c.state==='closed'||this.ctx!==c)return
    const layer=(rate:number, offset:number, hz:number, pan:number)=>{
      const voice=c.createBufferSource(),tone=c.createBiquadFilter(),level=c.createGain()
      voice.buffer=buffer
      voice.loop=true
      voice.playbackRate.value=rate
      tone.type='lowpass'
      tone.frequency.value=hz
      tone.Q.value=-3
      level.gain.value=0
      voice.connect(tone).connect(level)
      if(c.createStereoPanner){
        const stereo=c.createStereoPanner()
        stereo.pan.value=pan
        level.connect(stereo).connect(bus)
      }else level.connect(bus)
      voice.start(0,offset)
      return level
    }
    this.voices=[layer(1,0,2850,-.13),layer(.937,9.48,1740,.22)]
    this.crowd(this.density)
  }
  crowd(level:number) {
    const d=this.density=Number.isFinite(level)?Math.max(0,Math.min(1,level)):0
    if(!this.ctx||!this.voices)return
    const target=[.74*d,.58*Math.max(0,(d-.3)/.7)**1.45]
    for(const [i,node] of this.voices.entries()){
      const a=node.gain
      a.setTargetAtTime(target[i],this.ctx.currentTime,target[i]>a.value?.28:.55)
    }
  }
  private refresh(){
    this.enabled=this.volume>0&&this.ctx?.state==='running'
    this.onChange?.(this.enabled)
    this.onMixChange?.()
  }
  private async applyMix(){
    if(this.volume)this.lastAmbient=this.volume
    if(this.voiceVolume)this.lastVoice=this.voiceVolume
    try{
      window.localStorage.setItem(mixKey,JSON.stringify({
        ambient:this.volume,voice:this.voiceVolume,lastAmbient:this.lastAmbient,lastVoice:this.lastVoice
      }))
    }catch{/* Keep the live mix even when storage is unavailable. */}
    const c=this.ctx
    if(c&&c.state!=='closed'){
      this.master?.gain.setTargetAtTime(this.volume/100,c.currentTime,.018)
      this.crowdBus?.gain.setTargetAtTime(this.voiceVolume/100,c.currentTime,.018)
    }
    this.refresh()
    if(this.volume||this.voiceVolume){
      if(c?.state!=='running')await this.play()
    }else{
      this.stopListening()
      if(c&&c.state!=='closed'){
        await c.suspend()
        // A fast drag can cross zero and restore a channel before
        // suspend() settles. Honour the latest input in that case.
        if((this.volume||this.voiceVolume)&&c.state==='suspended')await this.play()
      }
    }
  }
  setVolume(value:number){
    this.volume=percentage(value,this.volume)
    return this.applyMix()
  }
  setVoiceVolume(value:number){
    this.voiceVolume=percentage(value,this.voiceVolume)
    return this.applyMix()
  }
  toggleVoice(){
    return this.setVoiceVolume(this.voiceVolume?0:this.lastVoice)
  }
  async toggle(){
    await this.setVolume(this.enabled?0:this.lastAmbient)
    return this.enabled
  }
  close(){
    this.stopListening()
    this.onChange=undefined
    this.onMixChange=undefined
    this.enabled=false
    if(this.ctx && this.ctx.state!=='closed')void this.ctx.close()
  }
  private async play(){
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      const noise = (this.noise = c.createBuffer(1, 4 * c.sampleRate, c.sampleRate))
      const samples = noise.getChannelData(0)
      for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
      this.master = c.createGain()
      this.master.gain.value = this.volume/100
      const compressor = c.createDynamicsCompressor()
      this.master.connect(compressor).connect(c.destination)
      // Footfall controls the two recording layers before this bus.
      // Environment gain and the user's crowd level never multiply.
      this.crowdBus = c.createGain()
      this.crowdBus.gain.value = this.voiceVolume/100
      this.crowdBus.connect(compressor)
      void this.attachCrowd(c,this.crowdBus).catch(()=>{})
      for (const [cutoff, level, rate] of [
        [421, 0.153, 0.145],
        [1700, 0.036, 0.227],
      ]) {
        const wave = c.createBufferSource()
        wave.buffer = noise
        wave.loop = true
        const filter = c.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = cutoff
        const volume = c.createGain()
        volume.gain.value = level
        const lfo = c.createOscillator()
        lfo.frequency.value = rate
        const variation = c.createGain()
        variation.gain.value = level * 0.4
        lfo.connect(variation).connect(volume.gain)
        wave.connect(filter).connect(volume).connect(this.master)
        lfo.start()
        wave.start(0, rate * 7)
      }
    }
    if(this.ctx.state!=='running')await this.ctx.resume()
    if(this.ctx.state==='running')this.stopListening()
    this.refresh()
  }
  private puff(cutoff: number, vol: number, length: number, delay: number) {
    if (!this.enabled || !this.ctx || document.hidden) return
    const c = this.ctx,
      now = c.currentTime + delay
    const source = c.createBufferSource()
    source.buffer = this.noise!
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    const gain = c.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length)
    source.connect(filter).connect(gain).connect(this.master!)
    source.start(now, Math.random())
    source.stop(now + length)
  }
  step() {
    this.puff(700, 0.14, 0.143, 0)
  }
  horn(distance:number){
    const ctx=this.ctx
    if(!ctx||ctx.state!=='running'||!this.enabled||!this.master||distance>=275)return
    const start=ctx.currentTime
    const pressure=ctx.createGain()
    const peak=.19*(1-distance/275)**2
    pressure.gain.setValueAtTime(0,start)
    pressure.gain.linearRampToValueAtTime(peak,start+.105)
    pressure.gain.linearRampToValueAtTime(.86*peak,start+1.22)
    pressure.gain.exponentialRampToValueAtTime(.0001,start+1.76)
    pressure.connect(this.master)
    // One marine air horn blast, slightly uneven pressure as the valve opens.
    for(const [hz,strength] of [[158,1],[160.6,.31],[316,.53],[474,.25],[634,.1],[947,.046]]){
      const voice=ctx.createOscillator(),gain=ctx.createGain()
      gain.gain.value=strength
      voice.frequency.setValueAtTime(hz*.971,start)
      voice.frequency.linearRampToValueAtTime(hz,start+.11)
      voice.frequency.linearRampToValueAtTime(hz*.986,start+1.54)
      voice.connect(gain).connect(pressure)
      voice.start(start)
      voice.stop(start+1.79)
    }
  }
  boom(scale: number) {
    if (!this.ctx || this.nextBoom > this.ctx.currentTime) return
    this.nextBoom = this.ctx.currentTime + 0.115
    this.puff(206, 2 * scale, 1.49, 0)
    this.puff(2560, 0.29 * scale, 0.243, 0)
    this.puff(153, 0.88 * scale, 1.82, 0.16)
    for (let i = 0; i < 9; i++) this.puff(2670, 0.062, 0.136, 0.38 + Math.random() * 0.82)
  }
}
