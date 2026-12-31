import type {Atlas} from './atlas.ts'
import type {Barriers} from './barriers.ts'
import {easternBank,innerSides,promenadeFloor,type DeckPoint} from './shoreWalk.ts'

// Keep the pedestrian projection along Salisbury Road open, particularly
// at the pinch opposite the taxi island. The railing follows the kerb, not
// the footpath centreline. Both end before the turn into the interchange.
export const taxiRails=[
  [27.49,29.4,21.72,47.5],
  [19.29,57.5,17.92,66.1]
]

// The existing eight broadleaf trees outside Piazza A describe a 44 m arc.
// Short runs of slatted seats face the pool. Leave openings for the diagonal
// crossing, the two extra trees and the connecting path towards the stairs.
// End the first row before the gathering spot at (-18.67, 17.36). A fifth
// bench cuts into the passage beside the tree and displaces the group.
export const piazzaSeats=[
  [0,3],[7,14],[18,22],[26,32]
].flatMap(([start,end])=>Array.from({length:end-start+1},(_,i)=>{
  const a=1.31+(start+i)*.061
  return {x:-18.2+41.05*Math.cos(a),z:-24.4+41.05*Math.sin(a),yaw:-a-Math.PI/2}
}))

// Measured along the landward edge, with a transverse setback onto the
// slab. These are estimated locations in gaps in the surveyed structures.
// No pole in front of the K11 access bridge, at its doors or by a kiosk.
function lamps(line:DeckPoint[],leg:number,inset:number,stations:number[]){
  const [a,b]=line[leg],[c,d]=line[leg+1],length=Math.hypot(c-a,d-b)
  const dx=(c-a)/length,dz=(d-b)/length
  return stations.map(s=>{
    const x=a+dx*s-dz*inset,z=b+dz*s+dx*inset
    return {x,z,y:promenadeFloor(x,z,NaN)}
  })
}
const [west,bend]=innerSides
export const avenueLamps=[
  ...lamps(west,1,.93,[12]),
  ...lamps(west,3,.93,[1]),
  ...lamps(west,6,.93,[11,30,49,66,87,105,130]),
  ...lamps(bend,4,1.35,[7,21,38,53,68])
]
export const docksideLamps=[
  ...lamps(easternBank,0,1.3,[10]),
  ...lamps(easternBank,1,1.3,[14,33,52,71]),
  ...lamps(easternBank,2,1.5,[10]),
  // A return leg of the pedestrian circuit follows the bank here.
  // Keep these three lights on the inland side of both paths.
  ...lamps(easternBank,3,.762,[13]),
  ...lamps(easternBank,4,.762,[11,30]),
  ...lamps(easternBank,7,1.5,[6,26]),
  ...lamps(easternBank,8,1.5,[14])
]

// Set low planting islands between the promenade lights. Leave the bridge
// approach and hotel drop-off open and finish before the bypass junction.
export const docksideBeds=[1,2,3,4,6,8,10].map(i=>{
  const a=docksideLamps[i-1],b=docksideLamps[i]
  const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
  const yaw=-Math.atan2(b.z-a.z,b.x-a.x)
  return {x,z,y:promenadeFloor(x,z,NaN),yaw}
})

export function westStreetBarriers(m:Barriers,atlas:Pick<Atlas,'ground'>){
  for(const [x,z,u,v] of taxiRails)
    m.span(x,z,atlas.ground(x,z),u,v,atlas.ground(u,v),.062,-.1,1.037)
  for(const {x,z,yaw} of piazzaSeats){
    const y=atlas.ground(x,z)
    m.box(x,z,yaw,2.446,.657,y-.09,y+.454)
  }
  for(const {x,y,z,yaw} of docksideBeds)
    m.box(x,z,yaw,6.4,1.36,y-.069,y+.55)
  for(const {x,y,z} of [...avenueLamps,...docksideLamps])
    m.span(x,z,y,x,z,y,.134,-.05,4.16)
}
