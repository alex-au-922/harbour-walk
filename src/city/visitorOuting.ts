import {angular,random} from '../world.ts'
import {Pond,type Atlas,type P} from './atlas.ts'
import {barriers} from './barriers.ts'
import {place} from './city.ts'
import type {Visitor} from './crowdPlan.ts'
import {clearDeck} from './crowdRoutes.ts'
import {upper} from './deck.ts'
import {footLevel} from './districtSpace.ts'
import {bollards,canopyPosts,shortPosts,stationRails,streetLamps,timetables,wayfinding,wheelLamps} from './fixtures.ts'
import {seatOffset} from './publicPierSite.ts'
import {terminalFloor} from './terminalFloor.ts'
import {visitorStride} from './visitorFormat.ts'
import {mixSeed,visitorSeed} from './visitorWander.ts'
import {stepTarget} from './walking.ts'

type Guest=Visitor&{scale:number;denim:number;camera?:boolean;style?:number;seed?:number}
type Span={x:number;y:number;z:number;dx:number;dz:number;inv:number;owner?:Guest;gap:number;sight?:number}
type Leg={from:P;to:P;angle:number;length:number;start:number;end:number}
type Plan={seed:number;stops:P[];pairs:[P,P][];period:number;offset:number;hold:number;cycle?:number;legs:Leg[]}
const tau=2*Math.PI
const fade=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x)
const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z)
const key=(x:number,z:number)=>Math.floor(x/3)+4096*Math.floor(z/3)
function gap2(s:Span,x:number,z:number){
  const a=x-s.x,b=z-s.z,t=Math.min(1,Math.max(0,(a*s.dx+b*s.dz)*s.inv))
  return (a-t*s.dx)**2+(b-t*s.dz)**2
}

// An observer can encounter any party for the first time half way through
// an outing. Reserve whole segments in metres, independently of frame order.
export class Outings {
  private plans=new Map<Guest,Plan>()
  private bins=new Map<number,Span[]>()
  private reserve(a:P,b:P,owner?:Guest,gap=.936,sight?:number){
    const dx=b.x-a.x,dz=b.z-a.z
    const span={x:a.x,y:(a.y+b.y)/2,z:a.z,dx,dz,inv:1/(dx*dx+dz*dz||1),owner,gap,sight}
    for(let i=Math.floor((Math.min(a.x,b.x)-1.02)/3);i<=Math.floor((Math.max(a.x,b.x)+1.02)/3);i++){
      for(let j=Math.floor((Math.min(a.z,b.z)-1.02)/3);j<=Math.floor((Math.max(a.z,b.z)+1.02)/3);j++){
        const id=i+j*4096,group=this.bins.get(id)
        if(group)group.push(span)
        else this.bins.set(id,[span])
      }
    }
  }
  private blocked(x:number,y:number,z:number,p?:Guest){
    const group=this.bins.get(key(x,z))
    if(group)for(const s of group){
      if(Math.abs(s.y-y)>=1.8)continue
      // A free walker checks the outings only. Their original positions
      // are reservations for planning, never obstacles to themselves.
      if(p?s.owner===p||s.sight===p.phase:!s.owner||s.owner.wander)continue
      const d=gap2(s,x,z)
      if(d>=(p?s.gap**2:.95**2))continue
      // A person already standing in a sightline can step out of it.
      if(p&&s.sight!==undefined&&gap2(s,p.x,p.z)<d)continue
      return true
    }
    return false
  }
  occupied=(x:number,y:number,z:number)=>this.blocked(x,y,z)

  private level(p:Guest,x:number,z:number){
    if(p.y===upper)return upper
    const y=terminalFloor(x,z,p.y,false,this.atlas)
    return y??footLevel(this.atlas,x,z)
  }

