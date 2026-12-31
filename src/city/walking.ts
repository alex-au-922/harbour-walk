import {oceanFloor} from './oceanStair.ts'
import {alleyFlight,alleyFloor} from './starAlley.ts'
import {piazzaFoot,towerSection} from './heritageSteps.ts'
import { wanChaiFloor } from './wanChai.ts'
import { subwayFloor, insideP1Wing } from './subway.ts'
import { bankHeight } from './apronBanks.ts'
import { stanfordStair } from './stanfordStair.ts'
import { modyBridgeFloor } from './modyBridge.ts'
import { stationTurnLink, stationTurnFloor } from './stationTurn.ts'
import { salisburyRamp } from './salisbury.ts'
import { bridgeMouth, bridgeSection } from './bridgeStairs.ts'
import { towerFloor, towerSlide, pierTowerEdge } from './pierTowers.ts'
import { artFlight, entranceFloor } from './artSite.ts'
import { bridgeSlide, bridgeApronFloor, pierBridgeFloor } from './pierBridge.ts'
import { lerp, mix, type P, type Atlas, Journey, type Edge } from './atlas.ts'
import { limits, type Place } from './city.ts'
import { plan } from './itinerary.ts'
import { heritageStrip } from './quayClearance.ts'
import { inTerrace, overQuay, upper, landingFloor } from './deck.ts'
import { bay, coastArea } from './coverage.ts'
import { galleryStart, stairHead, eastPodiumFloor, podiumRampSegment, podiumRampHalfWidth } from './eastPodium.ts'
import { onPromenade, promenadeFloor } from './shoreWalk.ts'

export * from './spans.ts'
import { returnRun, westCut } from './cultureStairs.ts'
import { anchorFloor } from './anchorSite.ts'
import { domeFloor, domeFlight } from './domeWalk.ts'
import { wheelStep } from './wheelTrip.ts'
import { overhead, raisedPath, treadCount, raisedSlab, spanSlab, typeWidth, cochraneStair, stairOffset, eastStair, mainStair, splitStair } from './spans.ts'
import { barriers } from './barriers.ts'
import {westInterior} from './westWalk.ts'
import { enclosed } from './arrivalWalls.ts'
import { terminalFloor } from './terminalFloor.ts'
import { pierFloor, pierLobby, pierStairBlocked, behindPierCounter } from './pierPassage.ts'
import { trafficStep } from './trafficSafety.ts'
import { aroundVisitors, crossingStep, firstContact, openArrival, passVisitors, type VisitorBody } from './visitorContact.ts'
export { trafficStep }
function blockedFixture(x:number,y:number,z:number){
  if(y<6&&x<5&&x>-54&&z<4&&z>-48){
    for(const [u,v] of [[-9.95,-9.29],[-36.65,-32.31]]){
      const dx=x-u,dz=z-v
      const a=.758*dx+.652*dz,b=-.652*dx+.758*dz
      if(Math.abs(a)<14.23&&Math.abs(b)<3.63)return true
      if(Math.abs(a)<11.2&&(Math.abs(b)-5.78)**2+(a-5.22*Math.round(a/5.22))**2<.55**2)return true
    }
  }
  return false
}

// Match the footprint of the slab or tread in crossings.ts. A graph
// endpoint may be shared across several approaches. Its search radius
// is not a continuation of the deck around that corner.
function supported(atlas:Atlas,edge:Edge,a:P,b:P,h2:number,dot:number,side:number,width?:number){
  const run=Math.sqrt(h2),rise=b.y-a.y,length=Math.hypot(run,rise)
  const mid=()=>(a.y+b.y)/2-atlas.ground((a.x+b.x)/2,(a.z+b.z)/2)
  // The top face of a sloped slab shifts along the span by its
  // half-thickness times the grade. Measure both end caps from it.
  const along=(dot/h2-.5)*length
  if(raisedPath(edge)){
    if(galleryStart(a)&&dot<stairHead.inset*run)return false
    const strip=heritageStrip(a,b)
    if(strip)return Math.abs(side/run-strip.offset)<=strip.width/2&&dot/run>=-strip.start&&dot/run<=run+strip.end
    return run>=.09&&side<=run*(1.375-westCut(a,b))&&side*side<=h2*1.375**2&&raisedSlab(atlas,a,b,mid())&&
      Math.abs(along+.1*rise/run)<=length/2+.16
  }
  if(run<.15||length>160)return false
  // The flat link in this return stair is represented by landingFloor.
  if(splitStair(edge)&&Math.abs(rise)<.05)return false
  if(edge.kind===12&&edge.name==='梳士巴利花園樓梯'&&Math.abs(rise)<.01)return false
  const half=(width??typeWidth(edge))*.5
  if(edge.kind===12||(edge.kind===8||edge.kind===9)&&Math.abs(rise/run)>.16){
    // The two terrace flights have a 37 cm ledge at either end,
    // centred on the bottom riser and offset 17.5 cm at the top.
    const ledge=mainStair(edge)||eastStair(edge)
    const start=ledge?(rise<0?.36:.185):.01,end=ledge?(rise>0?.36:.185):.01
    return side*side<=h2*(half-.06)**2&&dot>=-start*run&&dot<=h2+end*run
  }
  if(edge.kind!==8&&edge.kind!==9&&!spanSlab(atlas,edge,a,b,mid()))return false
  return side*side<=h2*half**2&&Math.abs(along+.13*rise/run)<=length/2+.03
}

