import { midnight, showLead, type activeShow } from '../world.ts'

type Display = ReturnType<typeof activeShow>
const fadeMs=2200
function ramp(x:number){
  return x<=0?0:x>=1?1:x*x*(3-2*x)
}

// Only the scenery borrows the New Year clock. Blend light levels, never
// interpolate through hours of sky positions, tide, physics or network time.
export function skyClock(){
  let start=0,end=0,from=0,to=0,since=0
  const state={ms:0,night:0}
  function blend(now:number){return from+(to-from)*ramp((now-since)/fadeMs)}
  function release(ms:number){
    from=blend(ms)
    since=ms
    to=start=0
  }
  return (now:number,display:Display,video?:string)=>{
    if(display&&display.start!==midnight){
      if(display.start!==start){
        const begin=display.start-showLead(video)
        // A hidden tab can miss the whole interval between two previews.
        if(start&&end<=begin)release(end)
        from=blend(begin)
        since=begin
        to=1
        start=display.start
        end=start+display.length
      }
      state.ms=midnight+(now-start)
    }else{
      if(start)release(Math.min(now,end))
      state.ms=now
    }
    state.night=blend(now)
    return state
  }
}
