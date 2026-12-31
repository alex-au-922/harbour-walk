import {districtSpace,publicLevel} from './districtSpace.ts'
import {place} from './city.ts'
import {booster,swing,tent,tower} from './carnivalSite.ts'
import {angular,random} from '../world.ts'
import {project,type Atlas,type P} from './atlas.ts'
import {barriers} from './barriers.ts'
import {clearDeck} from './crowdRoutes.ts'
import {pierEdge,upper} from './deck.ts'
import {onPromenade,promenadeFloor} from './shoreWalk.ts'
import {raisedPath,stepTarget} from './walking.ts'
import {visitorStride} from './visitorFormat.ts'
import type {Visitor} from './crowdPlan.ts'

const tau=2*Math.PI
export const roamRadius=16
const inside=(line:number[],x:number,z:number)=>{
  let on=false
  for(let i=2;i<line.length;i+=2){
    const a=line[i-2],b=line[i-1],c=line[i],d=line[i+1]
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))on=!on
  }
  return on
}
const square=(x:number,z:number,pad=0)=>x> -64.45-pad&&x<21+pad&&z> -46-pad&&z<31+pad||
  x>730-pad&&x<789+pad&&z> -1030-pad&&z< -844+pad
// A few metres of paving are available either side of each centreline.
// These are clearance strips, not paths to walk along or turn back on.
const strips=[
  [-332.36,-28.41,-358.98,-51.63,1.82], // Regent ramp
  [-565.2,33.06,-534.36,30.49,3.11], // K11 forecourt
  [-523.02,-25.24,-520.48,16.71,2.47], // K11 passage
]
const stripAt=(x:number,z:number)=>{
  for(const line of strips){
    const [a,b,c,d,r]=line
    const t=project(x,z,a,b,c,d)
    if((x-a-(c-a)*t)**2+(z-b-(d-b)*t)**2<r*r)return line
  }
}
const boardwalk=(x:number,z:number)=>{
  const side=z+70.71+(x+380.08)*.0782
  return x> -519&&x< -378&&side>4.11&&side<10.7||!!stripAt(x,z)
}
const district=(p:P)=>p.y===upper?3:p.x< -300?2:p.x>700?1:0
const height=(atlas:Atlas,p:P&{guide?:unknown;neighbourhood?:boolean},x:number,z:number)=>p.y===upper?upper:p.guide||p.neighbourhood?publicLevel(atlas,x,z):
  x< -300?promenadeFloor(x,z,atlas.ground(x,z)):atlas.ground(x,z)
const bin=(x:number,z:number,y=0)=>Math.floor(x/3)+4096*Math.floor(z/3)+(y===upper?1<<23:0)
class Neighbours {
  private bins=new Map<number,P[]>()
  add(p:P){
    const key=bin(p.x,p.z,p.y),group=this.bins.get(key)
    if(group)group.push(p)
    else this.bins.set(key,[p])
  }
  near(x:number,z:number,r:number,except?:P){
    const key=bin(x,z,except?.y)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=this.bins.get(key+i+j*4096)
      if(group)for(const p of group)if(p!==except&&(p.x-x)**2+(p.z-z)**2<r*r)return true
    }
    return false
  }
}