// A projected point outside the actual end of a span cannot outrank a
// flight directly underfoot. Limit the height change before scoring; the
// closest path in plan view may belong to a completely different storey.
type Contact = {y:number,passage:boolean}
function contact(atlas:Atlas,x:number,z:number,previous:number):Contact {
  const ground=atlas.ground(x,z)
  const alley=bay?alleyFloor(atlas,x,z):undefined
  if(alley!==undefined)return {y:alley,passage:true}
  const dome=bay?domeFloor(x,z):undefined
  if(dome!==undefined)return {y:dome,passage:false}
  const plaza=anchorFloor(x,z,ground)
  if(plaza!==undefined)return {y:plaza,passage:false}
  const pier=previous<5.12?pierFloor(x,z,ground):undefined
  if(pier!==undefined)return {y:pier,passage:false}
  if(previous>8.32&&previous<9.3&&inTerrace(x,z))return {y:upper,passage:true}
  const landing=landingFloor(x,z,previous)??(bay?stationTurnFloor(x,z,previous):undefined)
  if(landing!==undefined)return {y:landing,passage:true}
  const podium=bay?eastPodiumFloor(x,z,previous):undefined
  let best=Infinity,y=0,passage=false,stairMouth=false
  const harbour=overQuay(x,z)
  for(const edge of atlas.paths.nearby(x,z)){
    const kind=edge.kind,flight=kind===12||kind===8||kind===9
    if(pierTowerEdge(edge)||bay&&(domeFlight(edge)||alleyFlight(edge)||stationTurnLink(edge)))continue
    if(harbour&&kind===2)continue // The slab has physical stair openings.
    const walkway=overhead(edge)
    // At the top of the garden flight the supporting terrace is just
    // over a metre above the mesh. Its far end joins the mesh flush.
    // Follow its actual face as it separates from the earth. There is
    // no person-height passage underneath this short approach.
    const garden=bay&&!walkway&&edge.name==='梳士巴利花園'&&
      Math.abs(edge.line[0].x+337.1)<.05&&Math.abs(edge.line[0].z-3.2)<.05
    const onGround=Math.abs(previous-ground)<.28
    if(!walkway&&(!raisedPath(edge)||onGround&&!garden))continue
    if(!walkway&&harbour&&Math.abs(edge.line[0].y-6.5)<.1)continue
    const museumStair=bay&&artFlight(edge)
    const surveyed=bay&&bridgeMouth(edge)
    const half=walkway?typeWidth(edge)*.5:1.39
    const offset=flight&&cochraneStair(edge)?stairOffset(edge):null
    const xx=offset?x-offset.x:x,zz=offset?z-offset.z:z
    for(let i=1;i<edge.line.length;i++){
      const turn=flight?returnRun(edge,edge.line[i-1],edge.line[i]):undefined
      const a=turn?.a??edge.line[i-1],b=turn?.b??edge.line[i]
      const dx=b.x-a.x,dz=b.z-a.z,H=dx*dx+dz*dz
      if(H<.004)continue
      // The glass-sided flights sit off the graph centre. Use the same
      // section as the rendered treads and the two handrails, including
      // the outer part of each landing beyond the nominal 2.30 m width.
      const tower=bay&&flight?towerSection(edge,a,b):undefined
      const section=surveyed&&flight?bridgeSection(edge,a,b):tower
      const u=xx-a.x-(section?.x??0),v=zz-a.z-(section?.z??0)
      const side=u*dz-v*dx
      if(side*side>H*(section?section.width/2:half+.04)**2)continue
      // Project between the same two mitred edges as the curved treads.
      const dot=tower?(u*dx+v*dz-tower.start*side)*H/(H+(tower.end-tower.start)*side):u*dx+v*dz
      const t=Math.min(1,Math.max(0,dot/H))
      const end=(dot-t*H)**2/H
      const pierMouth=kind===12&&edge.name.includes('碼頭')&&Math.min(a.y,b.y)<5
      const pad=flight?(edge.name==='中環碼頭海濱長廊樓梯'?.12:pierMouth?2.22:eastStair(edge)?1.32:.85):half
      if(end>pad*pad)continue
      const level=mix(a.y,b.y,t),diff=Math.abs(level-previous)
      if(diff>(museumStair?.235:flight?.78:.69))continue
      // The return branches meet only on their cross-landings. A step
      // across the narrow gap cannot transfer to a different storey.
      if(bay&&podiumRampSegment(edge,i)){
        if(diff>.28||side*side>H*podiumRampHalfWidth**2||!supported(atlas,edge,a,b,H,dot,side))continue
      }
      if(!flight&&level<ground-.41&&!(edge.flags&2))continue
      if(garden){
        if(level<=ground||onGround&&diff>.27)continue
      }else if(!walkway&&level<=ground+.22)continue
      const cap=dot<=.0001||dot>=H-.0001
      // Sideways drift on stairs is allowed up to the rail. A nearby flat
      // centreline or a turn landing must not trap the player at its end.
      const score=diff*diff*.62+side*side/H+end+(cap?.25:0)+(flight?0:walkway?.31:.63)
      if(score>=best)continue
      // At every level, including the eastern footbridge returns, a search
      // radius beyond a shared endpoint must not extend the deck into air.
      if(bay&&!supported(atlas,edge,a,b,H,dot,side,section?.width??turn?.w)){
        // A 2D building wall can cross an open stair entrance. Preserve
        // the passage beyond the lowest riser, at pavement height.
        if(flight&&(dot<0&&a.y<b.y||dot>H&&b.y<a.y))stairMouth=true
        continue
      }
      // At the garden joins, use the landing's nominal level (11 mm
      // above its visible top) only while directly over its footprint.
      best=score;y=podium==null?level+.014:level;passage=walkway
      if(bay&&piazzaFoot(edge))y=Math.max(y,ground+.008)
      // Low outdoor steps in Salisbury Garden share a terrain triangle
      // with the pavement. A tread buried by the path has no tunnel below it.
      if(bay&&kind===12&&edge.name==='梳士巴利花園樓梯'){
        // Match the centre of the last rendered tread at the top edge.
        const rise=Math.abs(b.y-a.y),n=treadCount(Math.sqrt(H),rise)
        y=Math.max(ground+.008,Math.min(y,Math.max(a.y,b.y)-rise/(2*n)+.014))
      }
    }
  }
  // Where the garden and an actual landing overlap, use the upper face.
  if(podium!=null&&(best===Infinity||podium>y))return {y:podium,passage:true}
  // A recognisable surface-level stair can never take the soles below
  // the visible terrain triangle. Preserve independently mapped tunnels.
  if(best<Infinity)return {y:harbour||y>=ground-.19?Math.max(y,ground+.008):y,passage}
  return {y:promenadeFloor(x,z,ground),passage:stairMouth}
}

