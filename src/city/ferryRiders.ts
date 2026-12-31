import * as T from 'three'
import {encodeStyle,styleOf,type Hair,type HairColor,type Appearance} from '../avatar.ts'
import {start} from '../world.ts'
import {human} from './person.ts'
import {arm,type Look} from './personShape.ts'
import {seatFit} from './seatFit.ts'
import {deckFloor,ferryBeamUnit,ferryHeightUnit,ferryLengthUnit,ferryRowPitch,ferrySeat,type FerryDeck} from './ferryDeck.ts'

type Rider={
  deck:FerryDeck
  // Signed seat number from the aisle, four places on either side.
  place:-4|-3|-2|-1|1|2|3|4
  reads:boolean
  look:Look
  hair:Hair
  colour:HairColor
  outfit:Partial<Appearance>
}

// The last row in the forward saloon leaves an empty row between the
// passengers and the full orbit of the camera at the eight player seats.
// Upper first so each deck owns one contiguous index range.
const riders:Rider[]=[
  {deck:'upper',place:-1,reads:true,look:'jacket',hair:'short',colour:'black',
    outfit:{body:1,face:2,skin:1,glasses:1,topColor:7,bottomColor:1,tailoring:2,shoes:1,shoeColor:7}},
  {deck:'upper',place:4,reads:false,look:'jacket',hair:'bun',colour:'brown',
    outfit:{body:2,face:5,skin:0,topColor:3,bottomColor:7,shoes:2,tailoring:2}},
  {deck:'lower',place:-1,reads:false,look:'parka',hair:'short',colour:'ash',
    outfit:{body:1,face:0,skin:4,topColor:3,bottomColor:4,shoes:2,earrings:0,shoeColor:2}},
  {deck:'lower',place:1,reads:true,look:'jacket',hair:'ponytail',colour:'black',
    outfit:{body:2,face:3,skin:2,topColor:5,bottomColor:0,shoes:0,tailoring:2}},
]

const row=ferrySeat(0).x-3*ferryRowPitch
const middle=(deckFloor.upper+deckFloor.lower)/2
function centre({deck,place,reads}:Rider){
  const outer=ferrySeat(0,deck),step=ferrySeat(1,deck).z-outer.z
  // Keep the lower pair a little farther from the aisle stanchions.
  const offset=deck==='lower'?(reads?.145:.082):0
  const z=(-outer.z-(4-Math.abs(place))*step)*ferryBeamUnit+offset
  return new T.Vector3(reads?0:-.056,(outer.y-middle)*ferryHeightUnit,Math.sign(place)*z)
}

