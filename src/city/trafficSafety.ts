import type {Person} from '../world.ts'
import type {Atlas,P} from './atlas.ts'

type Pedestrian={x:number;z:number;y:number;vx:number;vz:number;t:number}
type Point={x:number;z:number}
export type Footprint={front:number;rear:number;width:number;top:number}
type Body=Footprint&{id:number;x:number;z:number;u:number;v:number}
type Region={min:Point;max:Point}
const guards=new WeakMap<Atlas,TrafficSafety>()
const shoulder=.347,clearance=.005
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x))

// Works in the lane's own axes. The same local +X axis is the nose in
// the vehicle model, including when the camera faces the opposite way.
function inside(body:Body,x:number,z:number){
  const dx=x-body.x,dz=z-body.z
  const along=dx*body.u+dz*body.v,across=dz*body.u-dx*body.v
  return along> -body.rear&&along<body.front&&Math.abs(across)<body.width
}

export class TrafficSafety {
  private pedestrians=new Map<number,Pedestrian>()
  private bodies:Body[]=[]
  private count=0
  private me?:Person
  private notify?:(message:string)=>void
  private lastContact=-Infinity
  private now=0
  private detour?:{id:number;end:boolean;sx:number;sz:number;turned:boolean}
  private guide={x:NaN,z:NaN,targetX:0,targetZ:0,catching:false}
  constructor(private atlas:Atlas){guards.set(atlas,this)}
  begin(ms:number,me:Person,others:ReadonlyMap<number,Person>,notify?:(message:string)=>void){
    this.count=0
    this.now=ms
    this.me=me
    this.notify=notify
    for(const id of this.pedestrians.keys())if(id!==me.id&&!others.has(id))this.pedestrians.delete(id)
    this.observe(me)
    for(const p of others.values())this.observe(p)
  }
  private observe(p:Person){
    if(p.aboard||p.seat>=0){this.pedestrians.delete(p.id);return}
    const {id,x,z}=p,y=p.y??this.atlas.ground(x,z),t=this.now
    const prev=this.pedestrians.get(id)
    if(!prev){this.pedestrians.set(id,{x,z,y,t,vx:0,vz:0});return}
    const dt=(t-prev.t)*.001,dx=x-prev.x,dz=z-prev.z
    if(dx||dz||dt>.13||dt<0){
      // A teleport is a new obstacle, not an estimate of running speed.
      const inv=dt>0&&dt<.3&&dx*dx+dz*dz<(dt*8)**2?1/dt:0
      prev.vx=dx*inv;prev.vz=dz*inv;prev.t=t
    }
    prev.x=x;prev.z=z;prev.y=y
  }
  // The scheduled bounding boxes already include eight metres of travel
  // and fourteen of light reach. Extend that range for braking, not drawing.
  relevant(box:Region){
    for(const p of this.pedestrians.values()){
      if(p.x>=box.min.x-16&&p.x<=box.max.x+16&&p.z>=box.min.z-16&&p.z<=box.max.z+16)return true
    }
    return false
  }
  private level(p:P,top:number){
    const dy=p.y-this.atlas.ground(p.x,p.z)
    return dy<top+.075&&dy> -1.69
  }
  // Distance remaining before the nose should stop. Test both the present
  // lane and an approaching player's projected crossing. A player moving
  // out of the lane retains priority until their shoulders are clear.
  ahead(x:number,z:number,u:number,v:number,body:Footprint,speed:number){
    let free=Infinity
    for(const p of this.pedestrians.values()){
      const dx=p.x-x,dz=p.z-z
      if(dx*dx+dz*dz>31*31)continue
      const along=dx*u+dz*v,side=dz*u-dx*v
      if(along<0||along>29)continue
      const gap=along-body.front
      const lateral=p.vz*u-p.vx*v
      const time=clamp(gap/Math.max(2,speed),0,1.12)
      const future=side+lateral*time
      const margin=body.width+shoulder+.18
      if(Math.abs(side)>margin&&(side*future>0&&Math.abs(future)>margin||gap<0))continue
      if(!this.level(p,body.top))continue
      free=Math.min(free,Math.max(0,gap-1.47))
    }
    return free
  }
  overlaps(x:number,z:number,u:number,v:number,body:Footprint){
    for(const p of this.pedestrians.values()){
      const dx=p.x-x,dz=p.z-z
      if(dx*dx+dz*dz>55)continue
      const a=dx*u+dz*v,d=dz*u-dx*v
      if(a> -body.rear-shoulder&&a<body.front+shoulder&&
        Math.abs(d)<body.width+shoulder&&this.level(p,body.top))return true
    }
    return false
  }
  // Register only solids that a local walking or guided step could reach.
  // No meshes, bounding volume tree or physics engine are involved.
  occupy(id:number,x:number,z:number,u:number,v:number,size:Footprint){
    const p=this.me
    if(!p||p.aboard||p.seat>=0||(x-p.x)**2+(z-p.z)**2>15**2)return
    const body=this.bodies[this.count]??={id,x,z,u,v,...size}
    body.id=id;body.x=x;body.z=z;body.u=u;body.v=v
    body.front=size.front+shoulder;body.rear=size.rear+shoulder
    body.width=size.width+shoulder;body.top=size.top
    this.count++
  }
  private contact(){
    if(this.now-this.lastContact<3200)return
    this.lastContact=this.now
    this.notify?.('小心車輛，等架車停定先過馬路。')
  }
  // If a join or map jump starts inside a parked car, move only to the
  // nearest free edge. Never leave the player stuck in a blocked position.
  settle(){
    const p=this.me
    if(!p||p.y===undefined||!this.count)return
    for(let i=0;i<this.count;i++){
      const b=this.bodies[i]
      if(!inside(b,p.x,p.z)||!this.level(p as P,b.top))continue
      const x=p.x-b.x,z=p.z-b.z
      const a=x*b.u+z*b.v,d=z*b.u-x*b.v
      let best=Infinity,px=p.x,pz=p.z
      for(const [u,v] of [[a,b.width+clearance],[a,-b.width-clearance],
        [b.front+clearance,d],[-b.rear-clearance,d]]){
        const dist=(a-u)**2+(d-v)**2
        if(dist>=best)continue
        const q=b.x+u*b.u-v*b.v,r=b.z+u*b.v+v*b.u
        if(this.atlas.walls?.test(q,r,.282)||Math.abs(this.atlas.ground(q,r)-p.y)>.96)continue
        let free=true
        for(let j=0;j<this.count;j++)if(inside(this.bodies[j],q,r)){free=false;break}
        if(free){best=dist;px=q;pz=r}
      }
      if(best<Infinity){
        this.contact();p.x=px;p.z=pz;p.y=this.atlas.ground(px,pz)
      }
    }
  }
  step(from:P,to:P,guide:boolean,maxStep?:number){
    const path=this.guide
    const samePath=guide&&Math.abs(from.x-path.x)+Math.abs(from.z-path.z)<.02
    if(!samePath){path.catching=false;this.detour=undefined}
    if(!this.count&&!path.catching)return to
    const pace=samePath?Math.hypot(to.x-path.targetX,to.z-path.targetZ):Math.hypot(to.x-from.x,to.z-from.z)
    // Remember the same position the guide will actually reach. A second
    // cap after this step would reset the chosen corner on the next frame.
    const limit=guide?maxStep??clamp(pace*1.52,.025,2.4):Infinity
    // Intersect the full displacement, not just the target. A fast guide
    // step or a dash can cross both faces of a small vehicle in one update.
    let next=to
    for(let i=0;i<this.count;i++){
      const b=this.bodies[i],x=from.x-b.x,z=from.z-b.z
      const a=x*b.u+z*b.v,d=z*b.u-x*b.v
      const dx=next.x-from.x,dz=next.z-from.z
      const da=dx*b.u+dz*b.v,dd=dz*b.u-dx*b.v
      if(Math.min(a,a+da)>=b.front||Math.max(a,a+da)<=-b.rear||
         Math.min(d,d+dd)>=b.width||Math.max(d,d+dd)<=-b.width)continue
      const ax=da?(-b.rear-a)/da:-Infinity,bx=da?(b.front-a)/da:Infinity
      const az=dd?(-b.width-d)/dd:-Infinity,bz=dd?(b.width-d)/dd:Infinity
      const tx=Math.min(ax,bx),tz=Math.min(az,bz),t=Math.max(tx,tz)
      if(t<0||t>=1||t>=Math.min(Math.max(ax,bx),Math.max(az,bz))||!this.level(from,b.top))continue
      const end=tx>tz
      let u=end?(da>0?-b.rear-clearance:b.front+clearance):a+da
      let v=end?d+dd:(dd>0?-b.width-clearance:b.width+clearance)
      if(guide){
        // A guided path can meet a stationary taxi broadside. Slide around
        // the nearer corner instead of waiting for a vehicle that never moves.
        // Remember which corner we chose, or the next step can immediately
        // send the walker back along the other face of the same bumper.
        if(this.detour?.id!==b.id)this.detour={id:b.id,end,sx:a<0?-1:1,sz:d<0?-1:1,turned:false}
        const route=this.detour,n=limit
        const cornerX=route.sx>0?b.front+clearance:-b.rear-clearance
        const cornerZ=route.sz*(b.width+clearance)
        if(route.end){
          u=route.turned?a-route.sx*n:cornerX
          v=route.turned?cornerZ:d+clamp(cornerZ-d,-n,n)
          if(Math.abs(d-cornerZ)<.01)route.turned=true
        }else{
          u=route.turned?cornerX:a+clamp(cornerX-a,-n,n)
          v=route.turned?d-route.sz*n:cornerZ
          if(Math.abs(a-cornerX)<.01)route.turned=true
        }
      }
      const sx=b.x+u*b.u-v*b.v,sz=b.z+u*b.v+v*b.u
      this.contact()
      if(this.atlas.walls?.test(sx,sz,.278))return from
      next={x:sx,z:sz,y:this.atlas.ground(sx,sz)}
    }
    if(guide){
      // Keep the route clock moving, but ease back to its centreline.
      // A full-length bus must not cause a one-frame jump of six metres.
      const dx=next.x-from.x,dz=next.z-from.z,d=Math.hypot(dx,dz)
      if(d>limit+1e-8){
        const x=from.x+dx*limit/d,z=from.z+dz*limit/d
        next={x,z,y:this.atlas.ground(x,z)}
      }
      path.x=next.x;path.z=next.z;path.targetX=to.x;path.targetZ=to.z
      path.catching=next!==to
    }
    if(next!==to){
      for(let j=0;j<this.count;j++)if(inside(this.bodies[j],next.x,next.z))return from
    }else this.detour=undefined
    return next
  }
}

export function trafficStep(atlas:Atlas,from:P,to:P,guide=false,maxStep?:number):P{
  return guards.get(atlas)?.step(from,to,guide,maxStep)??to
}
