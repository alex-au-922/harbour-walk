import {ferryLengthUnit as L,ferryBeamUnit as B} from './ferryDeck.ts'
import {validTicket,berthSide} from './ferryClock.ts'
import type {Person} from '../world.ts'
type Foot=NonNullable<Person['onDeck']>
export const gate=-2.35*L,edge=1.24*B
export const nearGate=(x:number,z:number)=>Math.abs(x-gate)<=.56&&Math.abs(z)>edge-.47
// Width is for a person's centre, allowing for shoulders. Leave a straight
// passage through both saloons. There is no walkable water at an open rail.
export function aboardFloor(x:number,z:number,sail=0){
  const u=Math.abs(x),v=Math.abs(z)
  if(u>5.49*L)return false
  if(u>3.26*L)return v<=.188*B
  if(u>2.88*L)return v<=.34*B
  if(u<2.01*L)return v<=.38*B
  // Only the door facing this boat's own boarding plank extends as far
  // as the rubbing strake. Retain shoulder clearance on the water side.
  if(nearGate(x,z)&&(berthSide(sail)==='right'?z<0:z>0))return v<=edge+.001
  return v<1.108*B
}

export function validFoot(q:unknown,now:number):q is Foot{
  if(!Array.isArray(q)||q.length!==5||!q.every(Number.isFinite))return false
  const [s,k,x,z,a]=q
  return (k===0||k===1)&&validTicket(s,now,true)&&Math.abs(a)<=Math.PI+.001&&aboardFloor(x,z,s)
}