// A clearance mask of the open squares, independent of the direction
// anyone enters them from. Sample only cells that a visitor actually tries.
function pavement(atlas:Atlas){
  const arrival=place('carnival')
  const walls=barriers(atlas),cache=new Uint8Array(320*(384+576))
  const forecourt=new Map<number,boolean>()
  const beds=atlas.shore.green.filter(g=>g.some((x,i)=>!(i%2)&&square(x,g[i+1])))
  const land=atlas.shore.land.filter(g=>{
    let a=Infinity,b=-Infinity,u=Infinity,v=-Infinity
    for(let j=0;j<g.length;j+=2){
      a=Math.min(a,g[j]);b=Math.max(b,g[j]);u=Math.min(u,g[j+1]);v=Math.max(v,g[j+1])
    }
    return (a<25&&b> -68&&u<35&&v> -48)||(a<791&&b>728&&u< -841&&v> -1032)||
      (a< -516&&b> -567&&u<35&&v> -28)
  })
  const coast={isLand:(x:number,z:number)=>land.some(g=>inside(g,x,z))}
  const trunks=new Neighbours()
  for(const [x,z] of atlas.shore.trees)if(square(x,z))trunks.add({x,z,y:0})
  for(const [x,z] of [[-41.2,12.9],[-29.8,17.8],[-21,18],[-17.5,19.2],[-5.2,17.2],
    [-61.1,-34.6],[-62,-19.5],[-56,-10],[-57.8,-5.1],[-50.8,5.1],
    [760,-939],[775,-931],[784,-926],[786,-903],[792,-885],[771,-904],[767,-919]])trunks.add({x,z,y:0})
  const blocked=(x:number,z:number)=>{
    if(!square(x,z)||trunks.near(x,z,1.06)||atlas.submerged(x,z)||
      atlas.walls.test(x,z,.81)||atlas.streets.distance(x,z)<.83)return true
    const y=atlas.ground(x,z)
    if(walls.hit(x,y,z,.68,2.01))return true
    if(x>700){
      // The eastern edge of this square meets the long, straight bank.
      // Leave a shoulder plus a sampling cell on the mainland side of
      // the 26 mm gap where Pier 10 meets the seawall.
      if(!coast.isLand(x-.78,z))return true
      if((x-775)**2+(z+911)**2<6.75**2||(x-arrival.x)**2+(z-arrival.z)**2<3.36**2)return true
      if(!(x>774.5&&z> -903.5&&z< -862.5)&&beds.some(g=>inside(g,x,z)||
        inside(g,x-.39,z)||inside(g,x+.39,z)||inside(g,x,z-.39)||inside(g,x,z+.39)))return true
    }else{
      // The ground-facing edge of the Cultural Centre's streamed canopy.
      if(z>Math.min(1.98*x+118.15,1.10*x+65.87,.56*x+39.8,.337*x+31.65,.245*x+30.18))return true
      // Reflecting pools, granite rims, palm beds and the tower plinth.
      const dx=x-8.09,dz=z-5.27
      if(Math.abs(dx*.758+dz*.652)<4.5&&Math.abs(dz*.758-dx*.652)<4.5)return true
      for(const [a,b] of [[-9.95,-9.29],[-36.65,-32.31]]){
        const u=(x-a)*.758+(z-b)*.652,v=Math.abs((z-b)*.758-(x-a)*.652)
        if(Math.abs(u)<15&&v<4.57)return true
        if(Math.abs(u)<12&&(u-5.22*Math.round(u/5.22))**2+(v-5.78)**2<1.49**2)return true
      }
    }
    const q=stepTarget(atlas,coast,x,z,y)
    if(!q||Math.abs(q.y-y)>.026)return true
    // Do not cross a raised strip or walk under the lip of a ramp.
    for(const e of atlas.paths.nearby(x,z))if(raisedPath(e)){
      for(let j=1;j<e.line.length;j++){
        const a=e.line[j-1],b=e.line[j]
        const t=project(x,z,a.x,a.z,b.x,b.z)
        const gap=a.y+(b.y-a.y)*t-y
        if(gap>.03&&gap<2.45&&(a.x+(b.x-a.x)*t-x)**2+(a.z+(b.z-a.z)*t-z)**2<2.1**2)return true
      }
    }
    return false
  }
  return (x:number,z:number,y=0)=>{
    // The actual top slab includes holes for both staircases. On the
    // Avenue the seating islands occupy the first 3.55 m along the rail.
    if(y===upper)return clearDeck(x,z,.11)&&!walls.hit(x,upper,z,.54,1.95)
    if(x< -300){
      if(!boardwalk(x,z)||atlas.walls.test(x,z,.71))return false
      const floor=promenadeFloor(x,z,atlas.ground(x,z))
      if(walls.hit(x,floor,z,.68,2.01))return false
      if(z< -26)return onPromenade(x,z)
      const i=Math.round(x*4),j=Math.round(z*4),key=i+4096*j
      const known=forecourt.get(key)
      if(known!==undefined)return known
      const ground=promenadeFloor(i/4,j/4,atlas.ground(i/4,j/4)),q=stepTarget(atlas,coast,i/4,j/4,ground)
      const open=!!q&&Math.abs(q.y-ground)<.026&&atlas.streets.distance(i/4,j/4)>.81&&!atlas.submerged(i/4,j/4)
      forecourt.set(key,open)
      return open
    }
    if(!square(x,z))return false
    const i=Math.round(x*3),j=Math.round(z*3)
    const key=x>700?320*384+i-2190+320*(j+3090):i+195+320*(j+138)
    if(!cache[key])cache[key]=blocked(i/3,j/3)?1:2
    return cache[key]===2
  }
}

