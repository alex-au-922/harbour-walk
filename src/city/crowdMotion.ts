import * as T from 'three'
import type {Atlas,P} from './atlas.ts'
import {CrowdChunks} from './crowdChunks.ts'
import type {Visitor} from './crowdPlan.ts'
import {errand,passage} from './visitorJourney.ts'
import {insidePlayer,type VisitorBody} from './visitorContact.ts'
import {visitorStride} from './visitorFormat.ts'
import {Outings} from './visitorOuting.ts'
import {Wanderers} from './visitorWander.ts'

type Walker=Visitor & {scale:number;denim:number;camera?:boolean;style?:number}
const tau=2*Math.PI
const smooth=T.MathUtils.smoothstep

// A photographer and both friends use the same room-time cue. The
// photographer has time to lift the phone before either friend waves.
function gesture(p:Walker,t:number){
  const {phase,camera:phone,photo}=p
  if(!(phone?!p.talk:photo==='pose'||photo==='friend'||p.talk&&p.style===0))return 0
  const friend=photo==='friend'
  const interval=28+11*Math.abs(Math.sin(phase))
  const shot=t+phase
  const beat=photo?(shot+(phone?.98:friend?-.91:0))%interval:
    shot%(phone?24+p.denim*14:39+p.denim*18)
  const hold=friend?(Math.floor(shot/interval)%3?0:3.47):photo?(phone?9.2:6):phone?5.9:4.2
  return smooth(beat,0,1.24)*(1-smooth(beat,hold-1.24,hold))
}

// The pose never depends on the observer. Only the player's swept
// collision query needs the previous sample, not the current pose.
export class CrowdMotion<R extends Walker>{
  private eye=new T.Vector3()
  private time=NaN
  private result:VisitorBody[]=[]
  private lastFrame=new Map<R,P>()
  private wanderers
  private outings
  constructor(atlas:Atlas,private cells:CrowdChunks<R>,people:R[]){
    this.outings=new Outings(atlas,people)
    this.wanderers=new Wanderers(atlas,people,this.outings.occupied)
  }

  pose(p:R,t:number){
    if(p.wander)return this.wanderers.pose(p,t)
    if(!p.path)return this.outings.pose(p,t,gesture(p,t))
    const {path,phase,scale}=p
    let {x,z,y,a}=p
    let f=t*1.347+phase*7.41,w=0
    if(path?.loop){
      const {metres,yaw,weight}=passage(p,t)
      const point=path.at(((metres%path.length)+(1+phase)*path.length)%path.length)
      x=point.x;z=point.z;y=point.y;a=point.yaw+yaw
      w=weight
      // A circuit length need not be a whole number of strides.
      f=(metres/(visitorStride*scale)+phase)%1*tau
    }else if(path){
      const step=errand(p,t,path.length),point=path.at(step.along)
      x=point.x;z=point.z;y=point.y;a=point.yaw+step.yaw
      w=step.weight
      f=step.metres/(visitorStride*scale)*tau
    }
    return {x,y,z,a,f,w,lift:path?0:gesture(p,t)}
  }

  nearby(now:number,_reduced:boolean,player:P,radius=5.8):readonly VisitorBody[]{
    const t=now*.001,step=t-this.time
    const continuous=step>0&&step<.32&&this.eye.distanceToSquared(player)<6**2
    this.time=t
    this.eye.set(player.x,player.y+.96,player.z)
    const candidates=this.cells.inView(t,this.eye,Math.max(8,radius+1))
    this.result.length=0
    const previous=this.lastFrame
    this.lastFrame=new Map()
    for(const p of candidates){
      const q=this.pose(p,t)
      if(Math.abs(q.y-player.y)>=1.8||(q.x-player.x)**2+(q.z-player.z)**2>radius*radius)continue
      if(insidePlayer(player,q))continue
      const next=this.pose(p,t+.025)
      const body:VisitorBody={x:q.x,y:q.y,z:q.z,vx:(next.x-q.x)*40,vz:(next.z-q.z)*40}
      this.lastFrame.set(p,q)
      if(continuous)body.previous=previous.get(p)
      this.result.push(body)
    }
    return this.result
  }
}
