import {stationRamp} from './stationRamp.ts'
import {stationGate} from './eastPodium.ts'
import {openSpan} from './kf124.ts'
import {bridgeSection,splitBridgeFlight} from './bridgeStairs.ts'
import {stationTurnBarriers} from './stationTurn.ts'
import {modyWalkWidth,modyWalkBarriers} from './modyWalks.ts'
import {liftApproach} from './subway.ts'
import {eastPoint} from './eastStreetSite.ts'
import type {Barriers} from './barriers.ts'
import {typeWidth} from './spans.ts'
import type {Atlas,Edge,P} from './atlas.ts'
import {eastFootings} from './eastFootings.ts'
import {limits,width} from './city.ts'

// Distances along and inland from the straight seawall starting opposite
// Tsim Sha Tsui Centre. The coast, both pavements and the bypass have
// independent levels. Only the lower streets belong in the terrain grid.
const west=.74556,north=.66644
export const station=(x:number,z:number)=>north*(z-286.1)-west*(x+766.8)
export const inland=(x:number,z:number)=>north*(x+766.8)+west*(z-286.1)
const ease=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)
const blend=(a:number,b:number,t:number)=>a+(b-a)*t
// Station, promenade, main carriageway, hotel frontage (metres). These
// are fits to the pavement spot heights and the bases of the stairs.
// Do not use top-of-deck points from the 5 m DTM as road controls.
const levels=[
  [-270,4.8,4.63,4.58],[-130,4.5,4.3,4.37],[-90,4.25,4.22,4.35],
  [-65,2.63,4.14,4.29],[-15,2.61,3.83,4.14],[65,2.61,3.76,4.09],
  [114,2.65,3.88,4.26],[222,2.76,4.05,4.27],[278,3.51,4.14,4.28],
  [318,3.67,4.15,4.31],[360,3.76,4.18,4.34],[432,3.81,4.27,4.43],
  [492,4.08,4.52,4.71],[570,4.24,4.82,4.94],[650,4.56,5.1,5.2],
]
// The 3D route follows the lower surface through the station bend.
// Interpolate the walking level using the raised deck and the two
// 3.9 m ground spots SHG 237128 and 242338. Fade into the road shoulder
// before the nearest vehicle lane, without moving the road profile.
const promenadeLevels=[[-90,4.25],[-65,4.61],[-38,4.5],[-15,4.21],[34,3.9],[183,3.9],[222,3.85],[278,3.79],[318,3.67]]
function promenadeLevel(u:number,v:number,base:number){
  if(u<=-90||u>=318||v>=16)return base
  const kerb=12.8+3.2*ease((u+24)/39)-5.2*ease((u-125)/95)
  if(v>=kerb)return base
  let i=1
  while(u>promenadeLevels[i][0])i++
  const [a,b]=promenadeLevels[i-1],[c,d]=promenadeLevels[i]
  return blend(blend(b,d,(u-a)/(c-a)),base,ease((v-kerb+2.4)/2.4))
}
function grade(u:number,v:number){
  let i=1
  while(i<levels.length-1&&u>levels[i][0])i++
  const [a,b,c,d]=levels[i-1],[e,f,g,h]=levels[i],t=(u-a)/(e-a)
  const quay=promenadeLevel(u,v,blend(b,f,t)),street=blend(c,g,t),front=blend(d,h,t)
  const bank=8*ease((-u-25)/31)
  const promenade=blend(quay,street,ease((v+bank)/(16-6*ease((u-217)/59))))
  return blend(promenade,front,ease((v-25)/27))+.0025*Math.max(0,v-58)
}
function weight(u:number,v:number){
  // The upper station garden is independent geometry. Keep the Avenue
  // boardwalk and the lower piers beyond the transition untouched.
  const start=14*(1-ease((u+105)/27))
  return ease(Math.min((u+270)/58,(622-u)/60,(v+26-start)/28,(182-v)/46))
}
// The bend follows a continuous raised promenade (iB1000 FBR 946383).
// The pedestrian network switches height sources at its south end. Its
// 2.72 m line is below the deck, which runs from 4.9 m to 4.4 m between
// SHE 368922 and 368921. Retain both short steps from the station and
// the 4.78 m CEDD junction. Rows run north from (-730,225) in dm.
const stationApron=[
  [43,46,48,48,49,49,49,49],
  [43,46,48,48,49,49,49,46],
  [42,43,48,48,49,48,47,44],
  [40,45,47,46,45,43,43,42],
  [44,46,45,44,42,42,42,42],
]
export function salisburyPost(x:number,z:number,original:number){
  if(x>=-730&&x<=-695&&z>=225&&z<=245)return stationApron[(z-225)/5][(x+730)/5]
  const u=station(x,z),v=inland(x,z),w=weight(u,v)
  // Preserve the end of the K11 boardwalk at the station and the
  // four posts supporting the eastern arrival point.
  if(!w||z<=235&&x>=-725&&x<=-680&&v<8)return original
  if(x>=-975&&x<=-970&&z>=470&&z<=475)return original
  return Math.round(blend(original,10*grade(u,v),w))
}

