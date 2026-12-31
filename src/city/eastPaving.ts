import * as T from 'three'
import { random } from '../world.ts'
import type { Atlas } from './atlas.ts'
import { eastPoint,eastStation,eastRampLevel } from './eastStreetSite.ts'

// The streamed KF104 survey contains an opaque parapet, a closed slab
// and columns. Recess only the top and solid parapets under the finish.
// Keep the soffit and columns intact. The final side triangles crossing
// x=-1086 run from t=428 to their next joint at t=447.8.
export function openEastRampShell(g:T.BufferGeometry,key:string){
  if(!key.endsWith('/I365681772803063A0'))return
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const [t,u]=eastStation(p.getX(i),p.getZ(i))
    if(t<356.3||t>447.81||u<6.18||u>10.67)continue
    const cap=eastRampLevel(t,u)-.062
    if(p.getY(i)>cap)p.setY(i,cap)
  }
  p.needsUpdate=true
}

// Clip the narrow paver runs at the same grid lines AND diagonals as the
// rendered terrain. Even the foot of the ramp has appreciable crossfall.
type Vertex=[number,number,number,number]
function divide(row:Vertex[],index:number,seam?:(p:Vertex)=>number):Vertex[][]{
  const axis=seam??(([x,z]:Vertex)=>index===0?x:index===1?z:x+z)
  const values=row.map(axis),min=Math.min(...values),max=Math.max(...values)
  const cut=seam?0:(Math.floor((min+1e-7)/5)+1)*5
  if(cut>=max-1e-7||cut<=min+1e-7)return [row]
  const left:Vertex[]=[],right:Vertex[]=[]
  let a=row.at(-1)!,d=axis(a)-cut
  for(const b of row){
    const e=axis(b)-cut
    if(d*e<0){
      const f=d/(d-e)
      const p=a.map((v,i)=>v+f*(b[i]-v)) as Vertex
      left.push(p);right.push(p)
    }
    if(e<=0)left.push(b)
    if(e>=0)right.push(b)
    a=b;d=e
  }
  return seam?[left,right]:[left,...divide(right,index)]
}

export function eastPaving(atlas:Pick<Atlas,'ground'>){
  const seam=([x,z]:Vertex)=>atlas.ground(x,z)-eastRampLevel(...eastStation(x,z))
  const pos:number[]=[],uv:number[]=[],rgb:number[]=[],faces:number[]=[]
  function strip(a:number,b:number,u:number,v:number,tone:number,period:number,ramp=false){
    const color=new T.Color(tone)
    // Each cement slab spans the full ramp. Keep its cross-axis UV within
    // one tile of the setts pattern, leaving transverse joints only.
    const vertex=(t:number,s:number):Vertex=>[...eastPoint(t,s),t/period,
      period===24?.01+(s-u)*.029:s/period]
    const row=[vertex(a,u),vertex(b,u),vertex(b,v),vertex(a,v)]
    let parts=[row]
    for(let i=0;i<3;i++)parts=parts.flatMap(p=>divide(p,i))
    // Cut through the toe where the two planes meet instead of bridging
    // them with a triangle that lifts the paving off the footpath.
    if(ramp)parts=parts.flatMap(p=>divide(p,3,seam))
    for(const part of parts){
      const k=pos.length/3
      for(const [x,z,l,w] of part){
        const base=atlas.ground(x,z)
        const y=ramp?Math.max(base,eastRampLevel(...eastStation(x,z))):base
        pos.push(x,y+.013,z)
        uv.push(l,w);rgb.push(color.r,color.g,color.b)
      }
      for(let i=2;i<part.length;i++)faces.push(k,k+i-1,k+i)
    }
  }
  // The line of lamps sits in a double border of mixed grey square setts.
  // Leave the main walking lane to the city's common ground material.
  for(let t=0;t<353;t+=5){
    const end=Math.min(353,t+5)
    strip(t,end,4.48,4.67,0x828381,1.52)
    strip(t,end,4.67,5.81,0xb7b9b8,1.52)
    strip(t,end,5.81,6.00,0x858584,1.52)
  }
  // The separate ramp is a muted rose cement surface with dark edges.
  for(const [start,end] of [[356.5,359],[359,382],[382,384],[384,400],[400,418],[418,438.8]]){
    const step=start<359?.25:2
    for(let t=start;t<end;t+=step){
      const b=Math.min(end,t+step)
      strip(t,b,6.29,6.93,0x857e78,1,true)
      strip(t,b,6.93,9.86,0xc6b1a5,24,true)
      strip(t,b,9.86,10.5,0x857e78,1,true)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(faces);g.computeVertexNormals()
  const rng=random(19359),size=256,data=new Uint8Array(4*size*size)
  const blocks=Array.from({length:64},()=>rng()*42+205)
  for(let i=0;i<size*size;i++){
    const x=i%size,y=Math.floor(i/size),joint=x%32===0||y%32===0
    const luminance=(joint?115:blocks[(x>>5)+(y>>5)*8])+rng()*16-8
    data.set([luminance,luminance,luminance,255],4*i)
  }
  const map=new T.DataTexture(data,size,size)
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true
  const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  mesh.name='East promenade setts and KF104 footway'
  return mesh
}
