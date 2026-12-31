import type { BerthSide } from './ferryClock.ts'
import type { P } from './atlas.ts'
import { ferryGate, ferryBeamUnit, ferryLengthUnit, ferryBaseY, ferryHeightUnit, deckFloor } from './ferryDeck.ts'
import { gangway, pierFlights, pierLevel, pierUpper, pierWorld } from './pierPassage.ts'

export type TerminalSign = 1 | -1
export type TerminalDeck = 'upper' | 'lower'
export type TerminalStage = 'entrance' | 'gate' | 'ramp'

// Surveyed fronts of the two boarding planks. Keep the fixed shore in place
// as the ferry's beam changes. The hull centre follows its actual door.
const tst = {x:152.28094487012072,z:5.0807713155031,yaw:.901039254052}
const central = {x:876.6067748057053,z:-699.8774018129936,yaw:1.173796326795}
// The two hall openings face one another across x=10.35. Pier 7's
// surveyed slab is wider (outer fender x=28.4, TST x=18.4), so the
// eastern passage there continues across the pier before turning.
export const rightGate=14.15
export const rightDoor=(sign:number)=>sign>0?20.7:29.8
export const sideX=(sign:number,side:BerthSide,x:number)=>side==='right'?rightDoor(sign)-x:x
function berth(sign:TerminalSign,side:BerthSide='left'){
  const {x,z,yaw}=sign>0?tst:central
  const door=ferryGate(-1,side==='right'?-1:1,'upper')
  const dx=sign*door.x*ferryLengthUnit,dz=sign*(door.z*ferryBeamUnit-sideX(sign,side,0))
  return {x:x-Math.cos(yaw)*dx-Math.sin(yaw)*dz,z:z+Math.sin(yaw)*dx-Math.cos(yaw)*dz,yaw}
}
const tstBerth=berth(1),centralBerth=berth(-1)
const tstRight=berth(1,'right'),centralRight=berth(-1,'right')
export const terminalBerth = (sign:number,side:BerthSide='left') => side==='right'?(sign>0?tstRight:centralRight):(sign>0?tstBerth:centralBerth)
export const bridgeLevel = (deck:TerminalDeck) => ferryBaseY+ferryHeightUnit*deckFloor[deck]
// Lands Department 3D Pedestrian Network. The upper TST corridor is
// 354848. Pier 7's lower and upper landings are 17004. Man Kwong St
// is 17768. Match the actual overhead link slab in the detailed mesh.
export const centralStreet=5.472,centralLobby=5.821,centralLink=10.853
export const streetKerb=98.1,streetEdge=93.2,kerbLevel=4.72
export const centralFlightTop=55.7,centralFlightFoot=48,centralRampFoot=52.51
// The Central Piers promenade crosses the lower concourse east to west.
export const promenadeStart=51.32,promenadeEnd=54.68,promenadeDrop=.155
export const galleryStart=15.5,galleryEnd=10.9
export const hallLevel=(sign:number,deck:TerminalDeck)=>sign>0?
  deck==='upper'?pierUpper:3.35:deck==='upper'?7.498:4.1

// In both frames x increases inboard and z towards the street. The origin
// touches the ship's doorway. World coordinates use the same metre grid as
// the shore survey, including the two different angles of the buildings.
function frame(sign:TerminalSign){
  const b=sign>0?tst:central,yaw=b.yaw-sign*Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw)
  const {x:ox,z:oz}=b
  const world=(x:number,y:number,z:number):P=>({x:ox+c*x+s*z,y,z:oz-s*x+c*z})
  const local=(x:number,z:number)=>({x:c*(x-ox)-s*(z-oz),z:s*(x-ox)+c*(z-oz)})
  return {sign,yaw,world,local}
}
const north=frame(1),south=frame(-1)
export const terminalFrame=(sign:number)=>sign>0?north:south

// The path is ordered from the street to the ticket gates, then from the
// centre aisle out through the side gate. Walk back towards the street down
// the hinged ramp and turn ninety degrees on the pontoon.
export const boardingGate=6.55, boardingRow=-19.4, rampLane=4.05
export const rampStart=boardingRow+1.6, rampEnd=-1.65
export const rampDivider=3.43, rampInside=2.412, rampOutside=6.073
export const foldedGate=1.209
export const rampLevel=(sign:number,deck:TerminalDeck,z:number)=>{
  const t=Math.min(1,Math.max(0,(z-rampStart)/(rampEnd-rampStart)))
  return hallLevel(sign,deck)*(1-t)+bridgeLevel(deck)*t
}

