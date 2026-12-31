import { modyBedsMesh } from './modyBedsMesh.ts'
import { dividerMasonry } from './salisburyApproach.ts'
import * as T from 'three'
import { Kit,box,type V } from '../model.ts'
import { random } from '../world.ts'
import type { Atlas } from './atlas.ts'
import type { Light } from './weather.ts'
import { lampGlows } from './lamps.ts'
import { bypassMasonry } from './bypassBank.ts'
import { eastPaving } from './eastPaving.ts'
import { eastPoint,eastPillars,eastRampLevel,eastSites,kerbHeight,type EastSection,type EastPost } from './eastStreetSite.ts'

const [x0,z0]=eastPoint(0,0),[x1,z1]=eastPoint(1,0)
const yaw=Math.atan2(z0-z1,x1-x0)
const axis=new T.Vector3(1,0,0)
const steel=0x9ba7aa

// Assemble each run in its own sloping frame. Posts stay vertical while
// copings, bars and the secondary handrail all meet at a common endpoint.
function rail(k:Kit,{a,b,style,radius,last}:EastSection){
  const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y
  const length=Math.hypot(dx,dy,dz)
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(0,Math.atan2(-dz,dx),Math.asin(dy/length),'YXZ'))
  const at=(t:number,h:number,u=0):V=>[a.x+t*dx-u*Math.sin(yaw),a.y+t*dy+h,a.z+t*dz-u*Math.cos(yaw)]
  function beam(color:number,h:number,height:number,width:number,u=0,margin=.007){
    k.form(box,color,at(.5,h,u),[length+margin,height,width],rotation)
  }
  if(style==='kerb'||style==='flush'){
    const top=style==='flush'?.02:kerbHeight
    beam(0x8d8a84,top-.225,.382,2*radius-.015)
    beam(Math.floor(a.t/3)%2?0xccc5b8:0xbab8ac,top-.024,.048,2*radius,0,-.012)
    return
  }
  if(style==='bed'||style==='hedge'){
    const low=style==='bed',h=low?.31:.515
    const shade=[0x9e978b,0xaba69b,0xb6aea2,0xaaa69f][Math.abs(Math.floor(a.t))%4]
    beam(shade,(h-.41)*.5,h+.41,2*radius-.036,0,.021)
    beam(0xd3cabb,h,.075,2*radius,0,-.012)
    beam(0x413e2c,h+.036,.038,2*radius-.251)
    if(!low)beam(0x756c62,.237,.012,2*radius-.027)
    return
  }
  const ramp=style==='ramp',frame=ramp?0x9bc2c0:0x849499
  const side=a.u<9?1:-1
  if(ramp){
    beam(0x726c67,-.064,.287,.246)
    beam(0xa9aaa6,.082,.052,.228)
    beam(0x9c3830,1.07,.067,.085)
    beam(0xc66a5b,1.104,.012,.079)
    beam(steel,.786,.043,.052,side*.099)
    k.line(steel,at(0,.747),at(0,.786,side*.099),.02)
  }else{
    beam(0xbfc6c5,1.083,.069,.073)
    beam(frame,.827,.049,.044)
  }
  beam(frame,.21,.042,.043)
  for(const t of last?[0,1]:[0]){
    k.block(frame,...at(t,.558),.057,1.046,.064,[0,yaw,0])
    k.block(0x535c5c,...at(t,.139),.135,.083,.114,[0,yaw,0])
  }
  const n=ramp?9:10
  for(let i=1;i<n;i++){
    const start=at(i/n,.21),end=at(i/n,ramp?1.058:.825)
    // Diagonal infill meets the jamb where a full diagonal would overrun it.
    if(ramp){
      const low=Math.max(0,i/n-.15),high=Math.min(1,i/n+.15)
      const p=at(low,.21+(low-i/n+.15)*2.826),q=at(high,1.058-(i/n+.15-high)*2.826)
      const v=new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2])
      k.form(box,frame,[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],
        [v.length(),.023,.021],new T.Quaternion().setFromUnitVectors(axis,v.normalize()))
    }else k.block(frame,start[0],(start[1]+end[1])*.5,start[2],.021,.612,.021,[0,yaw,0])
  }
}

