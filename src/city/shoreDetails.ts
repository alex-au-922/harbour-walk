import type * as T from 'three'
import type { Atlas } from './atlas'
import type { Light } from './weather'
import { westStreet } from './westStreet'
import { eastStreet } from './eastStreet'
import { islandStreet } from './islandStreet'
import { publicPiers } from './publicPiers'

export function shoreDetails(scene:T.Scene,atlas:Atlas,light:Light){
  const parts=[westStreet,eastStreet,islandStreet,publicPiers].map(build=>build(scene,atlas,light))
  return (eye:T.Vector3)=>{for(const tick of parts)tick(eye)}
}
