import * as T from 'three'
import type {Person} from '../world.ts'
import {displaySpace} from './colours.ts'
import {human} from './person.ts'
import type {PortraitUniforms} from './portraitLight.ts'
import {handheld} from './quality.ts'
import {visitorLooks} from './visitorLooks.ts'
import {detailedPlayer} from './playerDetail.ts'
import type {VisitorShape} from './visitorShape.ts'

export const screenDoor='fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))'
export type VisitorLens={camera:T.PerspectiveCamera;canvas:{height:number}}
export type VisitorDraw={
  person:{id:number;look:number;scale:number;bulk:number;pace:number;photo?:string}
  x:number;y:number;z:number;a:number;d:number;w:number;f:number;fade:number;liftArm:number;detail:number
}

// Share the nearby player’s skin, hair, clothing, lighting and IK. The
// instanced contact pass already follows the grade, even during a handoff.
function createModel(key:number,geometry:T.BufferGeometry,id:number,light:PortraitUniforms){
  const {avatar,hair,hairColor,style,phone}=visitorLooks[key]
  const costume={geometry,phoneLift:phone?0:undefined,step:{f:0,w:0}}
  const model=human(id,avatar,hair,hairColor,style,true,light,costume)
  const parent=new T.Group()
  parent.add(model.root)
  displaySpace(model.root)
  const body=model.root.getObjectByName('Outfit') as T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>
  body.layers.enable(3)
  const coverage={value:0}
  const material=body.material,compile=material.onBeforeCompile,program=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>program+'-visitor'
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer)
    shader.uniforms.visitorCoverage=coverage
    shader.fragmentShader='uniform float visitorCoverage;\n'+shader.fragmentShader.replace(
      'void main() {','void main() {\n if('+screenDoor+'>=visitorCoverage)discard;')
  }
  const pose:Person={id,x:0,z:0,a:0,seat:-1,aboard:false,jump:0,wave:0}
  return {model,parent,costume,key,pose,coverage,mix:0,last:0,triangles:geometry.index!.count/3}
}

type Rig=ReturnType<typeof createModel>
function animate(rig:Rig,draw:VisitorDraw,now:number,reduced:boolean){
  const {person,x,y,z,a,fade,liftArm}=draw
  const {parent,model,costume,pose}=rig
  const dt=(now-rig.last)*.001
  const fresh=!rig.last||dt>.18||dt<0
  // Geometry and LOD are local. Heading and both feet follow the same
  // absolute sample as the instanced crowd, including on first sight.
  const u=x/person.scale,v=z/person.scale
  costume.step.f=draw.f??0
  costume.step.w=draw.w
  pose.id=person.id;pose.x=u;pose.z=v;pose.a=a+Math.PI
  if(costume.phoneLift!==undefined)costume.phoneLift=liftArm
  else{
    pose.gesture=person.photo==='pose'?'peace':undefined
    pose.wave=liftArm?now-255*liftArm:0
  }
  if(fresh){
    parent.name='Visitor '+person.id
    parent.scale.setScalar(person.scale)
    model.root.scale.x=person.bulk
  }
  parent.position.y=y+.006
  model.animate(pose,now,dt,draw.w*person.pace/person.scale,reduced,undefined,'walk')
  rig.last=now
  draw.detail=rig.mix
  rig.coverage.value=fade*rig.mix
}