// Across the eastern bank, a coarse return of 6.7 m ran through the
// surveyed hotel frontage at 5.15 m. Retain the upper service terrace,
// easing the pavement up from the promenade on the land side only.
// Local z, outer wall x and low wall elevation (decimetres).
const frontage=[
  [65,-620,54],[75,-625,54],[95,-644,52],[110,-655,52],
  [130,-665,52],[145,-669,52],[160,-675,52],[170,-675,52],
]
function dockside(x:number,z:number,level:number){
  if(x> -625||x< -705||z<65||z>230)return level
  // Two grid columns tie the short return of the wall into the upper
  // terrace. The neighbouring western grid retains its original levels.
  if(x===-625){
    if(z===75)return Math.min(level,57)
    if(z===80||z===85)return Math.min(level,z===80?62:64)
    return level
  }
  if(x===-630&&z===80)return Math.min(level,56)
  if(x===-630&&z===85)return Math.min(level,59)
  if(z<=170){
    let i=1
    while(z>frontage[i][0])i++
    const [a,b,c]=frontage[i-1],[d,e,f]=frontage[i],t=(z-a)/(d-a)
    const offset=x-blend(b,e,t)
    if(offset< -14||offset>27)return level
    return Math.min(level,Math.round(blend(c,f,t)+Math.max(0,offset)*.71))
  }
  if(x> -665)return level
  // Further north, blend the 5.5 m service shelter into the 4.3 m
  // entrance apron. Keep the sill under the northern posts supported.
  const v=inland(x,z)
  const cap=Math.min(55,Math.round(43+1.03*Math.max(0,14.2-v)))
  return Math.min(cap,x> -695&&z>=205&&v>0?Math.max(level,51):level)
}

export function prepareSalisbury(atlas:Atlas){
  const stride=width/5+1
  for(let z=60;z<=845;z+=5)for(let x=-1260;x<=-420;x+=5){
    const k=(z-limits.south)/5*stride+(x-limits.east)/5
    atlas.grid[k]=dockside(x,z,salisburyPost(x,z,atlas.grid[k]))
  }
  alignPaths(atlas)
}

