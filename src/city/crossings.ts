import {drawRange,bridgeWindow} from './viewRange.ts'
import {museaMesh} from './museaMesh.ts'
import {openSpan} from './kf124.ts'
import {alleyFlight} from './starAlley.ts'
import {oceanSteps} from './oceanSteps.ts'
import {starSteps} from './starSteps.ts'
import {towerFlightMesh} from './heritageStairMesh.ts'
import {bridgeSection} from './bridgeStairs.ts'
import {artFlight,artTurn} from './artSite.ts'
import { artLanding,artSteps } from './artLanding.ts'
import { landingMaterial } from './landingFinish.ts'
import type { Light } from './weather.ts'
import { quayGlass } from './quayMesh.ts'
import { stationFlight, escalator as j2 } from './subway.ts'
import { subwayMesh } from './subwayMesh.ts'
import { galleryStart, stairHead, podiumRampSegment, podiumRampHalfWidth } from './eastPodium.ts'
import { stationTurnLink } from './stationTurn.ts'
import { podiumGarden } from './podiumGarden.ts'
import { stationTurnMesh } from './stationTurnMesh.ts'
import { apronBanks } from './apronBanks.ts'
import { bay } from './coverage.ts'
import { domeFlight } from './domeWalk.ts'
import { domeSteps } from './domeSteps.ts'
import { salisburyBridge, salisburySlabInset } from './salisbury.ts'
import { gardenFlight, gardenRail } from './gardenSteps.ts'
import { pierTowerEdge } from './pierTowers'
import { pierTowersMesh } from './pierTowersMesh'
import { pierBridgeMesh } from './pierBridgeMesh'
import * as T from 'three'
import { returnRun, westCut } from './cultureStairs.ts'
import {piazzaFlight,piazzaRail} from './cultureTerrace.ts'
import { box, joint, Kit, metal, type V } from '../model'
import { type P, type Edge, mix, Atlas, Journey, distance } from './atlas'
import { cast } from './shade'
import { alignShelley, coveredWalk } from './midlevels'
import { cochraneStair, eastStair, hub, junctionStair, mainStair, overhead, raisedPath, treadCount, raisedSlab, spanSlab, returnLanding,
  splitStair, stairOffset, typeWidth, railSpan } from './spans'
import {podiumLanding,westGallery} from './westGallery.ts'
import { heritageStrip } from './quayClearance.ts'
import { junction, landings, landingRails } from './deck'
import type { XYZ } from './city'
import { terminalFrame } from './terminal'
import { centralApronFloor } from './terminalFloor.ts'
import { pierFlights, pierLanding, pierLocal, pierUpper } from './pierPassage'