const grounds=new WeakMap<Atlas,ReturnType<typeof pavement>>()
function keepClear(people:Visitor[]){
  const fixed=new Neighbours(),paths=new Set()
  for(const p of people){
    if(p.wander)continue
    if(p.path){
      if(paths.has(p.path))continue
      paths.add(p.path)
      for(const q of p.path.points)fixed.add(q)
    }else{
      fixed.add(p)
      // Keep walkers out of the space between a photographer's raised
      // phone and their two friends while they compose their picture.
      if(p.photo==='camera'){
        const cast=people.filter(q=>q!==p&&q.phase===p.phase&&q.photo)
        for(const subject of cast)for(let i=1;i<9;i++)fixed.add({
          x:p.x+(subject.x-p.x)*i/9,y:p.y,z:p.z+(subject.z-p.z)*i/9,
        })
      }
    }
  }
  return fixed
}

// The original density samples still determine how busy each district
// feels. On open paving discard the guide line and scatter independently.
export function freeWalkers(atlas:Atlas,people:Visitor[],parties:Visitor[][]){
  let open=grounds.get(atlas)
  if(!open)grounds.set(atlas,open=pavement(atlas))
  const rng=random(17671)
  for(const p of people)if(p.path?.loop){
    const q=p.path.points[0]
    if(q.y===upper||square(q.x,q.z)||q.x> -520&&q.x< -375&&q.z< -42||stripAt(q.x,q.z)){
      p.path=undefined
      p.wander=true
    }
  }
  // Keep the real conversations and camera parties. A portion of the
  // old rows of onlookers by the palms now explore in their own time.
  for(const party of parties){
    const first=party[0]
    if(!first.photo&&first.y<6&&square(first.x,first.z)&&rng()<(first.talk?.18:.63)){
      for(const p of party){p.wander=true;p.talk=false}
    }
  }
  let fixed=keepClear(people)
  // Keep a conversation or camera group together. If one of them stood
  // on turf, move the whole group onto the nearest clear patch.
  const green=atlas.shore.green
  for(const party of parties){
    if(party[0].wander||!party.some(({x,z,y})=>y<6&&(
      (x> -79&&x<1&&z> -54&&z<19&&(x< -64.6||z< -46.6))||
      (x>725&&x<793&&z> -952&&z< -886&&green.some(g=>inside(g,x,z)))
    )))continue
    for(let i=1;i<=640;i++){
      const a=i*2.4,r=Math.sqrt(i)*.83,dx=r*Math.sin(a),dz=r*Math.cos(a)
      if(!party.every(({x,z})=>open(x+dx,z+dz)&&!fixed.near(x+dx,z+dz,1.14)))continue
      for(const p of party){
        p.x+=dx;p.z+=dz;p.y=atlas.ground(p.x,p.z)
        fixed.add(p)
      }
      break
    }
  }
  fixed=keepClear(people)
  const points=new Neighbours()
  for(const [id,p] of people.entries())if(p.wander){
    const rng=random(visitorSeed(id))
    const area=district(p),strip=area===2?stripAt(p.x,p.z):undefined
    for(let i=0;i<512;i++){
      const a=rng()*tau,r=area===3?.4+rng()*5:2+rng()*12
      // Expand the search into the square when a neighbourhood is full.
      let x=p.x+r*Math.sin(a),z=p.z+r*Math.cos(a)
      if(i>=60){
        if(area===0){x=-54+rng()*66;z=-33+rng()*59}
        if(area===1){x=738+rng()*40;z=p.z< -954?-1023+rng()*61:-941+rng()*73}
        if(strip){
          const [a,b,c,d,r]=strip,t=rng(),k=(rng()-.5)*1.95*r/Math.hypot(c-a,d-b)
          x=a+(c-a)*t+(b-d)*k;z=b+(d-b)*t+(c-a)*k
        }else if(area===2){x=-517+rng()*137;z=-70.71-(x+380.08)*.0782+4.3+rng()*6}
        if(area===3){x=-119+rng()*122;z=pierEdge(x)+1+rng()*8}
      }
      if(area===3&&((x+33)**2+(z+61)**2<3.8**2||x>14&&z> -12))continue
      if(area===2&&(x+435.5)**2+(z+62.3)**2<2.6**2)continue
      if(!stripAt(x,z)&&(!insideBlock(x)||!insideBlock(z))||!open(x,z,p.y)||fixed.near(x,z,1.62,p)||points.near(x,z,1.73,p))continue
      const heading=rng()*tau,u=Math.sin(heading),v=Math.cos(heading)
      if(!open(x+u,z+v,p.y)||!open(x+u*.5,z+v*.5,p.y))continue
      p.x=x;p.z=z;p.y=height(atlas,p,x,z)
      p.a=heading;p.pace=.73+.48*rng()
      points.add(p)
      break
    }
  }
  scatter(atlas,people)
}

