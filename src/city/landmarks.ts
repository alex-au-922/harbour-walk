import { pumpHouse } from './pumpHouse.ts'
import { shoreDetails } from './shoreDetails'
import { shoreRails } from './shoreRails'
import { carnival } from './carnival.ts'
import { avenue } from './avenue.ts'
import { harbourWheel } from './wheel'
import * as T from 'three'
import { shadeShader } from './shade'
import { Kit, joint, make, metal, paint, plain, shade, tau, label, type V } from '../model'
import { streetGardens } from './gardens'
import { seats } from '../walkway'
import { moveKiosk } from './harbourKiosk.ts'
import { clockShell } from './clockShell.ts'
import { harbourClock } from './dial'
import { lampGlows } from './lamps'
import { cityBenches } from './city'
import type { Atlas } from './atlas'
import type { Surfaces as Pictures } from '../sky'
import { random } from '../world'
import type { Light } from './weather'

export type Materials = {plants:import('./flora').Plants}&Pick<Pictures,'palm'|'granite'|'leaf'|'oak'>
import { aperture, deckRails, pierEdge, terrace, upper, deckLamps } from './deck'
import { quayStructure } from './quayMesh.ts'
import { deckPaving } from './deckPaving.ts'
function stoneDeck(group:T.Object3D,light:Light){
  const path=new T.Shape(terrace.map(([x,z])=>new T.Vector2(x,-z)))
  path.holes.push(new T.Path(aperture.map(([x,z])=>new T.Vector2(x,-z))))
  const body=new T.ExtrudeGeometry(path,{depth:.69,bevelEnabled:false}).rotateX(-Math.PI/2)
  make(group,body,0xdedcd2,0,upper-.71,0)
  const mat=new T.ShaderMaterial({
    uniforms:{...light},
    vertexShader:`
      attribute vec3 deckRun;
      varying vec3 w,run;
      varying vec2 p;
      void main(){
        p=uv;
        run=deckRun;
        w=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:shadeShader+deckPaving})
  // A zero run selects the viewing deck's mixed setts and radial tile bands.
  const top=new T.ShapeGeometry(path).rotateX(-Math.PI/2)
  const {position,uv}=top.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    uv.setXY(i,.9967*x-.0814*z,.0814*x+.9967*z+68.2)
  }
  top.setAttribute('deckRun',new T.BufferAttribute(new Float32Array(position.count*3),3))
  make(group,top,mat,0,upper,0)
  return mat
}
function steelRail(k:Kit,a:number,b:number,c:number,d:number,style:'front'|'rear',h=upper){
  const dx=c-a,dz=d-b,L=Math.hypot(dx,dz),N=Math.ceil(L/1.85)
  if(L<.2)return
  const angle:V=[0,-Math.atan2(dz,dx),0]
  const x=(a+c)/2,z=(b+d)/2
  const bottom=style==='front'?.37:.14
  k.block(0x876f6b,x,h+bottom*.5,z,L+.026,bottom,.32,angle)
  k.block(0xd6c7bb,x,h+bottom,z,L+.026,.067,.352,angle)
  for(let i=0;i<=N;i++){
    const px=a+dx*i/N,pz=b+dz*i/N
    k.line(metal,[px,h+bottom,pz],[px,h+1.108,pz],.044)
    k.block(0x726662,px,h+bottom+.046,pz,.147,.032,.144,angle)
    if(i%2===0)k.bulb(px,h+bottom+.14,pz+.061,.021,0xffd08a,.46,.39)
  }
  for(const dy of style==='front'?[.546,.77,1.06]:[.276,.56,.818,1.06]){
    k.line(metal,[a,h+dy,b],[c,h+dy,d],dy>1?.055:.024)
  }
  if(style==='front'){
    k.lit(0xf4bc74,x,h+.34,z+.166,L,.019,.022,angle)
  }
}
export function lamp(k:Kit,x:number,y:number,z:number,size=1){
  const pole=0x3d4654
  k.line(pole,[x,y-.25,z],[x,y+3.96*size,z],.064*size)
  k.line(pole,[x,y-.05,z],[x,y+.71*size,z],.115*size)
  k.line(metal,[x,y+.627*size,z],[x,y+.744*size,z],.119*size)
  k.block(0x2a373a,x,y+4.1*size,z,.57*size,.107*size,.57*size)
  k.lit(0xffefcb,x,y+3.96*size,z,.487*size,.148*size,.487*size)
  k.glow(x,y+3.89*size,z,0xffb648,2.9*size,.65)
}
function quay(scene:T.Object3D,atlas:Atlas,tex:Materials,light:Light){
  const deck=joint(scene)
  const paving=stoneDeck(deck,light)
  const k=new Kit(deck)
  for(const {a,b,style} of deckRails)steelRail(k,...a,...b,style)
  const rail=new T.TorusGeometry(.368,.077,12,32)
  for(const x of [-10,-39,-73,-115]){
    const z=pierEdge(x)+.22
    k.form(rail,0xff4e17,[x,upper+.845,z],[1,1,1],[0,.08,0])
    for(let i=0;i<4;i++){
      const u=(i+.5)*Math.PI*.5
      k.block(0xffefd3,x+.369*Math.cos(u),upper+.845+.369*Math.sin(u),z-.028*Math.cos(u),.177,.134,.16,[0,.08,u])
    }
  }
  quayStructure(k,atlas)
  for(const [x,z] of deckLamps){
    lamp(k,x,upper,z,1.04);shade(deck,x,z,2.3,2.1,.42,upper+.01)
  }
  k.end()
  seats(deck,tex.oak,cityBenches)
  const down=new T.PointLight(0xffcd8b,26,13,1.9)
  down.position.set(-29,12.86,-58.75);deck.add(down)
  const plaza=clockShell(light)
  scene.add(plaza)
  const outline:[[number,number],[number,number],[number,number],[number,number]]=[[3.15,5.71],[7.76,.40],[13.05,4.93],[8.49,10.22]]
  for(let i=0;i<4;i++){
    const a=outline[i],b=outline[(i+1)%4]
    atlas.walls.add(a[0],a[1],b[0],b[1])
  }
  // Palm-lined reflecting pools beside the Clock Tower.
  const lawns=streetGardens(scene,atlas,tex)
  const rng=random(4412)
  for(const [cx,cz] of [[-9.95,-9.29],[-36.65,-32.31]]){
    const ux=.758,uz=.652
    const pool=joint(scene,cx,4.224,cz)
    pool.rotation.y=-.71
    const g=new Kit(pool)
    g.block(0x476362,0,-.19,0,27.9,.44,6.95)
    g.block(0x205760,0,.02,0,27.76,.045,6.73)
    for(const side of [-1,1]){
      g.block(0xc4ae95,0,.05,3.48*side,28.28,.29,.23)
      g.block(0xbfa788,13.99*side,.05,0,.29,.29,6.84)
      for(let i=-14;i<=14;i++){
        g.block(0x796955,.941*i,.07,3.48*side,.012,.257,.239)
        if(i%3===0)g.block(0x645b4a,13.99*side,.047,.231*i,.293,.302,.014)
      }
      const a=cx-ux*13.8-uz*3.52*side,b=cz-uz*13.8+ux*3.52*side
      const c=cx+ux*13.8-uz*3.52*side,d=cz+uz*13.8+ux*3.52*side
      atlas.walls.add(a,b,c,d)
      atlas.walls.add(c,d,c+uz*7.04*side,d-ux*7.04*side)
      for(let i=-2;i<=2;i++){
        const a=i*5.22
        g.lit(0xffcd7a,a,.083,3.31*side,.46,.084,.06)
        g.glow(a,.102,3.31*side,0xfbd18c,1.04,.48)
        const x=cx+ux*a-uz*5.78*side,z=cz+uz*a+ux*5.78*side
        lawns.palm(x,z,7.28+rng()*1.63)
      }
    }
    g.end()
  }
  lawns.finish()
  return {plaza,down,paving}
}

export function landmarks(scene:T.Scene,atlas:Atlas,tex:Materials,light:Light){
  const group=joint(scene)
  const {plaza,down,paving}=quay(group,atlas,tex,light)
  const rails=shoreRails(scene,atlas,paving)
  const spin=harbourWheel(scene,light,atlas)
  const fair=carnival(scene,atlas,light)
  const pump=new Kit(scene)
  pumpHouse(pump)
  pump.end()
  const streetFood=avenue(scene,atlas,light)
  const liveDial=harbourClock(group)
  const details=shoreDetails(scene,atlas,light)
  const dots=lampGlows(light,group)
  return (p:T.Vector3,now:number,reduced:boolean,realClock:boolean,realWheel:boolean,clockMs=now,riding=false)=>{
    rails(p)
    details(p)
    plaza.visible=!realClock
    liveDial(clockMs,light.sun.value)
    down.intensity=26*(1-light.sun.value)
    for(const dot of dots)dot.visible=light.sun.value<1
    group.visible=Math.hypot(p.x,p.z)<2800
    spin(now,reduced,realWheel,p,clockMs,riding)
    fair(p,now,reduced)
    streetFood(p,now)
    moveKiosk(light,clockMs,reduced,p)
  }
}
