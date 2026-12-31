import * as T from 'three'
import {gzipSync} from 'node:zlib'
import {MeshoptSimplifier as simplify} from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import {human} from '../src/city/person.ts'
import {visitorLooks} from '../src/city/visitorLooks.ts'
import {visitorGarment} from '../src/city/visitorGarment.ts'
import {joints,liftFrames,poseCount,stillFrames,strideFrames} from '../src/city/visitorFormat.ts'

// Separate budgets stop thousands of fine locks squeezing the glasses,
// phone, legs or head out of a whole-body simplification. Meshoptimizer
// returns indices into the original fitted portrait, never a replacement.
const budgets={
  face:[536,132,54],eyes:[52,16,8],brows:[24,8,4],lips:[16,6,2],accessories:[94,28,10],
  hair:[474,130,60],hat:[122,30,12],coat:[778,182,80],pants:[266,72,32],shoes:[202,78,32],bag:[132,32,12],
  hands:[104,28,12],phone:[24,12,8],
}
type Region=keyof typeof budgets

function parts(g:T.BufferGeometry){
  const {position:p,faceData:face,hairFlow:flow,skinIndex:joint,fabricType:fabric}=g.attributes
  function region(i:number):Region|undefined{
    const bone=joint.getX(i),y=p.getY(i),mark=face.getX(i),cloth=fabric.getX(i)
    if(mark===1)return 'face'
    if(mark===2)return 'eyes'
    if(mark===3)return 'brows'
    if(mark)return // eyelashes, individual brow hairs and wet margins
    if(flow.getZ(i)){
      const strand=flow.getX(i)
      if(strand>2500&&strand<7900||strand>10000&&strand<21000)return
      return 'hair'
    }
    if(bone===2||bone===35){
      if(cloth)return 'hat'
      if(y<1.565&&Math.abs(p.getX(i))<.028&&p.getZ(i)<-.074)return 'lips'
      return 'accessories'
    }
    if(bone===13&&!cloth)return 'phone'
    if(cloth===6)return 'hands'
    if(cloth===5)return 'pants'
    if(cloth===4)return bone>=5&&bone<=10?'shoes':'bag'
    return 'coat'
  }
  const groups=new Map<Region,number[]>(),ix=g.index!.array
  for(let t=0;t<ix.length;t+=3){
    const part=region(ix[t])
    if(!part)continue
    let list=groups.get(part)
    if(!list)groups.set(part,list=[])
    list.push(ix[t],ix[t+1],ix[t+2])
  }
  return groups
}

// Unite fine overlapping hair sheets within each cut. Restrict the
// candidate vertices to hair so an adjacent cheek cannot absorb a lock.
function hairShell(source:Uint32Array,p:T.BufferAttribute,target:number){
  const used=Array.from(new Set(source)),local=new Uint32Array(p.count)
  const points=new Float32Array(used.length*3)
  used.forEach((from,i)=>{
    points.set([p.getX(from),p.getY(from),p.getZ(from)],3*i)
    local[from]=i
  })
  const narrow=source.map(v=>local[v])
  const far=target<900
  const [surface]=simplify.simplifySloppy(narrow,points,3,null,Math.min(narrow.length,
    far?target*4:Math.round(target*1.6/3)*3),1)
  const ids=far&&surface.length>target?
    simplify.simplify(surface,points,3,target,1,['Permissive'])[0]:surface
  return ids.map(i=>used[i])
}
function reducePortrait(g:T.BufferGeometry){
  const groups=parts(g)
  const {position:p,color:c,normal:n}=g.attributes
  const attrs=new Float32Array(p.count*8)
  const {skinIndex:joint,skinWeight:w}=g.attributes
  for(let i=0;i<p.count;i++){
    const weights=[0,0]
    for(let u=0;u<2;u++){
      const b=joint.getComponent(i,u),mix=w.getComponent(i,u)
      if(b===11||b===23||b===5||b===8)weights[0]+=mix
      if(b===12||b===24||b===6||b===9)weights[1]+=mix
    }
    attrs.set([c.getX(i),c.getY(i),c.getZ(i),n.getX(i),n.getY(i),n.getZ(i),...weights],i*8)
  }
  const result=[[],[],[]] as number[][]
  for(const [name,indices] of groups){
    const skipPrune=name==='hair'||name==='eyes'||name==='brows'||name==='lips'||name==='phone'
    const flags=skipPrune?['Sparse','Permissive']:['Sparse','Permissive','Prune']
    const weights=name==='face'?[.003,.003,.003,.005,.005,.005,.01,.01]:
      [.021,.021,.021,.006,.006,.006,.082,.082]
    const source=Uint32Array.from(indices)
    // Distant silhouettes reuse a subset of the far vertices, so their
    // extra cost is just a short table of 16-bit triangle indices.
    let input:Uint32Array=source
    for(const tier of [0,1,2]){
      const target=Math.min(budgets[name][tier]*3,input.length)
      const ix=name==='hair'&&tier<2?hairShell(input,p as T.BufferAttribute,target):
        simplify.simplifyWithAttributes(input,p.array,3,attrs,8,weights,null,target,1,flags)[0]
      result[tier].push(...ix)
      if(tier===1)input=ix
    }
  }
  return result
}

