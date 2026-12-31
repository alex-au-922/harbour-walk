import { berthSide,sailingTime,type BerthSide } from './ferryClock.ts'
import { festivalWalk } from './fairWalk.ts'
import { validRide, wheelPose, wheelExit, wheelStep } from './wheelTrip.ts'
import {deckPose} from './cabinWalk.ts'
import { Journey, type Paths, type P, distance } from './atlas.ts'
import { crossingMs, place, waterLevel, type Place } from './city.ts'
import { inCabin } from './boarding.ts'
import { clamp, type Person } from '../world.ts'
import { terminalBerth } from './terminal.ts'
import { ferryLengthUnit, ferryBeamUnit, ferryBaseY, ferryHeightUnit, ferrySeat, type FerryDeck } from './ferryDeck.ts'

export function metres(n:number){
  return n>=1000?(n/1000).toFixed(2)+' km':Math.round(n)+' m'
}
// Vertical unit in metres. Overall length and beam are calibrated separately.
export const ferryScale=ferryHeightUnit
// The seated rig starts 273 mm below the planks. At steep upward pitches
// the near plane must still pass above the 835 mm reversible seat backs.
// The lower deck also has high lifebuoys and a low overhead fire main.
export function deckCameraHeight(tilt:number,deck:FerryDeck='upper'){
  const y=1.89-1.08*(tilt+.157)
  return deck==='lower'?clamp(y,1.24,2.14):clamp(y,1.16,2.20)
}
// The orbit lives in the cabin, not on the open roof. Clip the eye
// against the sides, wheelhouse bulkhead and forward curved windows.
export function deckRadius(id:number,heading:number,wanted:number) {
  const {x,z}=ferrySeat(id)
  const dx=-Math.sin(heading),dz=Math.cos(heading)
  const end=(x>0?(dx>0?5.72:3.16):(dx>0?-3.16:-5.72))-x
  const side=(dz>0?1.095:-1.095)-z
  return Math.max(0,Math.min(wanted,
    Math.abs(dx)<1e-6?Infinity:ferryLengthUnit*end/dx,
    Math.abs(dz)<1e-6?Infinity:ferryBeamUnit*side/dz))
}
export const departure=(sign:number)=>place(sign>0?'star':'pier')
export const arrival=(sign:number)=>departure(-sign)

// The survey track describes the sea lane. Its endpoints are inland
// waypoints. Join the usable stretch tangentially at each floating pier.
function shippingLane(row:number[],side:BerthSide='left'){
  const off=(sign:number,distance:number):P=>{
    const {x,z,yaw}=terminalBerth(sign,side)
    return {x:x+sign*distance*Math.cos(yaw),y:waterLevel,z:z-sign*distance*Math.sin(yaw)}
  }
  const path=[off(1,0),off(1,36)]
  for(let i=0;i<row.length;i+=2){
    const point={x:row[i],y:waterLevel,z:row[i+1]}
    const from=distance(point,path[0]),to=distance(point,off(-1,0))
    if(from<=80||to<=80)continue
    if(side==='right'){
      // Run clear of each fender. The right-hand pier face on the
      // opposite bank lies on the other side of the charted line.
      const t=clamp((from/(from+to)-.32)/.36,0,1)
      const w=t*t*(3-2*t)
      for(const sign of [1,-1]){
        const a=terminalBerth(sign),b=terminalBerth(sign,side)
        point.x+=(b.x-a.x)*(sign>0?1-w:w)
        point.z+=(b.z-a.z)*(sign>0?1-w:w)
      }
    }
    path.push(point)
  }
  path.push(off(-1,36),off(-1,0))
  // Round each corner in metres, retaining straight sections at the doors.
  const pts=[path[0]]
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],b=path[i],c=path[i+1]
    const u=distance(a,b),v=distance(b,c)
    if(u<.01||v<.01)continue
    const r=Math.min(27,u*.46,v*.46)
    for(let j=0;j<=12;j++){
      const t=j/12,l=r*(1-t)**2/u,h=r*t*t/v
      pts.push({x:b.x+(a.x-b.x)*l+(c.x-b.x)*h,y:waterLevel,
        z:b.z+(a.z-b.z)*l+(c.z-b.z)*h})
    }
  }
  return new Journey([...pts,path[path.length-1]])
}

