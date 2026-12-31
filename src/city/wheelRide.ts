import type { PerspectiveCamera } from 'three'
import type { Room } from '../connection'
import { angular,clamp,type Person } from '../world'
import { toast } from '../ui'
import { eyeHeight } from './portrait'
import { aisleX, aisleZ, inAisle, nearWheelSeat, sillZ, wheelDeck, wheelTime, wheelEntering, wheelLocal, onPlatform, returnTime, validRide,
  wheel, wheelBusy, wheelCar, wheelConflict, wheelExit, wheelPoint, wheelPose, wheelSeats,
  wheelSpot, wheelFootZ, type WheelRide, type WheelFoot } from './wheelTrip.ts'

export function atGate(p:Person){
  return !p.wheel&&!p.aboard&&!p.onDeck&&p.cabin===undefined&&p.seat===-1&&onPlatform(p.x,p.y!,p.z)
}

export class WheelRideControl {
  open=()=>{}
  // The broad track collider stops normal strides about 80 cm before the
  // sill. Only the narrow, open doorway continues the walk past that wall.
  // dx,dz are actual substeps (<=125 mm), from any movement control.
  walkOn(now:number,dx:number,dz:number){
    const me=this.room.me
    if(!atGate(me)||me.jump&&now-me.jump<790)return false
    const p=wheelLocal(me.x,me.z)
    if(p.z>2.25||Math.abs(p.x)>.451)return false
    const to=wheelLocal(me.x+dx,me.z+dz)
    // Match the track face plus the normal stride radius exactly. A player
    // stopped on the apron must still be able to walk along the closed gate.
    const inLane=p.z<2.066&&Math.abs(p.x)<=aisleX+.001
    if(!inLane&&(to.z>=2.2||Math.abs(to.x)>aisleX||to.z>=p.z))return false
    const clock=wheelTime(now)
    const x=clamp(to.x,-aisleX,aisleX)
    const foot:WheelFoot=[clock.stop,-1,x,Math.min(to.z,sillZ),Math.atan2(p.x-to.x,p.z-to.z),1]
    const clear=clock.open&&!wheelConflict(foot,this.room.others.values(),now)
    if(!inLane&&!clear)return false
    if(clear&&to.z<=sillZ&&to.z<p.z){
      // Send the last real platform position before switching coordinates.
      this.room.move(true)
      return this.place(foot,now)
    }
    // A closing or blocked door never takes a step for the player. Keep
    // the way back to the platform open even if they stopped at the sill.
    const z=clear?to.z:Math.max(p.z,to.z)
    Object.assign(me,wheelPoint(x,z),{y:wheelDeck})
    return true
  }
  constructor(private room:Room){}
  busy(stop:number,seat:number,now:number){
    for(const other of this.room.others.values()){
      if(wheelBusy(other.wheel,stop,seat,now))return true
    }
    return false
  }
  private space(stop:number,now:number,from?:WheelRide){
    const seat=from&&wheelSeats[from[1]]
    const preferred=from?from[1]:this.room.me.id%4
    for(const i of [preferred,preferred^1,preferred^2,preferred^3]){
      const x=i%2?.244:-.244,z=i<2?-.49:.49
      const q:WheelFoot=[stop,-1,x,z,seat?Math.sign(seat.x)*Math.PI/2:0,1]
      if(from&&!nearWheelSeat(q,from[1]))continue
      if(!wheelConflict(q,this.room.others.values(),now))return q
    }
    // Someone may have moved into the middle of a row. Check the
    // remaining aisle before reporting the car full.
    for(const z of [0,-aisleZ,aisleZ])for(const x of [0,-aisleX,aisleX]){
      const q:WheelFoot=[stop,-1,x,z,0,1]
      if(from&&!nearWheelSeat(q,from[1]))continue
      if(!wheelConflict(q,this.room.others.values(),now))return q
    }
  }
  private place(q:WheelRide,now:number){
    Object.assign(this.room.me,wheelPose(q,now),{wheel:q,jump:0,sail:0})
    this.room.move(true)
    return true
  }
  sit(seat:number){
    const q=this.room.me.wheel,now=this.room.now()
    if(!validRide(q,now)||!inAisle(q)||wheelEntering(q,now)||!Number.isInteger(seat)||!nearWheelSeat(q,seat))return false
    if(this.busy(q[0],seat,now)){toast('呢個位已經有人坐');return false}
    // Flush the latest foot position before the seat claim. The server
    // checks row reach even when the last movement update was throttled.
    this.room.move(true)
    return this.place([q[0],seat],now)
  }
  stand(){
    const q=this.room.me.wheel,now=this.room.now()
    if(!validRide(q,now)||inAisle(q))return false
    const foot=this.space(q[0],now,q)
    if(!foot){toast('行道有人，等佢行開少少');return false}
    return this.place(foot,now)
  }
  walk(q:WheelFoot,dx:number,dz:number,dt:number,now:number){
    if(!(dt>0))return 0
    const c=Math.cos(wheel.yaw),s=Math.sin(wheel.yaw)
    const u=c*dx-s*dz,v=s*dx+c*dz
    const step=.83*Math.min(dt,.08)
    const round=(n:number)=>Math.round(n*1000)/1000
    const clock=wheelTime(now),open=q[5]===1&&clock.stop===q[0]&&clock.open
    const x=round(clamp(q[2]+u*step,-aisleX,aisleX))
    const startZ=wheelFootZ(q,now)
    const z=round(clamp(startZ+v*step,-aisleZ,open?sillZ+.07:Math.max(aisleZ,startZ)))
    const a=clamp(round(Math.atan2(-u,-v)),-Math.PI,Math.PI)
    for(const [xx,zz] of [[x,z],[q[2],z],[x,startZ]]){
      if(xx===q[2]&&zz===startZ)continue
      const next:WheelFoot=[q[0],-1,xx,zz,a]
      if(q[5]===1)next[5]=1
      if(wheelConflict(next,this.room.others.values(),now))continue
      if(open&&zz>sillZ){
        const me=this.room.me
        delete me.wheel
        Object.assign(me,wheelPoint(xx,zz),{y:wheelDeck,a:wheel.yaw+a})
        this.room.move(true)
        return Math.hypot(xx-q[2],zz-startZ)/dt
      }
      this.room.me.wheel=next
      return Math.hypot(xx-q[2],zz-startZ)/dt
    }
    return 0
  }
  arrival(now:number){
    const q=this.room.me.wheel
    return !!q&&(now>=returnTime(q)||!validRide(q,now))
  }
  exit(){
    const p=this.room.me,q=p.wheel
    if(!q)return false
    delete p.wheel
    Object.assign(p,wheelExit(q))
    this.room.move(true)
    return true
  }
}

