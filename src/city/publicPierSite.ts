import type {Atlas,Shore} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// Man Kwong Street. v is metres out from the seawall, u is positive on
// the left looking out to sea. Keep the surveyed, asymmetric round ends.
// 6 landing steps per pier, arranged as 1–3 on the left, 4–6 on the right.
// https://www.mardep.gov.hk/filemanager/en/share/notices/pdf/mdn26113.pdf#page=2
// https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1649
export const stepStarts=[7.4,28.4,49.4]
export const stepRun=13.2
export const stepInside=6.06
export const mooringGap=.72
export const cleatInset=.467
export const canopyLength=69
export const canopyRadius=8.51
export const posts=Array.from({length:12},(_,i)=>1.5+i*6)
export const postOffset=5.05
// The middle bay sits between posts at 43.5 and 49.5 m. Keep its slats,
// backrest, collision and sitting places together on both piers.
export const seats=[4.5,22.5,46.5,64.5,70.7]
export const seatOffset=4.92
export const sides=[-1,1] as const
type Point=[x:number,z:number]
export function publicPierId(row:number[]){
  if(row[0]===733.7&&row[1]===-909.3)return 10
  if(row[0]===754.7&&row[1]===-848)return 9
}

function plan(row:number[],id:number){
  // Pier 10 starts at the north jamb, Pier 9 ends there. Drop the
  // duplicated closing vertex and walk from south to north via the nose.
  const path:Point[]=[]
  for(let i=0;i<row.length-2;i+=2)path.push([row[i],row[i+1]])
  if(id===10)path.push(path.shift()!)
  const [a,b]=path[0],[c,d]=path.at(-1)!
  const x=(a+c)/2,z=(b+d)/2,width=Math.hypot(c-a,d-b)
  const dx=(c-a)/width,dz=(d-b)/width,yaw=-Math.atan2(dz,dx)
  const at=(u:number,v:number):Point=>[x+dx*u-dz*v,z+dz*u+dx*v]
  const local=(X:number,Z:number):Point=>[(X-x)*dx+(Z-z)*dz,(Z-z)*dx-(X-x)*dz]
  const left=local(...path.at(-2)!),right=local(...path[1])
  const edge=(side:number,v:number)=>{
    const [u,end]=side>0?left:right,w=side*width/2
    return w+(u-w)*v/end
  }
  function flank(side:number){
    const points:Point[]=[]
    for(const v of stepStarts){
      const end=v+stepRun
      points.push(at(edge(side,v),v),at(side*stepInside,v),
        at(side*stepInside,end),at(edge(side,end),end))
    }
    return points
  }
  const rim=[path[0],...flank(-1),...path.slice(1,-1),...flank(1).reverse(),path.at(-1)!]
  // Decimetre packing leaves a 7–32 mm water slit between the two
  // surveyed polygons. The threshold laps the mainland by at least 48 mm.
  const deck=[at(-width/2,-.08),...rim,at(width/2,-.08)]
  return {id,x,z,width,yaw,at,local,edge,rim,deck}
}
export type PublicPier=ReturnType<typeof plan>
const cache=new WeakMap<Shore,PublicPier[]>()
export function publicPierSites(shore?:Shore):PublicPier[]{
  if(!shore?.piers?.length)return []
  const found=cache.get(shore)
  if(found)return found
  const piers:PublicPier[]=[]
  for(const row of shore.piers){
    const id=publicPierId(row)
    if(id)piers.push(plan(row,id))
  }
  cache.set(shore,piers)
  return piers
}

// The whole outer footprint remains on the minimap. The walkable top
// excludes the six flights to the water, as does the actual triangle mesh.
export function pierPavements(shore:Shore){
  return [...shore.piers.filter(row=>!publicPierId(row)),...publicPierSites(shore).map(p=>p.deck.flat())]
}

export function publicPierBarriers(m:Barriers,atlas:Atlas){
  for(const p of publicPierSites(atlas.shore)){
    // Square the landward end of the camera guard and let its outer cap
    // follow the curved eave. No extra obstacle at pedestrian height.
    const r=canopyRadius
    m.box(...p.at(0,r/2),p.yaw,2*r,r,9.15,11.4)
    m.span(...p.at(0,r),0,...p.at(0,canopyLength),0,r,9.15,11.4)
    for(const side of sides){
      for(const v of posts){
        const [x,z]=p.at(side*postOffset,v),h=atlas.ground(x,z)
        m.box(x,z,p.yaw,.69,.75,h-.1,9.64)
      }
      for(const v of seats){
        const [x,z]=p.at(side*seatOffset,v),h=atlas.ground(x,z)
        m.box(x,z,p.yaw,.74,2.45,h-.12,h+.93)
      }
      for(const start of stepStarts)for(const v of [start-mooringGap,start+stepRun+mooringGap]){
        const [x,z]=p.at(p.edge(side,v)-side*cleatInset,v),h=atlas.ground(x,z)
        m.box(x,z,p.yaw,.42,.35,h-.15,h+.35)
      }
    }
    // The actual rails are also indexed by shoreRails for wall sliding.
    // Keep this guard active even before the first visible rail update.
    const rim=p.rim
    for(let i=1;i<rim.length;i++){
      const [x,z]=rim[i-1],[a,b]=rim[i]
      m.span(x,z,atlas.ground(x,z),a,b,atlas.ground(a,b),.105,-.18,1.13)
    }
  }
}