type Coast={isLand:(x:number,z:number)=>boolean}
export function stepTarget(atlas:Atlas,coast:Coast,x:number,z:number,previous:number,arrival=false):P|undefined{
  if(bay&&!coastArea(x,z))return
  if(x<limits.east+.65||x>limits.west-.65||z<limits.south+.65||z>limits.north-.65)return
  const stair=wheelStep(x,z)
  if(stair!==undefined){
    if(Math.abs(stair-previous)>.4||barriers(atlas).hit(x,stair,z))return
    return {x,y:stair,z}
  }
  const subway=subwayFloor(x,z,previous)
  if(subway!==undefined){
    if(subway===null||barriers(atlas).hit(x,subway,z))return
    return {x,z,y:subway}
  }
  const terminal=terminalFloor(x,z,previous,false,atlas)
  if(terminal!==undefined){
    if(terminal===null||Math.abs(terminal-previous)>.55||barriers(atlas).hit(x,terminal,z))return
    return {x,z,y:terminal}
  }
  if(bay){
    const ocean=oceanFloor(atlas,x,z,previous)
    if(ocean!==undefined){
      if(ocean===null||barriers(atlas).hit(x,ocean,z))return
      return {x,y:ocean,z}
    }
  }
  let level=bay?entranceFloor(x,z,previous)??modyBridgeFloor(x,z,previous)??stanfordStair(x,z,previous):undefined
  if(level===undefined)level=salisburyRamp(x,z,previous)??pierBridgeFloor(atlas,x,z,previous)
  if(level===undefined)level=towerFloor(atlas,x,z,previous)
  if(level!==undefined){
    if(level===null||barriers(atlas).hit(x,level,z))return
    return {x,y:level,z}
  }
  let floor=contact(atlas,x,z,previous)
  // A footprint is only a two-dimensional silhouette. Do not push a walker
  // off a surveyed stair at a pier entrance or through the side of a bridge.
  if(!floor.passage&&Math.abs(atlas.ground(x,z)-previous)<2){
    const p=atlas.walls.push(x,z,.283)
    if(p.x!==x||p.z!==z){
      x=p.x;z=p.z
      if(bay&&!coastArea(x,z))return
      floor=contact(atlas,x,z,previous)
    }
    // A wall can push a pin deeper into a column or kiosk. Only reject
    // ground arrivals, leaving mapped decks and ordinary steps alone.
    if(arrival&&!floor.passage&&(atlas.walls.test(x,z,.00001)||enclosed(atlas.walls,x,z)))return
  }
  const y=bay?bankHeight(x,z,floor.y,previous):floor.y
  if(y===null)return
  if(bay&&(westInterior(x,y,z)||behindPierCounter(x,y,z)||insideP1Wing(x,y,z)))return
  if(Math.abs(y-previous)>1.02||blockedFixture(x,y,z)||pierStairBlocked(x,y,z)||barriers(atlas).hit(x,y,z))return
  if(!floor.passage&&!coast.isLand(x,z)&&!inTerrace(x,z)&&!onPromenade(x,z)&&!pierLobby(x,z)&&y<=atlas.ground(x,z)+.26)return
  if(atlas.submerged(x,z)&&y<atlas.ground(x,z)+.379)return
  return {x,y,z}
}
export function crowdStep(atlas:Atlas,coast:Coast,p:P,target:P,people:readonly VisitorBody[],guide=false,heading?:P){
  return visitorStep(atlas,coast,p,trafficStep(atlas,p,target,guide),people,guide,heading)
}
function visitorStep(atlas:Atlas,coast:Coast,p:P,q:P,people:readonly VisitorBody[],guide=false,heading?:P){
  if(!people.length||p===q)return q
  return passVisitors(p,q,people,(x,z)=>{
    const floor=stepTarget(atlas,coast,x,z,p.y)
    return floor&&trafficStep(atlas,p,floor)
  },guide,heading)
}

