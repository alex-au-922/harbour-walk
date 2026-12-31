import type {Barriers} from './barriers.ts'
import type {Edge,P} from './atlas.ts'

// Corners of the fitted opening in B361601749602063A0. Its wall
// lies obliquely across the bridge, leaving a wedge at the outer rail.
export const stationGate={
  left:[-666.957,289.001],right:[-664.263,287.041],
  cheek:[-664.574,286.761,-663.798,287.643]
} as const

// The upper gallery turns at the stair head. Align its first panel
// with the last riser so the inside corner stays out of the flight.
const length=Math.hypot(3.3,4)
export const stairHead={x:-660.2,z:294.4,y:15.1,u:3.3/length,v:4/length,half:1.375,run:1.32,inset:.72}
export const stairWell={x:-663.5,z:290.4,y:12.654,half:1.25,start:-.66,end:length+.14,length}
export function stationStair(e:Edge){
  const a=e.line[0]
  return e.kind===12&&e.name==='尖東站樓梯'&&Math.abs(a.x-stairWell.x)<.05&&Math.abs(a.z-stairWell.z)<.05
}
export function galleryStart(p:P){
  return Math.abs(p.x-stairHead.x)<.05&&Math.abs(p.z-stairHead.z)<.05&&Math.abs(p.y-stairHead.y)<.05
}

// The return ramp above the station has parallel centrelines just
// 1.63–1.80 m apart. Keep adjacent sloping slabs on their own side.
export function podiumRampSegment(e:Edge,i:number){
  return e.kind===23&&i>=2&&i<=8&&e.line.length===10&&
    Math.abs(e.line[0].x+664.7)<.05&&Math.abs(e.line[0].z-289)<.05
}
export const podiumRampHalfWidth=.80

// Both rails turn with 353507, including the short switchback above the
// bus bays. Intersect the parallel offsets at each bend. Ending all the
// rails perpendicular to their span would block the following flight.
export function podiumRampRails(e:Edge){
  if(!podiumRampSegment(e,2))return []
  const line=e.line
  const normals=line.slice(1).map((b,i)=>{
    const dx=b.x-line[i].x,dz=b.z-line[i].z,l=Math.hypot(dx,dz)
    return {u:-dz/l,v:dx/l}
  })
  const rails:[P,P][]=[]
  for(const side of [-1,1]){
    const path=line.map(({x,y,z},i)=>{
      const a=normals[Math.max(0,i-1)],b=normals[i]??a
      const scale=side*(podiumRampHalfWidth-.01)/(1+a.u*b.u+a.v*b.v)
      // The low gallery meets a transverse stair and bridge. Clear both.
      const start=i===0?1.48:0
      return {x:x+scale*(a.u+b.u)+a.v*start,y,z:z+scale*(a.v+b.v)-a.u*start}
    })
    for(let i=1;i<path.length;i++)rails.push([path[i-1],path[i]])
  }
  return rails
}

// The Bay archive drops whole edges when one end is out of bounds.
// LandsD 3D Pedestrian Network, clipped at x=-656 or z=305 in local
// metres. Keep both arms to the shared node on 353182, including x>-625.
// The existing 11-sw-5a/B361601749602063A0 model supplies these floors.
const approaches=[
  // OBJECTID, x0, z0, x1, z1
  [352733,-657.1902,340.6902,-656,351.4302],
  [352886,-657.1902,340.6902,-656,339.9970],
  [352861,-659.6256,327.2645,-656,324.8135],
  [352933,-657.1696,309.1556,-656.8691,310.6429],
  [352933,-656.8691,310.6429,-656,312.6139],
  [353179,-645.9919,294.8580,-645.2084,305],
  [352930,-624.6636,297.4307,-626.2048,305],
  [353496,-624.6636,297.4307,-636.3370,305],
] as const

// The VHM's unfinished plinths sit at 14.774 and 15.313 m. The
// 3D Pedestrian Network puts finished tiles at 15.089 and 15.364 m
// (15.1 and 15.4 in the packed edges). Join the existing walkway tops
// just below their 11 mm recess. Leave the bus bays and canopies alone.
export function podiumTile(x:number,y:number,z:number){
  if(y<14||y>=15.72)return y
  // Keep the three pitched roof panels beside the active 352831
  // stair intact. Their upper edge reaches 14.635 m at the landing.
  if(y<14.64&&x> -664&&x< -657&&z>290&&z<298)return y
  if(x> -614&&z<268){
    // KF125 slopes very slightly up to the lip of the stairwell.
    if(y<14.64)return y+.429*(y-14)/.64
    if(y<14.814)return 15.069+.072*(y-14.64)
    return y+.268*(15.72-y)/.906
  }
  if(y<14.774)return y+.306*Math.min(1,(y-14)/.53)
  if(y>15.314)return y+.066*(15.72-y)/.406
  // The short transverse ramp starts at y=15.033 in the VHM. Keep
  // its foot flush with the tiles where the clipped path 352861 enters.
  if(x> -662&&z>324&&z<330)return 15.08+Math.max(0,y-15.033)*1.07
  const h=15.08+(y-14.774)*.556
  if(x< -660&&z>307&&z<334){
    // The long uphill return wraps round the tree bed. The shell
    // rises early at the inside bend. Fit its top to the plane through
    // the three paving levels at (-657.2,309.2), (-673.5,318.7)
    // and (-663.4,329.8), slightly below the walking surfaces.
    return Math.min(h,15.175+.00285*(x+673.5)+.01542*(z-318.7))
  }
  return h
}