export class Passage {
  readonly track:Journey
  readonly second:Journey
  constructor(row:number[]){this.track=shippingLane(row);this.second=shippingLane(row,'right')}
  // All clients derive the deck plane from the same signed departure.
  // Hold the door steady at both ends. The boat accelerates from rest.
  frame(ms:number,sail:number){
    const right=berthSide(sail)==='right',track=right?this.second:this.track
    const dir=Math.sign(sail)||1,len=track.length
    const dwell=1750
    const t=clamp((ms-sailingTime(sail)-dwell)/(crossingMs-2*dwell),0,1)
    // Only one ship is ever under way. Both use the same smooth
    // acceleration and deceleration, with no open-water passing turn.
    const ease=t*t*(3-2*t)
    const d=(dir<0?1-ease:ease)*len
    const a=track.at(d-6*dir),b=track.at(d+6*dir),p=track.at(d)
    const yaw=Math.atan2(a.z-b.z,b.x-a.x)
    const swell=clamp(Math.min(d,len-d)/21,0,1)
    return {x:p.x,y:ferryBaseY+swell*.066*Math.sin((ms%7500)*Math.PI/3750),z:p.z,yaw,wake:4*t*(1-t)}
  }
  seat(ms:number,sail:number,id:number,deck:FerryDeck='upper'){
    return this.world(ms,sail,ferrySeat(id,deck))
  }
  passenger(ms:number,sail:number,id:number,deck:FerryDeck='upper',walkIn=false){
    const foot=walkIn?inCabin(id,deck,ms-sailingTime(sail)):{...ferrySeat(id,deck),walking:false}
    const pose=this.world(ms,sail,foot)
    return {pose,walking:foot.walking}
  }
  onMap(ms:number,p:Person){
    if(p.wheel)return validRide(p.wheel,ms)?wheelPose(p.wheel,ms):wheelExit(p.wheel)
    if(p.onDeck)return deckPose(this.frame(ms,p.onDeck[0]),p.onDeck)
    return p.aboard&&p.sail?this.passenger(ms,p.sail,p.cabin??p.id,p.deck,p.walkIn).pose:p
  }
  private world(ms:number,sail:number,seat:P&{a:number}){
    const p=this.frame(ms,sail)
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    const x=ferryLengthUnit*seat.x,z=ferryBeamUnit*seat.z
    return {x:p.x+c*x+s*z,y:p.y+ferryScale*seat.y,z:p.z+c*z-s*x,a:p.yaw+seat.a}
  }
}
export type Leg={type:'walk';line:Journey;goal:Place}|{type:'boat';sign:number;goal:Place}
export function plan(graph:Paths,start:P,dest:Place):Leg[] {
  // The survey network begins on the plaza. A straight chord from a
  // disembarked passenger to the closest path cuts through the side rail.
  if(wheelStep(start.x,start.z)!==undefined){
    const entry=place('gondola')
    if(dest.id===entry.id)return [{type:'walk',line:new Journey([start,entry]),goal:entry}]
    const legs=streetPlan(graph,entry,dest)
    if(legs[0]?.type==='walk')legs[0].line=new Journey([start,...legs[0].line.points])
    return legs
  }
  return streetPlan(graph,start,dest)
}
function streetPlan(graph:Paths,start:P,dest:Place):Leg[]{
  const direct=festivalWalk(graph,start,dest)
  if(direct)return [{type:'walk',line:direct,goal:dest}]
  const sign=graph.connected(start,departure(1))?1:-1
  const first=festivalWalk(graph,start,departure(sign)),last=festivalWalk(graph,arrival(sign),dest)
  if(!first||!last)return []
  const result:Leg[]=[]
  if(first.length>1)result.push({type:'walk',line:first,goal:departure(sign)})
  result.push({type:'boat',sign,goal:arrival(sign)})
  if(last.length>1)result.push({type:'walk',line:last,goal:dest})
  return result
}
export const walkLength=(legs:Leg[])=>legs.reduce((sum,l)=>l.type==='walk'?sum+l.line.length:sum,0)
export const landDistance=(from:P,to:P)=>distance(from,to)
