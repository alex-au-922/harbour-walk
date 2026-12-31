import * as T from 'three'
import {box,metal,type Kit,type V} from '../model'
import type {Atlas} from './atlas.ts'
import {alley,alleyAt,alleyLevel} from './starAlley.ts'

const {run,dx,dz,glass,wall,rails,count,extension}=alley
const yaw=Math.atan2(dx,dz),straight:V=[0,yaw,0]
const pane=new T.MeshStandardMaterial({color:0x9fd1cf,roughness:.19,transparent:true,opacity:.38,depthWrite:false})
const at=(s:number,u:number,h:number):V=>{
  const {x,z}=alleyAt(s,u)
  return [x,h,z]
}

// The foot and head views show one broad flight. Keep a straight nosing
// through both survey edges, including their slightly offset shared node.
export function starSteps(k:Kit,atlas:Atlas,stone:T.Material){
  const level=(s:number,u=0)=>alleyLevel(atlas,s,u)
  const axis=(s:number,u:number,h:number)=>at(s,u,level(s,u)+h)
  const width=glass-wall,mid=(glass+wall)/2,pitch=run/count
  const tread=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,-Math.atan(alley.fall),'YXZ'))
  for(let j=0;j<count;j++){
    const s=j*pitch,y=level(s+pitch,mid)
    k.form(box,stone,at(s+pitch/2,mid-.135*alley.fall,y-.135),[width,.27,pitch],tread,0xaea797)
    k.form(box,0x464749,at(s+.051,mid,y+.002),[width-.08,.005,.034],tread)
    k.form(box,0x858278,at(s-.003,mid,y-.036),[width-.08,.012,.007],tread)
  }

  // A continuous shoe holds the laminated glass. Opposite it, a capped
  // masonry parapet carries the return rail on short steel brackets.
  const rise=level(run)-level(0),span=Math.hypot(run,rise)
  const tilt=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(rise,run),yaw,0,'YXZ'))
  k.form(box,0x777b78,axis(run/2,glass,.055),[.124,.35,span],tilt)
  k.form(box,0xd3cbbc,axis(run/2,wall,.42),[.228,1.42,span],tilt)
  k.form(box,0xa9a391,axis(run/2,wall,1.135),[.264,.061,span+.025],tilt)
  for(let j=0;j<count;j++){
    k.form(box,pane,axis((j+.5)*pitch,glass,.655),[.027,.879,span/count-.014],tilt)
    const s=(j+.5)*pitch
    k.line(0x686d6e,axis(s,wall+.115,.9),axis(s,wall+.195,.9),.017)
    k.line(metal,axis(s,wall+.195,.9),axis(s,wall+.195,.975),.016)
  }
  for(let j=0;j<=count;j++){
    const s=j*pitch
    k.line(0x749593,axis(s,glass,.18),axis(s,glass,1.105),.015)
  }
  for(const [u,h] of [[glass,1.105],[wall+.195,.974]]){
    k.line(metal,axis(0,u,h),axis(run,u,h),.035)
  }
  for(const u of rails){
    k.line(metal,axis(0,u,.978),axis(run,u,.978),.033)
    for(const end of [0,run]){
      const t=end+(end?extension:-extension)
      k.line(metal,axis(end,u,.978),axis(t,u,.978),.033)
      k.orb(metal,...axis(t,u,.978),.033)
      k.line(metal,axis(t,u,.978),axis(t,u,.813),.033)
    }
    // Seat each base plate wholly on one tread, clear of the nosing.
    for(const t of [.25,2.25,4.25,6.25,7.75]){
      const s=t*pitch,y=level(Math.ceil(t)*pitch,u)
      k.line(metal,at(s,u,y),axis(s,u,.972),.028)
      k.line(0x797775,at(s,u,y-.003),at(s,u,y+.027),.083)
      k.line(metal,at(s,u,y+.026),at(s,u,y+.054),.046)
    }
  }
  serviceWall(k,level(run))
}

// Exposed services are on the south wall, opposite the line of columns.
// Keep the wall inside the measured recess before the shop return.
function serviceWall(k:Kit,y:number){
  const end=alley.serviceEnd,len=end-run,mid=(end+run)/2
  const panel=(color:number,u:number,h:number,w:number,b:number,d=len,s=mid)=>
    k.block(color,...at(s,u,y+h),w,b,d,straight)
  panel(0x78766d,-2.46,1.49,.13,3.57)
  panel(0x575651,-2.398,.022,.16,.41)
  panel(0xaaa399,-2.399,3.263,.22,.168)
  for(let j=0;j<6;j++){
    const s=run+(j+.5)*len/6
    panel(j%2?0xc3bfb4:0xc9c4b6,-2.38,1.697,.067,2.958,len/6-.014,s)
  }
  for(const [j,r] of [.07,.048,.036].entries()){
    const s=run+.45+j*.29,h=y+2.87-j*.244,u=-2.245
    const color=j===0?0x807e70:0xb1aea2
    k.line(color,at(s,u,y-.24),at(s,u,h),r)
    k.orb(color,...at(s,u,h),r)
    k.line(color,at(s,u,h),at(end-.25,u,h),r)
    k.orb(color,...at(end-.25,u,h),r)
    k.line(color,at(end-.25,u,h),at(end-.25,-2.354,h),r)
    for(const b of [.33,1.62]){
      k.line(0x4d4e4b,at(s,u,y+b),at(s,u,y+b+.051),r+.011)
      panel(0x575859,-2.302,b+.026,.115,.055,.082,s)
    }
    for(const t of [run+1.42,run+3.5,run+5.58,end-.51]){
      k.line(0x62645e,at(t,u,h),at(t+.044,u,h),r+.009)
      panel(0x646961,-2.303,h-y,.118,.079,.05,t+.022)
    }
  }
}