// Use the old routes as population estimates and initial areas only. Paint
// each open walk into ordinary walkable space, including the ferry arcade.
// Reserve everybody's home until their replacement is known to be safe.
const spaces=new WeakMap<Atlas,ReturnType<typeof districtSpace>>()
function scatter(atlas:Atlas,people:Visitor[]){
  let area=spaces.get(atlas)
  if(!area)spaces.set(atlas,area=districtSpace(atlas,people))
  const held=new Neighbours()
  for(const p of people)held.add(p)
  for(const p of people)if(p.path?.loop){
    p.guide=p.path
    p.path=undefined
    p.wander=true
  }
  const fixed=keepClear(people)
  for(const [id,p] of people.entries())if(p.guide){
    const rng=random(visitorSeed(id))
    const at=p.guide.at(p.phase*p.guide.length)
    p.a=at.yaw
    p.pace=.76+.44*rng()
    for(let i=0;i<260;i++){
      const a=rng()*tau,r=i<72?.8+rng()*5.4:i<180?1+rng()*10:.21+rng()*1.45
      const x=at.x+r*Math.sin(a),z=at.z+r*Math.cos(a)
      const gap=i<46?1.85:i<160?1.43:1.09
      if(!insideBlock(x)||!insideBlock(z)||held.near(x,z,gap,p)||fixed.near(x,z,1.2,p)||!area(x,z))continue
      const dx=Math.sin(at.yaw),dz=Math.cos(at.yaw)
      if(i<218&&![1,-1].some(t=>[.5,1,1.5,2].every(d=>{
        const u=x+dx*d*t,v=z+dz*d*t
        return edge(x)===edge(u)&&edge(z)===edge(v)&&area!(u,v)&&!fixed.near(u,v,1.15,p)
      })))continue
      const y=publicLevel(atlas,x,z)
      if(Math.abs(y-at.y)>.48)continue
      p.x=x;p.y=y;p.z=z
      held.add(p)
      break
    }
  }
}

// All clients can enter a walk at any instant. Each neighbourhood has a
// different schedule. Consecutive walks share their endpoint, while
// their intermediate stops and detours come from different seeds. Only
// the current walk and neighbours used for turning need to be cached.
const side=21
const edge=(x:number)=>Math.floor(x/side)*side
const insideBlock=(x:number)=>Math.abs(x-edge(x)-side*.5)<side*.5-.76
export function mixSeed(seed:number,n:number){
  let x=seed^Math.imul(n,0x9e3779b1)
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}
export const visitorSeed=(id:number)=>mixSeed(46001,id)

type Guest=Visitor&{scale:number;denim:number;camera?:boolean;seed?:number}
type Stop={x:number;z:number;t:number}
type Leg=Stop&{end:number;vx:number;vz:number;speed:number;a:number;m:number}
type Walk={legs:Leg[];pause:number;shot:boolean;look:number}
type Block<T>={x:number;z:number;size:number;period:number;offset:number;people:T[];cache:Map<number,Map<T,Walk>>}
const clip=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(t:number)=>clip(t)**2*(3-2*clip(t))
function leg(p:Stop,q:Stop,m=0):Leg{
  const vx=(q.x-p.x)/(q.t-p.t),vz=(q.z-p.z)/(q.t-p.t)
  return {...p,end:q.t,vx,vz,speed:Math.hypot(vx,vz),a:Math.atan2(vx,vz),m}
}

