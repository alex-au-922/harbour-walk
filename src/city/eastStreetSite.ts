import { modyBedBarriers } from './modyBeds.ts'
import { dividerBarriers } from './salisburyApproach.ts'
import { bypassBarriers } from './bypassBank.ts'
import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// t in metres along the straight part of the seawall in shoreRails, u inland.
// Negative stations are the short return from the end of the Avenue deck.
const span=Math.hypot(345.7,309),c=345.7/span,s=309/span
export function eastPoint(t:number,u:number):[number,number] {
  return [-766.8-c*t+s*u,286.1+s*t+c*u]
}
export function eastStation(x:number,z:number):[number,number] {
  return [s*(z-286.1)-c*(x+766.8),s*(x+766.8)+c*(z-286.1)]
}

// The original grid follows the ramp itself. Where the terrain has been
// surveyed down to the underpass, use KF104's independent walking grade.
// The underside at station 420 is 8.2 m, well above the 4.2 m street.
type Terrain=Pick<Atlas,'ground'>
export const separateRamp=(atlas:Terrain)=>atlas.ground(...eastPoint(420,8.4))<6
export function eastRampLevel(t:number,u:number){
  // Match the deck breakpoints, including its slight crossfall, without
  // depending on the existence of the separate Salisbury terrain module.
  const y=t<382?4.11+.0854*(t-358):t<400?6.16+.0805*(t-382):
    t<418?7.609+.0794*(t-400):9.038+.083*(t-418)
  return y+.04*(u-8.4)*Math.min(1,Math.max(0,(t-384)/16))
}
export const eastRampSides=[[6.71,434.12],[10.08,437.13]] as const
export const eastPillars=[[404.10,8.33],[423.29,8.17]] as const

// Gaps in the existing tree survey, clear of the cross paths at t=-6,34,
// 94,138 and 284. The last pair follow the green strip at u=10–12 m
// with the surveyed trees, clear of the harbour-side walking lane.
export const eastTrees:[number,number,number][]=[
  [-36,8],[-26,8],[-15,7],[6,9.5],[15,9.5],[43,10],[51,10],[60,10],
  [68,10],[99,7],[117,9.5],[128,13],[146,11],[155,11],[164,11],[173,11],
  [182,11],[191,11],[200,11],[209,11],[218,11],[227,11],[243,11.5],[263,10.5]
].map(([t,u],i)=>[...eastPoint(t,u),6.45+.93*Math.sin(i*7.3)+.51*Math.cos(i*3.37)])

// Seaward edge of the westbound surface carriageway in bay/shore, rounded
// inside the pavement at the lane changes. The raised bypass is separate.
const road=[
  [-77,18.17],[-45,17.19],[-15,17.67],[-13,18.12],[-11.6,19.29],[-6,19.6],
  [9,21.66],[29,25.2],[31,25.49],[34,25.47],[36,24.55],[38.7,23.94],
  [70,24.08],[82.5,23.93],[110,24.12],[139,23.7],[169,22.2],[232,16.38],
  [244,16.77],[246,16.57],[248,14.98],[250,14.22],[252,14.01],[279,14.89],
  [299,15.5],[301,15.73],[303,16.53],[305.3,17.96],[319.6,11.67],
  [353,11.59],[378,11.53],[434,12.39],[439,12.54]
]
export function eastRoad(t:number){
  const i=road.findIndex(p=>p[0]>t)
  if(i<=0)return road[i===0?0:road.length-1][1]
  const [a,b]=road[i-1],[x,z]=road[i]
  return b+(z-b)*(t-a)/(x-a)
}