// Preserve bridge and tunnel levels. On the Avenue the boardwalk is
// independent of the ground samples interpolated from the seawall.
export function routeFloor(atlas:Atlas,p:P):P{
  const alley=bay?alleyFloor(atlas,p.x,p.z):undefined
  if(alley!==undefined&&Math.abs(p.y-alley)<.55)return {...p,y:alley}
  const dome=bay?domeFloor(p.x,p.z):undefined
  if(dome!==undefined&&Math.abs(p.y-dome)<.55)return {...p,y:dome}
  const hall=wanChaiFloor(p.x,p.z,p.y)
  if(hall!=null&&Math.abs(p.y-hall)<.55)return {...p,y:hall}
  const subway=subwayFloor(p.x,p.z,p.y)
  if(subway!=null)return {...p,y:subway}
  const stair=wheelStep(p.x,p.z)
  if(stair!==undefined)return {...p,y:stair}
  if(p.x>770&&p.x<915&&p.z< -670){
    const deck=terminalFloor(p.x,p.z,p.y,false,atlas)??towerFloor(atlas,p.x,p.z,p.y)
    if(deck!=null&&Math.abs(deck-p.y)<.78)return {...p,y:deck}
    const apron=bridgeApronFloor(atlas,p.x,p.z)
    if(apron!==undefined&&p.y<5.5)return {...p,y:apron}
  }
  const ground=atlas.ground(p.x,p.z)
  // Between survey vertices a guided walk may sit several decimetres
  // above the pavement, even where free walking is perfectly flush. If
  // there is no corresponding slab, use the same terrain triangle for
  // both. Do not flatten an overpass, a stair or an underground route.
  if(bay&&atlas.paths&&p.y>ground+.008&&p.y-ground<.5){
    const floor=contact(atlas,p.x,p.z,p.y)
    if((!floor.passage||floor.y===ground)&&Math.abs(floor.y-p.y)<.5)return {...p,y:floor.y}
  }
  const y=ground-p.y<1.55?Math.max(p.y,ground):p.y
  return {x:p.x,z:p.z,y:Math.abs(p.y-5)<1.55?promenadeFloor(p.x,p.z,y):y}
}