function approach(sign:TerminalSign,deck:TerminalDeck){
  const {world:p}=terminalFrame(sign)
  const level=hallLevel(sign,deck)
  if(sign===1){
    if(deck==='lower')return [
      pierWorld(0,4.5),pierWorld(0,0),pierWorld(gangway(-8.8),-8.8),
      pierWorld(gangway(-40),-40),p(9.55,pierLevel,galleryStart),p(9.55,level,galleryEnd)
    ]
    const f=pierFlights[0]
    return [
      {...pierWorld(-38.75,5.72),y:3.6},pierWorld(-38.75,1.23),pierWorld(-38.75,-4.85),
      pierWorld(f.u,f.v),{...pierWorld(f.x,f.z),y:level},
      {...pierWorld(f.x+f.landing*f.du,f.z+f.landing*f.dv),y:level},
      p(8.98,level,52.5),p(9.6,level,49),p(9.03,level,19.38)
    ]
  }
  const lobby=[p(13.0272,centralStreet,91.828),p(13.0272,centralLobby,87.1)]
  return [...lobby,...(deck==='upper'?[
    p(10.35,centralLobby,85.6),p(10.35,centralLink,73.6),p(13.7,centralLink,72),
    p(13.7,centralLink,centralFlightTop),p(13.7,level,centralFlightFoot)
  ]:[
    p(13.7,centralLobby,85.6),p(13.7,centralLobby,73.6),p(13.7,level,centralRampFoot)
  ]),p(13.7,level,28),p(9.6,level,19.38)]
}

function route(sign:TerminalSign,deck:TerminalDeck,side:BerthSide,lane=rampLane){
  const {world:p}=terminalFrame(sign),level=hallLevel(sign,deck),landing=bridgeLevel(deck)
  const path=approach(sign,deck)
  if(sign<0||deck==='upper')path.push(p(9.55,level,14.2))
  const x=sideX(sign,side,lane)
  path.push(p(9.55,level,boardingRow+1.5),p(side==='right'?10.35:8.95,level,boardingRow))
  const gate=path.length
  path.push(p(side==='right'?rightGate:boardingGate,level,boardingRow),p(x,level,boardingRow),
    p(x,level,rampStart),p(x,landing,rampEnd),
    p(x,landing,0),p(sideX(sign,side,0),landing,0))
  return {path,gate,sign,deck}
}
const routes=(['left','right'] as const).flatMap(side=>[
  route(1,'upper',side),route(1,'lower',side),route(-1,'upper',side),route(-1,'lower',side)])
const get=(sign:number,deck:TerminalDeck,side:BerthSide)=>routes[(sign>0?0:2)+(deck==='upper'?0:1)+(side==='right'?4:0)]
export function terminalPath(sign:TerminalSign,deck:TerminalDeck,narrow=false,side:BerthSide='left'):P[]{
  if(narrow)return route(sign,deck,side,(rampInside+rampDivider)/2).path
  return get(sign,deck,side).path.map(p=>({...p}))
}

export function terminalPoint(sign:number,deck:TerminalDeck,stage:TerminalStage,side:BerthSide='left'){
  const {path,gate}=get(sign,deck,side)
  const i=stage==='entrance'?0:stage==='gate'?gate:path.length-1
  const p=path[i],from=path[Math.min(i,path.length-2)],to=path[Math.min(i+1,path.length-1)]
  return {...p,a:Math.atan2(from.x-to.x,from.z-to.z)}
}

export function terminalAt(x:number,y:number,z:number):{sign:TerminalSign;deck:TerminalDeck;side?:BerthSide}|undefined{
  if(y<bridgeLevel('lower')-.62||y>9)return
  const f=x<500?north:south,sign=f.sign
  const p=f.local(x,z),right=p.x>10.35
  const u=right?rightDoor(sign)-p.x:p.x
  const gateEnd=right?rightDoor(sign)-rightGate:boardingGate
  if(u<-.3||u>gateEnd+1.45||p.z<boardingRow-1.15||p.z>1.15)return
  const landing=u<=rampOutside&&Math.abs(p.z)<=1.15
  const ramp=u>=rampInside&&u<=rampOutside&&p.z>=boardingRow&&p.z<=0
  const gate=u>=rampInside&&Math.abs(p.z-boardingRow)<=1.15
  if(!landing&&!ramp&&!gate)return
  for(const deck of ['upper','lower'] as const)
    if(Math.abs(y-rampLevel(sign,deck,p.z))<.62)return right?{sign,deck,side:'right'}:{sign,deck}
}
