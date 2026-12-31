import * as T from 'three'
import type {Kit} from '../model.ts'
import type {P} from './atlas.ts'
import {domeTreads} from './domeWalk.ts'

// One reusable mesh for the two adjoining runs. UV is measured in metres
// from each nosing, so the light edge follows the splayed front exactly.
function paving(){
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[]
  function face(a:P,b:P,c:P,d:P,top:boolean){
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),i=xyz.length/3
    for(const p of [a,b,c,d]){
      const x=p.x-a.x,z=p.z-a.z
      xyz.push(p.x,p.y,p.z)
      uv.push((x*dx+z*dz)/len,top?(x*dz-z*dx)/len:p.y-a.y-1)
    }
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  const side=(a:P,b:P,y:number,base:number)=>face({...a,y},{...b,y},{...b,y:base},{...a,y:base},false)
  for(const [i,{a,b,c,d,y,base}] of domeTreads.entries()){
    face(a,b,{...c,y},{...d,y},true)
    side(b,a,y,base)
    if(i%2===0)side(a,d,y,3.55)
    else side(c,b,y,3.55)
    if(i>=10)side(d,c,y,3.55)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const geometry=paving()
const stone=new T.MeshStandardMaterial({roughness:.83,side:T.DoubleSide})
stone.onBeforeCompile=shader=>{
  shader.defines={...shader.defines,USE_UV:''}
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    vec2 q=vUv;
    float aa=max(.0005,max(fwidth(q.x),fwidth(q.y)));
    vec2 pitch=vec2(.64,.68);
    vec2 seam=abs(fract(q/pitch+.5)-.5)*pitch;
    float d=q.y<0.?seam.x:min(seam.x,seam.y);
    float grout=(1.-smoothstep(.001,.004+aa,d))*min(1.,.005/aa);
    float tint=fract(dot(floor(q/pitch),vec2(.437,.621)));
    vec2 cell=floor(q*162.);
    float grain=fract(52.982*fract(dot(cell,vec2(.067,.00584))));
    float speckle=fract(37.631*fract(dot(floor(q*46.),vec2(.138,.0167))));
    vec3 rose=vec3(.58,.379,.316)*(.94+.12*tint
      +.19*(grain-.5)*(1.-smoothstep(.005,.018,aa))
      +.095*(speckle-.5)*(1.-smoothstep(.012,.046,aa)));
    vec3 slab=rose*(1.-.36*grout);
    if(q.y<0.)slab*=.8;
    else {
      float strip=1.-smoothstep(.052-aa,.052+aa,q.y);
      slab=mix(slab,vec3(.685,.677,.64),strip);
      vec2 bump=mod(q+.03,.06)-.03;
      float stud=1.-smoothstep(.011-aa,.014+aa,length(bump));
      if(q.y>.19&&q.y<.49&&vMuseumLevel>4.50)
        slab=mix(slab,vec3(.57,.61,.62)+bump.y*27.,stud*min(1.,.018/aa));
    }
    diffuseColor.rgb*=slab;
  `)
  shader.vertexShader='varying float vMuseumLevel;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMuseumLevel=position.y;')
  shader.fragmentShader='varying float vMuseumLevel;\n'+shader.fragmentShader
}

export function domeSteps(k:Kit){
  const mesh=new T.Mesh(geometry,stone)
  mesh.name='Space Museum entrance'
  k.root.add(mesh)
}
