import { boardingSignals } from './boardingSignals.ts'
import * as T from 'three'
import type { Light } from './weather'
import { lampGlows } from './lamps'
import { ferryRiders } from './ferryRiders.ts'
import { makeFerry } from '../ferry'
import { ferryScale, Passage } from './itinerary'
import { ferryLengthUnit, ferryBeamUnit } from './ferryDeck.ts'
import { liveSailing } from './ferryClock.ts'
import { harbourJunk,vesselLevels } from './boat'

export type Vessels={ferry:T.Vector4;second:T.Vector4;wake:T.Vector2;junk:T.Vector4}
export function waterTraffic(scene:T.Scene,passage:Passage,oak:T.Texture,ship:Vessels,light:Light) {
  const lights=boardingSignals(scene)
  const moveJunk=harbourJunk(scene,ship.junk,light)
  const first=new T.Group()
  vesselLevels(first,makeFerry(first,{oak},'near',light.sun),makeFerry(first,{oak},'far',light.sun),150)
  lampGlows(light,first)
  first.add(ferryRiders())
  first.scale.set(ferryLengthUnit,ferryScale,ferryBeamUnit)
  // Share the expensive cabin geometry, textures and reflection buffers.
  // Each hull still has its own transform and independent Three.js LOD.
  const second=first.clone()
  const copyHooks=(a:T.Object3D,b:T.Object3D)=>{
    b.onBeforeRender=a.onBeforeRender
    b.onAfterRender=a.onAfterRender
    a.children.forEach((o,i)=>copyHooks(o,b.children[i]))
  }
  copyHooks(first,second)
  scene.add(first,second)
  return (now:number)=>{
    moveJunk(now)
    lights(now)
    // Neither player choices nor a local clock override a hull's
    // timetable. Occupied, parked and empty ships share one room clock.
    const b=passage.frame(now,liveSailing(now,'left'))
    first.position.set(b.x,b.y,b.z)
    first.rotation.set(0,b.yaw,0)
    ship.ferry.set(b.x,b.z,Math.cos(b.yaw),-Math.sin(b.yaw))
    const other=passage.frame(now,liveSailing(now,'right'))
    second.position.set(other.x,other.y,other.z)
    second.rotation.set(0,other.yaw,0)
    ship.wake.set(b.wake,other.wake)
    ship.second.set(other.x,other.z,Math.cos(other.yaw),-Math.sin(other.yaw))
  }
}