// Capture the same arm reach, hand grip, shoulder width, coat hem and
// inverse-kinematics foot placements as the player at build time. Runtime
// visitors interpolate the adjacent frames of their own skeleton.
function clips(key:number,geometry:T.BufferGeometry){
  const {avatar,hair,hairColor,style,phone}=visitorLooks[key]
  const costume={geometry,phoneLift:phone?0:undefined,step:{f:0,w:0}}
  const model=human(key,avatar,hair,hairColor,style,true,undefined,costume)
  const body=model.root.getObjectByName('Outfit') as T.SkinnedMesh
  const rig=body.skeleton
  const p={id:key,x:0,z:0,a:0,jump:0,wave:0,seat:-1,aboard:false,gesture:undefined as 'peace'|undefined}
  const samples=new Uint16Array(poseCount*joints*12)
  let offset=0
  function capture(){
    model.root.updateMatrixWorld()
    rig.update()
    const a=rig.boneMatrices
    for(let joint=0;joint<joints;joint++)for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const n=a[16*joint+4*col+row]??0
      samples[offset++]=T.DataUtils.toHalfFloat(n)
    }
  }
  const now=5000
  for(let i=0;i<stillFrames;i++){
    p.id=i
    model.animate(p,now,.2,0,true,undefined,'walk')
    capture()
  }
  p.id=key
  // Both a camera holder and their friends lift an arm in a single arc.
  for(const peace of [false,true]){
    p.gesture=peace?'peace':undefined
    for(let i=1;i<=liftFrames;i++){
      if(phone)costume.phoneLift=i/liftFrames
      else p.wave=now-255*i/liftFrames
      model.animate(p,now,.2,0,true,undefined,'walk')
      capture()
    }
  }
  if(phone)costume.phoneLift=0
  p.wave=0
  p.gesture=undefined
  // Sample the same distance clock as a live visitor. A player standing
  // on the spot correctly ignores a stale walking speed at a barrier.
  costume.step.w=1
  for(let i=0;i<strideFrames;i++){
    costume.step.f=2*Math.PI*i/strideFrames
    model.animate(p,now,0,1,false,undefined,'walk')
    capture()
  }
  model.dispose()
  return samples
}

function vertex(words:number[],g:T.BufferGeometry,i:number,skin:number){
  const {position:p,normal:n,color:c,skinIndex:joint,skinWeight:w,fabricType:f,faceData:face,hairFlow:hair}=g.attributes
  const coord=(q:number)=>Math.round(16384*q)&65535
  const norm=(q:number)=>Math.round(127*q+128)
  const tag=hair.getZ(i)?8:face.getX(i)===1?7:f.getX(i)
  // Positions use signed sixteenths of a millimetre. Two bone weights,
  // display colour, material and a smooth normal complete one RGBA32UI.
  const colour=new T.Color(c.getX(i),c.getY(i),c.getZ(i))
  if(face.getX(i)===1)colour.lerp(new T.Color(skin),.6)
  if(face.getX(i)===2){
    const iris=Math.hypot(face.getY(i),face.getZ(i))
    if(iris>5.4)colour.setHex(0xd5c8c0)
    else if(iris<3.4)colour.setHex(0x251c20)
  }
  const rgb=colour.getHex()
  words.push(coord(p.getX(i))|coord(p.getY(i))<<16,
    coord(p.getZ(i))|joint.getX(i)<<16|joint.getY(i)<<24,
    rgb|Math.round(w.getY(i)*255)<<24,
    norm(n.getX(i))|norm(n.getY(i))<<8|norm(n.getZ(i))<<16|tag<<24)
}

export async function visitorPack(){
  await simplify.ready
  const words:number[]=[],offsets:number[]=[],tiers:number[][]=[],motions:Uint16Array[]=[]
  for(const key of visitorLooks.keys()){
    const geometry=visitorGarment(key)
    const ids=new Map<number,number>()
    offsets.push(words.length/4)
    for(const tier of reducePortrait(geometry)){
      tiers.push(tier.map(i=>{
        if(!ids.has(i)){ids.set(i,ids.size);vertex(words,geometry,i,visitorLooks[key].skin)}
        return ids.get(i)!
      }))
    }
    motions.push(clips(key,geometry))
    geometry.dispose()
  }
  const counts=[0,1,2].map(range=>Math.max(...tiers.filter((_,i)=>i%3===range).map(t=>t.length)))
  const indices=new Uint16Array((counts[0]+counts[1]+counts[2])*visitorLooks.length)
  let first=0
  for(const [i,tier] of tiers.entries()){
    indices.set(tier,first)
    first+=counts[i%3]
  }
  const header=Uint32Array.of(visitorLooks.length,words.length/4,...counts,...offsets)
  const buffers=[header,Uint32Array.from(words),indices,...motions].map(a=>Buffer.from(a.buffer))
  return gzipSync(Buffer.concat(buffers))
}
