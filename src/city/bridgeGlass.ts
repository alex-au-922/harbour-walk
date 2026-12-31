import * as T from 'three'
import type { Light } from './weather.ts'

// Three rebuilt Salisbury Road footbridges. Other transparent survey groups
// can stand for wire fences or perforated canopies and keep their own finish.
const spans=new Set(['I361821741303063A0','I362621755103063A0','I364481767703063A0'])
export function glazedSpan(key:string){
  return spans.has(key.slice(key.lastIndexOf('/')+1))
}

type Edge={top:T.Vector3,base:T.Vector3}
const keyOf=(v:T.Vector3)=>v.x+','+v.y+','+v.z
export function panelEdges(g:T.BufferGeometry){
  const p=g.getAttribute('position'),ix=g.index!.array
  const pts=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
  const keys=pts.map(keyOf)
  // Match the shorter downward edge at each corner. Panel vertices are
  // split on former texture seams. Raked cheeks on the western bridge lean
  // out by almost a metre. Sorting by height alone would cut across stairs.
  const corners=new Map<string,Edge>()
  for(let i=0;i<ix.length;i++){
    const j=i%3===2?i-2:i+1
    const upper=pts[ix[i]].y>pts[ix[j]].y
    const a=upper?ix[i]:ix[j],b=upper?ix[j]:ix[i],top=pts[a],base=pts[b]
    const h=top.y-base.y
    if(h<.63||h>1.3||Math.hypot(top.x-base.x,top.z-base.z)>h*1.05)continue
    const prev=corners.get(keys[a])
    if(!prev||top.distanceToSquared(base)<top.distanceToSquared(prev.base))corners.set(keys[a],{top,base})
  }
  const edges:[Edge,Edge][]=[]
  for(let i=0;i<ix.length;i+=3){
    const pair=[0,1,2].map(k=>corners.get(keys[ix[i+k]])).filter((e):e is Edge=>!!e)
    if(pair.length!==2)continue
    const [a,b]=pair,run=Math.hypot(a.top.x-b.top.x,a.top.z-b.top.z)
    if(run>.06&&Math.abs(a.top.y-b.top.y)<run*.72)edges.push([a,b])
  }
  return edges
}

function finish(light:Light,metal:boolean){
  return new T.ShaderMaterial({
    uniforms:light,side:T.DoubleSide,transparent:!metal,forceSinglePass:true,depthWrite:metal,
    vertexShader:`
      varying vec3 eye;
      void main(){
        vec4 world=vec4(position,1.);
        #ifdef USE_INSTANCING
          world=instanceMatrix*world;
        #endif
        world=modelMatrix*world;
        eye=world.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 eye;
      uniform float sun,flash;
      uniform vec4 solarDisc;
      uniform vec3 twilight;
      void main(){
        vec3 V=-normalize(eye);
        vec3 N=normalize(cross(dFdx(eye),dFdy(eye)));
        vec3 R=reflect(-V,N);
        float horizon=smoothstep(-.16,.22,R.y);
        float grazing=pow(clamp(1.-dot(V,N),0.,1.),3.);
        float gleam=twilight.z*smoothstep(.93,.999,dot(R,solarDisc.xyz));
        vec3 sky=mix(vec3(.19,.27,.41),vec3(.78,.87,.95),sun);
        vec3 ground=mix(vec3(.081,.104,.137),vec3(.37,.42,.41),sun);
        vec3 reflected=mix(ground,sky,horizon)+vec3(.63,.53,.42)*gleam+flash*.13;
        ${metal?`
          vec3 c=reflected*.73+mix(vec3(.085,.079,.075),vec3(.155,.16,.15),sun);
          c+=vec3(.35,.303,.208)*smoothstep(.82,.99,R.y);
          gl_FragColor=vec4(c,1.);`:`
          vec3 c=mix(vec3(.036,.144,.165),vec3(.25,.549,.55),sun);
          gl_FragColor=vec4(mix(c,reflected,.25+.59*grazing),.24+.54*grazing);`}
      }`
  })
}

export function glassRailing(g:T.BufferGeometry,light:Light){
  const rods:T.Matrix4[]=[],posts=new Set<string>()
  const axis=new T.Vector3(0,1,0)
  function tube(a:T.Vector3,b:T.Vector3,r:number){
    const delta=b.clone().sub(a),l=delta.length()
    if(l<.001)return
    rods.push(new T.Matrix4().compose(
      a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(axis,delta.normalize()),
      new T.Vector3(r,l+r*.98,r)))
  }
  for(const [a,b] of panelEdges(g)){
    const n=Math.ceil(a.top.distanceTo(b.top)/1.47)
    tube(a.top,b.top,.037)
    tube(a.base,b.base,.024)
    for(let i=0;i<=n;i++){
      const top=a.top.clone().lerp(b.top,i/n)
      const key=keyOf(top)
      if(posts.has(key))continue
      posts.add(key)
      tube(top,a.base.clone().lerp(b.base,i/n),.021)
    }
  }
  const frame=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,8),finish(light,true),rods.length)
  rods.forEach((m,i)=>frame.setMatrixAt(i,m))
  frame.computeBoundingSphere()
  frame.layers.enable(1)
  frame.layers.enable(3)
  return {frame,glass:finish(light,false)}
}
