// Absolute station numbers keep cabin choices unambiguous across revolutions.
// Physics is keyed to room time. The lighting/show clock can rewind independently.
export const wheel={x:816.95,z:-912.964,yaw:-1.23877}
export const wheelDeck=6.52, wheelFloor=6.56, wheelAxle=39.008, wheelRadius=29.60
export const wheelCount=42, stopMs=8000, revolutionMs=wheelCount*stopMs
export const wheelSeats=[
  {x:-.795,z:-.47},{x:.795,z:-.47},{x:-.795,z:.47},{x:.795,z:.47}
] as const
// Standing riders send aisle coordinates relative to the upright car.
// Seated rides keep the original two-number format across reconnects.
// A final 1 means the rider crossed the sill under their own controls.
// Older five-element feet still use the shared stop's entry animation.
export type WheelFoot=[stop:number,standing:-1,x:number,z:number,facing:number,walked?:1]
export type WheelRide=[stop:number,seat:number]|WheelFoot
export const aisleX=.256,aisleZ=.71,sillZ=1.2
export function inAisle(q:WheelRide):q is WheelFoot{return q.length===5||q.length===6}
// At red, a rider who already stepped across the sill has time to clear
// the two sliding leaves before they move. Use the same local position for
// the rider, other clients and the worker, even after a late reconnect.
// An unboarded player has no WheelFoot and never participates in this step.
const closeAt=2450,clearMs=280,insideZ=.82
export function wheelFootZ(q:WheelFoot,now:number){
  if(q[3]<=insideZ)return q[3]
  const t=ease((now-q[0]*stopMs-closeAt)/clearMs)
  return Math.min(q[3],sillZ-(sillZ-insideZ)*t)
}
export function wheelSpot(q:WheelRide,now=0){
  return inAisle(q)?{x:q[2],z:wheelFootZ(q,now)}:wheelSeats[q[1]]
}
export function nearWheelSeat(q:WheelFoot,i:number){
  const seat=wheelSeats[i]
  return !!seat&&Math.abs(q[3]-seat.z)<=.66&&Math.abs(q[2]-seat.x)<1.08
}
export function sameCar(a:WheelRide|undefined,b:WheelRide|undefined){
  return a!==undefined&&b!==undefined&&a[0]===b[0]
}
export function wheelConflict(q:WheelRide,others:Iterable<{wheel?:WheelRide}>,now:number){
  let riders=0
  for(const {wheel:p} of others){
    if(!validRide(p,now)||(p[0]-q[0])%wheelCount!==0)continue
    if(++riders>=wheelSeats.length)return true
    if(inAisle(q)){
      // Reserve enough space at the final door line as well. For two feet
      // clipped to the same limit this is their minimum distance at any time.
      if(inAisle(p)&&Math.hypot(q[2]-p[2],Math.min(q[3],insideZ)-Math.min(p[3],insideZ))<.465)return true
    }else if(p[1]===q[1])return true
  }
  return false
}
export function wheelTransition(from:WheelRide,to:WheelRide){
  if(!sameCar(from,to))return false
  if(inAisle(from))return inAisle(to)||nearWheelSeat(from,to[1])
  return inAisle(to)?nearWheelSeat(to,from[1]):from[1]===to[1]
}
const cos=Math.cos(wheel.yaw),sin=Math.sin(wheel.yaw),step=Math.PI*2/wheelCount
const ease=(n:number)=>{
  const t=Math.max(0,Math.min(n,1))
  return t*t*(3-2*t)
}
export function wheelPoint(x:number,z:number){
  return {x:wheel.x+cos*x+sin*z,z:wheel.z-sin*x+cos*z}
}
export function wheelLocal(x:number,z:number){
  const u=x-wheel.x,v=z-wheel.z
  return {x:u*cos-v*sin,z:u*sin+v*cos}
}
export function wheelTime(ms:number){
  const stop=Math.floor(ms/stopMs),elapsed=ms-stop*stopMs
  // Ease at rest with the brake set. The door is fully closed before rotation.
  const door=ease(elapsed/550)*ease((3000-elapsed)/(3000-closeAt-clearMs))
  const angle=(stop%wheelCount+ease((elapsed-3000)/(stopMs-3000)))*step
  const car=(wheelCount-stop%wheelCount)%wheelCount
  return {stop,car,angle,door,open:elapsed>=550&&elapsed<closeAt}
}
export function nextPickup(ready:number){
  return Math.ceil((ready-690)/stopMs)
}
// Two staggered rows keep four simultaneous riders apart through the gate.
export const wheelGateZ=(z:number)=>z>0?2.72:2.11
export const entrySpeed=(z:number)=>(wheelGateZ(z)-z)/1.51
export const returnTime=([stop]:WheelRide)=>stop*stopMs+revolutionMs+600
export function validRide(q:unknown,now:number):q is WheelRide{
  if(!Array.isArray(q)||!Number.isSafeInteger(q[0])||q[0]<0||
    !(q[0]*stopMs<=now&&now<returnTime(q as WheelRide)))return false
  if(q.length===2)return Number.isInteger(q[1])&&q[1]>=0&&q[1]<wheelSeats.length
  const walked=q.length===6&&q[5]===1
  return (q.length===5||walked)&&q[1]===-1&&Number.isFinite(q[2])&&Number.isFinite(q[3])&&Number.isFinite(q[4])&&
    Math.abs(q[2])<=aisleX&&q[3]>=-aisleZ&&q[3]<=(walked?sillZ:aisleZ)&&Math.abs(q[4])<=Math.PI
}
export function canBoard(q:WheelRide,now:number,previous?:{x:number;z:number}){
  const dt=now-q[0]*stopMs
  if(!validRide(q,now)||dt<200||dt>2550)return false
  if(!inAisle(q)||q[5]!==1)return true
  // A physical crossing starts at the open sill. Keep the existing 100 ms
  // packet allowance at closure. A single walking substep is at most .125 m.
  if(!previous||dt<550||q[3]<sillZ-.13)return false
  const p=wheelLocal(previous.x,previous.z)
  return atSill(p)&&p.z<=sillZ+.14
}
export function wheelBusy(occupied:WheelRide|undefined,stop:number,seat:number,now:number){
  return validRide(occupied,now)&&occupied[1]===seat&&(occupied[0]-stop)%wheelCount===0
}
// Centre of the upright floor under the hanger, in the wheel's vertical plane.
export function wheelCar(stop:number,now:number){
  const theta=wheelTime(now).angle-stop%wheelCount*step
  return {x:wheelRadius*Math.sin(theta),y:wheelFloor+wheelRadius*(1-Math.cos(theta))}
}
// Walk through the stopped car's open door. All clients use room time,
// so a late peer sees the same entry, without sending world coordinates.
export const wheelEntering=(q:WheelRide,now:number)=>inAisle(q)&&q[5]!==1&&now-q[0]*stopMs<2110
export function wheelPose(q:WheelRide,now:number){
  const car=wheelCar(q[0],now),spot=wheelSpot(q,now)
  if(wheelEntering(q,now)){
    const t=Math.max(0,(now-q[0]*stopMs-600)/1510)
    const z=wheelGateZ(spot.z)+(spot.z-wheelGateZ(spot.z))*t
    return {...wheelPoint(car.x+spot.x,z),
      y:wheelDeck+(car.y-wheelDeck)*Math.max(0,Math.min(1,(1.42-z)/.35)),a:wheel.yaw}
  }
  const a=inAisle(q)?q[4]:Math.sign(spot.x)*Math.PI/2
  return {...wheelPoint(car.x+spot.x,spot.z),y:car.y,a:wheel.yaw+a}
}
export function wheelExit(q:WheelRide){
  const seat=inAisle(q)?(q[2]>0?1:0)+(q[3]>0?2:0):q[1]
  // Stagger exits across the landing, well clear of the moving cars and rails.
  return {...wheelPoint((seat-1.5)*.86,3.69),y:wheelDeck,a:wheel.yaw+Math.PI}
}
export function onPlatform(x:number,y:number,z:number){
  if(Math.abs(y-wheelDeck)>.06||Math.abs(x-wheel.x)>6||Math.abs(z-wheel.z)>6)return false
  const p=wheelLocal(x,z)
  // The last platform pose is rounded to 1 mm by Room.move before
  // conversion back into the rotated local frame.
  return Math.abs(p.x)<=1.67&&p.z<=5.1&&(p.z>=2||atSill(p))
}
function atSill(p:{x:number;z:number}){
  return Math.abs(p.x)<=.451&&p.z>=sillZ-.001
}
export function wheelStep(x:number,z:number){
  if(Math.abs(x-wheel.x)>9||Math.abs(z-wheel.z)>6)return
  const p=wheelLocal(x,z)
  if(p.z<1.75&&!atSill(p)||p.z>7.78||Math.abs(p.x)>2)return
  // Ten risers plus the final step up to the level landing.
  const i=Math.max(0,Math.ceil((p.z-5.1)/.268))
  return wheelDeck-i*(wheelDeck-4.6)/11
}