// The closest approach of two moving segments can be *between* frames.
// Intersect their time intervals first, then minimise the relative motion.
function overlaps(p:Leg,q:Leg){
  const start=Math.max(p.t,q.t),end=Math.min(p.end,q.end)
  if(start>=end)return false
  const dx=p.x-q.x+p.vx*(start-p.t)-q.vx*(start-q.t)
  const dz=p.z-q.z+p.vz*(start-p.t)-q.vz*(start-q.t)
  const u=p.vx-q.vx,v=p.vz-q.vz
  const t=Math.min(end-start,Math.max(0,-(dx*u+dz*v)/(u*u+v*v||1)))
  return (dx+u*t)**2+(dz+v*t)**2<.93**2
}

export class Wanderers<T extends Guest>{
  private open
  private fixed
  private blocks=new Map<T,Block<T>>()
  private seeds=new Map<T,number>()
  private space
  private clear(x:number,z:number,p:T){
    return (p.guide||p.neighbourhood?this.space(x,z):this.open(x,z,p.y))&&!this.fixed.near(x,z,1,p)&&!this.occupied?.(x,p.y,z)
  }
  constructor(private atlas:Atlas,people:T[],private occupied?:(x:number,y:number,z:number)=>boolean){
    this.space=spaces.get(atlas)??districtSpace(atlas,people)
    this.open=grounds.get(atlas)??pavement(atlas)
    this.fixed=keepClear(people)
    const areas=new Map<number,Block<T>>()
    for(const [id,p] of people.entries())if(p.wander){
      // Keep each narrow, angled passage together. A square grid edge
      // can otherwise strand a visitor in a triangular corner of a ramp.
      const lane=!p.guide&&p.x< -300?stripAt(p.x,p.z):undefined
      const x=lane?Math.min(lane[0],lane[2])-4:edge(p.x)
      const z=lane?Math.min(lane[1],lane[3])-4:edge(p.z)
      const key=lane?1e8+strips.indexOf(lane):bin(x,z,p.y)
      let block=areas.get(key)
      if(!block){
        const rng=random(mixSeed(8451,key))
        areas.set(key,block={x,z,size:lane?52:side,period:23+5.4*rng(),offset:47*rng(),people:[],cache:new Map()})
      }
      block.people.push(p)
      this.blocks.set(p,block)
      this.seeds.set(p,p.seed??visitorSeed(id))
    }
  }