// A reusable low hedge with convex, individually oriented paired leaves.
// No tree photos, sprite textures, additional light sources or network assets.
function shrub(){
  const rng=random(7291),positions:number[]=[],rgb:number[]=[],ix:number[]=[]
  const g=new T.BufferGeometry()
  const blade=(a:V,b:V,c:V,d:V,tint:T.Color)=>{
    const i=positions.length/3
    positions.push(...a,...b,...c,...d)
    for(const f of [.48,.79,1,.93])rgb.push(tint.r*f,tint.g*f,tint.b*f)
    ix.push(i,i+1,i+2,i,i+2,i+3)
  }
  const sides=11
  for(let i=0;i<sides;i++){
    const p=(j:number,y:number,r:number):V=>[r*Math.sin(j*Math.PI*2/sides),y,r*Math.cos(j*Math.PI*2/sides)]
    const shade=new T.Color(0x485b2c).multiplyScalar(.82+rng()*.41)
    blade(p(i,0,.32),p(i+1,0,.32),p(i+1,.63,.433),p(i,.63,.433),shade)
    blade(p(i,.63,.433),p(i+1,.63,.433),p(i+1,.89,.16),p(i,.89,.16),shade)
  }
  for(let i=0;i<64;i++){
    const theta=i*2.39996,r=.511*Math.sqrt(rng()),x=r*Math.sin(theta),z=r*Math.cos(theta)
    const y=.66-r*r*1.38+rng()*.19
    const phi=theta+.8*rng(),s=Math.sin(phi),c=Math.cos(phi),size=.125+rng()*.121
    const leaf=(d:number,h:number,w:number):V=>[x+size*(d*s+w*c),y+size*h,z+size*(d*c-w*s)]
    blade(leaf(-.31,-.45,0),leaf(.24,.25,.284),leaf(.67,.51+rng()*.55,0),leaf(.24,.19,-.29),
      new T.Color([0x6e8f37,0x68863c,0x84a346,0x859d53,0x54792e][i%5]))
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(ix);g.computeVertexNormals()
  return g
}

function fixtures(root:T.Group,k:Kit,p:EastPost){
  const {x,y,z,style}=p
  const point=(h:number,t=0,u=0):V=>[x+t*Math.cos(yaw)-u*Math.sin(yaw),y+h,z-t*Math.sin(yaw)-u*Math.cos(yaw)]
  const lamp=style==='lamp'
  k.line(0x676968,point(-.223),point(.081),lamp?.266:.117)
  k.line(steel,point(.061),point(lamp?3.427:2.92),lamp?.085:.054)
  if(lamp){
    // Twin arms and a tilted elliptical reflector (ArchSD, promenade scheme).
    k.line(0x495154,point(3.184),point(3.59),.137)
    for(const s of [-1,1])k.line(0x556167,point(3.454,.07*s),point(4.304+.066*s,.297*s),.031)
    k.orb(0x494f54,...point(3.576),.139,.095,.139)
    k.orb(0xefede4,...point(3.656),.104,.063,.104)
    k.form(disc,0x707f82,point(4.31),[.615,.072,.417],[0,yaw,.214])
    k.form(disc,0xffefce,point(4.262),[.559,.017,.372],[0,yaw,.214],0xffffff,true)
    k.glow(...point(4.18),0xffd7a1,3.23,.68)
    k.glow(...point(3.654),0xffe4ae,.93,.76)
    return
  }
  const stop=style==='stop',w=stop?.72:2.03,h=stop?.68:.67
  const board=document.createElement('canvas')
  board.width=stop?256:768;board.height=256
  const ctx=board.getContext('2d')!
  ctx.textAlign='center';ctx.textBaseline='middle'
  function line(text:string,row:number,size:number,color:string){
    ctx.fillStyle=color;ctx.font='bold '+size+'px "PingFang HK",sans-serif'
    ctx.fillText(text,board.width/2,row,board.width-21)
  }
  if(stop){
    ctx.fillStyle='#bf3931';ctx.fillRect(0,0,256,256)
    ctx.fillStyle='#f3f2eb';ctx.beginPath();ctx.arc(128,128,119,0,Math.PI*2);ctx.fill()
    line('巴士站',55,34,'#b62221');line('永安廣場',126,49,'#1a232e')
    line('Wing On Plaza',184,24,'#1a232e')
    k.block(0xdbd8c9,...point(1.49,0,-.063),.46,1.13,.122,[0,yaw,0])
    for(let i=0;i<8;i++)k.block(i===0?0xa33928:0x41565a,...point(1.968-i*.117,0,-.135),.39,i===0?.071:.013,.017,[0,yaw,0])
  }else{
    ctx.fillStyle='#125958';ctx.fillRect(0,0,768,256)
    ctx.strokeStyle='#eeeae0';ctx.lineWidth=6
    ctx.strokeRect(8,8,752,240)
    line('← 星光大道　　　 紅磡 →',84,63,'#fff6df')
    line('Avenue of Stars        Hung Hom',181,42,'#fff6df')
    k.block(0x424d50,...point(2.587),w+.046,h+.042,.11,[0,yaw,0])
  }
  const map=new T.CanvasTexture(board)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  face.rotation.y=yaw;face.position.set(...point(2.587,0,-.078));root.add(face)
}

const disc=new T.CylinderGeometry(1,1,1,20)
function bridgePlate(root:T.Group,section:EastSection){
  const {a,b}=section
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=92
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#c58a38';ctx.fillRect(0,0,256,92)
  ctx.fillStyle='#251f15';ctx.font='600 65px sans-serif';ctx.fillText('KF 104',16,68,224)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const plate=new T.Mesh(new T.PlaneGeometry(.628,.226),new T.MeshLambertMaterial({map}))
  plate.position.set((a.x+b.x)/2+Math.sin(yaw)*.05,(a.y+b.y)/2+.916,(a.z+b.z)/2+Math.cos(yaw)*.05)
  plate.rotation.set(0,yaw,Math.atan2(b.y-a.y,b.t-a.t),'YXZ')
  root.add(plate)
}

export function eastStreet(scene:T.Scene,atlas:Atlas,light:Light){
  const {sections,posts,split}=eastSites(atlas)
  const paving=eastPaving(atlas);scene.add(paving)
  const leaves=shrub(),leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const rng=random(126821)
  const blocks=Array.from({length:6},(_,i)=>{
    const root=new T.Group(),k=new Kit(root),plants=new Kit(root)
    root.name='East promenade '+i
    const t0=-77+87*i,t1=t0+87
    if(split&&t0<=320&&t1>320)bypassMasonry(k)
    if(i===0)dividerMasonry(atlas,k)
    for(const section of sections){
      const {a,b,style}=section
      if(a.t<t0||a.t>=t1)continue
      rail(k,section)
      if(style==='ramp'&&a.t===357&&a.u>9)bridgePlate(root,section)
      if(style!=='bed'&&style!=='hedge')continue
      const bed=style==='bed'
      for(const u of bed?[-.376,.376]:[0])for(const f of [.21,.78]){
        const [x,z]=eastPoint(a.t+(b.t-a.t)*f,a.u+(b.u-a.u)*f+u)
        const h=a.y+(b.y-a.y)*f+(bed?.343:.554)
        const size=.747+.135*rng()
        plants.form(leaves,leaf,[x,h,z],[size,(bed?.247:.317)+rng()*.159,size],
          [0,6.28*rng(),0],rng()<.4?0xdce9cc:0xfff7e5)
      }
    }
    if(split)for(const [t,u] of eastPillars){
      if(t<t0||t>=t1)continue
      const [x,z]=eastPoint(t,u),base=atlas.ground(x,z),head=eastRampLevel(t,u)-.89
      k.line(0x97928b,[x,base-.16,z],[x,head,z],.675)
      k.line(0x6b6763,[x,base-.12,z],[x,base+.19,z],.699)
    }
    for(const p of posts)if(p.t>=t0&&p.t<t1)fixtures(root,k,p)
    k.end();plants.end();scene.add(root)
    const [x,z]=eastPoint(t0+43.5,11)
    return {x,z,root,lamps:lampGlows(light,root)}
  })
  const root=modyBedsMesh(atlas,leaves,leaf)
  scene.add(root)
  blocks.push({root,x:-730,z:420,lamps:[]})
  return (eye:T.Vector3)=>{
    paving.visible=(eye.x+913)**2+(eye.z-420)**2+eye.y**2<363**2
    paving.material.color.setRGB(.49+.51*light.sun.value,.59+.41*light.sun.value,.97)
    for(const {root,x,z,lamps} of blocks){
      root.visible=(x-eye.x)**2+(z-eye.z)**2+eye.y**2<181**2
      for(const glow of lamps)glow.visible=light.sun.value<1
    }
  }
}
