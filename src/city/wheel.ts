import { wheelFeet } from './fixtures.ts'
import * as T from 'three'
import { wheel, wheelAxle as axle, wheelCount as count, wheelTime } from './wheelTrip.ts'
import { wheelCars } from './wheelCar.ts'
import { wheelPlatform } from './wheelPlatform.ts'
import { Kit, joint, plain, tau } from '../model'
import type { Light } from './weather'
import type { Atlas } from './atlas'
import { central } from './central'
import { lampGlows } from './lamps'

// The survey includes fixed supports and a static, simplified wheel.
// Use the measured axle and supports, and articulate a replacement rotor.
// Real cabin count from the Hong Kong Tourism Board. Rotation speed is scenic.
export const wheelId='I346921623802063A0'
export function harbourWheel(scene:T.Scene,light:Light,atlas:Atlas) {
  const waterfront=central(scene,atlas,light)
  const centre=joint(scene,wheel.x,axle,wheel.z)
  centre.name='Hong Kong Observation Wheel'
  centre.rotation.y=wheel.yaw
  const backing=joint(centre)
  const fixed=new Kit(backing)
  const hub=new Kit(centre)
  const bottom=4.42-axle
  for(const [x,z,w,d,level] of wheelFeet){
    const y=level-axle,side=Math.sign(z)
    // The survey starts at the anchor plates, well above the 4.60 m plaza.
    // Keep the plinths when switching between the two support meshes.
    hub.block(0x7b8381,x,(y+bottom)/2,z,w,y-bottom,d)
    hub.block(0x424f59,x,y-.078,z,w+.02,.157,d+.018)
    fixed.line(0xc7c5bf,[x,y-.04,z],[0,0,side*2.51],.42)
    if(z<5)fixed.line(0xbdbaba,[x,y-.04,z],[0,-15,side*3.55],.319)
  }
  fixed.line(0x998b82,[0,0,-3.42],[0,0,3.42],1.06)
  fixed.end()
  const gate=wheelPlatform(centre)
  for(const sign of [-1,1]){
    const face=sign*5.37
    hub.form(new T.CylinderGeometry(3.4,3.4,.26,42).rotateX(1.5708),0xde1736,[0,0,face])
    hub.form(new T.TorusGeometry(3.34,.088,5,48),0xff3450,[0,0,face+sign*.17],[1,1,1],[0,0,0],0xffffff,true)
    // Simple illuminated hub spokes.
    for(let i=0;i<6;i++){
      const a=i*tau/6
      hub.line(0xeedccd,[0,0,face+sign*.17],[1.992*Math.cos(a),1.992*Math.sin(a),face+sign*.17],.122)
    }
  }
  hub.end()
  const rotor=joint(centre),k=new Kit(rotor)
  const red=plain(0xff1648),cherry=plain(0xbc1233)
  const rings=[25.46,26.2,28.77,29.47].map(r=>new T.TorusGeometry(r,.096,5,168))
  for(const side of [-1,1]){
    const depth=side*1.427
    rings.forEach((ring,i)=>k.form(ring,i%2?red:cherry,[0,0,depth]))
    for(let i=0;i<count;i++){
      const a=i*tau/count,b=a+Math.PI/count
      const dx=Math.cos(a),dy=Math.sin(a)
      k.line(i%2===0?0x929a9f:0xd4cccc,[0,0,depth],[dx*29.47,dy*29.47,depth],.039)
      if(i%3===0)k.line(red,[3*dx,3*dy,depth],[dx*25.46,dy*25.46,depth],.075)
      for(const q of [-1,1])k.line(q<0?red:cherry,
        [dx*29.47,dy*29.47,depth],[Math.cos(a+q*Math.PI/count)*25.46,Math.sin(a+q*Math.PI/count)*25.46,depth],.087)
      // Restrict the transverse bracing to the inner hoops. On the upper
      // half of the ride the full-length diagonals would pass through seats.
      k.line(0x858492,[Math.cos(b)*25.46,Math.sin(b)*25.46,depth],[dx*26.2,dy*26.2,-depth],.074)
      k.bulb(dx*29.47,dy*29.47,depth*1.13,.117,0xff3944,3.046,.836)
      k.bulb(dx*25.46,dy*25.46,depth*1.13,.073,0xff1327,1.918,.536)
    }
  }
  k.end()
  // The outside hoop passes less than a metre from the window. Only riders
  // see through the nearest braces. Keep the far arc and all cabin structure.
  const braces=rotor.children.filter((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh)
  const outside=braces.map(m=>m.material as T.MeshBasicMaterial|T.MeshStandardMaterial)
  const inside=outside.map(material=>{
    const m=material.clone()
    m.transparent=true
    m.depthWrite=false
    m.onBeforeCompile=shader=>{
      // Perspective clip w is the forward distance in metres.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        `#include <opaque_fragment>
         gl_FragColor.a *= mix(.115,1.,smoothstep(3.2,7.0,1.0/gl_FragCoord.w));`)
    }
    return m
  })
  let rider=false
  const cars=wheelCars(centre)
  centre.traverse(o=>o.layers.enable(1))
  const rim=lampGlows(light,centre)
  const redNight=new T.Color(0xff1141),redDay=new T.Color(0xae4c52)
  const cherryNight=new T.Color(0xc5273d),cherryDay=new T.Color(0x99948c)
  return (ms:number,_reduced:boolean,surveyed:boolean,p:T.Vector3,clockMs=ms,riding=false)=>{
    if(riding!==rider){
      rider=riding
      for(let i=0;i<braces.length;i++)braces[i].material=(rider?inside:outside)[i]
    }
    waterfront(clockMs,p)
    backing.visible=!surveyed
    const s=light.sun.value
    for(const pts of rim)pts.visible=s<1
    red.color.lerpColors(redNight,redDay,s)
    cherry.color.lerpColors(cherryNight,cherryDay,s)
    if(rider)for(let i=0;i<inside.length;i++)inside[i].color.copy(outside[i].color)
    // Ride motion is shared by observers and riders, including when
    // optional ambient animations are reduced locally.
    const time=wheelTime(ms)
    rotor.rotation.z=time.angle-Math.PI/2
    cars(time,p)
    gate(time)
  }
}
