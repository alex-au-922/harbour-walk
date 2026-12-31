import * as T from 'three'
import {maxOffset} from './visitorJourney.ts'
import {roamRadius} from './visitorWander.ts'
import type {P} from './atlas.ts'
import type {Visitor} from './crowdPlan.ts'
import type {CrowdRoute} from './crowdRoutes.ts'

const side=28
const key=(x:number,z:number)=>x+2048*z
type Span<R>={from:number;to:number;flow:R[]}
type Chunk<R>={bounds:T.Box3;standing:R[];spans:Span<R>[]}

// One small list per block. A long walk contributes just the interval(s)
// it spends here, never a box covering the entire length of the waterfront.
// Sorted phases give the occupants directly at absolute room time.
export class CrowdChunks<R extends Visitor>{
  private bins=new Map<number,Chunk<R>>()
  private routes=new Map<CrowdRoute,R[]>()
  private visible:R[]=[]
  active=0
  get size(){return this.bins.size}
  constructor(people:R[]){
    const point=new T.Vector3()
    const include=(chunk:Chunk<R>,p:P)=>chunk.bounds.expandByPoint(point.set(p.x,p.y+.96,p.z))
    const at=(p:P)=>{
      const k=key(Math.floor(p.x/side),Math.floor(p.z/side))
      let chunk=this.bins.get(k)
      if(!chunk){
        chunk={bounds:new T.Box3(),standing:[],spans:[]}
        this.bins.set(k,chunk)
      }
      include(chunk,p)
      return chunk
    }
    const routes=this.routes
    for(const p of people){
      if(!p.path?.loop){
        const chunk=at(p)
        chunk.standing.push(p)
        if(p.wander||!p.path){
          const reach=p.wander?roamRadius:3.6
          chunk.bounds.expandByPoint(point.set(p.x-reach,p.y,p.z-reach))
          chunk.bounds.expandByPoint(point.set(p.x+reach,p.y+2,p.z+reach))
        }
        // Short one-person turning paths, e.g. between the pier bollards.
        if(p.path)for(const q of p.path.points)include(chunk,q)
        continue
      }
      const flow=routes.get(p.path)
      if(flow)flow.push(p)
      else routes.set(p.path,[p])
    }
    for(const [{points},flow] of routes){
      flow.sort((a,b)=>a.phase-b.phase)
      const n=points.length-1
      for(let i=0;i<n;i++){
        const chunk=at(points[i]),last=chunk.spans.at(-1)
        include(chunk,points[i+1])
        if(last?.flow===flow&&last.to===i/n)last.to=(i+1)/n
        else chunk.spans.push({from:i/n,to:(i+1)/n,flow})
      }
    }
    // Include the body, independent stop schedule and turning clearance.
    for(const chunk of this.bins.values())chunk.bounds.expandByScalar(1.48+maxOffset)
  }
  private append(flow:R[],from:number,to:number){
    let i=0,j=flow.length
    while(i<j){
      const m=(i+j)>>1
      if(flow[m].phase<from)i=m+1
      else j=m
    }
    for(;i<flow.length&&flow[i].phase<to;i++)this.visible.push(flow[i])
  }
  inView(t:number,camera:T.Vector3,radius:number,view?:T.Frustum){
    this.active=0
    this.visible.length=0
    // One extra bin covers the 42 cm hop at a boundary. Open, short
    // return walks are tested using their full box in the same pass.
    const pad=radius+side*2
    for(let z=Math.floor((camera.z-pad)/side);z<=Math.floor((camera.z+pad)/side);z++)
      for(let x=Math.floor((camera.x-pad)/side);x<=Math.floor((camera.x+pad)/side);x++){
        const chunk=this.bins.get(key(x,z))
        if(!chunk||chunk.bounds.distanceToPoint(camera)>radius||view&&!view.intersectsBox(chunk.bounds))continue
        this.active++
        for(const p of chunk.standing)this.visible.push(p)
        for(const {from,to,flow} of chunk.spans){
          const q=flow[0],offset=(t*q.pace%q.path!.length)/q.path!.length
          const start=from-offset,end=to-offset
          if(start<0)this.append(flow,start+1,Math.min(1,end+1))
          if(end>0)this.append(flow,Math.max(0,start),end)
        }
      }
    return this.visible
  }
}

