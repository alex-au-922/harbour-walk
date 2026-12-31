import * as T from 'three'
import type { Atlas } from './atlas.ts'
import type { Light } from './weather.ts'
import { winterMaterials, type Point } from './christmasLights.ts'
import { mapResidency } from './residency.ts'
import { innerSides, type DeckPoint } from './shoreWalk.ts'
import { shoreLines } from './shoreRails.ts'
import { foodVans, onDeck, type Van } from './avenueSite.ts'
import { avenueSigns, type AvenueSigns } from './avenueSigns.ts'
import { foodVan, Counter } from './foodVan.ts'

// A pitch and a crossfall from the actual deck keep all four tyres in
// contact. Vertical pillars remain upright on the ramps at both ends.
export function vanFrame(van:Van){
  const {x,y,z}=onDeck(van),c=Math.cos(van.yaw),s=Math.sin(van.yaw)
  const rise=(onDeck(van,2).y-onDeck(van,-2).y)/4
  const cross=(onDeck(van,0,1).y-onDeck(van,0,-1).y)/2
  const matrix=new T.Matrix4().set(c,0,s,x,rise,1,cross,y,-s,0,c,z,0,0,0,1)
  const at=(u:number,h:number,v:number):Point=>[x+c*u+s*v,y+h+rise*u+cross*v,z-s*u+c*v]
  const right=(w:number):Point=>[c*w,rise*w,-s*w]
  const end=(w:number):Point=>[s*w,cross*w,c*w]
  return {matrix,at,right,end}
}

function cap(a:DeckPoint,b:DeckPoint,t:number){
  const dx=b[0]-a[0],dz=b[1]-a[1],dy=b[2]-a[2],len=Math.hypot(dx,dz)
  const at=(u:number,h:number,v:number):Point=>[
    a[0]+dx*t+(dx*u-dz*v)/len,
    a[2]+dy*t+h+dy*u/len,
    a[1]+dz*t+(dz*u+dx*v)/len
  ]
  const along=(w:number):Point=>[dx*w/len,dy*w/len,dz*w/len]
  const across=(w:number):Point=>[-dz*w/len,0,dx*w/len]
  return {len,at,along,across}
}

function plaques(atlas:Atlas,signs:AvenueSigns){
  const d=new Counter()
  let impression=0
  for(const {points,avenue} of shoreLines(atlas)){
    if(!avenue)continue
    for(let i=1;i<points.length&&points[i][1]<=27.41;i++){
      const {len,at,along,across}=cap(points[i-1],points[i],.766)
      if(len<1.48||i%2)continue
      // The stars already occupy the middle of each timber panel. Set
      // each inset beside one, with the fingers pointing out to sea.
      const corners=(w:number,h:number)=>[at(-w,h,-w),at(w,h,-w),at(w,h,w),at(-w,h,w)]
      const base=corners(.181,1.168),rim=corners(.174,1.186)
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        d.quad(base[i],base[j],rim[j],rim[i],0x8a592e,115)
      }
      d.quad(rim[3],rim[2],rim[1],rim[0],0xe6bf7f,139)
      signs.place(signs.prints[impression++%signs.prints.length],at(0,1.188,0),along(-.334),across(.334))
    }
  }
  // Mount the name panels directly on the inland handrail. No new
  // ground posts or threshold obstruct the route from Salisbury Garden.
  function marker(a:DeckPoint,b:DeckPoint,t:number){
    const {at,along}=cap(a,b,t)
    for(const x of [-1.67,1.67]){
      d.tube([at(x,.655,0),at(x,1.996,0)],.048,0xb77c37,141,8)
      d.orb(at(x,2.015,0),.076,0xd8a456)
    }
    const edge=(x:number,h:number)=>at(x,h,.077)
    d.quad(edge(-2.115,1.123),edge(2.115,1.123),edge(2.115,1.947),edge(-2.115,1.947),0x654830,109)
    signs.place(signs.avenue,at(0,1.535,.088),along(4.18),[0,.779,0])
    for(const h of [1.128,1.948])d.tube([edge(-2.112,h),edge(2.112,h)],.029,0xffd794,210)
    for(const k of [-1,0,1])d.bulb(at(k*1.64,1.955,.105),.739,0xf2b85a)
  }
  const [west,east]=innerSides
  marker(west[1],west[2],.31)
  for(const t of [.061,.536,.814])marker(west[6],west[7],t)
  marker(east[4],east[5],.566)
  return d
}

