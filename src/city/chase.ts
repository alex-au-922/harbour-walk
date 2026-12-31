import {stationRamp} from './stationRamp.ts'
import { subwayFloor,subwayOpening } from './subway.ts'
import { belowReturn } from './pierTowers.ts'
import { bridgeOutline } from './pierBridge.ts'
import { Vector3, type PerspectiveCamera } from 'three'
import { project, type Atlas, type Edge } from './atlas.ts'
import { barriers } from './barriers.ts'
import { inTerrace } from './deck.ts'
import { pierArcade, pierLobby, pierLocal, pierCeiling, pierFlights, pierUpper, pierLevel } from './pierPassage.ts'
import { terminalFloor } from './terminalFloor.ts'
import { typeWidth } from './spans.ts'

type Hit = (eye:Vector3,lens:Vector3)=>number
const ease=(v:number)=>v<=0?0:v>=1?1:v*v*(3-2*v)
const sides=[.59,-.59,1.12,-1.12,1.52,-1.52,2.21,-2.21,Math.PI]
const stair=(e:Edge)=>e.kind===12

// Building footprints have no height. The Culture Centre's stairways and
// the west landing pass through them. Only accept the strip over the same
// surveyed flight as the player, with all solid mesh and handrail tests on.
function aboveFlight(edge:Edge,x:number,y:number,z:number){
  const width=typeWidth(edge)*.5-.08
  for(let j=1;j<edge.line.length;j++){
    const a=edge.line[j-1],b=edge.line[j],t=project(x,z,a.x,a.z,b.x,b.z)
    const dx=x-a.x-t*(b.x-a.x),dz=z-a.z-t*(b.z-a.z)
    if(dx*dx+dz*dz>width*width)continue
    const gap=y-a.y-t*(b.y-a.y)
    if(gap>.16&&gap<3.72)return true
  }
  return false
}

// The old entrance has its own sloping roof. A horizontal camera arm
// behind a player climbing the stairs can otherwise pass through the roof.
function pierStair(x:number,z:number){
  if(x<78||x>125||z< -3||z>51)return
  const {u,v}=pierLocal(x,z)
  for(const f of pierFlights){
    const d=(u-f.u)*f.du+(v-f.v)*f.dv
    if(d<0||d>f.length+f.landing+.28)continue
    if(Math.abs((u-f.u)*f.dv-(v-f.v)*f.du)>1.15)continue
    return pierLevel+(pierUpper-pierLevel)*Math.min(1,d/f.length)
  }
}

// Sweep a small lens along the arm. Never change the player's chosen POV.
// Pull in immediately, then ease back out after passing a column or handrail.
export class Chase {
  private lens=new Vector3()
  private arm=Infinity
  private shoulder=0
  private lastSide=1
  private tucked=false
  reset(){this.arm=Infinity;this.shoulder=0;this.lastSide=1;this.tucked=false}

