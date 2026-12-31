import {drawRange} from './viewRange.ts'
import {bay} from './coverage.ts'
import { bridgeYaw, pierCrownGap } from './pierBridge.ts'
import * as T from 'three'
import { type Atlas, type P } from './atlas'
import { random } from '../world'
import { crown, plantShape, grain, sprayAtlas, glossyLeaves } from './broadleaf'
import { Kit, tau } from '../model'
import { type Light } from './weather'
import type { Plants } from './flora'

import { treeSites, parkLane, type Tree } from './treeSites.ts'
export { parkLane }
export function grove(scene:T.Scene,atlas:Atlas,light:Light,plants:Plants){
  const trees=treeSites(atlas)
  function parkGarden(){
    const planters=parkLane(atlas)
    const troughs=new T.Group(),kit=new Kit(troughs)
    const {shapes,surface}=glossyLeaves(plants)
    const rng=random(2983741)
    const pit=new T.CylinderGeometry(1,1,1,28)
    for(const [x,z] of planters){
      const y=atlas.ground(x,z)
      kit.form(pit,0x77776d,[x,y+.042,z],[.982,.227,1.135])
      kit.form(pit,0xb9b3a8,[x,y+.168,z],[.999,.069,1.157])
      kit.form(pit,0x35332a,[x,y+.204,z],[.843,.014,1.034])
      for(let j=0;j<23;j++){
        const a=j*tau/23
        const u=x+Math.cos(a)*.727,v=z+.863*Math.sin(a)
        if(j%11===0){
          kit.form(pit,0x32332e,[u,y+.254,v],[.157,.11,.157])
          kit.form(pit,0xffe9b4,[u,y+.313,v],[.117,.012,.117],undefined,0xffffff,true)
        }else{
          for(let k=0;k<9;k++){
            const s=.156+rng()*.159
            kit.form(shapes[Math.floor(rng()*shapes.length)],surface,[u,y+.209,v],[s,s,s],
              [.16+rng()*.65,a+2.398*k,.32*rng()],[0xdbf6af,0xcae1c4,0xfcf4a6][k%3])
          }
        }
      }
    }
    kit.end();scene.add(troughs)
    return troughs
  }
  const troughs=bay?undefined:parkGarden()
  let relist=true
  const focus=new T.Vector3()
  const species=5
  const inks=Array.from({length:3},(_,i)=>sprayAtlas(plants,i))
  const batches=Array.from({length:species*2},(_,index)=>{
    const close=index<species,kind=index%species
    const map=inks[kind%3]
    const leaf=crown(light,map,focus,drawRange.crowns)
    const bark=grain(plants,kind)
    const {timber,leaves}=plantShape(kind,close)
    leaves.computeBoundingBox()
    const crownDepth=Math.max(-leaves.boundingBox!.min.z,leaves.boundingBox!.max.z)
    const capacity=close?drawRange.closeTrees:drawRange.farTrees
    const trunks=new T.InstancedMesh(timber,bark,capacity),sprays=new T.InstancedMesh(leaves,leaf,capacity)
    trunks.count=sprays.count=0
    sprays.instanceMatrix=trunks.instanceMatrix
    sprays.setColorAt(0,new T.Color())
    scene.add(trunks,sprays)
    for(const o of [trunks,sprays]){o.layers.enable(1);o.layers.enable(3)}
    let canopy:T.InstancedMesh|undefined
    if(close){
      trunks.layers.enable(2)
      const cutout=new T.MeshBasicMaterial({map,alphaTest:.456,colorWrite:false,side:T.DoubleSide})
      cutout.allowOverride=false
      canopy=new T.InstancedMesh(leaves,cutout,capacity)
      canopy.instanceMatrix=sprays.instanceMatrix
      canopy.layers.set(2)
      scene.add(canopy)
    }
    return {trunks,sprays,capacity,canopy,crownDepth,trees:[] as Tree[],drawn:[] as Tree[]}
  })
  // The matrix belongs to the site, not to its current triangle budget.
  const depthLimit=Array.from({length:species},(_,i)=>Math.max(batches[i].crownDepth,batches[i+species].crownDepth))
  const roots=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;void main(){float d=2.*length(q-.5);gl_FragColor=vec4(.024,.021,.016,.68*(1.-smoothstep(.08,.96,d)));}',
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),240)
  scene.add(roots)
  const m=new T.Object3D(),color=new T.Color()
  const last=new T.Vector3()
  const detailed=new Set<Tree>(),resident=new Set<Tree>()
  const hold=drawRange.phone?5:8
  function shortlist(p:T.Vector3){
    last.copy(p)
    if(troughs)troughs.visible=Math.hypot(p.x+237,p.z-700)<362
    const nearby=[]
    for(const o of trees){
      const d=(p.x-o.x)**2+(p.z-o.z)**2+(p.y-o.y)**2
      if(d<(drawRange.trees+(resident.has(o)?24:0))**2){o.d=d;nearby.push(o)}
    }
    // Give incumbents a small lead at the capacity boundary. Position is
    // independent of view direction, including a full third-person orbit.
    const rank=(t:Tree)=>Math.sqrt(t.d)-(detailed.has(t)?hold:resident.has(t)?2:0)
    nearby.sort((a,b)=>rank(a)-rank(b)||a.id-b.id)
    resident.clear()
    roots.count=0
    for(const t of batches)t.trees.length=0
    for(const tree of nearby){
      const {kind,d,x,y,z,h}=tree
      const near=d<=(drawRange.crowns+(detailed.has(tree)?hold:0))**2
      let b=batches[kind+(near?0:species)]
      if(b.trees.length>=b.capacity)b=batches[species+kind]
      if(b.trees.length>=b.capacity)continue
      b.trees.push(tree)
      resident.add(tree)
      m.position.set(x,y,z)
      if(d<107*107&&roots.count<240){
        const slab=y>atlas.ground(x,z)+1
        const a=slab?0:(atlas.ground(x+1,z)-atlas.ground(x-1,z))*.5
        const b=slab?0:(atlas.ground(x,z+1)-atlas.ground(x,z-1))*.5
        m.position.y=y+.021;m.rotation.set(-Math.atan(b),0,Math.atan(a));m.scale.setScalar(Math.min(5.8,h*.311));m.updateMatrix()
        roots.setMatrixAt(roots.count++,m.matrix)
      }
    }
    detailed.clear()
    for(let i=0;i<species;i++)for(const tree of batches[i].trees)detailed.add(tree)
    // Do not rewrite the whole GPU buffer when two neighbours merely swap
    // distance order. Instance colour, geometry and shadow slots stay paired.
    for(const b of batches)b.trees.sort((a,b)=>a.id-b.id)
    roots.instanceMatrix.needsUpdate=true;roots.visible=!!roots.count
    if(roots.count)roots.computeBoundingSphere()
  }
  const draw=(camera:T.PerspectiveCamera,subject:P=camera.position)=>{
    // Normal walking, fitting and chase views share the subject's origin.
    // A remote scenic camera still streams its own neighbourhood.
    focus.set(subject.x,subject.y,subject.z)
    if(focus.distanceToSquared(camera.position)>18**2)focus.copy(camera.position)
    if(!relist&&last.distanceToSquared(focus)<2**2)return
    shortlist(focus)
    relist=false
    for(const {trunks,sprays,canopy,trees,drawn} of batches){
      let n=0,dirty=false
      for(const tree of trees){
        if(drawn[n]===tree){n++;continue}
        const {id,x,y,z,h}=tree
        m.position.set(x,y,z)
        m.rotation.set(0,id*.558,0)
        const {width,depth}=tree
        // Fit both levels of detail to the same stair and deck clearance.
        const gap=bay?pierCrownGap(x,z):undefined
        if(gap!==undefined)m.rotation.y=bridgeYaw+(id%2)*Math.PI
        m.scale.set(width,h,gap===undefined?depth:Math.min(depth,gap/depthLimit[tree.kind]))
        // Align the Mody Road crowns with the front of B362241762402063A0.
        // Its canopy at 8.12–9.46 m projects 2.55 m beyond the wall.
        if(x===-714.3&&z===420.6){
          m.rotation.y=.734+Math.PI/2
          m.scale.x=5.8
        }else if(x===-725&&z===427.6){
          m.rotation.y=.734+Math.PI
          m.scale.z=11.2
        }
        m.updateMatrix()
        drawn[n]=tree
        trunks.setMatrixAt(n,m.matrix)
        sprays.setColorAt(n,color.setRGB(.794+.052*(id%8),.836+.034*(id%9),.776+.069*(id%9)))
        dirty=true
        n++
      }
      if(!dirty&&n===trunks.count&&trunks.visible===(n>0))continue
      drawn.length=n
      for(const o of [trunks,sprays]){
        o.count=n;o.visible=!!n
        if(n)o.computeBoundingSphere()
      }
      if(dirty){
        trunks.instanceMatrix.needsUpdate=true
        sprays.instanceColor!.needsUpdate=true
      }
      if(canopy){
        canopy.count=sprays.count;canopy.visible=sprays.visible
        canopy.boundingSphere=sprays.boundingSphere
      }
    }
  }
  return draw
}