export type EastNode={x:number,z:number,y:number,t:number,u:number}
export const kerbHeight=.146
type Style='hedge'|'guard'|'kerb'|'ramp'|'bed'|'flush'
export type EastSection={style:Style,a:EastNode,b:EastNode,radius:number,last:boolean}
export type EastPost=EastNode&{style:'lamp'|'stop'|'sign'}
export function eastSites(atlas:Terrain){
  const split=separateRamp(atlas)
  function at(t:number,u:number,ramp=false){
    const [x,z]=eastPoint(t,u)
    const ground=atlas.ground(x,z)
    return {x,z,y:ramp?Math.max(ground,eastRampLevel(t,u)):ground,t,u}
  }
  const sections:EastSection[]=[],posts:EastPost[]=[]
  function run(style:Style,from:number,to:number,radius:number,u:(t:number)=>number){
    const n=Math.ceil((to-from)/(style==='ramp'?1.84:style==='guard'?1.75:1.12))
    let a=at(from,u(from),style==='ramp')
    for(let i=1;i<=n;i++){
      const t=from+(to-from)*i/n,b=at(t,u(t),style==='ramp')
      sections.push({a,b,radius,style,last:i===n})
      a=b
    }
  }
  // Match the raised lip to the fenced runs. At the Wing On Plaza
  // boarding gap and the KF104 approach the edging is flush and walkable.
  for(const [a,b] of [[-77,40],[75,353]])run('kerb',a,b,.14,t=>eastRoad(t)-.31)
  for(const [a,b] of [[40,75],[353,438.6]])run('flush',a,b,.14,t=>eastRoad(t)-.31)
  for(const [a,b] of [[-77,-61],[-45,-20],[7,40],[75,101],[129,143],[231,254],[278,312],[332,353]]){
    run('guard',a,b,.067,t=>eastRoad(t)-.47)
  }
  for(const [a,b] of [[-61,-45],[-20,7],[101,129],[143,231],[254,278],[312,332]]){
    run('hedge',a,b,.58,t=>eastRoad(t)-1.04)
  }
  // Mixed planting runs parallel to the promenade. Keep the ends clear
  // of the links from the footbridges to the seafront and taxi access.
  for(const [a,b,u] of [[-38,-21,8],[4,19,9.5],[41,70,10],[145,188,11],[192,229,11]]){
    run('bed',a,b,.96,()=>u)
  }
  // KF104 is a separate pedestrian ramp. Both sides follow its grade,
  // never the road bridge or the low quay underneath it. End just inside
  // the playable boundary x = -1086 on each side.
  for(const [u,end] of eastRampSides)run('ramp',357,end,.123,()=>u)
  for(const t of [-35,-13,11,28,47,67,88,116,129,151,173,195,217,239,261,280,301,321,353]){
    posts.push({...at(t,5.24),style:'lamp'})
  }
  for(const t of [-31,143,294,350])posts.push({...at(t,eastRoad(t)-(t===350?1.43:2.54)),style:'sign'})
  posts.push({...at(47,eastRoad(47)-1.22),style:'stop'})
  return {sections,posts,split}
}

export function eastStreetBarriers(atlas:Terrain,barriers:Barriers){
  const {sections,posts,split}=eastSites(atlas)
  if(split)bypassBarriers(barriers)
  dividerBarriers(atlas,barriers)
  modyBedBarriers(atlas,barriers)
  for(const {a,b,style,radius} of sections){
    if(style==='flush')continue
    // On split terrain salisburyBarriers already includes the deck and
    // its two parapets. No parallel wall across the lower promenade.
    if(style==='ramp'&&split)continue
    const top=style==='kerb'?kerbHeight:style==='bed'?.68:style==='hedge'?.95:1.13
    barriers.span(a.x,a.z,a.y,b.x,b.z,b.y,radius,-.14,top)
  }
  if(split)for(const [t,u] of eastPillars){
    const [x,z]=eastPoint(t,u),y=atlas.ground(x,z)
    barriers.span(x,z,y,x,z,y,.69,-.17,eastRampLevel(t,u)-y-.91)
  }
  for(const {x,y,z,style} of posts){
    const lamp=style==='lamp'
    barriers.span(x,z,y,x,z,y,lamp?.268:style==='stop'?.229:.12,-.16,lamp?4.56:2.94)
  }
}
