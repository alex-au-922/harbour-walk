import type {Atlas,Edge} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// Star House north alley, looking east from the Ocean Terminal forecourt.
// Survey 352501 + 460230 describe one flight. In the 2025-11 views from
// (107.2,142.6) and (58.5,154) the two centre rails run through the join.
// Fit their spacing and the cheek to the side walls at +2.16 / -2.5 m.
const run=Math.hypot(6.1,1.3),dx=-6.1/run,dz=1.3/run
export const alley={run,dx,dz,count:8,glass:2.04,wall:-2.32,rails:[-.79,.65],extension:.31,fall:.011,serviceEnd:14.4}
export function alleyAt(s:number,u:number){
  return {x:106.5+dx*s+dz*u,z:141.7+dz*s-dx*u}
}
export function alleyFlight(e:Edge){
  if(e.kind!==12||e.name!=='樓梯')return 0
  const a=e.line[0]
  if(Math.abs(a.x-106.5)<.01&&a.z===141.7)return 1
  if(Math.abs(a.x-103.4)<.01&&a.z===142.4)return 2
  return 0
}

// The top shoulder is about 2 cm higher to the south. A 1.1% crossfall
// clears the existing terrain triangles at both sides with an 8 mm lip.
export function alleyLevel(atlas:Atlas,s:number,u:number){
  const lo=atlas.ground(106.5,141.7),hi=atlas.ground(100.4,143)
  return lo+(hi-lo)*Math.max(0,Math.min(1,s/run))+.008-u*alley.fall
}
export function alleyFloor(atlas:Atlas,x:number,z:number){
  if(x<99.8||x>107||z<139.3||z>145.1)return
  const s=(x-106.5)*dx+(z-141.7)*dz,u=(x-106.5)*dz-(z-141.7)*dx
  if(s<-.0001||s>run+.0001||u<alley.wall||u>alley.glass)return
  // Smooth over the tread centres, clipping to the last visible step.
  return alleyLevel(atlas,s+run/(2*alley.count),u)
}
export function fitAlley(atlas:Atlas,e:Edge){
  if(!alleyFlight(e)&&!(e.kind===1&&e.name==='行人道'&&e.line.length===2&&
    (Math.abs(e.line[0].x-100.4)<.01&&e.line[0].z===143||
     Math.abs(e.line[1].x-106.5)<.01&&e.line[1].z===141.7)))return
  e.length=0
  for(const [i,p] of e.line.entries()){
    const a=e.line[i-1]
    p.y=alleyFloor(atlas,p.x,p.z)??p.y
    if(a)e.length+=Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)
  }
}

export function alleyBarriers(atlas:Atlas,m:Barriers){
  function rail(u:number,start:number,end:number,r:number,h:number){
    const a=alleyAt(start,u),b=alleyAt(end,u)
    m.span(a.x,a.z,alleyLevel(atlas,start,u),b.x,b.z,alleyLevel(atlas,end,u),r,-.38,h)
  }
  for(const u of alley.rails)rail(u,-alley.extension,run+alley.extension,.039,1.01)
  rail(alley.glass,0,run,.063,1.13)
  rail(alley.wall,0,run,.219,1.19)
  rail(-2.41,run,alley.serviceEnd,.23,3.39)
}
