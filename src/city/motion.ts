import {angular,clamp,type Person} from '../world.ts'

// Evaluate a walk at absolute room time. Returning from another district
// or a background tab never requires replaying the intervening steps.
export function walkAt(seconds:number,length:number,pace:number,phase:number){
  const duration=length/pace
  const dwell=1.93
  const leg=duration+dwell
  const t=(seconds+phase*2*leg)%(2*leg)
  const back=t>=leg
  const elapsed=back?t-leg:t
  const metres=Math.min(length,elapsed*pace)
  const turn=clamp((elapsed-duration)/dwell,0,1)
  return {
    along:back?length-metres:metres,
    yaw:Math.PI*((back?1:0)+turn*turn*(3-2*turn)),
    weight:clamp(Math.min(elapsed,duration-elapsed)*3.52,0,1),
    metres,
  }
}

// Keep a short history so interpolation tolerates frame jitter without
// inventing inputs during either the 65 ms or the 96 ms upload interval.
// Use local monotonic receipt time. Clock synchronisation can change wall time.
type Sample={p:Person;t:number}
export class PeerMotion {
  private history:Sample[]=[]
  private sampled=-Infinity
  private delay=78
  push(p:Person,t:number){
    const h=this.history
    const prev=h[h.length-1]
    if(prev){
      const elapsed=t-prev.t
      const q=prev.p
      const d=Math.hypot(q.x-p.x,q.z-p.z,(q.y??0)-(p.y??0))
      // Changes in transport, seat ownership and long jumps snap immediately.
      if(elapsed<=0||elapsed>250||q.seat!==p.seat||q.aboard!==p.aboard||
          q.sail!==p.sail||p.aboard||p.seat>=0||d>2.75)h.length=0
    }
    h.push({p,t})
    if(h.length>4)h.shift()
  }
  sample(out:Person,now:number,delay=78){
    const h=this.history
    const last=h[h.length-1]
    if(!last)return 0
    if(last.p.sail===undefined&&out.sail!==undefined)delete out.sail
    if(!last.p.walkIn)delete out.walkIn
    if(last.p.deck===undefined)delete out.deck
    if(last.p.cabin===undefined)delete out.cabin
    if(last.p.gesture===undefined)delete out.gesture
    if(last.p.hair===undefined)delete out.hair
    if(last.p.hairColor===undefined)delete out.hairColor
    if(last.p.style===undefined)delete out.style
    if(last.p.avatar===undefined)delete out.avatar
    Object.assign(out,last.p)
    // Crossing the six-player threshold must not rewind a walker. Blend
    // the delay change over a few frames while keeping sample time monotone.
    const dt=now-this.sampled
    this.delay=h.length>1&&dt>=0&&dt<250?clamp(delay,this.delay-dt*.25,this.delay+dt*.25):delay
    this.sampled=now
    const time=now-this.delay
    if(time>=last.t||h.length===1)return 0
    let i=h.length-1
    while(i>1&&h[i-1].t>time)i--
    const a=h[i-1],b=h[i]
    const f=clamp((time-a.t)/(b.t-a.t),0,1)
    const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z
    out.x=a.p.x+f*dx;out.z=a.p.z+f*dz
    out.y=(a.p.y??0)+f*((b.p.y??0)-(a.p.y??0))
    out.a=angular(a.p.a+f*angular(b.p.a-a.p.a))
    return f===0?0:Math.hypot(dx,dz)*1000/(b.t-a.t)
  }
}
