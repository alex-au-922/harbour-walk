import * as T from 'three'
import type { Light } from './weather'
import { lampGlows } from './lamps.ts'
import { Kit, joint, make, tau, type V } from '../model.ts'
import { waterLevel } from './city.ts'

// Kit batches repeated parts by primitive. Vessels move as rigid bodies,
// so bake their local transforms once and draw the whole hull by material.
// The polished rails use a shader that reads instanceMatrix directly.
function batchHull(root:T.Group){
  const batches=new Map<T.MeshStandardMaterial|T.MeshBasicMaterial,T.InstancedMesh[]>()
  for(const child of root.children){
    if(!(child instanceof T.InstancedMesh))continue
    const mat=child.material
    if(!(mat instanceof T.MeshStandardMaterial || mat instanceof T.MeshBasicMaterial))continue
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat)!.push(child)
  }
  const transform=new T.Matrix4(),normal=new T.Matrix3(),p=new T.Vector3(),tint=new T.Color()
  for(const [surface,meshes] of batches){
    const xyz:number[]=[],normals:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
    const shaded=surface instanceof T.MeshStandardMaterial
    for(const mesh of meshes){
      const {attributes:a,index}=mesh.geometry
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,transform)
        mesh.getColorAt(i,tint)
        normal.getNormalMatrix(transform)
        const first=xyz.length/3
        for(let j=0;j<a.position.count;j++){
          p.fromBufferAttribute(a.position,j).applyMatrix4(transform)
          xyz.push(p.x,p.y,p.z)
          colors.push(tint.r,tint.g,tint.b)
          if(shaded){
            p.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal)
            normals.push(p.x,p.y,p.z)
          }
          if(surface.map)uv.push(a.uv.getX(j),a.uv.getY(j))
        }
        if(index)for(let j=0;j<index.count;j++)indices.push(first+index.getX(j))
        else for(let j=0;j<a.position.count;j++)indices.push(first+j)
      }
      root.remove(mesh)
    }
    const geometry=new T.BufferGeometry()
    geometry.setIndex(indices)
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(shaded)geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    if(surface.map)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.computeBoundingSphere()
    const material=surface.clone()
    material.vertexColors=true
    make(root,geometry,material)
  }
}

// Both levels use identical deck and waterline coordinates. The reflection
// shares the smaller buffers and never changes the main camera's LOD state.
export function vesselLevels(root:T.Group,near:T.Group,far:T.Group,range:number){
  batchHull(near)
  batchHull(far)
  // Lamps stay in the same positions at all distances. Share the one
  // set of sprites, including its viewport-size callback, in both passes.
  const glow=near.children.find(o=>o instanceof T.Points)
  const duplicate=far.children.find(o=>o instanceof T.Points)
  if(glow&&duplicate){
    duplicate.removeFromParent()
    glow.layers.enable(1)
    root.add(glow)
  }
  const levels=new T.LOD()
  levels.addLevel(near,0).addLevel(far,range,.12)
  const mirror=far.clone()
  mirror.traverse(part=>part.layers.set(1))
  far.visible=false
  root.add(levels,mirror)
}