  place(atlas:Atlas,camera:PerspectiveCamera,eye:Vector3,yaw:number,pitch:number,
        radius:number,desiredY:number,dt:number,obstruction?:Hit){
    const subway=eye.x> -585||stationRamp(eye.x,eye.z)!==undefined?subwayFloor(eye.x,eye.z,eye.y-1.65):undefined
    const here=eye.x>49&&eye.x<170&&eye.z> -15&&eye.z<92&&eye.y<6.52
    const stairLevel=pierStair(eye.x,eye.z)
    const terminal=stairLevel!==undefined&&Math.abs(eye.y-1.65-stairLevel)<.5?
      stairLevel:terminalFloor(eye.x,eye.z,eye.y-1.65,true)
    const indoors=terminal!=null
    const roofed=here&&(pierLobby(eye.x,eye.z)||pierArcade(eye.x,eye.z))
    const underCover=eye.x>1490&&eye.x<1970&&eye.z< -1050&&eye.z> -1625&&
      !!atlas.paths.nearest(eye.x,eye.z,eye.y-1.65,e=>Boolean(e.flags&2),2.45)
    // Allow room for shoes and the action strip at ordinary walking pitch.
    // Preserve deliberate views of the sky and the ground.
    if(radius>3.4&&pitch<.27&&pitch>-.34){
      const angle=Math.atan(.69*Math.tan(camera.fov*Math.PI/360))
      const limit=eye.y-1.65+(radius-.12)*Math.tan(angle-pitch)
      const blend=ease((radius-3.4)/.9)*ease((.27-pitch)/.10)*ease((pitch+.34)/.16)
      desiredY-=blend*Math.max(0,Math.min(.23,desiredY-limit))
    }
    if(indoors)desiredY=Math.min(terminal+1.98,desiredY)
    if(underCover)desiredY=Math.min(eye.y+.37,desiredY)
    if(roofed)desiredY=Math.min(pierCeiling-.34,desiredY)

    const rails=barriers(atlas)
    const lens=this.lens
    let endY=desiredY
    let flight:Edge|null|undefined
    const test=(angle:number,reach:number,finalY?:number):number=>{
      const sx=-Math.sin(angle),sz=Math.cos(angle)
      let y=finalY??desiredY
      // Descending Pier 7, the landing behind the player can be over
      // two metres higher. Keep the lens off those steps while the sweep
      // below still checks the whole arm against the roof and signs.
      if(indoors&&finalY===undefined&&pitch<.1){
        const x=eye.x+sx*reach,z=eye.z+sz*reach
        const floor=terminalFloor(x,z,terminal,true)
        if(floor!=null&&floor>terminal&&floor-terminal<2.4)
          y+=ease((.1-pitch)/.16)*Math.max(0,floor+1.46-y)
      }
      if(here){
        // The hanging signs are lower than the slab. Cap the entire sight
        // line including a camera that is still outside the doorway.
        const v=pierLocal(eye.x,eye.z).v,w=pierLocal(eye.x+sx*reach,eye.z+sz*reach).v
        if(roofed||pierLobby(eye.x+sx*reach,eye.z+sz*reach)||pierArcade(eye.x+sx*reach,eye.z+sz*reach)){
          y=Math.min(y,pierCeiling-.34)
          if(Math.min(v,w)<1.7&&Math.max(v,w)>-1.7||Math.min(v,w)<-5.8)
            y=Math.min(y,5.69)
        }
      }
      const slope=(y-eye.y)/(finalY===undefined?radius:reach)
      const count=Math.max(1,Math.ceil(reach/.17))
      let d=reach
      for(let i=1;i<=count;i++){
        const a=reach*i/count,x=eye.x+sx*a,z=eye.z+sz*a,h=eye.y+slope*a
        // The stored map footprint is a single filled outline, even at
        // an open upper landing. Sweep the new channel at the eye's level.
        if(indoors){
          const step=pierStair(x,z)
          const surface=step!==undefined&&Math.abs(step-terminal)<2?step:terminalFloor(x,z,terminal,true)
          if(surface!==undefined){
            if(surface===null||h<surface+.18||h>surface+(step===undefined?2.16:2.53)){
              d=Math.max(0,a-.19)
              break
            }
            continue
          }
        }
        if(subway!=null){
          const floor=subwayFloor(x,z,subway)
          if(floor!==undefined){
            if(floor===null||h<floor+.18||!subwayOpening(x,z)&&h>3.08||
              rails.hit(x,h-.09,z,.105,.18)){d=Math.max(0,a-.19);break}
            continue
          }
        }
        let wall=atlas.walls.test(x,z,.145)&&!bridgeOutline(x,z)
        if(wall&&atlas.paths.edges.length){
          if(flight===undefined)flight=atlas.paths.nearest(eye.x,eye.z,eye.y-1.65,stair,1.57)?.edge??null
          if(flight&&aboveFlight(flight,x,h,z))wall=false
        }
        if(wall||atlas.ground(x,z)>h-.16||
           rails.hit(x,h-.09,z,.105,.18)||(h>8.02&&h<8.91&&inTerrace(x,z))){
          d=Math.max(0,a-.19)
          break
        }
      }
      // A pool wall can shorten the boom at an upward-facing landmark.
      // Fit the heel to the actual reach without changing the chosen tilt.
      // Check the lower ray first so a clear view needs only one mesh cast.
      if(finalY===undefined&&!roofed&&!underCover&&d>2.35&&pitch>.11&&pitch<.44){
        const edge=Math.atan(.76*Math.tan(camera.fov*Math.PI/360))
        const limit=eye.y-1.65+Math.max(.22,(d-.12)*Math.tan(edge-pitch))
        const blend=ease((d-2.35)/.85)*ease((pitch-.11)/.08)*ease((.44-pitch)/.07)
        const h=eye.y+slope*d,drop=blend*(h-limit)
        if(drop>.005&&test(angle,d,h-drop)===d)return d
      }
      if(obstruction&&d>.28){
        lens.set(eye.x+sx*d,eye.y+slope*d,eye.z+sz*d)
        const hit=obstruction(eye,lens)
        if(Number.isFinite(hit))d=Math.max(0,Math.min(d,(hit-.16)/Math.hypot(1,slope)))
      }
      endY=eye.y+slope*d
      return d
    }

    let available=test(yaw,radius),height=endY,offset=0
    const passage=belowReturn(eye.x,eye.y-1.65,eye.z)
    // In a dead end keep one shoulder until the straight arm clears.
    // A small persistent preference prevents left/right flicker at pillars.
    if(!passage&&available<(this.shoulder?1.47:1.08)&&radius>1.15){
      let score=available
      for(const s of sides){
        if(Math.abs(s)>1.6&&available>.78)break
        const a=s*this.lastSide
        const limit=test(yaw+a,Math.min(2.45,radius))
        const value=limit-.31*Math.abs(a)-.29*Math.abs(this.shoulder-a)
        if(value>score+.035){score=value;available=limit;offset=a;height=endY}
        if(value>1.88)break
      }
      if(offset)this.lastSide=Math.sign(offset)
    }
    if(this.shoulder!==offset){
      // Blend the rotation only while its intermediate view stays clear.
      const step=offset+(this.shoulder-offset)*Math.exp(-dt*10)
      if(Math.abs(offset-step)>.022){
        const d=test(yaw+step,available)
        if(d>Math.min(1.04,available*.94)){offset=step;available=d;height=endY}
      }
    }
    this.shoulder=offset
    const d=this.arm=Math.min(available,Number.isFinite(this.arm)?
      this.arm+(available-this.arm)*(1-Math.exp(-dt*8)):available)
    // Keep looking out of a covered passage even with a wall immediately
    // behind us. Pull inside the avatar until the arm can clear the head.
    // This is temporary and never changes the requested camera mode.
    if(passage&&d<.88)this.tucked=true
    else if(d>2.35)this.tucked=false
    if(this.tucked&&d<1.08){
      camera.position.copy(eye)
      camera.rotation.set(pitch,-yaw,0,'YXZ')
      return true
    }
    const close=ease((2.35-d)/1.57)*(this.tucked?ease((d-1.08)/.68):1)
    const angle=yaw+offset
    const lift=(height-eye.y)*d/Math.max(available,.01)
    const top=indoors?terminal+1.98:roofed?5.69:underCover?eye.y+.32:eye.y+.98
    let y=eye.y+lift*(1-close)+Math.min(.52,top-eye.y)*close
    // The shoulder lift can reach up through the slab above a switchback
    // even when the unraised arm cleared it. Test the final sightline too.
    if(d>.01&&Math.abs(y-eye.y-lift)>.005)y=test(angle,d,y)<d-.001?eye.y+lift:endY
    // A tight corner is framed from just above the shoulder. In open
    // spaces keep the requested tilt, including skyward firework views.
    camera.position.set(eye.x-Math.sin(angle)*d,y,eye.z+Math.cos(angle)*d)
    const aim=Math.atan2(eye.y-.41-y,Math.max(.01,d))
    camera.rotation.set(pitch*(1-close)+aim*close,-angle,0,'YXZ')
    return false
  }
}