// An offset needs a continuous strip of legal floor. An endpoint on
// the other side of a rail, or pushed by a wall, is not a usable exit.
function localFloor(atlas:Atlas,coast:Coast,p:P,x:number,z:number){
  const n=Math.max(1,Math.ceil(Math.hypot(x-p.x,z-p.z)/.16))
  let q=p
  for(let i=1;i<=n;i++){
    const u=mix(p.x,x,i/n),v=mix(p.z,z,i/n)
    const next=stepTarget(atlas,coast,u,v,q.y)
    if(!next||Math.abs(next.y-q.y)>.45||Math.abs(next.x-u)+Math.abs(next.z-v)>1e-5)return
    q=next
  }
  return q
}

// A short join can cross a thin wall even when both endpoints pass a
// floor test. Sweep from the friend's actual storey, as on a ferry deck.
export function joinFloor(atlas:Atlas,coast:Coast,p:P,x:number,z:number){
  return localFloor(atlas,coast,p,x,z)
}

// A map centreline may graze a rail or an exhibit. Prefer the exact pin,
// then try a half-metre neighbourhood on the same level. Count wall push
// toward the radius and reject an unsupported target above a lower floor.
export function arrivalFloor(atlas:Atlas,coast:Coast,p:P){
  const floor=routeFloor(atlas,p)
  // Pin heights can predate a terrain correction. Never project across
  // a storey onto the Wheel platform or a promenade beneath a bridge.
  const y=Math.abs(floor.y-p.y)<1.55?floor.y:p.y
  const sample=(x:number,z:number)=>{
    const hit=stepTarget(atlas,coast,x,z,p.y,true)??(y!==p.y?stepTarget(atlas,coast,x,z,y,true):undefined)
    if(!hit)return
    // A first wall push at a corner can leave the capsule in another wall.
    const q=localFloor(atlas,coast,hit,hit.x,hit.z)
    if(!q)return
    const gap=Math.min(Math.abs(q.y-p.y),Math.abs(q.y-y))
    if(Math.hypot(q.x-p.x,q.z-p.z,gap)<=.500001)return q
  }
  const here=sample(p.x,p.z)
  if(here)return here
  for(let r=.125;r<=.5;r+=.125){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      const q=sample(p.x+r*Math.cos(a),p.z+r*Math.sin(a))
      if(q)return q
    }
  }
}

export function settleVisitors(atlas:Atlas,coast:Coast,p:P,people:readonly VisitorBody[]){
  if(!people.length)return
  const q=openArrival(p,people,(a,x,z)=>{
    const b=localFloor(atlas,coast,a,x,z)
    if(b&&trafficStep(atlas,a,b)===b)return b
  })
  if(q&&q!==p)Object.assign(p,q)
}

export type GuideRoute={line:Journey;goal:P;progress:number;bypass?:{end:number;points:P[]}}
const span=(a:P,b:P)=>Math.hypot(b.x-a.x,b.z-a.z)

// An accelerated frame can span a turn. Check the chord, not just
// the two endpoints, before cutting a corner or leaving a detour.
function clearGuide(atlas:Atlas,a:P,b:P){
  if(!atlas.paths)return true
  const rails=barriers(atlas)
  const length=span(a,b),n=Math.max(1,Math.ceil(length/.075))
  // Cover the gap halfway between samples, including a tangent contact
  // with a narrow post. At full stride this adds at most 2.3 mm.
  const radius=Math.hypot(.306,length/(2*n))
  for(let i=1;i<=n;i++){
    const t=i/n,x=mix(a.x,b.x,t),z=mix(a.z,b.z,t)
    if(bay&&!coastArea(x,z)||rails.hit(x,mix(a.y,b.y,t),z,radius))return false
  }
  return true
}

