import {mixSeed} from './visitorWander.ts'
import type {Visitor} from './crowdPlan.ts'

// In the narrow turnstiles and between rails the safe walking space
// can be narrower than a shoulder on either side of its centre line.
// Let everyone stop independently, leaving room to pass the next guest
// even if the two stop schedules are in complete opposition.
export const maxOffset=1.14
export function schedulePassages(people:Visitor[]){
  const groups=new Map<NonNullable<Visitor['path']>,Visitor[]>()
  for(const p of people)if(p.path?.loop){
    let group=groups.get(p.path)
    if(!group)groups.set(p.path,group=[])
    group.push(p)
  }
  for(const [path,group] of groups){
    group.sort((p,q)=>p.phase-q.phase)
    const n=group.length
    for(let i=0;i<n;i++){
      const p=group[i],before=group[(i+n-1)%n],after=group[(i+1)%n]
      const room=path.length*Math.min((p.phase-before.phase+1)%1,(after.phase-p.phase+1)%1)
      p.leeway=Math.min(maxOffset,Math.max(0,(room-1.84)*.5))
      p.pace*=path.length<120?.52:.64
    }
  }
}
const smooth=(t:number)=>{
  const u=Math.max(0,Math.min(1,t))
  return u*u*(3-2*u)
}
type Guest=Visitor&{seed?:number;denim:number}
const choice=(p:Guest,n:number)=>mixSeed(p.seed??Math.floor(p.phase*2147483647),n)/4294967296

// A fresh destination and pause per outing. The offset from the flow
// is zero at both ends of the time interval and bounded by p.leeway.
export function passage(p:Guest,t:number){
  const duration=15.3+9.5*p.denim
  const time=t+43.2*p.phase,n=Math.floor(time/duration),elapsed=time-n*duration
  const centre=duration*(.38+.24*choice(p,n))
  const reach=(p.leeway??.31)*(.81+.19*choice(p,n+371))
  if(!reach)return {metres:t*p.pace,yaw:0,weight:1}
  const half=reach/p.pace,arrive=centre-half,leave=centre+half
  const shift=elapsed<arrive?reach*smooth(elapsed/arrive):
    elapsed>leave?-reach*smooth((duration-elapsed)/(duration-leave)):(centre-elapsed)*p.pace
  const turn=smooth((elapsed-arrive)/half)*smooth((leave-elapsed)/half)
  return {
    metres:t*p.pace+shift,
    yaw:(choice(p,n+953)-.5)*1.72*turn,
    weight:smooth(Math.max(arrive-elapsed,elapsed-leave)/.54),
  }
}

// One-person aisles have no passing lane. Pick different points along
// the walk, occasionally continuing the same way after a pause. A new
// arrival can sample the correct outing without replaying earlier ones.
export function errand(p:Guest,t:number,length:number){
  const pace=.73*p.pace
  const period=.74*length/pace+4.1
  const seconds=t+p.phase*37.4,n=Math.floor(seconds/period),at=seconds-n*period
  const goal=(i:number)=>{
    const step=i*(.356+.071*p.denim)+p.phase
    return length*(.06+.78*(step-Math.floor(step))+.1*choice(p,i))
  }
  const from=goal(n),to=goal(n+1),next=goal(n+2)
  const duration=Math.abs(to-from)/(pace*(.85+.15*choice(p,n+431)))
  const turn=smooth((at-duration)/(period-duration))
  const facing=to<from?Math.PI:0,after=next<to?Math.PI:0
  return {
    along:from+(to-from)*Math.min(1,at/duration),
    yaw:facing+(after-facing)*turn,
    weight:smooth(Math.min(at,duration-at)/.54),
    metres:Math.min(1,at/duration)*Math.abs(to-from),
  }
}
