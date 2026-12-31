import {lerp,type Atlas} from './atlas.ts'
import type {Place} from './city.ts'
import {stepTarget} from './walking.ts'

// A field-note link identifies a survey line, viewing direction and a
// percentage along its plan. It cannot supply a world position or height.
// The caller still uses the regular map landing and collision checks.
export function walkView(atlas:Atlas,coast:Parameters<typeof stepTarget>[1],id:string):Place|undefined{
  const key=/^walk-(\d{1,4})-([abg])-([1-9]\d?)$/.exec(id)
  if(!key)return
  const edge=atlas.paths.edges[Number(key[1])]
  if(!edge||edge.closed)return
  const points=key[2]==='b'?edge.line.slice().reverse():edge.line
  const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.z-points[i].z))
  const total=lengths.reduce((a,b)=>a+b,0)
  if(total<.01)return
  function at(d:number){
    for(let i=0;i<lengths.length;i++){
      const l=lengths[i]
      if(l>0&&d<=l)return lerp(points[i],points[i+1],d/l)
      d-=l
    }
    return points[points.length-1]
  }
  const distance=total*(Number(key[3])/100)
  const p=at(distance),q=at(Math.min(total,distance+5.25))
  const floor=stepTarget(atlas,coast,p.x,p.z,p.y)
  if(!floor||Math.hypot(floor.x-p.x,floor.z-p.z)>.025)return
  const yaw=Math.atan2(q.x-p.x,p.z-q.z)
  const slope=Math.atan2(q.y-p.y,Math.max(1,Math.hypot(q.x-p.x,q.z-p.z)))
  const pitch=key[2]==='g'?-1.145:Math.max(-.60,Math.min(.23,-.214+slope*.83))
  return {...floor,yaw,pitch,id,name:edge.name,area:'海濱',hint:''}
}
