import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Kit, joint, tau } from '../model'
import { wheel, wheelAxle, wheelRadius, wheelCount, wheelFloor, wheelSeats, type wheelTime } from './wheelTrip.ts'

// Local origin at the cabin floor. The hinge is at the rim, the car stays
// vertical. Keep the backs of the benches below a seated passenger's eyes.
const hinge=wheelAxle-wheelRadius-wheelFloor
const enamel=0xc61635,trim=0x253544,steel=0xb6c0c7
const pane=new T.PlaneGeometry()
const glass=new T.MeshBasicMaterial({color:0x83b2cb,transparent:true,opacity:.055,
  side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
const ceiling=new RoundedBoxGeometry(2.48,.32,2.34,1,.145)
const base=new RoundedBoxGeometry(2.48,.3,2.34,1,.137)
const cushion=new RoundedBoxGeometry(.5,.108,.89,1,.045)

function shell(k:Kit){
  k.line(steel,[0,hinge,-1.59],[0,hinge,1.59],.116)
  k.form(ceiling,enamel,[0,2.36,0])
  k.form(base,enamel,[0,-.15,0])
  k.block(0x525459,0,-.008,0,2.16,.02,2.054)
  k.form(pane,glass,[0,1.31,-1.105],[2.232,1.798,1])
  k.block(enamel,0,.22,-1.102,2.16,.465,.088)
  k.block(steel,0,.705,-1.065,2.19,.017,.022)
  for(const side of [-1,1]){
    k.line(steel,[0,hinge,side*.76],[0,2.46,side*.76],.076)
    k.block(trim,0,2.525,side*.76,.36,.085,.215)
    k.lit(0xffddab,0,2.267,side*1.157,2.18,.042,.038)
    k.form(pane,glass,[1.166*side,1.31,0],[2.104,1.8,1],[0,side*Math.PI/2,0])
    k.block(enamel,1.16*side,.22,0,.097,.465,2.014)
    k.block(steel,1.128*side,.705,0,.026,.017,2.072)
    k.lit(0xffe4c1,side*.962,2.173,0,.084,.048,1.935)
    k.lit(0xffdaac,side*1.197,2.157,0,.045,.065,1.92)
    for(const end of [-1,1]){
      k.block(enamel,side*1.133,1.103,end*1.071,.083,2.274,.045,[0,side*end*Math.PI/4,0])
      if(end>0)k.block(trim,side*.552,1.1,end*1.103,.018,2.2,.021)
    }
    k.form(pane,glass,[side*.832,1.31,1.105],[.567,1.8,1])
    k.block(enamel,side*.842,.22,1.102,.577,.465,.062)
    k.block(steel,side*.836,.705,1.065,.56,.017,.022)
  }
}

function interior(k:Kit){
  k.block(0xf2e8d7,0,2.189,0,2.115,.036,2.015)
  k.block(0xaca9a1,0,2.145,0,.82,.073,.86)
  for(let i=-3;i<=3;i++)k.block(trim,0,2.104,.082*i,.62,.012,.025)
  k.block(steel,0,.002,1.094,1.091,.024,.158)
  for(const side of [-1,1]){
    k.block(0x3a4954,side*.823,.19,0,.391,.38,1.88)
    k.block(steel,side*.609,.31,0,.038,.07,1.88)
    k.block(0x354958,side*1.052,.647,0,.115,.518,1.888,[0,0,-side*.09])
    k.block(steel,side*1.076,.924,0,.09,.038,1.898)
    k.block(0xffd974,side*.475,.006,0,.028,.007,1.943)
  }
  for(const {x,z} of wheelSeats){
    k.form(cushion,0x31536a,[x,.406,z])
    k.block(0xcad0c9,x-Math.sign(x)*.244,.405,z,.016,.02,.81)
    k.block(0x44637a,Math.sign(x)*.996,.677,z,.072,.387,.877,[0,0,-Math.sign(x)*.09])
  }
}

// Duplicate one leaf on the left and right. The split doors park outside
// the fixed windows, leaving a level, metre-wide opening into the aisle.
function door(k:Kit){
  k.form(pane,glass,[0,1.304,1.164],[.531,1.729,1])
  k.block(enamel,0,.231,1.164,.537,.449,.047)
  k.block(enamel,0,2.175,1.164,.537,.056,.031)
  for(const side of [-1,1]){
    k.block(enamel,side*.262,1.30,1.164,.013,1.718,.019)
    k.block(trim,side*.268,1.096,1.169,.005,2.16,.018)
  }
  k.block(steel,0,.705,1.15,.521,.017,.018)
}

// Bake each distinct material once. The GPU then gets one transform per
// whole car (or door leaf), independent of the number of seats and panels.
function batch(root:T.Group,name:string,draw:(k:Kit)=>void,count=wheelCount){
  const template=new T.Group(),k=new Kit(template)
  draw(k);k.end()
  const parts=new Map<T.Material,T.BufferGeometry[]>()
  const matrix=new T.Matrix4(),tint=new T.Color()
  for(const mesh of template.children){
    if(!(mesh instanceof T.InstancedMesh))continue
    const pieces=parts.get(mesh.material)??[]
    parts.set(mesh.material,pieces)
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,tint)
      const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone()
      g.applyMatrix4(matrix)
      const c=new Float32Array(g.attributes.position.count*3)
      for(let j=0;j<c.length;j+=3)tint.toArray(c,j)
      g.setAttribute('color',new T.BufferAttribute(c,3))
      pieces.push(g)
    }
  }
  return Array.from(parts,([mat,pieces])=>{
    const material=mat.clone()
    material.vertexColors=true
    const mesh=new T.InstancedMesh(mergeGeometries(pieces),material,count)
    mesh.name=name
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),wheelRadius+3.8)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(mesh)
    return mesh
  })
}