// One soft contact shadow and one amber pool per counter, in a single
// transparent draw. No dynamic point lights or extra shadow maps.
function paving(light:Light){
  const p:number[]=[],uv:number[]=[],ix:number[]=[]
  for(const van of foodVans){
    const {at}=vanFrame(van),i=p.length/3
    for(const [u,v] of [[-3,-1.45],[3,-1.45],[3,3.223],[-3,3.223]]){
      p.push(...at(u,.024,v));uv.push(u,v)
    }
    ix.push(i,i+1,i+2,i,i+2,i+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix)
  const m=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{sun:light.sun},
    vertexShader:`varying vec2 q;
      void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;uniform float sun;
      void main(){
        float shade=(1.-smoothstep(.76,1.12,length(q/vec2(2.62,1.28))))*.65;
        float warm=(1.-smoothstep(.065,1.,length((q-vec2(-.66,1.18))/vec2(2.34,1.98))))*(1.-sun)*.39;
        gl_FragColor=vec4(mix(vec3(.034,.027,.022),vec3(1.,.571,.168),min(1.,warm*4.)),max(shade,warm));
      }`
  })
  const mesh=new T.Mesh(g,m)
  mesh.name='Avenue counter glow'
  return mesh
}

export function avenue(scene:T.Scene,atlas:Atlas,light:Light){
  const group=new T.Group()
  group.name='Avenue of Stars street food'
  const signs=avenueSigns(),rail=plaques(atlas,signs)
  const vans=foodVans.map((van,i)=>{
    const {matrix,at,right,end}=vanFrame(van)
    const {front,menu}=signs.boards[i]
    signs.place(front,at(-.734,2.743,.881),right(1.914),[0,.51,0])
    signs.place(menu,at(-1.81,1.518,.947),right(.787),[0,.381,0])
    signs.place(signs.avenue,at(-2.498,1.877,0),end(1.796),[0,.432,0])
    return {van,parts:foodVan(van,i),matrix}
  })
  const lettering=signs.finish(),map=lettering.material.map!
  const resident=mapResidency([map])
  const {paint,bulbs}=winterMaterials(light,{value:0},light.noiseTex.value)
  const hardware=rail.build('Avenue of Stars bronze fittings',paint,bulbs,0)
  group.add(lettering,hardware.solid,hardware.bulbs,paving(light))
  const units=vans.map(({van,parts,matrix})=>{
    const {solid,bulbs:glow,distant}=parts.build('Food van '+van.title,paint,bulbs,0)
    for(const mesh of [solid,glow]){
      mesh.matrixAutoUpdate=false
      mesh.matrix.copy(matrix)
      group.add(mesh)
    }
    return {van,solid,glow,distant}
  })
  scene.add(group)
  return (eye:T.Vector3,now:number)=>{
    group.visible=(eye.x+466)**2+(eye.z+29)**2+eye.y**2<304**2
    resident(group.visible,now)
    if(!group.visible)return
    hardware.bulbs.visible=light.sun.value<1
    for(const {van,solid,glow,distant} of units){
      const d=(eye.x-van.x)**2+(eye.z-van.z)**2+eye.y**2
      glow.visible=light.sun.value<1&&d<68**2
      solid.geometry.setDrawRange(0,d<43**2?solid.geometry.index!.count:distant)
    }
  }
}
