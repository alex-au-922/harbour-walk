import {stationLining} from './stationRampMesh.ts'
import {low,high} from './stationRamp.ts'
import * as T from 'three'
import {box,Kit,metal,type Surface,type V} from '../model.ts'
import {stationTuft} from './stationTrim.ts'
import {laneBeds,lanePanels,lanePoint,laneSoil,laneWall,laneYaw} from './eastLane.ts'

const ashlar=[0xc7baa5,0xbeb3a0,0xc5b9a4,0xc2b6a2]
const foliage=[0x657f36,0x738635,0x536928,0x7b903f,0x455d2d]
const stainless=new T.MeshStandardMaterial({roughness:.41,metalness:.15,emissive:0x343331})
const stud=new T.CylinderGeometry(.011,.016,.009,7)
function point(s:number,t:number,y:number):V{
  const [x,z]=lanePoint(s,t)
  return [x,y,z]
}
export function eastLane(root:T.Group){
  const k=new Kit(root)
  stationLining(k)
  function block(m:Surface,s:number,t:number,y:number,l:number,d:number,h:number){
    k.form(box,m,point(s,t,y),[l,h,d],[0,laneYaw,0])
  }
  for(const [a,b,c,d] of laneBeds){
    const mid=(a+b)/2,v=(c+d)/2
    // Keep the joints recessed against a solid dark bedding course.
    // The longitudinal courses own all four corners of the coping.
    block(0x645a4d,mid,v,3.548,b-a-.031,d-c-.031,2.898)
    block(0x564432,mid,v,laneSoil-.04,b-a-.326,d-c-.326,.08)
    function cheek(x:number,z:number,w:number,along:boolean){
      block(0x716251,x,z,5.083,along?w-.02:.215,along?.215:w-.02,.189)
      const n=Math.round(w/.486),pitch=w/n
      for(let i=0;i<n;i++){
        const q=(i+.5)*pitch-w/2
        const s=along?x+q:x,t=along?z:z+q
        const l=along?pitch-.007:.238,r=along?.238:pitch-.007
        for(let j=-6;j<6;j++)
          block(ashlar[(i*7+j*j+i*j+400)%4],s,t,4.443+.131*j,l,r,.125)
        block(0xdacfbb,s,t,5.2,l,r,.064)
      }
    }
    for(const z of [c+.119,d-.119])cheek(mid,z,b-a,true)
    for(const x of [a+.119,b-.119])cheek(x,v,d-c-.476,false)
    k.line(metal,point(a+.143,c-.086,5.151),point(b-.143,c-.086,5.151),.024)
    for(let i=0;i<=7;i++){
      const s=a+.156+(b-a-.312)*i/7
      k.line(0x878478,point(s,c+.01,5.094),point(s,c-.083,5.094),.021)
      k.line(metal,point(s,c-.084,5.08),point(s,c-.084,5.153),.018)
    }
    // The return on the lane side is backed by a darker band of hedge.
    // Root all tufts inside the coping and vary the density away from it.
    const nx=Math.ceil((b-a-.99)/.31),nz=Math.ceil((d-c-.99)/.326)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const r=9.71*i+5.42*j+.18*i*j,edge=i*j===0||i===nx||j===nz
      const s=a+.495+(b-a-.99)*i/nx+.042*Math.sin(r)
      const t=c+.495+(d-c-.99)*j/nz+.042*Math.cos(r)
      const tint=edge&&i%4===0?0x514735:foliage[(i*11+j*7)%5]
      const radius=edge?.36:.51
      k.form(stationTuft,tint,point(s,t,laneSoil-.024),
        [radius,(edge?.46:.594)+.065*Math.sin(2*r),radius],[0,r,0])
    }
  }
  for(const [s,w,n] of lanePanels){
    // Closed utility doors. Seat the back of each reveal inside the
    // surveyed face, including the slight change of bearing near #627.
    function trim(color:Surface,u:number,y:number,l:number,h:number,front:number,d=.028,tint=0xffffff){
      k.form(box,color,point(s+u,laneWall(s)-front+d/2,y+high(s)-4.4),[l,h,d],[0,laneYaw+.0247,0],tint)
    }
    if(!n){
      trim(0x48463c,0,5.945,w+.14,3.17,.058,.13)
      for(let j=0;j<48;j++)trim(0x968e7c,0,4.433+j*.064,w,.045,.109,.066)
      continue
    }
    trim(0x464844,0,5.505,w+.12,2.236,.063,.14)
    for(const sign of [-1,1])
      trim(0xe2dfd1,sign*(w/2+.435),5.51,.78,2.25,.098,.18)
    trim(0x8c887d,0,6.66,w+1.77,.084,.141,.2)
    for(let i=0;i<n;i++){
      const u=w*((i+.5)/n-.5),edge=u+(i?1:-1)*(w/(2*n)-.059)
      trim(stainless,u,5.513,w/n-.016,2.13,.079,.022,0xa9a79c)
      trim(0x7e7e75,u,4.523,w/n-.023,.133,.091)
      for(const h of [4.758,5.54,6.288])trim(0x6e706c,edge,h,.034,.135,.102)
      trim(0x4b504e,u+(i?-1:1)*(w/(2*n)-.103),5.39,.038,.182,.124,.06)
    }
    trim(0x747674,w*.313,5.944,.192,.262,.096)
    trim(0xb9b8a9,w*.313,5.927,.168,.2,.108)
    trim(0xa65339,w*.313,6.02,.168,.038,.114)
  }
  // Grey warning strip. The rows are centred on the same 60 mm grid as
  // the terrain shader. Keep the crests below the 14 mm foot contact.
  for(let row=0;row<59;row++)for(let col=0;col<10;col++)
    k.form(stud,0x85857a,point(.695+.06*col,1.60-.06*row,low(.695+.06*col)+.002))
  k.end()
}
