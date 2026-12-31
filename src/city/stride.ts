import {clamp} from '../world.ts'
import {ankleY,hipX} from './personShape.ts'

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const smooth=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
// Hermite tangents are expressed over the duration of the segment.
const arc=(t:number,a:number,b:number,da:number,db:number)=>
  a+t*(da+t*(3*(b-a)-2*da-db+t*(da+db+2*(a-b))))

// A footprint is the location of the ankle with the shoe flat. Lifting
// the heel about the toe (or the toe about the heel) moves the ankle in
// both axes. The pivot always stays on the sole of the actual shoe.
export const rollZ=(pitch:number)=>(pitch>0?.091:-.193)*(1-Math.cos(pitch))+.08*Math.sin(pitch)
export const rollY=(pitch:number)=>ankleY+.08*(Math.cos(pitch)-1)+(pitch>0?.091:-.193)*Math.sin(pitch)

type Stride={
  stance:number;distance:number;plant:number;run:number;pace:number;swingRate:number
  dx:number;dz:number;turn:number;lead:number;lock:boolean;dt:number
}

// One per foot. All positions are in the character's horizontal frame,
// including the contact retained from the previous frame.
export class Footstep {
  x:number
  z=0
  yaw:number
  pitch=0
  clearance=0
  private side:number
  private planted=false
  private offsetX=0
  private offsetZ=0
  private twist=0
  private pivotLift=0
  private rest={x:0,z:0,yaw:0,pitch:0,clearance:0,delay:0}
  constructor(side:number){
    this.side=side
    this.x=hipX*side
    this.yaw=-side*.071
  }
  plant(){this.planted=true}
  brake(wait:boolean){
    const r=this.rest
    r.x=this.x;r.z=this.z;r.yaw=this.yaw;r.pitch=this.pitch;r.clearance=this.clearance
    r.delay=wait?.179:0
    this.planted=false
    this.pivotLift=0
    this.offsetX=this.offsetZ=this.twist=0
  }
  settle(time:number){
    // Catch the weight with the free foot first. The planted shoe
    // makes a short finishing step only once the other leg comes down.
    const r=this.rest,t=smooth((time-r.delay)/.181)
    const land=r.delay?smooth(time/.094):t
    // Shorten the final reach and land flat before taking the weight.
    // Keep a foot already on the pavement at its current pivot.
    const catchStep=r.delay&&r.clearance?land:0
    this.x=mix(r.x,this.side*hipX,t)
    this.z=r.z*(1-.4*catchStep)*(1-t)
    this.yaw=mix(r.yaw,-this.side*.071,t)
    this.pitch=r.pitch*(1-catchStep)*(1-t)
    this.clearance=r.clearance*(1-land)+Math.min(.036,Math.abs(r.z)*.153)*4*t*(1-t)
    return t
  }
  advance(cycle:number,walk:number,motion:Stride){
    const {stance,distance,plant,run,pace,swingRate,dx,dz,turn,lead,lock,dt}=motion
    const s=this.side,u=clamp((cycle-stance)/(1-stance),0,1)
    const span=distance*stance
    const strike=mix(.246,.073,run),roll=mix(.590,.965,run)
    const start=mix(.644,.420,run)
    let z=distance*cycle-plant,pitch=0,clearance=0
    if(cycle<=stance){
      // The heel keeps accelerating through toe-off. Easing to a stop
      // here would bend the knee twice just before the shoe lifted.
      const t=cycle/stance,press=Math.max(0,(t-start)/(1-start))
      pitch=strike*Math.max(0,1-t/.29)**2-roll*press*press
    }else{
      const carry=distance*(1-stance)
      const release=span-plant+rollZ(-roll),landing=-plant+rollZ(strike)
      const rate=2*roll*(1-stance)/(stance*(1-start))
      const outZ=carry-rate*(.193*Math.sin(roll)+.08*Math.cos(roll))
      const outY=rate*(.193*Math.cos(roll)-.08*Math.sin(roll))
      const sprint=smooth((pace-2.7)/3.5)
      // The heel folds under the thigh first. The knee then leads the
      // lower leg forward, followed by a quick paw back before contact.
      const rear=mix(.238,.352+.042*sprint,run),front=landing-mix(.052,.101+.038*sprint,run)
      const peak=mix(.215,.455+.075*sprint,run),knee=mix(.129,.269+.056*sprint,run)
      const extend=mix(.138,.188+.037*sprint,run)
      const falling=mix(.012,-.865,run)
      let y
      if(u<.30){
        z=arc(u/.30,release,rear,outZ*.30,-.333)
        y=arc(u/.30,rollY(-roll),peak,outY*.30,0)
      }else if(u<.61){
        z=arc((u-.30)/.31,rear,-.118,-.344,-.487)
        y=arc((u-.30)/.31,peak,knee,0,-.144*run)
      }else if(u<.865){
        z=arc((u-.61)/.255,-.118,front,-.400,0)
        y=arc((u-.61)/.255,knee,extend,-.118*run,falling*.255)
      }else{
        z=arc((u-.865)/.135,front,landing,0,carry*.135)
        y=arc((u-.865)/.135,extend,rollY(strike),falling*.135,-.135*mix(.39,.8,run))
      }
      const tuck=mix(.737,1.127,run)
      pitch=u<.136?arc(u/.136,-roll,-tuck,-rate*.136,0):
        mix(-tuck,strike,smooth((u-.136)/.73))
      clearance=Math.max(0,y-rollY(pitch))*swingRate
      z-=rollZ(pitch)
    }
    const swing=Math.sin(Math.PI*u)
    const yaw=-s*(.071-.032*run*walk)+lead*(1-1.12*swing)
    const x=s*(hipX-(.014-.023*run*swing)*walk)-lead*.115
    z*=walk
    // During support, transform the previous footprint into the new local
    // frame. This follows the actual travelled path through a turn. Release
    // an unreachable plant on abrupt reversals or a network correction.
    // The retimed swing can start less than a frame after push-off.
    // Keep its pivot until the sole has actually cleared the ground.
    const support=lock&&(cycle<=stance||this.planted&&u<.08&&clearance*walk<.002)
    if(support&&this.planted){
      const c=Math.cos(turn),a=Math.sin(turn)
      this.twist=clamp(this.yaw-turn-yaw,-.38,.38)
      const pivot=pitch>0?.091:-.193
      const ox=this.x*c-this.z*a+dx-x+pivot*(Math.sin(this.yaw-turn)-Math.sin(yaw+this.twist))
      const oz=this.x*a+this.z*c+dz-z+pivot*(Math.cos(this.yaw-turn)-Math.cos(yaw+this.twist))
      // On a hard change of direction, release the foot for a short pivot
      // as it reaches the limit of a planted step.
      if(Math.abs(turn)>dt*3&&(Math.abs(ox-this.offsetX)>dt*2.9||
        Math.abs(ox)>.082||Math.abs(oz)>.084))this.pivotLift=.029
      this.offsetX=clamp(ox,-.10,.10)
      // Shortening a step during acceleration is safe. Keep the tighter
      // limit on extension so the leg can still reach the trailing shoe.
      this.offsetZ=clamp(oz,-.13,.087)
    }else if(support||!lock)this.offsetX=this.offsetZ=this.twist=0
    if(!lock||u>.16)this.pivotLift=0
    else this.pivotLift*=Math.exp(-dt*18)
    clearance=Math.max(clearance,this.pivotLift)
    const correction=1-smooth(u/.39)
    const nextX=x+this.offsetX*correction,nextZ=z+this.offsetZ*correction
    const nextYaw=yaw+this.twist*correction
    // A stop can be interrupted with either shoe in the air. Limit the
    // speed of the return to the stride and keep a travelling sole lifted.
    // The ankle may still be rolling as the player accelerates. Limit
    // that rotation independently so a planted toe keeps its position.
    const rollTime=Math.abs(pitch*walk-this.pitch)/32
    const seconds=Math.max(Math.abs(nextZ-this.z)/Math.max(7,pace+.8),Math.abs(nextX-this.x)/3,
      support&&this.planted?0:rollTime,Math.abs(clearance*walk-this.clearance)/3.8)
    const blend=lock&&dt<seconds?dt/seconds:1
    this.planted=support&&blend===1
    this.x=mix(this.x,nextX,blend)
    this.z=mix(this.z,nextZ,blend)
    this.yaw=mix(this.yaw,nextYaw,blend)
    this.pitch=mix(this.pitch,pitch*walk,lock&&dt<rollTime?Math.min(dt/rollTime,blend):blend)
    this.clearance=mix(this.clearance,clearance*walk,blend)
  }
}