// The bypass search can drop intermediate points. Check its longer
// chords with the same swept radius as an actual guided step.
function guideFloor(atlas:Atlas,coast:Coast){
  return (a:P,x:number,z:number)=>{
    const q=localFloor(atlas,coast,a,x,z)
    return q&&clearGuide(atlas,a,q)?q:undefined
  }
}
const shortExit=2.25,bypassLeads=[3.6,4.8,shortExit]

// A rail may separate a free walker from their nearest street. Only
// replace that first projection, never a surveyed segment or a ferry.
// Rejoin through a nearby public vertex on the same network and floor.
function streetEntry(atlas:Atlas,coast:Coast,from:P,goal:P,line:Journey){
  const tip=line.points[1],paths=atlas.paths
  if(!tip||span(from,tip)<.3||span(from,tip)>6||Math.abs(from.y-atlas.ground(from.x,from.z))>.18||
     clearGuide(atlas,from,routeFloor(atlas,tip)))return line
  const start=paths.anchor(from)
  if(!start||span(start.p,tip)>.01)return line
  // Check the normal short detour from where the guide meets the
  // obstacle, which can be several steps ahead when restarting.
  let m=0,near=from
  while(m<line.dist[1]){
    const next=Math.min(m+.05,line.dist[1]),p=routeFloor(atlas,line.at(next))
    if(!clearGuide(atlas,near,p))break
    near=p;m=next
  }
  const floor=guideFloor(atlas,coast)
  for(const lead of bypassLeads){
    if(aroundVisitors(near,routeFloor(atlas,line.at(m+lead)),[],floor))return line
    if(m+lead>=line.length)break
  }
  let best:Journey|undefined
  const seen=new Set<number>()
  for(const edge of paths.nearby(from.x,from.z)){
    if(edge.closed)continue
    for(const [id,p] of [[edge.a,edge.line[0]],[edge.b,edge.line.at(-1)!]] as const){
      if(seen.has(id)||span(from,p)>14||Math.abs(from.y-p.y)>1)continue
      seen.add(id)
      const q=localFloor(atlas,coast,from,p.x,p.z)
      if(!q||Math.abs(q.y-atlas.ground(q.x,q.z))>.18||Math.abs(q.y-routeFloor(atlas,p).y)>.12||
         !paths.connected(from,q))continue
      const back=localFloor(atlas,coast,q,from.x,from.z)
      if(!back||Math.abs(back.y-from.y)>.12)continue
      const onward=paths.route(q,goal)
      if(!onward||(paths.anchor(q)?.d??Infinity)>.05)continue
      // Even a tangent to a rounded handrail end must clear the full
      // swept radius. Keep the same public entry if a short turn fits.
      const entry=clearGuide(atlas,from,q)?[q]:aroundVisitors(from,q,[],floor)
      if(!entry)continue
      const candidate=new Journey([from,...entry,...onward.points.slice(1)])
      if(candidate.length<(best?.length??line.length+42))best=candidate
    }
  }
  return best??line
}

// One stride beside a friend can put the nearest anchor on the other
// side of a long loop. Only shorten a valid walk when the actual ground
// is continuous in both directions and the guide clears the whole span.
export function mapPlan(atlas:Atlas,coast:Coast,from:P,to:Place){
  const legs=plan(atlas.paths,from,to),last=legs.at(-1)
  // At the Central promenade stairs a pavement pin can lie just under
  // the final tread. Keep the selected path and use the same standing
  // height as a walker, only inside the tread's actual footprint.
  if(bay&&last?.type==='walk'&&last.goal===to&&Math.abs(to.y-atlas.ground(to.x,to.z))<.001&&
    atlas.paths.nearby(to.x,to.z).some(e=>!e.closed&&e.kind===12&&e.name==='中環碼頭海濱長廊樓梯'&&
      Math.min(span(to,e.line[0]),span(to,e.line.at(-1)!))<.12)){
    const floor=stepTarget(atlas,coast,to.x,to.z,to.y,true)
    if(floor&&floor.x===to.x&&floor.z===to.z&&floor.y>to.y&&floor.y-to.y<=.18)
      last.goal={...to,y:floor.y}
  }
  const first=legs[0]
  if(bay&&first?.type==='walk')first.line=streetEntry(atlas,coast,from,first.goal,first.line)
  if(!bay||legs.length!==1||legs[0].type!=='walk')return legs
  const run=span(from,to)
  if(run>1.65||legs[0].line.length<=run+1)return legs
  const end=routeFloor(atlas,legs[0].goal)
  if(Math.abs(end.y-from.y)>.24||!clearGuide(atlas,from,end))return legs
  const forward=localFloor(atlas,coast,from,end.x,end.z)
  const back=forward&&localFloor(atlas,coast,end,from.x,from.z)
  if(forward&&back&&Math.abs(forward.y-end.y)<.12&&Math.abs(back.y-from.y)<.12)
    legs[0].line=new Journey([from,end])
  return legs
}

