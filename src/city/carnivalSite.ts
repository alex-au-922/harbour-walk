import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// Central Harbourfront Event Space, south of the promenade and east of the
// Wheel. Local x increases west. The temporary attractions are our layout.
// https://www.aiacarnival.com/getting-here
export const gate={x:760,z:-963,post:8.35}
export const swing={x:736,z:-988,r:10.75}
export const tower={x:731,z:-1016,r:6.62}
export const tent={x:753,z:-1049,r:18.6}
export const booster={x:788,z:-987,w:19.6,d:9.4}
export const counter={w:7.4,d:3.5,lip:.115}
export const circusBoxes=[-1,1].map((side,i)=>({
  x:tent.x+side*8.95,z:tent.z+tent.r+1.68,w:2.84,d:2.66,
  name:i?'場刊':'驗票處',sub:i?'PROGRAMMES':'ENTRY',
}))
export const stalls=[
  {x:746.2,z:-965,yaw:0,name:'售票處',sub:'TICKETS'},
  {x:773.8,z:-965,yaw:0,name:'代幣站',sub:'TOKENS'},
  {x:750,z:-975,yaw:Math.PI/2,name:'繽紛套圈',sub:'RING TOSS'},
  {x:770,z:-975,yaw:-Math.PI/2,name:'爆谷',sub:'POPCORN'},
  {x:750,z:-985,yaw:Math.PI/2,name:'釣鴨仔',sub:'HOOK A DUCK'},
  {x:770,z:-985,yaw:-Math.PI/2,name:'棉花糖',sub:'CANDY FLOSS'},
  {x:750,z:-995,yaw:Math.PI/2,name:'幸運彩球',sub:'LUCKY STRIKE'},
  {x:770,z:-995,yaw:-Math.PI/2,name:'熱朱古力',sub:'HOT CHOCOLATE'},
]

// Every base extends down through the grade. Use the high edge so the
// carousel decks, counters and the big top have level horizontal trim.
export function platform(atlas:Atlas,p:{x:number;z:number},rx:number,rz=rx){
  let y=atlas.ground(p.x,p.z)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    y=Math.max(y,atlas.ground(p.x+i*rx,p.z+j*rz))
  return y+.08
}

export function carnivalBarriers(atlas:Atlas,walls:Barriers){
  for(const side of [-1,1])walls.box(gate.x+gate.post*side,gate.z,0,1.44,1.62,3,14)
  for(const {x,z,yaw} of stalls){
    // Include the projecting counter edge on the serving side only.
    const {w,d,lip}=counter
    walls.box(x+Math.sin(yaw)*lip/2,z+Math.cos(yaw)*lip/2,yaw,w+.12,d+lip,3,atlas.ground(x,z)+3.4)
  }
  for(const {x,z,w,d} of circusBoxes)walls.box(x,z,0,w,d,3,atlas.ground(x,z)+4.65)
  const {x,z,w,d}=booster
  walls.box(x,z,0,w,d,3,platform(atlas,booster,w/2,d/2)+1.5)
  for(const p of [swing,tower,tent]){
    const y=platform(atlas,p,p.r)
    walls.span(p.x,p.z,y,p.x,p.z,y,p.r+(p===tent?.13:0),-3,p===tent?6.5:1.5)
  }
  // The marquee projects further than the scalloped skirt. Keep the
  // shoulder camera below the sign while leaving the carpet walkable.
  const y=platform(atlas,tent,tent.r)
  walls.box(tent.x,tent.z+tent.r-.06,0,10.07,1.84,y+4.08,y+6.95)
}