  private plan(block:Block<T>,window:number){
    const {period,x,z,size,people,cache}=block
    const existing=cache.get(window)
    if(existing)return existing
    const walks=new Map<T,Walk>(),occupied=new Map<T,Leg[]>()
    // Give every guest a different meeting point at each boundary.
    // Keep it on their side of each neighbour's perpendicular bisector,
    // with room for both shoulders. The straight segments back to the
    // original clear spots are therefore always a safe fallback.
    const meeting=(p:T,n:number,t:number)=>{
      const rng=random(mixSeed(this.seeds.get(p)!,n))
      const dir=tau*rng()
      let best=0,a=p.x,b=p.z
      for(let i=0;i<10;i++){
        const angle=dir+2.4*i,u=Math.sin(angle),v=Math.cos(angle)
        let reach=1.43+1.82*rng()
        for(const q of people)if(q!==p){
          const dx=q.x-p.x,dz=q.z-p.z,dot=dx*u+dz*v
          if(dot<=0)continue
          const d=Math.hypot(dx,dz)
          reach=Math.min(reach,d*(d-.94)/(2*dot))
        }
        for(let d=.2;d<reach;d+=.2){
          const px=p.x+u*d,pz=p.z+v*d
          if(px<x+.47||px>x+size-.47||pz<z+.47||pz>z+size-.47||
            !this.clear(px,pz,p))break
          if(d>best){best=d;a=px;b=pz}
        }
        if(best>2.05)break
      }
      return {x:a,z:b,t}
    }
    const guests=people.map(p=>{
      const seed=this.seeds.get(p)!,order=mixSeed(seed,window+713),rng=random(order)
      // Split each rest across the boundary differently for each guest.
      // Someone can still be arriving as a neighbour prepares to leave.
      // Both windows must agree about the whole pause, even on a late join.
      const dwell=(n:number,entering:boolean)=>{
        const clock=random(mixSeed(seed,n+2107)),portion=clock()
        return .12+(2.46+1.8*clock())*(entering?portion:1-portion)
      }
      const a=meeting(p,window,dwell(window,true)),b=meeting(p,window+1,period-dwell(window+1,false))
      const first=leg({...a,t:0},a),last=leg(b,{...b,t:period})
      const shot=!!p.camera&&rng()<.64
      const wait=Math.min(b.t-a.t-9,shot?8.2+3.6*rng():p.denim<.36?6.8+3*rng():3.6+3.1*rng())
      const travel=b.t-a.t-wait
      // Reserve enough time for either of the two fallback segments
      // even for the slowest guest (3.2 m at 0.73 m/s).
      const stop=a.t+Math.max(4.5,Math.min(travel-4.5,travel*(.389+.222*rng())))
      const here={x:p.x,z:p.z,t:stop},there={...here,t:stop+wait}
      occupied.set(p,[first,leg(a,here),leg(here,there),leg(there,b),last])
      return {p,a,b,here,there,order,rng,stop,wait,shot,first,last}
    })
    // Rotate priority so the same guest never has to yield every time.
    guests.sort((a,b)=>a.order-b.order)
    for(const {p,a,b,here,there,rng,stop,wait,shot,first,last} of guests){
      occupied.delete(p)
      const clear=(u:Stop,v:Stop)=>{
        if(v.x<x+.47||v.x>x+size-.47||v.z<z+.47||v.z>z+size-.47||
          (v.x-p.x)**2+(v.z-p.z)**2>roamRadius**2)return false
        const test=leg(u,v)
        if(test.speed>p.pace+.00001)return false
        for(const line of occupied.values())for(const q of line)if(overlaps(test,q))return false
        const count=Math.max(1,Math.ceil(test.speed*(v.t-u.t)/.24))
        for(let i=count;i>0;i--){
          const f=i/count,px=u.x+(v.x-u.x)*f,pz=u.z+(v.z-u.z)*f
          if(!this.clear(px,pz,p))return false
        }
        return true
      }
      const reach=Math.min(stop-a.t,b.t-stop-wait)*p.pace
      const centreX=(a.x+b.x)*.5,centreZ=(a.z+b.z)*.5
      const lane=!p.guide&&p.x< -300?stripAt(p.x,p.z):undefined
      const bearing=p.guide||p.neighbourhood?p.a:lane?Math.atan2(lane[2]-lane[0],lane[3]-lane[1]):
        p.x< -300||p.y===upper?Math.PI*.5+.077:undefined
      // One shallow bend is enough to go around another guest.
      // Both segments must keep progressing toward the destination.
      function bend(u:Stop,v:Stop){
        const dx=v.x-u.x,dz=v.z-u.z,d=Math.hypot(dx,dz),span=(v.t-u.t)*p.pace
        if(d<1.72||d>span*.995||v.t-u.t<3.1)return
        const right=rng()>.5?1:-1,limit=Math.min(.535,.49*Math.sqrt(span*span/(d*d)-1))
        for(let i=0;i<6;i++){
          const r=right*(i%2?-1:1)*limit*(i<2?.98:i<4?.57:.25)
          const q={x:(u.x+v.x)*.5+r*dz,z:(u.z+v.z)*.5-r*dx,t:(u.t+v.t)*.5}
          if(clear(u,q)&&clear(q,v))return q
        }
      }
      let arrive=here,leave=there,approach:Stop|undefined,depart:Stop|undefined
      const direction=tau*rng()
      for(let j=0;j<66;j++){
        const a1=bearing!==undefined&&j%3!==2?
          bearing+Math.PI*((j%3)^(direction>Math.PI?1:0))+.27*(rng()-.5):direction+2.4*j
        const u=Math.sin(a1),v=Math.cos(a1)
        const along=Math.abs(u*(b.x-a.x)+v*(b.z-a.z))
        const d=(reach-.5*along)*(.86+.115*rng())*(1-j/67)
        const q={x:centreX+d*u,z:centreZ+d*v,t:stop}
        const r={...q,t:stop+wait}
        if(!clear(q,r))continue
        const first=clear(a,q),last=clear(r,b)
        const via=first?undefined:bend(a,q)
        if(!first&&!via)continue
        const home=last?undefined:bend(r,b)
        if(!last&&!home)continue
        if(via||home){arrive=q;leave=r;approach=via;depart=home;break}
        // Spend spare time looking around, never walking in circles
        // just to fill the interval between two reservations.
        const pace=p.pace*(.75+.135*rng())
        const early={...q,t:Math.min(stop,a.t+Math.max(1.4,Math.hypot(q.x-a.x,q.z-a.z)/pace))}
        const late={...q,t:Math.max(stop+wait,b.t-Math.max(1.4,Math.hypot(q.x-b.x,q.z-b.z)/pace))}
        if(clear(early,late)&&clear(a,early)&&clear(late,b)){arrive=early;leave=late}
        else{arrive=q;leave=r}
        break
      }
      const legs:Leg[]=[]
      let metres=0
      function add(u:Stop,v:Stop){
        const next=leg(u,v,metres)
        legs.push(next)
        metres+=next.speed*(v.t-u.t)
      }
      const inbound=approach??bend(a,arrive),outbound=depart??bend(leave,b)
      if(inbound)add(a,inbound)
      add(inbound??a,arrive)
      const pause=legs.length
      add(arrive,leave)
      if(outbound)add(leave,outbound)
      add(outbound??leave,b)
      // Walking phase is continuous between walks. Only a rest
      // with both feet planted can start a fresh stride.
      for(let i=pause+1;i<legs.length;i++)legs[i].m-=metres
      const sight=arrive.z< -954?[swing,tower,tent,booster][Math.floor(rng()*4)]:{x:775,z:-911}
      const look=arrive.x>700?Math.atan2(sight.x-arrive.x,sight.z-arrive.z):
        arrive.x> -100&&p.y<6&&rng()<.67?Math.atan2(8.09-arrive.x,5.27-arrive.z):Math.PI+.47*(rng()-.5)
      occupied.set(p,[first,...legs,last])
      walks.set(p,{legs,pause,shot,look})
    }
    for(const id of cache.keys())if(Math.abs(id-window)>1)cache.delete(id)
    cache.set(window,walks)
    return walks
  }

