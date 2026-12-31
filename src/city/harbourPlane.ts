import * as T from 'three'
import type {Atlas} from './atlas.ts'
import {waterLevel} from './city.ts'

// A plane spanning the whole harbour also cuts through dry pedestrian
// tunnels. Punch out only their low portions, including the covered
// sections under the road. Keep the shoreline and the ferry water intact.
type Rect={left:number,right:number,near:number,far:number}
export function subwayBasins(atlas:Atlas){
  const boxes:Rect[]=[]
  const limit=waterLevel+.16,margin=2.1
  for(const {line} of atlas.paths.edges){
    for(let i=1;i<line.length;i++){
      const p=line[i-1],q=line[i],a=p.y<q.y?p:q,b=a===p?q:p
      if(a.y>=limit||atlas.ground(a.x,a.z)<limit+1)continue
      const t=b.y<limit?1:(limit-a.y)/(b.y-a.y)
      const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      const box={left:Math.min(a.x,x)-margin,right:Math.max(a.x,x)+margin,
        near:Math.min(a.z,z)-margin,far:Math.max(a.z,z)+margin}
      // Adjacent spans share a landing. A single loop around each set
      // keeps the holes simple even through bends and junctions.
      for(let j=0;j<boxes.length;){
        const f=boxes[j]
        if(f.left>box.right||f.right<box.left||f.near>box.far||f.far<box.near){j++;continue}
        box.left=Math.min(f.left,box.left)
        box.right=Math.max(f.right,box.right)
        box.near=Math.min(f.near,box.near)
        box.far=Math.max(f.far,box.far)
        boxes.splice(j,1)
        j=0
      }
      boxes.push(box)
    }
  }
  return boxes
}

export function harbourPlane(atlas?:Atlas){
  const loop=(left:number,right:number,near:number,far:number)=>[
    new T.Vector2(left,-near),new T.Vector2(right,-near),
    new T.Vector2(right,-far),new T.Vector2(left,-far)
  ]
  const shape=new T.Shape(loop(-16000,16000,-16000,16000))
  if(atlas)for(const b of subwayBasins(atlas))shape.holes.push(new T.Path(loop(b.left,b.right,b.near,b.far)))
  return new T.ShapeGeometry(shape).rotateX(-Math.PI/2)
}