// Match by survey coordinates and road names. Edge indices differ between
// the two archives. B1 runs by the Shangri-La, B2 by the Grand Stanford.
export function salisburyBridge(e:Edge){
  const {x,z}=e.line[0]
  if(x> -630||x< -1040||z<210||z>660||!([2,8,12].includes(e.kind)))return 0
  if(modyWalkWidth(e))return 4
  const s=station(x,z)
  if(e.name==='麼地道'&&e.kind===2&&Math.abs(s-360)<4)return 3
  if(e.name!=='梳士巴利道'||e.kind===12&&!(e.flags&1))return 0
  if(s> -90&&s< -50)return 1
  if(s>100&&s<140)return 2
  if(s>300&&s<380)return 3
  return 0
}
// Only B1 and B2 have a surveyed floor across the road. The station
// floor is cut out and the inland branches use their own slabs.
export function salisburySlabInset(e:Edge){
  if(e.kind!==2||salisburyBridge(e)<2)return 0
  const a=e.line[0],b=e.line[e.line.length-1]
  const u=inland(a.x,a.z),v=inland(b.x,b.z)
  return Math.min(u,v)<22&&Math.max(u,v)>48 ? .06 : 0
}
function deck(p:P,bridge:number){
  const u=station(p.x,p.z),v=inland(p.x,p.z)
  if(bridge===2)return 9.61+Math.max(0,Math.min(v-19,31))*.0108
  if(bridge===3)return 10.52-.0076*Math.max(0,u-314)-.0037*Math.max(0,v-52)
  return p.y
}
function groundWalk(p:P){
  // The lower Chatham Road stair and its adjoining ground controls
  // straddle two levels on the same 5 m triangle. Keep the survey rise.
  if(p.x> -610&&p.x< -595&&p.z>238&&p.z<245)return false
  if(p.x> -510||p.z<105||p.y<2.35||p.y>5.6)return false
  const u=station(p.x,p.z),v=inland(p.x,p.z)
  return u> -201&&u<530&&v> -11&&v<152&&(u> -85||v>12)
}
function alignPaths(atlas:Atlas){
  for(const e of atlas.paths.edges){
    if(e.flags&2)continue
    if(liftApproach(e.line)||e.line.some(p=>p.y<5&&stationRamp(p.x,p.z)!==undefined))continue
    const bridge=salisburyBridge(e)
    if(bridge){
      for(const p of e.line){
        if(p.y>=8)p.y=deck(p,bridge)
        else p.y=atlas.ground(p.x,p.z)
      }
      splitBridgeFlight(e)
    }else{
      if(![1,5,6,7,12,23,24,30,31,32,33].includes(e.kind)||!e.line.every(groundWalk))continue
      // Use the same triangles for walking and guidance as for the road.
      // A long chord can otherwise become a second suspended path when
      // either end lands above a change in pavement grade.
      const line:P[]=[]
      for(let i=1;i<e.line.length;i++){
        const a=e.line[i-1],b=e.line[i],dx=b.x-a.x,dz=b.z-a.z
        const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/2))
        for(let j=i===1?0:1;j<=n;j++){
          const x=a.x+dx*j/n,z=a.z+dz*j/n
          line.push({x,z,y:atlas.ground(x,z)})
        }
      }
      if(!line.length)continue
      e.line=line
    }
    e.length=0
    for(let i=1;i<e.line.length;i++){
      const a=e.line[i-1],b=e.line[i]
      e.length+=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
    }
  }
}

// The promenade's narrow ramp runs beside the lower slip lane. Its deck
// rises through the playable boundary, with a separate path underneath.
function rampLevel(u:number){
  if(u<382)return 4.11+.0854*(u-358)
  if(u<400)return 6.16+.0805*(u-382)
  if(u<418)return 7.609+.0794*(u-400)
  return 9.038+.083*(u-418)
}
export function salisburyRamp(x:number,z:number,previous:number){
  if(x> -1020||x< -1100||z<515||z>595)return
  const u=station(x,z),v=inland(x,z)
  if(u<359||u>445||v<6.7||v>10.12)return
  const y=rampLevel(u)+.014+Math.max(0,Math.min(1,(u-384)/16))*.04*(v-8.4)
  if(Math.abs(previous-y)<.36)return y
}