// A three-masted sightseeing junk. The raised transom is at -X and the
// prow at +X. One vertex-colour mesh contains the timber hull and canvas.
function junkModel(far:boolean){
  const root=new T.Group(),k=new Kit(root)
  // The nearest shore is over 150 m away, so the rigging projects to
  // about one pixel. Share an open section for all the timber and lines.
  const spar=new T.CylinderGeometry(1,1,1,far?3:4,1,true)
  function line(tint:number,a:V,b:V,r:number){k.line(tint,a,b,r,spar)}
  const vertices:number[]=[],colors:number[]=[],indices:number[]=[]
  function vertex(p:V,hex:number,light=1){
    vertices.push(...p)
    const col=new T.Color(hex).multiplyScalar(light)
    colors.push(col.r,col.g,col.b)
    return vertices.length/3-1
  }
  function quad(a:number,b:number,c:number,d:number){
    indices.push(a,b,c,a,c,d)
  }
  function bulb(x:number,y:number,z:number,r:number,color:number,size:number,strength:number){
    const top=vertex([x,y+r,z],color),base=vertex([x,y-r,z],color)
    const left=vertex([x-r,y,z],color),right=vertex([x+r,y,z],color)
    const front=vertex([x,y,z+r],color),back=vertex([x,y,z-r],color)
    for(const [a,b] of [[left,front],[front,right],[right,back],[back,left]]){
      indices.push(a,top,b,a,b,base)
    }
    k.glow(x,y,z,0xff9927,size,strength)
  }
  const wood=0x38201b,trim=0xc99053
  const sections=far?10:18
  function hull(t:number,side:number,rise:number):V{
    const x=2*t-1
    const flare=x*x*(x>0?1.65:2.08)
    const beam=3.08*(1-Math.pow(Math.abs(x),3.2)*(x>0?.99:.42))
    return [x*(11.48+rise*2.17),-.57+rise*(2.55+flare),side*beam*(.68+.32*rise)]
  }
  for(const side of [-1,1]){
    for(let i=0;i<sections;i++){
      const a=i/sections,b=(i+1)/sections
      for(const [low,high,col] of [[0,.33,0x591f17],[.33,.79,0x231718],[.79,.84,trim],[.84,1,wood]]){
        quad(vertex(hull(a,side,low),col,.46),vertex(hull(b,side,low),col,.46),
          vertex(hull(b,side,high),col),vertex(hull(a,side,high),col))
      }
      line(trim,hull(a,side,1),hull(b,side,1),.074)
      if(side===1)quad(vertex(hull(a,-1,1),wood),vertex(hull(b,-1,1),wood),
        vertex(hull(b,1,1),wood),vertex(hull(a,1,1),wood))
    }
    for(let i=0;i<9;i++)bulb(...hull(i/9,side,.93),.081,0xffd697,1.54,.71)
    line(wood,[-11,3.82,side*2.11],[-9,6,side*2.11],.097)
    for(let x=-8;x<=4;x++){
      const z=2.195*side,col=x%3?0xffbe60:0xae5b2e
      quad(vertex([x-.395,2.885,z],col),vertex([x+.395,2.885,z],col),
        vertex([x+.395,4.035,z],col),vertex([x-.395,4.035,z],col))
      if(!far)line(wood,[x-.47,2.56,side*2.22],[x-.47,4.38,side*2.22],.057)
    }
    bulb(8.3,3.56,2.3*side,.14,side>0?0x53ffad:0xff3b1b,3,.93)
  }
  for(const t of [0,1]){
    quad(vertex(hull(t,1,0),wood),vertex(hull(t,-1,0),wood),
      vertex(hull(t,-1,1),wood),vertex(hull(t,1,1),wood))
  }
  k.block(wood,-2,3.17,0,13.4,2.18,4.29)
  k.block(0x181a1c,-2,4.41,0,14.24,.29,5.1)
  k.block(trim,-2,4.22,0,14.26,.088,5.11)
  k.block(wood,-7.52,4.88,0,3.38,1.05,3.6)
  k.block(0x292021,-7.52,5.52,0,4.03,.24,4.21)
  bulb(-12,4.23,0,.15,0xfff0c8,3.2,.88)

  // The leech rises in an arc. Each batten follows the camber of the
  // cloth, and the fabric bows out a second time between battens.
  function sail(x:number,y:number,width:number,height:number,panels:number){
    const cols=far?4:8,steps=far?2:3,rows=panels*steps
    const mastTop:V=[x-.41,y+height+.58,0]
    line(wood,[x,1.8,0],mastTop,.142)
    bulb(...mastTop,.119,0xffe2b8,2.52,.84)
    const start=vertices.length/3
    for(let row=0;row<=rows;row++){
      const v=row/rows,fold=Math.sin(Math.PI*(row%steps)/steps)
      const breadth=width*(1-.08*v-.61*Math.pow(v,4))
      let last:V|undefined
      for(let col=0;col<=cols;col++){
        const u=col/cols,arch=Math.sin(Math.PI*u)
        const point:V=[
          x+width*.104-.62*v-breadth*u,
          y+height*v*.84+u*(.58+height*v*.121)+arch*.14,
          .25-.076*v+arch*(width*.123+.17*fold)-.33*u
        ]
        const shade=(.36+.44*arch+.22*fold)*(.76+.24*Math.sin(Math.PI*v)-.16*v)
        const i=vertex(point,row%steps?0xee3921:0x941a10,shade)
        if(i>start&&col&&row)quad(i-cols-2,i-cols-1,i,i-1)
        if(!far&&!(row%steps)&&last&&col%2===0)line(wood,last,point,.064)
        if(col%2===0)last=point
      }
    }
    for(const side of [-1,1])line(wood,mastTop,[x-2,2.51,side*2.47],.024)
  }
  sail(-7.6,5.96,6.17,9.86,5)
  sail(3.37,5.04,11.36,17.04,8)
  sail(10.57,3.77,6.23,10.6,5)
  line(wood,[12.48,3.47,0],[16.19,5.43,0],.092)
  line(wood,[16.19,5.43,0],[10.16,14.82,0],.034)
  line(wood,[10.16,14.82,0],[2.96,22.66,0],.033)
  line(wood,[2.96,22.66,0],[-8.01,16.41,0],.033)
  k.end()
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeBoundingSphere()
  make(root,geometry,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
  return root
}

export function harbourJunk(scene:T.Scene,heading:T.Vector4,light:Light){
  const root=joint(scene)
  vesselLevels(root,junkModel(false),junkModel(true),410)
  lampGlows(light,root)
  // An oval east of the entire Star Ferry route. Use room time so both
  // shores, all players and the wake see the same crossing.
  return (now:number)=>{
    const phase=tau*(now%720000)/720000+.49
    const c=Math.cos(phase),s=Math.sin(phase)
    const x=-335+451*c,z=-351+153*s
    const yaw=Math.atan2(-153*c,-451*s)
    const roll=tau*(now%6800)/6800
    root.position.set(x,waterLevel+.076*Math.sin(roll),z)
    root.rotation.set(.017*Math.cos(roll),yaw,.008*Math.sin(roll),'YXZ')
    heading.set(x,z,Math.cos(yaw),-Math.sin(yaw))
  }
}
