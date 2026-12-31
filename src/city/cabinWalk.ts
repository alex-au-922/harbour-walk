import {ferryLengthUnit as L,ferryBeamUnit as B,deckFloor,ferryHeightUnit,ferrySeat,type FerryDeck} from './ferryDeck.ts'
import {liveSailing,sailingTime,berthSide,boardingOpen} from './ferryClock.ts'
import {bridgeLevel,terminalFrame,sideX} from './terminal.ts'
import {angular,type Person} from '../world.ts'
import type {P} from './atlas.ts'

export type Foot=NonNullable<Person['onDeck']>
type Frame=P&{yaw:number}
export const levelOf=(q:Foot):FerryDeck=>q[1]?'lower':'upper'
import {aboardFloor,gate,edge,nearGate} from './cabinFloor.ts'
export function startDeck(now:number,p:P,x:number,z:number){
  const sign=p.x<500?1:-1,f=terminalFrame(sign)
  const b=f.local(x,z)
  const side=b.x>10.35?'right':'left'
  b.x=sideX(sign,side,b.x)
  if(b.x>0||b.x<-.22||Math.abs(b.z)>.56)return
  const a=f.local(p.x,p.z)
  a.x=sideX(sign,side,a.x)
  if(a.x<-.01||a.x>.23||Math.abs(a.z)>.62)return
  const deck=Math.abs(p.y-bridgeLevel('upper'))<.15?0:1
  if(deck&&Math.abs(p.y-bridgeLevel('lower'))>.15)return
  const sail=liveSailing(now,side)
  if(!boardingOpen(now,sign,side))return
  return [sail,deck,gate-b.z,(side==='right'?-1:1)*(edge+b.x),0] as Foot
}
export function deckPose(b:Frame,q:Foot){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  return {x:b.x+c*q[2]+s*q[3],z:b.z-s*q[2]+c*q[3],y:b.y+ferryHeightUnit*deckFloor[levelOf(q)],a:angular(q[4]+b.yaw)}
}
// The double-ender reverses its axes as it berths. Preserve the physical
// spot and facing even across a hidden tab or a delayed network update.
export function alignDeck(q:Foot,now:number){
  const live=liveSailing(now,berthSide(q[0]))
  if(live===q[0])return false
  if(Math.sign(q[0])!==Math.sign(live)){
    q[2]=-q[2];q[3]=-q[3];q[4]=angular(q[4]+Math.PI)
    if(!aboardFloor(q[2],q[3],live))q[3]=Math.max(-3.5,Math.min(3.5,q[3]))
  }
  q[0]=live
  return true
}
// Smooth only passenger-local movement. World interpolation would cut
// corners through the water as the hull banks into a berth.
export function approachFoot(prev:Foot|undefined,target:Foot,dt:number){
  const [s,d,x,z,a]=target
  if(!prev||prev[0]!==s||prev[1]!==d)return {foot:[...target] as Foot,speed:0}
  const dx=x-prev[2],dz=z-prev[3],distance=Math.hypot(dx,dz)
  if(distance>1.15)return {foot:[...target] as Foot,speed:0}
  const t=1-Math.exp(-dt*12)
  const foot:Foot=[s,d,prev[2]+dx*t,prev[3]+dz*t,angular(prev[4]+angular(a-prev[4])*t)]
  if(!aboardFloor(foot[2],foot[3],s))return {foot:[...target] as Foot,speed:0}
  return {foot,speed:Math.min(3.35,distance*t/Math.max(.001,dt))}
}
export function besideSeat(sail:number,deck:FerryDeck,id:number):Foot{
  const p=ferrySeat(id,deck)
  return [sail,deck==='lower'?1:0,p.x*L,Math.sign(p.z)*.24,Math.sign(p.x)*Math.PI/2]
}
export function deckStep(q:Foot,dx:number,dz:number,now:number){
  const x=q[2]+dx,z=q[3]+dz
  const side=berthSide(q[0]),toward=side==='right'?-z:z
  if(toward>=edge&&nearGate(x,z)&&now<sailingTime(q[0])){
    return terminalFrame(q[0]).world(sideX(q[0],side,Math.max(.02,toward-edge)),bridgeLevel(levelOf(q)),gate-x)
  }
  if(aboardFloor(x,z,q[0])){q[2]=x;q[3]=z}
  else if(aboardFloor(x,q[3],q[0]))q[2]=x
  else if(aboardFloor(q[2],z,q[0]))q[3]=z
}
// Keep the eye inside the saloon, in front of the lockers and below its roof.
export function walkLens(q:Foot,heading:number){
  const dx=-Math.sin(heading),dz=Math.cos(heading)
  let t=.05
  for(;t<2.12;t+=.065){
    const x=Math.abs(q[2]+t*dx)/L,z=Math.abs(q[3]+t*dz)/B
    if(x>5.62||z>1.11||x<1.31&&z>.41||Math.abs(x-3.05)<.13&&z>.36)break
  }
  return Math.max(0,t-.08)
}