  constructor(private atlas:Atlas,people:Guest[]){
    const paths=new Set(),walls=barriers(atlas),arrival=place('carnival')
    const land=[...atlas.shore.land,...atlas.shore.piers].map(row=>new Pond('',row,0))
    const coast={isLand:(x:number,z:number)=>land.some(poly=>poly.contains(x,z))}
    const ground=(x:number,z:number)=>({x,y:atlas.ground(x,z),z})
    const beds=atlas.shore.green.map(row=>new Pond('',row,0))
    const bedsByGuest=new Map<Guest,Pond[]>()
    for(const [x,z] of [...bollards,...canopyPosts,...shortPosts,...streetLamps,...timetables,
      ...wayfinding,...wheelLamps,[-41.2,12.9],[-29.8,17.8],[-21,18],[-17.5,19.2],[-5.2,17.2]]){
      const q=ground(x,z)
      this.reserve(q,q,undefined,.716)
    }
    for(const [x,z,u,v] of stationRails)this.reserve(ground(x,z),ground(u,v),undefined,.55)
    for(const [i,p] of people.entries()){
      if(p.path){
        if(paths.has(p.path))continue
        paths.add(p.path)
        const points=p.path.points
        for(let j=1;j<points.length;j++)this.reserve(points[j-1],points[j])
        continue
      }
      this.reserve(p,p,p,p.wander?1.008:.927)
      if(p.wander)continue
      if(p.photo==='camera')for(const subject of people){
        if(subject!==p&&subject.photo&&subject.phase===p.phase)this.reserve(p,subject,p,.74,p.phase)
      }
      if(p.y!==upper){
        const near=beds.filter(g=>(g.x-p.x)**2+(g.z-p.z)**2<(g.r+3.6)**2&&!g.contains(p.x,p.z))
        if(near.length)bedsByGuest.set(p,near)
      }
      const seed=p.seed??visitorSeed(i),rng=random(mixSeed(seed,184))
      // All three people share the camera's entire cue, including the
      // photographer's lead-in and the friend's delayed wave.
      const phone=p.camera&&!p.talk,wave=p.talk&&p.style===0
      const period=p.photo?28+11*Math.abs(Math.sin(p.phase)):phone?24+p.denim*14:wave?39+p.denim*18:
        p.pier?19.5+6*rng():24+15*rng()
      const offset=p.phase+(p.photo?.98:phone||wave?0:period*rng())
      this.plans.set(p,{seed,stops:[],pairs:[],period,offset,hold:p.photo?9.2:phone?5.9:wave?4.2:2+5*rng(),legs:[]})
    }
    const clear=(p:Guest,x:number,z:number,y:number)=>{
      // Keep the sightline through each public pier open. A player can
      // stand up .94 m in front of a bench, with .68 m to the nearest guest.
      if(p.pier){
        const [u,v]=p.pier.local(x,z)
        if(Math.abs(u)<1.15||Math.abs(u)>seatOffset-1.62||v<2.3||v>75.1)return false
      }
      if(this.blocked(x,y,z,p)||Math.abs(y-p.y)>.5||walls.hit(x,y,z,p.z< -954?.58:.446,p.z< -954?2.13:1.79))return false
      if(y===upper)return clearDeck(x,z,.02)
      if(atlas.walls.test(x,z,.555)||atlas.streets.distance(x,z)<.55||atlas.submerged(x,z)||bedsByGuest.get(p)?.some(g=>g.contains(x,z))||
         (x-arrival.x)**2+(z-arrival.z)**2<3.36**2||(x-775)**2+(z+911)**2<6.45**2)return false
      if(x> -58&&x<14&&z<13)for(const [u,v] of [[-9.95,-9.29],[-36.65,-32.31]]){
        const a=(x-u)*.758+(z-v)*.652,b=Math.abs((z-v)*.758-(x-u)*.652)
        if(Math.abs(a)<14.7&&b<4.2||Math.abs(a)<12&&(a-5.22*Math.round(a/5.22))**2+(b-5.78)**2<1.17**2)return false
      }
      const q=stepTarget(atlas,coast,x,z,y)
      return !!q&&Math.abs(q.y-y)<.035&&Math.abs(q.x-x)+Math.abs(q.z-z)<.001
    }
    // Reserve exits for guests standing between a rail and a group first.
    // Give everyone one clear stretch before widening any personal area.
    const order=Array.from(this.plans,([p,plan])=>{
      let exits=0
      for(let i=0;i<12;i++){
        const a=i*tau/12,x=p.x+.73*Math.sin(a),z=p.z+.73*Math.cos(a)
        if(clear(p,x,z,this.level(p,x,z)))exits++
      }
      return {p,plan,exits}
    }).sort((a,b)=>a.exits-b.exits)
    for(let round=0;round<3;round++)for(const {p,plan} of order){
      // The long piers have space for a third stop. Let each guest choose
      // different pairs after a pause instead of retracing a short circuit.
      if(round===2&&!p.pier)continue
      // Keep a lane open past narrow railings and benches. For a guest
      // with a single clear exit, vary both the distance and the rest.
      if(round&&(p.y===upper||p.x>25&&p.x<193||p.x< -350&&p.z<15)&&plan.stops.length)continue
      const rng=random(mixSeed(plan.seed,101+round))
      const angle=rng()*tau
      let best=0,target:P|undefined
      for(let j=0;j<(round?9:best<1.25?32:18);j++){
        const a=angle+j*2.39996323,dx=Math.sin(a),dz=Math.cos(a)
        if(plan.stops.some(b=>((b.x-p.x)*dx+(b.z-p.z)*dz)>.84*distance(p,b)))continue
        const reach=round?1.32+.5*rng():1.89+.51*rng()
        let last=p.y
        for(let d=.157;d<=reach;d+=.157){
          const x=p.x+dx*d,z=p.z+dz*d,y=this.level(p,x,z)
          if(Math.abs(y-last)>.046||!clear(p,x,z,y))break
          last=y
          if(d>best){best=d;target={x,y,z}}
        }
        if(best>2.04)break
      }
      if(!target||round&&best<.75)continue
      this.reserve(p,target,p)
      for(const q of plan.stops){
        const n=Math.ceil(distance(target,q)/.157)
        if(n<5||n>24)continue
        let valid=true,last=q.y
        for(let i=1;i<n;i++){
          const x=q.x+(target.x-q.x)*i/n,z=q.z+(target.z-q.z)*i/n,y=this.level(p,x,z)
          if(Math.abs(y-last)>.046||!clear(p,x,z,y)){valid=false;break}
          last=y
        }
        if(valid&&Math.abs(last-target.y)<.046){
          this.reserve(q,target,p)
          plan.pairs.push([q,target])
        }
      }
      plan.stops.push(target)
    }
  }