export function visitorModels(scene:T.Scene,light:PortraitUniforms,lens?:VisitorLens){
  const limit=handheld?6:22
  const enter=handheld?6.8:14
  const exit=enter+1.25
  const active=new Map<number,Rig>(),spare=new Map<number,Rig>()
  const shapes=new Map<number,T.BufferGeometry>()
  const head=new T.Sphere(new T.Vector3(),.52)
  // Keep room for upcoming arrivals even on a full camera handoff.
  // Store no portrait per resident, only a bounded set of outfits.
  const capacity=limit+2
  function release(geometry:T.BufferGeometry){
    geometry.userData.fringeShade.dispose()
    geometry.dispose()
  }
  let worker:Worker|undefined,pending=false,finished=false
  let idle:ReturnType<typeof setTimeout>|undefined
  function stop(){
    clearTimeout(idle)
    worker?.terminate()
    worker=undefined
    pending=false
  }
  function disable(){finished=true;stop()}
  // Only request a shape for a visitor in the close-up shortlist. Move
  // its neighbours to the end of the cache before requesting the next
  // missing outfit. The instanced version covers any delayed handoff.
  function prepare(wanted:VisitorDraw[]){
    if(finished||pending)return
    const next=wanted.find(v=>!shapes.has(v.person.look))
    if(!next)return
    for(const {person:{look}} of wanted){
      const geometry=shapes.get(look)
      if(geometry){shapes.delete(look);shapes.set(look,geometry)}
    }
    if(!worker){
      try{worker=new Worker(new URL('./visitorShape.ts',import.meta.url),{type:'module'})}
      catch{disable();return}
      worker.onerror=disable
      worker.onmessage=({data}:MessageEvent<VisitorShape>)=>{
        if(finished)return
        const geometry=new T.BufferGeometry()
        const fringe=new T.DataTexture(data.fringe.data,data.fringe.width,data.fringe.height)
        fringe.minFilter=fringe.magFilter=T.LinearFilter
        fringe.needsUpdate=true
        geometry.userData.fringeShade=fringe
        geometry.userData.slingEase=data.slingEase
        geometry.userData.aperture=data.aperture
        geometry.setIndex(new T.BufferAttribute(data.index,1))
        for(const [name,array,size,normalized] of data.attributes)
          geometry.setAttribute(name,new T.BufferAttribute(array,size,normalized))
        if(shapes.size>=capacity){
          const live=new Set(Array.from(active.values(),rig=>rig.key))
          for(const [key,old] of shapes){
            if(live.has(key))continue
            spare.get(key)?.model.dispose()
            spare.delete(key)
            shapes.delete(key)
            release(old)
            break
          }
        }
        shapes.set(data.key,geometry)
        pending=false
        idle=setTimeout(stop,8000)
      }
    }
    clearTimeout(idle)
    pending=true
    worker.postMessage(next.person.look)
  }
  function retire(id:number,rig:Rig){
    active.delete(id)
    rig.parent.removeFromParent()
    rig.mix=rig.last=0
    if(spare.has(rig.key))rig.model.dispose()
    else spare.set(rig.key,rig)
  }
  function update(draws:VisitorDraw[],now:number,reduced:boolean,view:T.Frustum,
    stats:{rigged:number;triangles:number;draws:number}){
    const candidates:VisitorDraw[]=[]
    const zAxis=lens?.camera.matrixWorldInverse.elements
    const pyy=lens?.camera.projectionMatrix.elements[5]??1
    // A photo lens can magnify people farther down the promenade.
    // Match the player's projected-head test, including its exit band.
    const depth=(v:VisitorDraw)=>zAxis?-(zAxis[2]*v.x+zAxis[6]*(v.y+1.6*v.person.scale)+
      zAxis[10]*v.z+zAxis[14])/v.person.scale:Math.sqrt(v.d)
    for(const item of draws){
      const {person,x,y,z,d}=item
      const kept=active.has(person.id)
      if(lens?!detailedPlayer(depth(item),lens.canvas.height,pyy,kept):d>(kept?exit:enter)**2)continue
      head.center.set(x,y+1.34*person.scale,z)
      if(view.intersectsSphere(head))candidates.push(item)
    }
    // Poses use room time. A camera cut, paused clock or resync must not
    // leave the two geometries interleaved in a still. Once a head covers
    // 36 pixels its features also visibly disagree during a stippled blend.
    const settle=(rig:Rig,item:VisitorDraw)=>
      (rig.mix>0&&now<=rig.last)||!!lens&&(reduced||.12*lens.canvas.height*pyy>=36*depth(item))
    // Keep incumbents through small changes of distance and ordering.
    const score=(v:VisitorDraw)=>depth(v)-(active.has(v.person.id)?.95:0)
    candidates.sort((a,b)=>score(a)-score(b))
    candidates.length=Math.min(limit,candidates.length)
    prepare(candidates)
    let changed=pending,built=false
    for(const [id,rig] of active){
      const draw=draws.find(v=>v.person.id===id)
      if(!draw){retire(id,rig);continue}
      if(!candidates.includes(draw)){
        rig.mix=settle(rig,draw)?0:Math.max(0,rig.mix-(now-rig.last)/155)
        if(!rig.mix)retire(id,rig)
        else changed=true
      }
    }
    for(const item of candidates){
      const {id,look}=item.person
      let rig=active.get(id)
      if(!rig){
        const shape=shapes.get(look)
        if(!shape||active.size>=limit)continue
        rig=spare.get(look)
        if(rig)spare.delete(look)
        else{
          if(built){changed=true;continue}
          rig=createModel(look,shape,id,light)
          built=true
        }
        scene.add(rig.parent)
        active.set(id,rig)
      }
      rig.mix=settle(rig,item)?1:Math.min(1,rig.mix+(rig.last?now-rig.last:16)/180)
      if(rig.mix<1)changed=true
    }
    for(const item of draws){
      const rig=active.get(item.person.id)
      if(!rig)continue
      animate(rig,item,now,reduced)
      stats.rigged++;stats.draws++
      stats.triangles+=rig.triangles
    }
    return changed
  }
  function dispose(){
    disable()
    for(const rig of [...active.values(),...spare.values()]){
      rig.parent.removeFromParent()
      rig.model.dispose()
    }
    for(const shape of shapes.values())release(shape)
    active.clear();spare.clear();shapes.clear()
  }
  return {update,dispose}
}
