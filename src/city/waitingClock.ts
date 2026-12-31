import * as T from 'three'
import {boardingRow,hallLevel,terminalFrame} from './terminal.ts'

export const clockSite={x:10.35,z:boardingRow+.2,height:2.466,radius:.356}
const tau=Math.PI*2
export function hkHands(ms:number){
  const s=Math.floor(ms/1000)+8*3600
  return [s%43200/43200*tau,s%3600/3600*tau,s%60/60*tau]
}

// One painted dial for both piers, on both floors. The hands share the
// room's clock, including for players in a different local time zone.
export function waitingClocks(scene:T.Scene){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=384
  const c=canvas.getContext('2d')!
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,toneMapped:false})
  const {x,z,height,radius}=clockSite
  const dial=new T.CircleGeometry(radius,64)
  const casing=new T.CylinderGeometry(radius+.012,radius+.012,.135,64).rotateX(Math.PI/2)
  const rim=new T.MeshStandardMaterial({color:0x18443b,roughness:.43,metalness:.19})
  for(const sign of [1,-1] as const){
    const frame=terminalFrame(sign)
    for(const deck of ['lower','upper'] as const){
      const p=frame.world(x,hallLevel(sign,deck)+height,z)
      const mount=new T.Mesh(casing,rim)
      mount.name='Waiting clock '+sign+' '+deck
      mount.position.set(p.x,p.y,p.z)
      mount.rotation.y=frame.yaw
      for(const side of [1,-1]){
        const face=new T.Mesh(dial,mat)
        face.position.z=side*.069
        face.rotation.y=side<0?Math.PI:0
        mount.add(face)
      }
      scene.add(mount)
    }
  }
  const disc=(r:number,color:string)=>{
    c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.fill()
  }
  let tick=-1
  return (now:number)=>{
    if(tick===Math.floor(now/1000))return
    tick=Math.floor(now/1000)
    c.save();c.translate(192,192)
    disc(192,'#153c36');disc(184,'#b6b5a6');disc(181,'#334342');disc(176,'#fff9e4')
    c.fillStyle='#0e2525'
    c.textAlign='center';c.textBaseline='middle';c.font='bold 45px Arial, sans-serif'
    for(let i=0;i<60;i++){
      const a=tau*i/60
      c.save();c.rotate(a)
      if(i%5===0)c.fillRect(-4,-171,8,18)
      else c.fillRect(-1.55,-171,3.1,9)
      c.restore()
      if(i%5===0)c.fillText(String(i/5||12),124*Math.sin(a),1-124*Math.cos(a))
    }
    const [hour,minute,second]=hkHands(now)
    for(const [a,w,r,color] of [[hour,14,90,'#152b2a'],[minute,9,146,'#152b2a'],[second,3,155,'#c73223']] as const){
      c.save();c.rotate(a);c.fillStyle=color
      c.fillRect(-w/2,-r,w,r+26);c.restore()
    }
    disc(10,'#b83320');disc(4,'#ffe6af')
    c.restore()
    map.needsUpdate=true
  }
}
