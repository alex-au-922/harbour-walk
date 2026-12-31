import {galleryHeight,liftSill,seaDeck,spanTop,spanEdges} from './kf124.ts'
import type {Barriers} from './barriers.ts'
import type {Edge} from './atlas.ts'

// KF124. Six short centre lines describe a single landing and the L-shaped
// upper lift approach. Their independent end caps used to project into air,
// and two handrails crossed the walking line at the far elbow.
export function stationTurnLink(e:Edge){
  if(e.kind!==2||e.name!=='梳士巴利道'||e.length>15)return false
  const a=e.line[0],b=e.line[e.line.length-1]
  return a.x>=-721.61&&a.x<=-702.99&&a.z>=254.59&&a.z<=257.71&&
    b.x>=-710.91&&b.x<=-702.99&&b.z>=254.19&&b.z<=257.71&&
    a.y>=liftSill-.01&&a.y<=seaDeck+.01&&b.y>=liftSill-.01&&b.y<=seaDeck+.01
}

function axis(x:number,z:number,dx:number,dz:number){
  const d=Math.hypot(dx,dz),u=dx/d,v=dz/d
  return {x,z,u,v,yaw:-Math.atan2(v,u),at:(s:number,t:number)=>({x:x+u*s-v*t,z:z+v*s+u*t})}
}
const main=axis(-703,256.7,11.9,10),branch=axis(-718.1,250,12.6,9.7)
const m=main.at,f=branch.at
export const upperLift={...f(.17,6.34),yaw:branch.yaw+Math.PI}

// Survey shaft B362421743601063A0 begins 14 cm before the graph endpoint.
// Recess the closed leaves into its opening, keeping a full body radius
// beyond the mapped stop. The 4 mm reveal separates overlapping stone faces.
function plate(axis:typeof main,s0:number,s1:number,t0:number,t1:number,rise=0){
  return {axis,s0,s1,t0,t1,rise}
}
export const stationPlates=[
  plate(main,-2.39,1.28,-5.70,5.14,.004),
  plate(branch,-1.45,.78,-1.02,1.02),
  plate(branch,.78,13.68,-1.02,1.02),
  plate(branch,-1.45,1.45,1.02,6.4),
]
export function stationTurnFloor(x:number,z:number,previous:number){
  if(previous<11.44||previous>13.01||x< -724||x> -662||z<246||z>292)return
  const U=x-main.x,V=z-main.z,top=spanTop(U*main.u+V*main.v,V*main.u-U*main.v)
  if(top!=null&&Math.abs(previous-top)<.37)return top+.014
  for(const {axis,s0,s1,t0,t1} of stationPlates){
    const dx=x-axis.x,dz=z-axis.z,s=dx*axis.u+dz*axis.v,t=dz*axis.u-dx*axis.v
    if(s<s0||s>s1||t<t0||t>t1)continue
    // The uppermost stair begins obliquely under the landing lip.
    if(axis===main&&t>.13&&t<2.47&&s< -2.312+.055*(t-1.29))continue
    const h=axis===main?seaDeck:galleryHeight(s)
    if(Math.abs(previous-h)<.37)return h+.014
  }
}

// Match the two inclined stair cheeks, the escalator and both guards of
// the long span. Turn the inner rails together, never across either arm.
export const stationGuards=[
  [m(1.22,-5.64),m(-2.37,-5.64),m(-2.37,-2.08)],
  [m(-2.37,-.46),m(-2.37,.19)],
  [m(-2.25,2.39),f(13.65,-.96),f(.78,-.96),f(-1.39,-.96),f(-1.39,6.26)],
  [f(1.39,6.26),f(1.39,.96),f(13.56,.96),m(1.22,5.08)],
]
export function guardHeight(p:{x:number;z:number}){
  return galleryHeight((p.x-branch.x)*branch.u+(p.z-branch.z)*branch.v)
}
export const spanGuards=[1,2].map(side=>spanEdges.map((row,i)=>{
  const p=side===2&&i===spanEdges.length-1?m(48.85,1.46):m(row[0],row[side])
  return {...p,y:row[3]}
}))

// Close the skew corner onto the existing solid cheek on the garden side.
spanGuards[0].push({x:-664.574,z:286.761,y:12.654})

export function stationTurnBarriers(walls:Barriers){
  // Open at the seaward end. The rear return finishes just below the
  // actual stair soffit, with short higher cheeks outside both rails.
  function panel(s:number,w:number,t:number,v:number,half:number,top:number){
    const a=f(s,w),b=f(t,v)
    walls.span(a.x,a.z,0,b.x,b.z,0,half,3.94,top)
  }
  panel(-6.918,-.748,1.965,-.990,.065,9.55)
  panel(-6.135,-8.944,2.643,-8.106,.063,10.91)
  panel(1.965,-.990,2.643,-8.106,.064,6.32)
  panel(1.965,-.990,2.048,-1.94,.065,9.55)
  panel(2.51,-7,2.643,-8.106,.066,10.91)
  panel(-1.614,5.65,2.008,5.578,.057,9.55)
  // The outer edge of the low lift plinth, beyond its four risers.
  panel(1.97,13.28,2.02,15.15,.197,4.605)
  // I361821741303063A0. Two independent supports on opposite pavements.
  const a1=f(4.595,-9.099),b1=f(60.814,-2.474)
  walls.box(a1.x,a1.z,branch.yaw-.086,1.74,.93,4.14,9.793)
  walls.box(b1.x,b1.z,branch.yaw-.119,.87,1.45,4,9.777)

  for(const line of stationGuards)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i]
    walls.span(a.x,a.z,guardHeight(a),b.x,b.z,guardHeight(b),.06,-.29,1.07)
  }
  for(const path of spanGuards)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    walls.span(a.x,a.z,a.y,b.x,b.z,b.y,.087,-.3,1.15)
  }
  for(const t of [-2.08,-.46]){
    // The existing escalator mesh includes the last 52 cm at the top.
    const a=m(-2.37,t),b=m(-2.90,t)
    walls.span(a.x,a.z,seaDeck,b.x,b.z,seaDeck-.188,.06,-.29,1.07)
  }
  const a=f(-1.6,6.26),b=f(1.94,6.26)
  walls.span(a.x,a.z,liftSill,b.x,b.z,liftSill,.06,-.29,3.21)
}
