import { modyWalkWidth } from './modyWalks.ts'
import { pierUpper } from './pierPassage.ts'
import { terminalFloor } from './terminalFloor.ts'
import { westFlight } from './cultureStairs.ts'
import { bay } from './coverage.ts'
import type { Atlas, Edge, P } from './atlas.ts'
const between=(x:number,a:number,b:number)=>x>a&&x<b
export function hub(e:Edge) {
  const {x,z}=e.line[0]
  return between(x,1500,1965)&&between(z,-1625,-1060)&&
    (Boolean(e.flags&2)||Math.abs(z+1095+(x-1510)*1.105)<42&&[2,8,9].includes(e.kind))
}
export function overhead(e:Edge){
  return e.kind===2||e.kind===8||e.kind===9||e.kind===12||e.kind===11||Boolean(e.flags&2)
}
export function raisedPath(e:Edge){
  return [1,5,6,7,23,24,30,31,32,33].includes(e.kind)
}
export const mainStair=(e:Edge)=> e.kind===12&&e.line.some(p=>Math.abs(p.x-19.2)<.5&&Math.abs(p.z+7.2)<.5)
// This return landing runs between two sloping flights at Caine Road.
// A full-width bridge here cuts into the headspace of the lower flight.
export const returnLanding=(e:Edge)=>e.kind===2&&e.name==='些利街'&&Math.abs(e.line[0].x-1764.8)<.1&&Math.abs(e.line[0].z+1366.3)<.1
export const cochraneStair=(e:Edge)=>e.kind===12&&e.name==='閣麟街'&&e.length>29&&e.line[0].y>=11.7
export function treadCount(run:number,rise:number){
  return Math.max(1,Math.min(Math.round(run/.22),Math.ceil(Math.abs(rise)/.157)))
}
export function typeWidth(e:Edge){
  if(cochraneStair(e))return 1.28
  if(returnLanding(e))return 1.47
  if(mainStair(e))return 4.33
  if(eastStair(e))return 3.25
  if(splitStair(e))return 2.18
  if(e.kind===9&&e.flags&2)return 1.12
  return e.kind===2?modyWalkWidth(e)||3.32:e.kind===8||e.kind===9?1.72:e.kind===12?2.3:2
}
// Cochrane Street's survey line skirts the divider. Offset the rendered
// flight and its walkable strip together, including the tiny return steps.
export function stairOffset(e:Edge){
  const first=e.line[0],last=e.line.at(-1)!
  const x=first.z-last.z,z=last.x-first.x
  const scale=(first.x>1600?.588:first.x>1550?.445:.236)/Math.max(.001,Math.hypot(x,z))
  return {x:x*scale,z:z*scale}
}
export function splitStair(e:Edge){
  const a=e.line[0]
  return e.kind===12&&Math.abs(a.x+67)<.1&&Math.abs(a.z+57.2)<.1
}
export function junctionStair(e:Edge){
  const a=e.line[0]
  return e.kind===12&&a.x>-6&&a.x<1&&a.z< -49&&a.z> -55
}
export function eastStair(e:Edge){
  const a=e.line[0]
  return e.kind===12&&Math.abs(a.x+122.8)<.1&&Math.abs(a.z+50.9)<.1
}

// The long downhill leg runs beside the rising leg. The short cross-link
// joins the two legs with no side rails in crossings.ts.
export function cultureSwitchback(e:Edge){
  return bay&&e.kind===11&&e.name==='香港文化中心平台斜道'&&e.line.length===4&&
    Math.abs(e.line[2].x+221.8)<.05&&Math.abs(e.line[2].z-49.5)<.05
}

// Stop the divider before the shared turn to leave shoulder clearance.
// Both the mesh and collision query interpolate the very same span.
export function railSpan(e:Edge,level:number,H:number,side:number):[number,number]{
  // Both station guards meet the shared landing 1.22 m into the span.
  if(e.kind===2&&Math.abs(e.line[0].x+703)<.01&&Math.abs(e.line[0].z-256.7)<.01&&
     Math.abs(H-Math.hypot(11.9,10))<.01)return [1.22/H,1]
  const west=westFlight(e)
  if(west==='west'&&side>0)return [1/H,1]
  if(west==='turn'&&side<0)return level===e.line[0].y?[0,1-.235/H]:[.235/H,1]
  // A continuous inside rail across the switchback would obstruct the
  // landing. Begin it one metre into the return run, in mesh and collision.
  if(side<0&&cultureSwitchback(e)&&level===e.line[2].y)return [1/H,1]
  // Two short rises open directly onto the East TST promenade. Leave
  // the crossing clear at the foot instead of railing across its centre.
  if(e.kind===12&&e.name==='尖沙咀海濱花園樓梯'&&H<1.9&&level===2.9)return [0,1-.87/H]
  if(splitStair(e)&&side<0){
    const end=.51/H
    return level>6?[0,1-end]:[end,1]
  }
  return [0,1]
}

// Where a public ramp merges into a pavement, its midpoint can be
// nearly at grade even with its high end a metre above the road.
// Use the same clearance test as the raised landings at either end.
export function raisedSlab(atlas:Atlas,a:P,b:P,mid:number){
  // The terminal already supplies the upper gallery and its deck. Keep the
  // stair approach, but do not cast a second row of columns down into the
  // lower departure aisle.
  if(a.y===pierUpper&&b.y===pierUpper&&terminalFloor(a.x,a.z,a.y)===pierUpper&&
    terminalFloor(b.x,b.z,b.y)===pierUpper)return false
  return mid>=.33||Math.max(a.y-atlas.ground(a.x,a.z),b.y-atlas.ground(b.x,b.z))>=.55
}

export function spanSlab(atlas:Atlas,e:Edge,a:P,b:P,mid:number){
  return mid>=.47||bay&&e.kind===11&&(a.x+b.x)/2>=-625&&raisedSlab(atlas,a,b,mid)
}