const teal=0x357579, stair=0xacaba1
function pierStairTop(p:P){
  if(Math.abs(p.y-pierUpper)>.05)return false
  const {u,v}=pierLocal(p.x,p.z)
  return pierFlights.some(f=>Math.hypot(u-f.x,v-f.z)<.1)
}
function construct(k:Kit,atlas:Atlas,stone:T.Material,e:Edge,A:P,B:P,close:boolean,span=0) {
  if(bay&&(openSpan(e)||stationTurnLink(e)||towerFlightMesh(k,stone,e,A,B)))return
  const flight=bridgeSection(e,A,B)
  if(flight){
    A={x:A.x+flight.x,y:A.y,z:A.z+flight.z}
    B={x:B.x+flight.x,y:B.y,z:B.z+flight.z}
  }
  const turn=returnRun(e,A,B)
  if(turn){A=turn.a;B=turn.b}
  // Cochrane Street's stair survey runs just inside the shared divider.
  // Allow the moving path its full width, keeping the steps on the right.
  if(cochraneStair(e)){
    const {x,z}=stairOffset(e)
    const shift=(p:P)=>({...p,x:p.x+x,z:p.z+z})
    A=shift(A);B=shift(B)
  }
  const dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,H=Math.hypot(dx,dz),D=Math.hypot(H,dy)
  if(H<.15||D>160)return
  const ux=dz/H,uz=-dx/H,x=(A.x+B.x)/2,y=(A.y+B.y)/2,z=(A.z+B.z)/2
  const y0=atlas.ground(x,z)
  const escalator=e.kind===8||e.kind===9,mid=hub(e),steps=e.kind===12||escalator&&Math.abs(dy/H)>.16
  const terrace=x>-139&&x<30&&z<12&&z>-72
  const piazza=bay&&e.kind===12&&piazzaFlight(A,B)
  if(terrace&&e.kind===2)return
  // The 70 cm gallery link is tagged as stairs but its surveyed ends
  // have the same level. Do not put a raised nosing across this door.
  if(e.kind===12&&H<.71&&Math.abs(dy)<.001&&Math.hypot(x+83.1,z-83.15)<.08)return
  // The lower Heritage entrance segments are a single shallow
  // threshold on the piazza. A stair flight here leaves a lone handrail.
  if(bay&&e.kind===12&&z>146&&z<157&&x> -70&&x< -26&&y<3.7&&Math.abs(dy)<.11)return
  if(e.kind===12&&e.name==='梳士巴利花園樓梯'&&Math.abs(dy)<.01)return
  if(splitStair(e)&&Math.abs(dy)<.05)return // single level turn at the bottom
  const ground=y-y0
  if(!escalator&&!steps&&!mid&&!spanSlab(atlas,e,A,B,ground))return
  const w=flight?.width??turn?.w??(span||typeWidth(e))
  if(mid&&escalator&&H>3){
    coveredWalk(k,A,B,w)
    const piers=Math.floor(H/10)
    for(let i=0;i<piers;i++){
      const t=(i+.5)/piers,px=mix(A.x,B.x,t),py=mix(A.y,B.y,t),pz=mix(A.z,B.z,t),h=atlas.ground(px,pz)
      if(h<py-.8)k.block(0x918c82,px,(py+h)*.5-.2,pz,.53,py-h-.31,.78,[0,Math.atan2(dx,dz),0])
    }
    return
  }
  const rot=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(dy,H),Math.atan2(dx,dz),0,'YXZ'))
  const level:V=[0,Math.atan2(dx,dz),0]
  const slab=(color:number|T.Material,u:number,h:number,width:number,height:number,lit=false)=>
    k.form(box,color,[x+ux*u,y+h,z+uz*u],[width,height,D+.06],rot,0xffffff,lit)
  // The survey deck varies by up to 33 mm around the walking line. Keep
  // the support beneath it, with its underside and the walk rig unchanged.
  const inset=salisburySlabInset(e)
  if(steps||escalator)slab(escalator?0x373e43:stair,0,steps?-.24:-.14-inset/2,w,steps?.3:.26-inset)
  else k.form(box,stone,[x,y-.14-inset/2,z],[w,.26-inset,D+.06],rot,stair)
  if(flight?.landing){
    k.form(box,stone,[x,y-.116,z],[w,.216,H+.018],level,stair)
    return
  }
  const flatTurn=!!turn&&dy===0
  if(flatTurn){
    k.form(box,stone,[x,y-.116,z],[w,.216,H+.018],level,stair)
    // Fill the shoulders between the wide flights and the narrower
    // turning bay without extending under the higher arcade next door.
    for(const dir of [-1,1]){
      const t=dir*(H/2+.43)/H
      k.form(box,stone,[x+dx*t-ux*.42,y-.117,z+dz*t-uz*.42],[.64,.216,.88],level,stair)
    }
  }
  if(steps&&close&&!flatTurn){
    const n=treadCount(H,dy)
    // The surveyed line may start at either end. Place each warning
    // strip on the exposed downhill lip where descending walkers see it.
    const nose=(e.kind===12&&dy<0?-1:1)*.386/n
    // The Chatham stair is cast on the original sloped surface. Match the
    // uphill edge of each tread so the plane cannot show through a riser.
    const highEdge=e.kind===12&&Math.hypot(A.x-stationFlight.x,A.z-stationFlight.z)<.05
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,px=mix(A.x,B.x,t),py=mix(A.y,B.y,highEdge?(i+1)/n:t),pz=mix(A.z,B.z,t)
      if(flight)k.form(box,stone,[px,py-.108,pz],[w-.018,.222,H/n+.02],level,stair)
      else if(piazza)k.block(0xbeaa99,px,py-.108,pz,w-.12,.222,H/n+.02,level)
      else k.block(escalator?0x787f80:i%2?0xaea797:0x9a968d,px,py-.108,pz,w-.12,.222,H/n+.02,level)
      k.block(escalator?0xf9bf34:0xe6bb5e,px-dx*nose,py+.008,pz-dz*nose,w-.15,.012,.044,level)
    }
  }
  // The survey has its own steelwork and piers. Only the walking slab
  // and stair treads are needed inside the two finished footbridges.
  const salisbury=salisburyBridge(e)
  if(salisbury>=2)return
  if(returnLanding(e)){
    if(H>3){
      for(const sign of [-1,1]){
        const u=sign*(w/2-.046)
        slab(teal,u,.093,.09,.176)
        for(const rise of [.49,.79,1.045])slab(metal,u,rise,.043,.043)
        for(let i=0;i<6;i++){
          const t=(i+.5)/6
          k.block(teal,A.x+dx*t+ux*u,y+.52,A.z+dz*t+uz*u,.068,1.045,.068,level)
        }
      }
    }
    return
  }
  if(mainStair(e)||eastStair(e)){
    // A single, unobstructed pedestrian channel between the two cheek walls.
    const point=(t:number,u:number,h:number):V=>[A.x+dx*t+ux*u,A.y+dy*t+h,A.z+dz*t+uz*u]
    const a=dy>0?1:-1,clockFlight=mainStair(e)
    for(const side of [-1,1]){
      const e=(w/2-.096)*side
      if(clockFlight){
        // The Clock Tower flight has clear balustrades. Its old three-metre
        // cheek covered the lower public pier and projected past the slab.
        slab(0xe0ded5,e,-.115,.20,.502)
        quayGlass(k,point,e,H,level)
      }else{
        slab(0x94877b,e,-.487,.27,2.99)
        slab(0xd1cabb,e,1.036,.322,.091)
      }
      for(const h of [.906,.618]){
        k.line(metal,point(-.012,e-side*.255,h),point(1.015,e-side*.255,h),.033)
        for(const p of [0,1])k.line(metal,point(p+(2*p-1)*.012,e-side*.255,h),point(p+(2*p-1)*.012,e,h),.031)
      }
      for(let i=0;i<=7;i++){
        const t=(i+.32)/7.68
        for(const h of [.906,.618]){
          k.line(0x464b46,point(t,e-side*.255,h),point(t,e-side*.255,h-.052),.018)
          k.line(0x464b46,point(t,e-side*.255,h-.052),point(t,e,h-.052),.017)
        }
        const [x,y,z]=point(t,e-side*.141,.306)
        k.block(0x5c554e,x,y,z,.027,.114,.33,level)
        k.lit(0xffe5aa,x-ux*side*.017,y-.015,z-uz*side*.017,.018,.043,.221,level)
      }
      slab(0x756f68,e-side*.173,.078,.132,.186)
    }
    const n=Math.ceil(Math.abs(dy)/.157)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n
      for(const v of [-1,1]){
        const [px,py,pz]=point(t-a*.29/n,v*w*.249,.009)
        k.block(0x544d44,px,py,pz,w*.427,.014,.023,level)
      }
    }
    for(const i of [0,1]){
      // Seat the upper landing on the terrace side of the final riser.
      const offset=i===(dy>0?1:0)?a*(.37/2-.01):0
      const [x,y,z]=point(i,0,-.127)
      k.block(0xad9f89,x+dx*offset/H,y,z+dz*offset/H,w,.22,.37,level)
    }
    return
  }
  if(cochraneStair(e)&&H>4)slab(0x686964,w*.5+.195,-.46,.54,.45)
  const rising=e.kind===12&&Math.abs(dy)>.083
  const rails=flatTurn||escalator||rising||D>5.5&&(mid||e.kind===2||terrace||Math.abs(dy)>1.2)
  if(rails)for(const sign of [-1,1]){
    if(flatTurn&&sign<0)continue
    // The short cross-bridges at Caine Road open onto the next escalator.
    if(e.kind===2&&e.name==='些利街'&&((Math.abs(x-1775.9)<.1&&sign>0)||(Math.abs(x-1786.65)<.1&&sign<0)))continue
    const u=sign*(w/2-.05)
    if(piazza){
      slab(0xad9384,u,-.037,.144,.31)
      piazzaRail(k,A,B,ux*u,uz*u)
      continue
    }
    if(cochraneStair(e)&&sign>0){
      // Stop the inner rail before the landing so that cross traffic can turn.
      const n=Math.ceil(H/1.67)
      for(const [height,width,depth,color] of [[.1,.105,.2,teal],[.58,.04,.046,0xaabdbd],[1.024,.064,.069,0xc4cbc8]]){
        k.form(box,color,[x+ux*u,y+height,z+uz*u],[width,depth,D-1.56],rot)
      }
      for(let j=0;j<=n;j++){
        const t=(.78+(D-1.56)*j/n)/D
        k.block(teal,A.x+dx*t+ux*u,A.y+dy*t+.51,A.z+dz*t+uz*u,.056,1.02,.06,level)
      }
      continue
    }
    const [start,end]=railSpan(e,A.y,H,sign),t=(start+end)/2
    const rail=(color:number|T.Material,h:number,width:number,height:number)=>
      k.form(box,color,[A.x+dx*t+ux*u,A.y+dy*t+h,A.z+dz*t+uz*u],[width,height,D*(end-start)+.06],rot)
    rail(escalator?0x485c60:teal,escalator?.4:.12,.12,escalator?.84:.24)
    rail(escalator?0x19262a:metal,1.022,.116,.092)
    if(bay&&gardenFlight(e)){
      // Concrete cheeks retain the lower path. Turn the handrail level
      // over the landings so its last post sits on horizontal stone.
      const {returnLength:r,footing}=gardenRail
      rail(0x948f83,-.132,footing,.46)
      for(const [p,dir] of [[A,-1],[B,1]] as const){
        const a=dir*dx*r/H,b=dir*dz*r/H
        const x=p.x+u*ux+a/2,z=p.z+u*uz+b/2
        k.block(0xa19b8f,x,p.y-.128,z,footing,.461,r+.022,level)
        k.block(metal,x,p.y+1.022,z,.115,.091,r+.062,level)
        k.block(0xadbec0,x,p.y+.59,z,.043,.039,r+.04,level)
        k.block(teal,x+a/2,p.y+.536,z+b/2,.065,1.034,.064,level)
      }
    }
    if(escalator){
      slab(0xded4be,u,.88,.097,.18)
      // At J2 the street meets a level comb plate. End the luminous
      // incline below that plate instead of projecting it into the air.
      if(e.kind===8&&Math.hypot(A.x-j2.x,A.z-j2.z)<.01){
        const offset=u-.088*sign
        k.form(box,0xf0ce83,[x+ux*offset,y+.186,z+uz*offset],[.015,.04,D-1.16],rot)
      }else{
        slab(0xffd78e,u-.088*sign,.186,.015,.054,true)
        if(close)slab(0xf4bb30,u-.23*sign,.065,.049,.034)
      }
      if(close){
        slab(metal,u+.08*sign,.665,.027,.055)
      }
    }else rail(0xadbec0,.59,.043,.039)
    if(close||mid){
      const n=Math.max(1,Math.round(D/(escalator?2.4:1.7)))
      for(let i=0;i<=n;i++){
        const t=mix(start,end,i/n)
        k.block(teal,mix(A.x,B.x,t)+u*ux,mix(A.y,B.y,t)+.53,mix(A.z,B.z,t)+u*uz,.065,1.045,.064,level)
      }
    }
  }
  if(salisbury)return
  if((mid||escalator)&&(e.flags&1||mid)&&D>4.5){
    const r=w/2+.32
    for(const s of [-1,1]){
      slab(0x4c7772,s*r,3.23,.13,.155)
      slab(0x648e83,s*r/2,3.29,r+.1,.08)
      slab(0xffebc1,s*(r-.31),3.135,.078,.043,true)
    }
    const count=Math.ceil(H/(mid?5.4:4.8))
    for(let j=0;j<count;j++){
      const t=j/count
      k.block(0x4b6d6b,mix(A.x,B.x,t),mix(A.y,B.y,t)+3.17,mix(A.z,B.z,t),r*2,.135,.11,level)
      for(const s of [-1,1]){
        const cx=mix(A.x,B.x,t)+ux*s*(r-.22),cz=mix(A.z,B.z,t)+uz*s*(r-.22),cy=mix(A.y,B.y,t)
        k.block(teal,cx,cy+1.66,cz,.128,3.3,.13,level)
      }
    }
  }
  if(ground>1.42&&!terrace){
    const m=Math.floor(D/10)
    // The pier stair columns meet the centre of the sloping slab. Their
    // downhill corners otherwise protrude through the horizontal treads.
    const pierStairs=e.kind===12&&(pierStairTop(A)||pierStairTop(B))
    for(let i=0;i<m;i++){
      const t=(i+.5)/m,px=mix(A.x,B.x,t),py=mix(A.y,B.y,t),pz=mix(A.z,B.z,t),h=atlas.ground(px,pz)
      const lower=pierStairs||e.name==='１８８１扶手電梯'||e.name==='香港文化中心樓梯'||e.name==='香港文化中心平台斜道'
      const top=py-(lower?.24:.005),bottom=h-.255
      if(h<py-.63)k.block(0x939186,px,(top+bottom)*.5,pz,.53,top-bottom,.76,level)
    }
  }
}
// Pier 7 already draws the entrance tiles and both sloping shoulders.
function onPierApron(atlas:Atlas,p:P){
  const floor=centralApronFloor(atlas,p.x,p.z)
  return floor!==undefined&&Math.abs(floor-p.y)<.001
}
// Retaining walls where a sloped street is substantially higher than
// the interpolated terrain. A separate slab keeps cut-throughs below open.
function landing(k:Kit,atlas:Atlas,stone:T.Material,a:P,b:P,ramp:boolean){
  if(pierLanding(a,b))return // The pier apron follows actual pavement instead.
  const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y
  const H=Math.hypot(dx,dz)
  if(H<.09)return
  const X=(a.x+b.x)*.5,Z=(a.z+b.z)*.5,Y=(a.y+b.y)*.5
  if(Math.abs(Y-6.5)<.1&&X> -6&&X<1&&Z< -48&&Z> -56)return
  const climb=Y-atlas.ground(X,Z)
  if(!raisedSlab(atlas,a,b,climb))return
  if(onPierApron(atlas,a)&&onPierApron(atlas,b))return
  const rot=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(dy,H),Math.atan2(dx,dz),0,'YXZ'))
  const strip=bay?heritageStrip(a,b):undefined,cut=westCut(a,b)
  const w=strip?.width??(ramp?podiumRampHalfWidth*2:Z< -1500&&X>1800?4.55:2.75-cut)
  // Keep the ordinary overlap at far joints, but stop the pier gallery
  // just over the top riser instead of covering part of its last tread.
  const head=bay&&galleryStart(a)
  if(head){
    const {x,z,y,u,v,half,run}=stairHead
    const mid=(run-.01)/2
    k.form(box,stone,[x+mid*u,y-.111,z+mid*v],[half*2,.2,run+.01],[0,Math.atan2(u,v),0],0x9c9892)
  }
  const start=strip?.start??(head?-stairHead.inset:pierStairTop(a)?.01:.16),end=strip?.end??(pierStairTop(b)?.01:.16)
  const span=Math.hypot(H,dy),length=span+start+end,shift=(end-start)/(2*span)
  const across=(strip?.offset??(-cut/2))/H
  const centre=(drop:number):V=>[X+dx*shift+dz*across,Y+dy*shift-drop,Z+dz*shift-dx*across]
  // At the East Waterfront Podium Garden the broad fitted terrace
  // supplies the finished face. Recess only its backing strips, so the
  // angled ends do not make a second set of narrow ridges in the tiles.
  const garden=bay&&!ramp&&Y>=15.09&&Y<15.41&&X> -675&&X< -598&&Z>252&&Z<341
  k.form(box,stone,centre(garden?.13:.111),[w,.2,length],rot,0x9c9892)
  k.form(box,0x706e6b,centre(.30),[w-.18,.206,length],rot)
  if(bay&&podiumLanding(a,b))return
  if(climb>1.4){
    const n=Math.max(1,Math.ceil(H/9))
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=mix(a.x,b.x,t),y=mix(a.y,b.y,t),z=mix(a.z,b.z,t)
      const h=atlas.ground(x,z)
      if(y-h>.55)k.block(0x777675,x,(y+h)/2-.2,z,.87,y-h,.91)
    }
  }
}
export function crossings(scene:T.Scene,atlas:Atlas,light?:Light){
  const stone=landingMaterial(light)
  alignShelley(atlas)
  const cache=new Map<number,{group:T.Group;last:number}>()
  const chunk=92
  const sectors=new Map<number,Edge[]>()
  const point=(x:number,z:number)=>Math.floor(z/chunk)*10000+Math.floor(x/chunk)
  for(const e of atlas.paths.edges){
    if(!overhead(e)&&!raisedPath(e)||pierTowerEdge(e))continue
    const a=e.line[0]
    if(a.x>850&&a.x<915&&a.z< -700&&a.z> -805&&e.line.every(p=>{
      const {x,z}=terminalFrame(-1).local(p.x,p.z)
      return x>8.6&&x<17.95&&z>46&&z<92
    }))continue
    const sector=point(a.x,a.z)
    if(!sectors.has(sector))sectors.set(sector,[])
    sectors.get(sector)!.push(e)
  }
  const overheads=new Kit(scene)
  stairLandings(overheads)
  if(bay){apronBanks(overheads);westGallery(overheads,atlas);stationTurnMesh(overheads,stone);podiumGarden(overheads)}
  if(bay)oceanSteps(overheads,atlas,stone)
  if(bay)museaMesh(overheads,stone,atlas)
  pierBridgeMesh(overheads,atlas)
  pierTowersMesh(overheads,atlas)
  const sharedRoof=new Set<Edge>()
  // In this part of the survey both travel directions of a moving walkway
  // have distinct centre lines, sometimes less than a metre apart.
  const pairs=atlas.paths.edges.filter(e=>e.kind===9&&(e.flags&2))
  const middle=(a:P,b:P)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,z:(a.z+b.z)*.5})
  for(const a of pairs){
    if(sharedRoof.has(a))continue
    const first=a.line[0],last=a.line.at(-1)!
    const b=pairs.find(e=>e!==a&&!sharedRoof.has(e)&&
      Math.hypot(e.line[0].x-last.x,e.line[0].z-last.z)<3.1&&
      Math.hypot(e.line.at(-1)!.x-first.x,e.line.at(-1)!.z-first.z)<3.1)
    if(!b)continue
    const c=new Journey(a.line),d=new Journey(b.line.slice().reverse())
    const gap=distance(c.at(c.length/2),d.at(d.length/2))
    const n=Math.max(a.line.length-1,b.line.length-1)
    const point=(i:number)=>middle(c.at(c.length*i/n),d.at(d.length*i/n))
    for(let i=1;i<=n;i++)construct(overheads,atlas,stone,a,point(i-1),point(i),true,Math.min(3.26,gap+1.35))
    sharedRoof.add(a);sharedRoof.add(b)
  }
  for(const e of atlas.paths.edges){
    if(!overhead(e)||sharedRoof.has(e))continue
    const a=e.line[0]
    if(!hub(e)&&!(a.x>-140&&a.x<40&&a.z>-74&&a.z<15))continue
    for(let i=1;i<e.line.length;i++)construct(overheads,atlas,stone,e,e.line[i-1],e.line[i],true)
  }
  overheads.end()
  const neighbourhood=bridgeWindow(drawRange)
  let frame=0,lastKey=-Infinity
  return (p:XYZ)=>{
    const key=point(p.x,p.z)
    if(key===lastKey)return
    frame++;lastKey=key
    for(const entry of cache.values())entry.group.visible=false
    for(const offset of neighbourhood){
      const n=key+offset.key
      if(!sectors.has(n))continue
      if(!cache.has(n)){
        const group=joint(scene),k=new Kit(group)
        for(const e of sectors.get(n)!){
          const a=e.line[0]
          const star=bay?alleyFlight(e):0
          if(star){
            if(star===1)starSteps(k,atlas,stone)
            continue
          }
          if(bay&&artFlight(e)){artSteps(k,stone);continue}
          if(bay&&domeFlight(e)){domeSteps(k);continue}
          if(subwayMesh(k,e,stone))continue
          if(raisedPath(e)){
            if(bay&&artTurn(e)){
              artLanding(k,stone)
              continue
            }
            for(let m=1;m<e.line.length;m++)landing(k,atlas,stone,e.line[m-1],e.line[m],bay&&podiumRampSegment(e,m))
            continue
          }
          if(hub(e)||a.x>-140&&a.x<40&&a.z>-74&&a.z<15)continue
          for(let m=1;m<e.line.length;m++)construct(k,atlas,stone,e,e.line[m-1],e.line[m],true)
        }
        k.end()
        cast(group)
        cache.set(n,{group,last:frame})
      }
      const entry=cache.get(n)!
      entry.group.visible=offset.visible;entry.last=frame
    }
    for(const [n,entry] of cache){
      if(frame-entry.last<=5)continue
      entry.group.removeFromParent()
      entry.group.traverse(mesh=>{if(mesh instanceof T.InstancedMesh)mesh.dispose()})
      cache.delete(n)
    }
  }
}

// The Clock Tower junction is one level landing. Its four uncovered corners
// need short walls, leaving all approaches unobstructed. The U-shaped stair
// farther east has a single shared landing extending under the deck.
function stairLandings(k:Kit){
  const panel=(at:typeof junction,x:number,z:number,y:number,w:number,d:number,angle:number)=>{
    const [px,pz]=at(x,z)
    k.block(0x8f8277,px,y-.207,pz,w,.36,d,[0,angle,0])
    k.block(0xc2b8a8,px,y-.037,pz,w+.008,.078,d+.008,[0,angle,0])
  }
  for(const args of landings)panel(...args)
  const guard=(a:number[],b:number[],y:number)=>{
    const [x,z]=a,[u,v]=b
    const n=Math.ceil(Math.hypot(u-x,v-z)/1.38)
    for(let i=0;i<=n;i++){
      const [px,pz]=[mix(x,u,i/n),mix(z,v,i/n)]
      k.line(teal,[px,y,pz],[px,y+1.02,pz],.04)
    }
    for(const h of [.14,.58,1.03])k.line(h<.2?teal:metal,[x,y+h,z],[u,y+h,v],h<.2?.102:h>.9?.049:.026)
  }
  for(const {a,b,y} of landingRails)guard(a,b,y)
}