  private trip(p:Guest,plan:Plan,cycle:number){
    const {pairs,stops,period,hold,seed}=plan
    const rng=random(mixSeed(seed,cycle))
    const pair=pairs[Math.floor(rng()*pairs.length)]
    const a=stops[Math.floor(rng()*stops.length)],k=.68+.32*rng()
    const mid={x:p.x+(a.x-p.x)*k,y:p.y,z:p.z+(a.z-p.z)*k}
    const points=pair&&rng()<.71?[p,...(rng()<.5?pair:[pair[1],pair[0]]),p]:[p,mid,p]
    const walk=points.slice(1).map((to,i)=>{
      const from=points[i],length=distance(from,to)
      return {from,to,length,angle:Math.atan2(to.x-from.x,to.z-from.z),start:0,end:0}
    })
    const start=hold+1.7,end=period-(p.photo?6.1:2.2),turn=1.34
    const total=walk.reduce((sum,l)=>sum+l.length,0)
    const speed=Math.max(.87+rng()*.28,total/(end-start-turn*(walk.length-1)))
    const spare=end-start-total/speed
    let time=start+rng()*.35*Math.max(0,spare-turn*(walk.length-1))
    const rest=turn+(spare-(time-start)-turn*(walk.length-1))*(.45+rng()*.55)/(walk.length-1)
    for(const leg of walk){
      leg.start=time
      leg.end=time+=leg.length/speed
      time+=rest
    }
    plan.legs=walk
    plan.cycle=cycle
  }

  pose(p:Guest,t:number,lift:number){
    const plan=this.plans.get(p)!
    const {offset,period}=plan,cycle=Math.floor((t+offset)/period),at=t+offset-cycle*period
    const f=t*1.347+p.phase*7.41
    const home={x:p.x,y:p.y,z:p.z,a:p.a,f,w:0,lift}
    if(lift||at<=plan.hold||!plan.stops.length)return home
    if(plan.cycle!==cycle)this.trip(p,plan,cycle)
    const legs=plan.legs
    let m=0
    for(const [i,l] of legs.entries()){
      const before=legs[i-1]
      if(at<l.start){
        const old=before?.angle??p.a
        const turn=Math.min(1.45,l.start-(before?.end??0))
        const a=old+angular(l.angle-old)*fade(1-(l.start-at)/turn)
        if(!before)return {...home,a}
        const {x,z}=l.from
        return {x,y:this.level(p,x,z),z,a,f,w:0,lift}
      }
      if(at<=l.end){
        const u=(at-l.start)/(l.end-l.start)
        const x=l.from.x+(l.to.x-l.from.x)*u,z=l.from.z+(l.to.z-l.from.z)*u
        const f=(p.phase+(m+l.length*u)/(visitorStride*p.scale))%1*tau
        const w=fade(Math.min(at-l.start,l.end-at)/Math.min(.43,(l.end-l.start)*.4))
        return {x,y:this.level(p,x,z),z,a:l.angle,f,w,lift}
      }
      m+=l.length
    }
    const last=legs.at(-1)!
    home.a+=angular(last.angle-p.a)*(1-fade((at-last.end)/1.45))
    return home
  }
}