// Surveyed B1 and B2 stair supports at pavement level. Boxes share the
// seawall bearing. Stop below the tread or landing directly above each.
const stairSupports=[
  [-842.21,376.18,.52,.56,9.1],[-839.61,379.10,.52,.55,9.1],
  [-848.45,381.83,.47,.4,6.5],[-846.04,384.49,.46,.43,6.5],
  [-820.98,400.07,.52,.55,9.4],[-818.41,402.95,.51,.54,9.4],
  [-827,405.70,.46,.39,6.85],[-824.73,408.20,.47,.43,6.85],
  [-998.54,501.17,.74,.66,9.9],[-995.81,504.21,.8,.7,9.9],
  [-1005.39,507.58,.38,.38,6.85],[-1002.9,510.39,.38,.37,6.85],
  [-966.76,537.76,.72,.74,9.9],[-973.60,544.90,.39,.38,6.85],[-971.05,547.82,.39,.37,6.85],
  [-999.65,504.42,2.83,1.96,7.41],
  // Pair of angled braces below the FB1 extension at Mody Road.
  // Cover their sweep from y=4.72 to the crosshead at y=6.49.
  [-782.57,442.884,.92,.95,6.5],[-780.037,440.547,.87,1.01,6.5],
]
export function salisburyBarriers(atlas:Atlas,walls:Barriers){
  eastFootings(walls)
  stationTurnBarriers(walls)
  const {cheek:[a,b,c,d]}=stationGate
  walls.span(a,b,12.654,c,d,12.654,.071,-.09,1.055)
  for(const [x,z,w,d,h] of stairSupports)walls.box(x,z,Math.atan2(north,west),w,d,3.4,h)
  // A full-height footprint would close both the road and the passage
  // underneath. Restrict a guard to the height of its own sloping deck.
  for(const e of atlas.paths.edges){
    const bridge=salisburyBridge(e)
    if(openSpan(e))continue
    if(bridge===4){modyWalkBarriers(e,walls);continue}
    // The station stairs continue across two short survey links at
    // the top. Both have full-length handrails in crossings.ts.
    const stairHead=bridge===1&&e.kind===12&&e.length<9
    if(!bridge||e.length<9&&!stairHead||e.kind===2&&e.length<26)continue
    for(let i=1;i<e.line.length;i++){
      const a=e.line[i-1],b=e.line[i],dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,l=Math.hypot(dx,dz)
      const flight=bridgeSection(e,a,b)
      const half=(flight?.width??typeWidth(e))*.5-.05
      const x0=a.x+(flight?.x??0),z0=a.z+(flight?.z??0)
      if(l<.5&&!flight)continue
      if(e.kind===12||e.kind===8){
        // crossings.ts places a 30 cm slab 24 cm below the stair line.
        // Allow a 1.95 m figure and the downhill edge of the body radius.
        // A walker on the treads clears the upper bound of this volume.
        const slope=Math.abs(dy/l),soffit=.24+.15*Math.hypot(1,slope)
        const reserve=.25+.306*slope
        // At a landing the lower flight is inside the end cap of the
        // previous rectangle. Leave room for the drop over one radius
        // of the steepest flight, above the physical underside at -.39 m.
        walls.span(x0,z0,a.y,x0+dx,z0+dz,b.y,half+.05,-soffit-reserve,flight?-.27:bridge===1?-.175:-.1,true)
      }
      // A pedestrian can turn onto a landing. The closed sides of a
      // stair continue to the last tread to prevent side entry mid-rise.
      const gap=stairHead?0:e.kind===2?1.22:.52
      const start=i===1?gap/l:0,end=i===e.line.length-1?1-gap/l:1
      if(start>=end)continue
      for(const side of [-1,1]){
        const x=x0+side*half*dz/l,z=z0-side*half*dx/l
        walls.span(x+dx*start,z+dz*start,a.y+dy*start,x+dx*end,z+dz*end,a.y+dy*end,.06,-.29,1.04)
      }
    }
  }
  const point=(u:number,v:number):[number,number,number]=>[-766.8-west*u+north*v,286.1+north*u+west*v,rampLevel(u)]
  // KF104's paving extends past the two rails. Follow the same local axes
  // as eastPaving so both exposed edge strips share the sloping soffit.
  const left=6.29,right=10.5
  const slab=(t:number):[number,number,number]=>[...eastPoint(t,(left+right)/2),rampLevel(t)]
  const stops=[357,382,400,418,445]
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i]
    for(const v of [6.71,10.08])walls.span(...point(a,v),...point(b,v),.11,-1.06,1.05)
    // Reserve headroom for the tallest (1.95 m) walk rig too.
    walls.span(...slab(a),...slab(b),(right-left)/2,-1.31,-.15,true)
  }
  // The central raised carriageway begins on a solid embankment. It
  // becomes a walkable underpass only where the soffit clears a head.
  const [x,z]=point(362.5,30.3)
  walls.box(x,z,Math.atan2(north,west),85,21.8,3.6,8.6)
}