export function wheelCars(centre:T.Group){
  const root=joint(centre)
  const body=batch(root,'Wheel cabin',shell)
  const furnishings=batch(root,'Wheel seats',interior)
  const doors=batch(root,'Wheel doors',door,wheelCount*2)
  const translation=new T.Matrix4()
  const local=new T.Vector3(),rotation=new T.Vector3(0,1,0)
  let previous=NaN,slide=NaN
  return ({angle,car,door}:ReturnType<typeof wheelTime>,p:T.Vector3)=>{
    // Only draw the fully furnished interiors of nearby cars. Retain the
    // same outer shell and glazing in both the main and reflected views.
    local.set(p.x-wheel.x,p.y-wheelAxle,p.z-wheel.z).applyAxisAngle(rotation,-wheel.yaw)
    const moving=angle!==previous,opening=moving||slide!==door
    previous=angle;slide=door
    let near=0
    for(let i=0;i<wheelCount;i++){
      const t=i*tau/wheelCount+angle
      const x=wheelRadius*Math.sin(t),y=-wheelRadius*Math.cos(t)-hinge
      translation.makeTranslation(x,y,0)
      if(moving)for(const mesh of body)mesh.setMatrixAt(i,translation)
      if((local.x-x)**2+(local.y-y)**2+local.z**2<38**2){
        for(const mesh of furnishings)mesh.setMatrixAt(near,translation)
        near++
      }
      if(opening){
        const d=.27+(i===car ? .54*door : 0)
        for(const mesh of doors){
          mesh.setMatrixAt(2*i,translation.makeTranslation(x-d,y,0))
          mesh.setMatrixAt(2*i+1,translation.makeTranslation(x+d,y,0))
        }
      }
    }
    if(moving)for(const mesh of body)mesh.instanceMatrix.needsUpdate=true
    if(opening)for(const mesh of doors)mesh.instanceMatrix.needsUpdate=true
    for(const mesh of furnishings){
      mesh.count=near;mesh.visible=near>0
      if(near)mesh.instanceMatrix.needsUpdate=true
    }
  }
}