// A number gives the upper surface. Elsewhere on this upper storey
// return null so every raised path is checked against its actual slab.
// Leave unrelated paths and the lower bus station entirely unchanged.
export function eastPodiumFloor(x:number,z:number,previous:number){
  if(previous<14.3||previous>15.9||x< -685.59||x> -593.41||z<239.47||z>388.03)return
  const head=stairHead,dx=x-head.x,dz=z-head.z,t=dx*head.u+dz*head.v
  if(t>=-.01&&t<=head.run&&Math.abs(dx*head.v-dz*head.u)<=head.half&&Math.abs(previous-head.y)<.32)
    return head.y+.014
  for(const [id,a,b,c,d] of approaches){
    const u=x-a,v=z-b,dx=c-a,dz=d-b
    const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz)))
    // A narrow verified strip, not the rest of the surrounding roof.
    if((u-t*dx)**2+(v-t*dz)**2>.62**2)continue
    // Opaque VHM faces at 14.774 and 15.313 m. The short approach
    // from 352861 descends on a surveyed plane before it meets the flat.
    const surface=id===352733||id===352886?15.313:
      id===352861?Math.max(14.774,15.033-.234*u+.182*v):14.774
    // Use the ordinary 14 mm foot offset above the surveyed surface.
    const floor=podiumTile(x,surface,z)+.014
    if(Math.abs(previous-floor)<=.5)return floor
  }
  return null
}

// Centre of the 14.941 m sill around the two short survey ramps
// immediately beside the KF125 bridge. There is no public game route
// down this shaft. Protect all sides including the top of the descent.
export const podiumWell=[
  [-604.19,257.36],[-607.125,259.344],[-610.94,261.969],
  [-609.031,264.719],[-605.031,262.469],[-601.906,260.72],[-604.19,257.36]
] as const

// Fitted B361601749602063A0. The two narrow walls outside the station
// diverge, then stop at different points. Keep the space between them
// walkable and leave the buried subway and upper gallery independent.
export function podiumBarriers(m:Barriers){
  for(let i=1;i<podiumWell.length;i++){
    const [x,z]=podiumWell[i-1],[u,v]=podiumWell[i]
    m.span(x,z,0,u,v,0,.063,15.075,16.235)
  }
  // Local x, z and top of each measured section in metres.
  const wall=(line:[number,number,number][],half:number)=>{
    for(let i=1;i<line.length;i++){
      const [x,z,h]=line[i-1],[u,v,k]=line[i]
      m.span(x,z,h,u,v,k,half,-1.9,0)
    }
  }
  wall([[-618.72,240.13,5.50],[-628.5,245.94,5.32],[-638.56,251.87,5.32],[-643.69,254.85,5.36]],.31)
  wall([[-624.34,244.72,5.14],[-626,245.53,5.15],[-628,247.21,5.16],[-632.5,251.22,5.16],
        [-637,254.40,4.99],[-640,256.16,4.98],[-646.5,259.54,4.94],[-650,261.53,4.92],
        [-654,264.09,4.92],[-659,267.42,4.76],[-661.15,269,4.84]],.32)
  // Across the short end the cap projects past the outer face already
  // in subwayBarriers. Follow its inside edge, then the curved return
  // and the sides of the two vertical station enclosures.
  wall([[-624.34,244.72,5.14],[-624.16,243.91,5.15],[-622.97,246.35,5.11],[-621.91,248.36,5.12]],.16)
  const side=(line:[number,number][],bottom:number,top:number)=>{
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i]
      m.span(x,z,0,u,v,0,.055,bottom,top)
    }
  }
  side([[-618.28,246.66],[-622.22,248.59],[-623.25,249.47],[-623.44,250.16],
        [-623.36,250.78],[-622.56,252.53],[-617.66,262.34]],3.2,7.49)
  side([[-627.53,260.72],[-622.66,266.47],[-618.53,263.03]],3.85,14.77)
  // The two parapets of the last inclined run are above the bus bays.
  m.span(-663.12,297.42,0,-660.62,302.10,0,.17,14.77,16.106)
  m.span(-665.31,298.94,0,-661.69,305.75,0,.18,15.53,16.086)
  // Ground face on Mody Road. The roof paths cross above this wall.
  side([[-675.094,325.219],[-671.97,328.03],[-654.094,344.219]],4.54,15.30)
}
