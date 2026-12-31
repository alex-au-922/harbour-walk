import { manKwongFeetBarriers } from './manKwongFeet.ts'
import type { Barriers } from './barriers.ts'
import type { P } from './atlas.ts'

// The packed line for CSDI 460850 passes 19 mm from a bridge support at
// shoulder height. Move only the bend south and keep both junctions fixed.
export function clearPierCorner(points:P[]):void{
  if(points.length!==3)return
  const [a,b,c]=points
  if(a.x===904&&a.z===-821&&b.x===906.5&&b.z===-821.1&&c.x===911.3&&c.z===-822.5)
    b.z=-821.55
}

// The ground-level wall polygons omit these bridge supports, the low
// flight and the projecting clock tower wall in B346721638201063A1.
export function pierSupportBarriers(m:Barriers){
  manKwongFeetBarriers(m)
  m.box(856.692,-804.417,1.1838,1.884,1.568,6.105,7.148)
  // The underside rises 0.588 m/m. Include the downhill side of a
  // 0.306 m radius body in the 0.403 m vertical thickness of the slab.
  m.span(917.32,-867.557,5.61,915.645,-865.025,7.392,1.778,-.585,0,true)
}