// Poses are solved once on the same skeleton used by the player. Only
// vertex buffers survive, shared by all ferries and invisible at distance.
export function ferryRiders(){
  const xyz:number[]=[],colours:number[]=[],indices:number[]=[]
  const shade:number[]=[],uv:number[]=[],faces:number[]=[]
  const point=new T.Vector3(),tone=new T.Color()
  // These four fixed riders sit farther back. Preserve the original
  // clearance from the player cameras and the handsets in their hands.
  const setback=seatFit(1,true).forward
  let split=0
  function project(origin:T.Vector3,p:T.Vector3,c:T.Color){
    xyz.push(origin.x-p.z,origin.y+p.y,origin.z+p.x)
    colours.push(c.r,c.g,c.b)
  }
  function handset(origin:T.Vector3,x:number,y:number,z:number,w:number,h:number,d:number,colour:number){
    const box=new T.BoxGeometry(w,h,d).translate(x,y,z).rotateX(-.56).translate(0,1.18,-.446)
    const base=xyz.length/3
    tone.setHex(colour)
    for(let i=0;i<box.attributes.position.count;i++)project(origin,point.fromBufferAttribute(box.attributes.position,i),tone)
    for(const i of box.index!.array)indices.push(base+i)
    box.dispose()
  }
  function contact(x:number,y:number,z:number,w:number,d:number){
    const at=shade.length/3
    shade.push(x-w,y,z-d,x-w,y,z+d,x+w,y,z+d,x+w,y,z-d)
    uv.push(-1,-1,-1,1,1,1,1,-1)
    faces.push(at,at+1,at+2,at,at+2,at+3)
  }

  for(const [id,r] of riders.entries()){
    const origin=centre(r)
    const style=encodeStyle({...styleOf(undefined,r.look),...r.outfit})
    const figure=human(id,r.look,r.hair,r.colour,style)
    // At this point in the clap cycle the wrists are a handset apart.
    const p={...start(),x:0,y:0,z:0,a:0,seat:100,aboard:true}
    if(r.reads){p.gesture='clap';p.wave=100}
    figure.animate(p,680,1/30,0,true)
    const body=figure.root.children.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh
    const spine=body.skeleton.getBoneByName('Spine')!,head=body.skeleton.getBoneByName('Head')!
    const side=Math.sign(r.place)
    if(r.reads){
      spine.rotation.x=-.135
      head.rotation.x=r.deck==='upper'?-.45:-.4
      head.rotation.z=side*.062
      // Curl each joint around the phone while the thumbs stay on the screen.
      for(const a of [arm(0),arm(1)])for(let j=0;j<4;j++){
        const digit=a+3+j*2
        body.skeleton.bones[digit].rotation.x=.144+.054*j
        body.skeleton.bones[digit+1].rotation.x=.65+.072*j
      }
    }else{
      spine.rotation.y=-side*.09
      head.rotation.set(.058,-side*(r.deck==='upper'?.99:.72),side*.044,'YXZ')
    }
    figure.root.updateMatrixWorld(true)
    const base=xyz.length/3,g=body.geometry
    for(let i=0;i<g.attributes.position.count;i++){
      body.getVertexPosition(i,point)
      point.z+=setback
      tone.fromBufferAttribute(g.attributes.color,i)
      tone.multiplyScalar(.76+.2*T.MathUtils.smoothstep(point.y,.22,1.25))
      project(origin,point,tone)
    }
    for(const i of g.index!.array)indices.push(base+i)
    figure.dispose()
    if(r.reads){
      handset(origin,0,0,0,.079,.159,.012,0x242933)
      handset(origin,0,0,.0065,.068,.144,.001,0x97b4bf)
      handset(origin,-.02,.059,-.007,.024,.026,.004,0x141624)
    }
    for(const side of [-1,1])contact(origin.x+.384,origin.y+.277,origin.z+side*.099,.241,.102)
    contact(.042,origin.y+.731,origin.z,.211,.27)
    if(r.deck==='upper')split=indices.length
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Uint16BufferAttribute(colours.map(v=>Math.round(v*65535)),3,true))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.89}))
  // The floor is solid. Inside the hull, skip the other deck in the same
  // draw call. Outside, both rows can be seen through the windows.
  const count=indices.length,eye=new T.Vector3()
  const halfHeight=(deckFloor.upper-middle)*ferryHeightUnit
  mesh.material.onBeforeRender=(_renderer,_scene,camera,geometry,object)=>{
    eye.setFromMatrixPosition(camera.matrixWorld)
    object.worldToLocal(eye)
    const inside=Math.abs(eye.x+row*ferryLengthUnit)<16&&Math.abs(eye.z)<3.84&&eye.y> -halfHeight&&eye.y<halfHeight+2.15
    if(!inside)geometry.setDrawRange(0,count)
    else if(eye.y>=halfHeight)geometry.setDrawRange(0,split)
    else geometry.setDrawRange(split,count-split)
  }
  const shadow=new T.BufferGeometry()
  shadow.setAttribute('position',new T.Float32BufferAttribute(shade,3))
  shadow.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shadow.setIndex(faces)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v; void main(){gl_FragColor=vec4(.061,.031,.026,.59*(1.-smoothstep(.04,1.,dot(v,v))));}'
  })
  const group=new T.Group()
  group.add(mesh,new T.Mesh(shadow,mat))
  const lod=new T.LOD()
  lod.name='Ferry passengers'
  lod.position.set(row,middle,0)
  lod.scale.set(1/ferryLengthUnit,1/ferryHeightUnit,1/ferryBeamUnit)
  lod.addLevel(group,0).addLevel(new T.Group(),38,.14)
  return lod
}