  pose(p:T,t:number){
    const block=this.blocks.get(p)!
    const {offset,period}=block
    const window=Math.floor((t+offset)/period),at=t+offset-window*period
    const {legs,pause,shot,look}=this.plan(block,window).get(p)!
    let i=0
    while(i<legs.length-1&&at>=legs[i].end)i++
    const l=legs[i],elapsed=Math.max(0,Math.min(at,l.end)-l.t),left=l.end-l.t-elapsed
    const x=l.x+elapsed*l.vx,z=l.z+elapsed*l.vz,y=height(this.atlas,p,x,z)
    const f=((p.phase+(i===pause?0:l.m+elapsed*l.speed))/(visitorStride*p.scale)%1+1)%1*tau
    let a=l.a,lift=0,w=Math.min(1,l.speed/.69)
    if(at<l.t||at>l.end){
      const before=at<l.t?this.plan(block,window-1).get(p)!.legs.at(-1)!:l
      const after=at>l.end?this.plan(block,window+1).get(p)!.legs[0]:l
      const t=at<l.t?at+period:at
      a=before.a+angular(after.a-before.a)*smooth((t-before.end)/(after.t+period-before.end))
      w=0
    }else if(i===pause){
      const before=legs[i-1].a,after=legs[i+1].a
      const pivot=Math.min(1.72,(l.end-l.t)*.5)
      const target=shot||l.end-l.t>6?look:before+.5*angular(after-before)
      a=target+angular(before-target)*smooth(1-elapsed/pivot)+angular(after-target)*smooth(1-left/pivot)
      if(shot)lift=smooth((elapsed-pivot)/1.24)*smooth((left-pivot)/1.24)
    }else if((i===pause-1||i===legs.length-1)&&left<.53)w*=smooth(left/.53)
    else if((i===pause+1||i===0)&&elapsed<.53)w*=smooth(elapsed/.53)
    else if(elapsed<.74&&i>0&&i!==pause+1){
      const prev=legs[i-1]
      a-=angular(l.a-prev.a)*smooth(.5-elapsed/1.48)
    }else if(left<.74&&i<legs.length-1&&i!==pause-1){
      const next=legs[i+1]
      a+=angular(next.a-l.a)*smooth(.5-left/1.48)
    }
    return {x,y,z,a,w,f,lift}
  }
}
