import * as T from 'three'
import {artRun,portals} from './artSite.ts'

// Split only the intersected polygons. VHM here has been merged and
// stripped of UVs. Keep all positions in the same world-space frame.
export function openArtPassages(geometry:T.BufferGeometry){
  const p=geometry.getAttribute('position'),ix=geometry.index!
  const vertices=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
  let indices=Array.from(ix.array)
  for(const [x,z,u,v,w,lo,hi] of portals){
    const cuts=[
      (p:T.Vector3)=>.22+(p.x-x)*v-(p.z-z)*u,
      (p:T.Vector3)=>.22-(p.x-x)*v+(p.z-z)*u,
      (p:T.Vector3)=>w+(p.x-x)*u+(p.z-z)*v,
      (p:T.Vector3)=>w-(p.x-x)*u-(p.z-z)*v,
      (p:T.Vector3)=>p.y-lo,
      (p:T.Vector3)=>hi-p.y,
    ]
    const next:number[]=[]
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      const A=vertices[a],B=vertices[b],C=vertices[c]
      if(Math.min(A.y,B.y,C.y)>=hi||Math.max(A.y,B.y,C.y)<=lo||
         Math.max(A.y,B.y,C.y)-Math.min(A.y,B.y,C.y)<.04||
         cuts.some(d=>d(A)<=0&&d(B)<=0&&d(C)<=0)){
        next.push(a,b,c)
        continue
      }
      let poly=[a,b,c]
      for(const d of cuts){
        const inner:number[]=[],outer:number[]=[]
        let prev=poly[poly.length-1],s=d(vertices[prev])
        for(const j of poly){
          const t=d(vertices[j])
          if(s*t<0){
            const edge=vertices[prev].clone().lerp(vertices[j],s/(s-t))
            const id=vertices.push(edge)-1
            inner.push(id);outer.push(id)
          }
          if(t>=0)inner.push(j)
          if(t<=0)outer.push(j)
          prev=j;s=t
        }
        for(let j=2;j<outer.length;j++)next.push(outer[0],outer[j-1],outer[j])
        if(inner.length<3)break
        poly=inner
      }
    }
    indices=next
  }
  // Recess only the inclined walking faces behind the horizontal treads.
  // Never lower shared vertices of a landing, a solid cheek or the soffit.
  const triangle=new T.Triangle(),mid=new T.Vector3(),normal=new T.Vector3()
  const sunk=new Map<number,number>()
  for(let i=0;i<indices.length;i+=3){
    const a=vertices[indices[i]],b=vertices[indices[i+1]],c=vertices[indices[i+2]]
    if(a.x< -274||a.x> -256||a.z< -28||a.z> -23)continue
    triangle.set(a,b,c).getMidpoint(mid)
    const ny=triangle.getNormal(normal).y
    if(ny<.80||ny>.97||Math.abs(mid.z+24.8+(mid.x+274.6)*1.4/17.6)>1.15)continue
    const j=artRun.findIndex(p=>p.x>=mid.x)
    if(j<1)continue
    const start=artRun[j-1],end=artRun[j]
    const y=start.y+(end.y-start.y)*(mid.x-start.x)/(end.x-start.x)
    if(Math.abs(y-mid.y)>.12)continue
    for(let k=i;k<i+3;k++){
      const id=indices[k]
      if(!sunk.has(id)){
        const v=vertices[id].clone()
        v.y-=.159
        sunk.set(id,vertices.length)
        vertices.push(v)
      }
      indices[k]=sunk.get(id)!
    }
  }
  const xyz=new Float32Array(vertices.length*3)
  vertices.forEach((point,i)=>point.toArray(xyz,3*i))
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

// Boxed reveals hide the cut edges on both sides. The surveyed open span
// continues through the return, so there is no glass across the path.
export function passageFrames(){
  const positions:number[]=[],tone:number[]=[],indices:number[]=[]
  for(const [x,z,u,v,w,low,top] of portals){
    function block(l:number,r:number,b:number,t:number,depth:number,value:number){
      const first=positions.length/3
      for(const h of [-depth,depth])for(const y of [b,t])for(const s of [l,r]){
        positions.push(x+u*s-v*h,y,z+v*s+u*h)
        tone.push(value)
      }
      for(const corner of [0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5])
        indices.push(first+corner)
    }
    for(const side of [-w,w]){
      block(side-.07,side+.07,low,top,.118,.36)
      block(side-.018,side+.018,low,top,.129,.94)
    }
    block(-w-.07,w+.07,top-.14,top+.139,.148,.34)
    block(-w+.17,w-.17,top-.172,top-.14,.081,1.74)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('tone',new T.Float32BufferAttribute(tone,1))
  g.setIndex(indices)
  g.computeBoundingSphere()
  return g
}
