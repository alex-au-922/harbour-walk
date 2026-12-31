import * as T from 'three'
import type {Atlas} from './atlas.ts'
import type {PublicPier} from './publicPierSite.ts'

type Point=[number,number]

// Cut the landing apron along the same 5 m grid lines and diagonals as
// Atlas.ground. Merely sampling the corners leaves a visible floating edge
// where the mainland slope meets the level section of the pier.
function split(face:Point[],value:(x:number,z:number)=>number,emit:(f:Point[])=>void){
  const levels=face.map(p=>value(...p)),min=Math.min(...levels),max=Math.max(...levels)
  const cut=Math.ceil((min+.00001)/5)*5
  if(cut>=max-.00001){emit(face);return}
  const low:Point[]=[],high:Point[]=[]
  for(let i=0;i<face.length;i++){
    const j=(i+1)%face.length,a=levels[i]-cut,b=levels[j]-cut
    if(a<=0)low.push(face[i])
    if(a>=0)high.push(face[i])
    if(a*b<0){
      const [x,z]=face[i],[u,v]=face[j],t=a/(a-b)
      const p:Point=[x+(u-x)*t,z+(v-z)*t]
      low.push(p);high.push(p)
    }
  }
  emit(low)
  split(high,value,emit)
}
export function publicDeck(p:PublicPier,atlas:Pick<Atlas,'ground'>){
  const points:number[]=[],uv:number[]=[],faces:number[]=[]
  const section=(face:Point[])=>{
    const base=points.length/3
    // Test winding in the exact precision the GPU will receive. A thin
    // triangle at the end of a recess can collapse in world coordinates.
    const vertices=face.map(([x,z])=>[Math.fround(x),Math.fround(z)])
    for(const [x,z] of vertices){
      points.push(x,atlas.ground(x,z)+.009,z)
      uv.push(...p.local(x,z))
    }
    const [x,z]=vertices[0]
    for(let j=2;j<vertices.length;j++){
      const [a,b]=vertices[j-1],[c,d]=vertices[j]
      if((a-x)*(d-z)>(b-z)*(c-x))faces.push(base,base+j,base+j-1)
    }
  }
  for(const indices of T.ShapeUtils.triangulateShape(p.deck.map(q=>new T.Vector2(...q)),[])){
    const triangle=indices.map(i=>p.deck[i])
    if(triangle.every(q=>p.local(...q)[1]>15)){section(triangle);continue}
    split(triangle,x=>x,column=>split(column,(_,z)=>z,cell=>split(cell,(x,z)=>x+z,section)))
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.setIndex(faces)
  return mesh
}

// A continuous edge beam follows the recesses rather than closing the
// stair openings with the default full-height stone seawall.
export function publicFascia(p:PublicPier,atlas:Pick<Atlas,'ground'>){
  const points:number[]=[],faces:number[]=[],uv:number[]=[]
  let length=0
  for(let i=1;i<p.rim.length;i++){
    const [x,z]=p.rim[i-1],[u,v]=p.rim[i]
    const n=Math.ceil(Math.hypot(x-u,z-v)/.6)
    for(let j=0;j<=n;j++){
      const a=x+(u-x)*j/n,b=z+(v-z)*j/n,h=atlas.ground(a,b)
      const k=points.length/3
      points.push(a,h+.007,b,a,h-.73,b)
      if(j){
        length+=Math.hypot(x-u,z-v)/n
        faces.push(k-2,k-1,k,k-1,k+1,k)
      }
      uv.push(length,0,length,.737)
    }
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.setIndex(faces)
  mesh.computeVertexNormals()
  return mesh
}