export function guideStep(atlas:Atlas,coast:Coast,p:P,route:GuideRoute,step:number,people:readonly VisitorBody[]){
  const {line,progress}=route
  const at=(m:number)=>routeFloor(atlas,m>=line.length?route.goal:line.at(m))
  const floor=guideFloor(atlas,coast)
  let next=Math.min(line.length,progress+step)
  let target=at(next)
  if(!route.bypass&&!clearGuide(atlas,p,target)){
    const corner=line.dist.find(d=>d>progress+1e-6&&d<next)
    if(corner!==undefined){next=corner;target=at(next)}
  }
  // Recheck the chosen side as walkers move. Keep a successful detour
  // across frames so a group cannot flip the choice at each shoulder.
  if(route.bypass&&firstContact(p,route.bypass.points[0],people))route.bypass=undefined
  if(!route.bypass&&(!clearGuide(atlas,p,target)||people.length&&
     (firstContact(p,target,people)||firstContact(p,at(progress+2.2),people)))){
    for(const lead of bypassLeads){
      const end=Math.min(line.length,progress+lead)
      const goal=at(end)
      const exit=openArrival(goal,people,floor)
      if(!exit||exit!==goal&&end<line.length)continue
      const points=aroundVisitors(p,exit,people,floor)
      if(points){route.bypass={end,points};break}
      // A shorter exit may still fit when the far side is behind a rail.
      if(progress+shortExit>=line.length)break
    }
  }
  const path=route.bypass
  let advance=next-progress
  if(path){
    target=path.points[0]
    const left=path.points.reduce((d,q,i)=>d+span(path.points[i-1]??p,q),0)
    advance=(path.end-progress)*Math.min(step,span(p,target))/Math.max(1e-8,left)
  }
  const length=span(p,target)
  if(length>step){
    const q=lerp(p,target,step/length)
    target=path?floor(p,q.x,q.z)??p:q
    if(!path)advance=next===line.length?0:advance*step/length
  }
  const vehicle=trafficStep(atlas,p,target,true,step)
  let result=visitorStep(atlas,coast,p,vehicle,people,true,at(progress+3))
  const travelled=span(p,result)
  if(travelled>step+1e-8)result=lerp(p,result,step/travelled)
  if(!clearGuide(atlas,p,result)){
    route.bypass=undefined
    return p
  }
  if(result!==target||target===p){
    route.bypass=undefined
    // A bus can be wider than the local bypass. Keep looking beyond
    // its bumper while sliding, without prematurely completing the leg.
    if(vehicle!==target&&result===vehicle&&vehicle!==p&&next<line.length)route.progress=next
    return crossingStep(p,result,people)
  }
  const safe=crossingStep(p,result,people)
  if(safe!==result){
    route.progress+=advance*span(p,safe)/Math.max(travelled,1e-8)
    return safe
  }
  if(path&&length<=step)path.points.shift()
  if(path&&!path.points.length){
    route.progress=path.end
    route.bypass=undefined
  }else route.progress=Math.min(line.length,progress+advance)
  return result
}

export function stride(atlas:Atlas,coast:Coast,p:P,dx:number,dz:number,people:readonly VisitorBody[]=[]){
  const at=(sx:number,sz:number)=>stepTarget(atlas,coast,p.x+sx,p.z+sz,p.y)
  let q=at(dx,dz)
  if(!q){
    const slide=bridgeSlide(p.x,p.z,dx,dz)??towerSlide(p.x,p.z,dx,dz)
    if(slide){
      for(const [u,v] of slide)if((q=at(u,v)))break
    }else if(dx&&dz)q=at(dx,0)||at(0,dz)
  }
  if(q){
    const next=crowdStep(atlas,coast,p,q,people)
    p.x=next.x;p.y=next.y;p.z=next.z
  }
}
