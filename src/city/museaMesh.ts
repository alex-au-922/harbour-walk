import * as T from 'three'
import {box,type Kit,type V} from '../model.ts'
import {random} from '../world.ts'
import type {Atlas} from './atlas.ts'
import {apron,apronHeight,courses,museaBeds,museaPoint,museaYaw,seatBack,seatFront,thresholds} from './musea.ts'

export function museaMesh(k:Kit,stone:T.Material,atlas:Atlas){
  const angle:V=[0,museaYaw,0]
  const block=(color:number,s:number,w:number,y:number,width:number,height:number,depth:number)=>{
    const {x,z}=museaPoint(s,w)
    k.block(color,x,y,z,width,height,depth,angle)
  }
  // A single projected paving grid covers the apron and terrain.
  // Keep the top centre on its plane when tilting the 52 cm foundation.
  for(const p of apron){
    const s=(p.start+p.end)*.5,w=(p.a+p.b)*.5,{x,z}=museaPoint(s,w)
    const rot=new T.Quaternion().setFromEuler(new T.Euler(Math.atan(p.fall),museaYaw,Math.atan(p.cross),'YXZ'))
    const off=new T.Vector3(0,-.26,0).applyQuaternion(rot)
    k.form(box,stone,[x+off.x,apronHeight(p,s,w)+off.y,z+off.z],
      [(p.b-p.a)*Math.hypot(1,p.cross),.52,(p.end-p.start)*Math.hypot(1,p.fall)],rot,0xc2b8a8)
  }
  for(const [a,b] of thresholds){
    const n=Math.round((b-a)/.96),pitch=(b-a)/n
    for(const [i,[s,h]] of courses.entries()){
      const depth=(courses[i+1]?.[0]??seatBack)-s
      block(0xaea797,s+.5*depth,(a+b)*.5,h-.12,b-a,.24,depth)
      block(0xf9c84a,s+.046,(a+b)*.5,h+.002,b-a,.004,.051)
      block(0x786c62,s-.001,(a+b)*.5,h-.016,b-a,.01,.003)
      for(let j=1;j<n;j++)block(0x80766c,s+.5*depth,a+j*pitch,h+.0005,.006,.001,depth)
    }
  }
  const rng=random(203417),hedge=new T.IcosahedronGeometry(1)
  const leaves=[0x597441,0x3b6439,0x75883d,0x456c3e,0x668445,0x879640]
  const ground=(s:number,w:number)=>{
    const {x,z}=museaPoint(s,w)
    return atlas.ground(x,z)
  }
  for(const [a,b] of museaBeds){
    const n=Math.round((b-a)/1.48),pitch=(b-a)/n
    for(let i=0;i<n;i++){
      const w=a+(i+.5)*pitch
      const seat=ground(seatFront,w)+.44
      const cap=Math.max(ground(seatBack,w)+.38,seat+.39)
      // Recessed plinth, polished limestone seat, warm return and sill.
      block(0x888078,seatFront+.36,w,seat-.46,pitch,.57,.56)
      block(0xded4c1,seatFront+.333,w,seat-.095,pitch-.009,.19,.666)
      block(0xbbb3a0,2.95,w,(cap+4.71)*.5,pitch-.008,cap-4.71,2.37)
      block(0xe6ddcf,1.946,w,cap-.05,pitch-.006,.10,.35)
      block(0xe8decd,4.047,w,cap-.05,pitch-.006,.10,.246)
      block(0x413d2e,3.015,w,cap+.001,pitch,.005,1.812)
      for(let j=0;j<3;j++)for(let h=0;h<3;h++){
        const {x,z}=museaPoint(2.47+.53*j+.15*(rng()-.5),w+(h-1)*pitch/3+.06*(rng()-.5))
        const rise=.18+.12*rng()+.045*Math.sin(w*1.63)
        k.form(hedge,leaves[Math.floor(leaves.length*rng())],[x,cap+.09,z],
          [.39+.12*rng(),rise,.39+.13*rng()],[.32*rng(),rng()*6,.23*rng()])
      }
      if(i===0||i===n-1){
        const end=i===0?a+.071:b-.071
        block(0xe8decd,3.02,end,cap-.048,.142,.096,1.805)
        block(0x594f45,2.3,end+(i===0?-.075:.075),cap-.154,.015,.183,.182)
        block(0xa58a63,2.3,end+(i===0?-.085:.085),cap-.176,.008,.099,.109)
      }
    }
  }
}