export function cabinHeading(ride:WheelRide){
  // Start across the aisle, slightly to one side of the opposite bench.
  if(inAisle(ride))return angular(-wheel.yaw)
  const {x,z}=wheelSpot(ride)
  return angular(Math.atan2(x*.91,-z)-wheel.yaw)
}

// A seated player can turn to look out of any window. The orbit stays
// inside the upright gondola, even at the crest or in portrait orientation.
export function cabinCamera(camera:PerspectiveCamera,p:Person,now:number,first:boolean,yaw:number,tilt:number,others:ReadonlyMap<number,Person>){
  const q=p.wheel!,car=wheelCar(q[0],now),seat=wheelSpot(q,now),standing=inAisle(q)
  if(first||wheelEntering(q,now)){
    camera.position.set(p.x,p.y!+eyeHeight(p,false,now),p.z)
    return true
  }
  const heading=yaw+wheel.yaw,s=Math.sin(heading),c=Math.cos(heading)
  // In portrait the shoulder offset crops the opposite row. Centre a
  // lone standing rider's view, retaining shoulder clearance with peers.
  let hx=seat.x*(standing?1:.58)
  // A player can pause on the sill. Keep just the camera pivot inside
  // the glass so a side glance cannot produce a negative orbit radius.
  const hz=Math.min(.94,seat.z*(standing?1:.53))
  if(standing&&camera.aspect<.85){
    hx=0
    for(const other of others.values())if(other.wheel?.[0]===q[0]){hx=seat.x;break}
  }
  const edge=(v:number,d:number)=>Math.abs(d)<1e-6?Infinity:(Math.sign(d)*.94-v)/d
  let radius=Math.min(1.62,edge(hx,-s),edge(hz,c))
  // Keep the lens in front of adjacent passengers, including during drags.
  for(const other of others.values()){
    if(other.wheel?.[0]!==q[0])continue
    const adjacent=wheelSpot(other.wheel,now),dx=adjacent.x-hx,dz=adjacent.z-hz
    const along=dz*c-dx*s,across=dx*c+dz*s
    if(along>0&&Math.abs(across)<.36)radius=Math.max(0,Math.min(radius,along-Math.sqrt(.36**2-across**2)))
  }
  const eye=wheelPoint(car.x+hx-s*radius,hz+c*radius)
  const height=clamp((standing?eyeHeight(p):1.12)-Math.sin(tilt)*radius,.95,1.94)
  camera.position.set(eye.x,car.y+height,eye.z)
  return Math.hypot(p.x-eye.x,p.z-eye.z)<.36
}
