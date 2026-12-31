import type { Atlas, P } from './atlas.ts'
import type { Barriers } from './barriers.ts'
import { centralLink, terminalFrame } from './terminal.ts'

// Survey B346721638201063A1. Its two turning staircases are related by
// a half turn. The east end alone has the two narrow escalator channels.
const ox=847.4375,oz=-797.3125,c=Math.cos(.397),s=Math.sin(.397)
export const bridgeYaw=-.397
export const bridgePoint=(x:number,z:number)=>({x:ox+c*x-s*z,z:oz+s*x+c*z})
export const bridgeLocal=(x:number,z:number)=>({x:c*(x-ox)+s*(z-oz),z:c*(z-oz)-s*(x-ox)})
export const bridgeLanes=[-6.89,-4.83] as const
export const bridgeLevel=centralLink
export const galleryNear=83.35,galleryFar=86.17
export function bridgeArea(x:number,z:number){
  return x>779&&x<915&&z> -837&&z< -757
}
// B346721638201063A1. The outer eaves overhang the stair and
// promenade kerbs by another 2.6 m. Their lowest panel is at 14.2 m.
// Keep the existing tall trees in the open section of the link.
export function pierTreeHeight(x:number,z:number,y:number,h:number){
  if(!bridgeArea(x,z))return h
  const p=bridgeLocal(x,z)
  if(Math.abs(p.z)<16&&((p.x> -64&&p.x< -22)||(p.x>22&&p.x<43)))
    return Math.min(h,(14.06-y)/1.09)
  return h
}

// Allow the leaf shader's wind displacement at both stair returns.
export function pierCrownGap(x:number,z:number){
  if(!bridgeArea(x,z))return
  const p=bridgeLocal(x,z)
  if(Math.abs(p.x)<41&&p.z>8.5&&p.z<16)return p.z-8.65
  if(p.x> -64&&p.x< -40&&p.z< -10.9&&p.z> -16)return -p.z-9.55
}

export function bridgeOutline(x:number,z:number){
  if(!bridgeArea(x,z))return false
  const p=bridgeLocal(x,z)
  return (p.x< -41&&p.x> -66.5||p.x>55.9&&p.x<65)&&Math.abs(p.z)<9.35||onEight(p.x,p.z)
}

const slope=(low:number,high:number,t:number)=>low+(high-low)*Math.max(0,Math.min(1,t))
// The public gallery beside the passenger flight stays level. Only the
// short link through the upper landing changes height across the hall.
export const sevenGallery={axis:9.21,level:11.11,end:50.8,entry:61.473,start:9.83,finish:11.47,
  left:8.526,right:9.77,stop:50.37,half:.9}
export const sevenGalleryLevel=(x:number)=>slope(sevenGallery.level,centralLink,
  (x-sevenGallery.start)/(sevenGallery.finish-sevenGallery.start))
export const openingNear=sevenGallery.entry-sevenGallery.half-.053
export const openingFar=sevenGallery.entry+sevenGallery.half+.053
export const sevenTip=sevenGallery.finish-.18

// The I346241641203063A1 floor is at 11.112 m, below the 13.686 m
// soffit. Bridge B346721638201063A1 ends short of it. Span the gap in
// bridge coordinates and close the pier end before the next roof bay.
export const pierEight={left:-55.74,right:-42.8,start:8.35,crest:9.77,end:27.8,level:11.11,skew:.017}
const onEight=(x:number,z:number)=>x>=pierEight.left&&x<=pierEight.right&&z>=7.8&&z<=pierEight.end
// The pier's surveyed leading edge is oblique to the main bridge. Its
// opposite corners meet the ramp about 22 cm apart along the approach.
export const eightOffset=(x:number)=>-pierEight.skew*(x+54.33)
const eightLevel=(x:number,z:number)=>slope(bridgeLevel,pierEight.level,
  (z-eightOffset(x)-pierEight.start)/(pierEight.crest-pierEight.start))

export function pierEightLine():P[]{
  return [[-54.12,27.35],[-54.33,pierEight.crest],[-54.34,pierEight.start],
    [-54.34,7.21],[-49.94,7.21]].map(([x,z])=>({...bridgePoint(x,z),y:eightLevel(x,z)}))
}

export function pierEightRails(emit:(x:number,z:number,y:number,u:number,v:number,h:number)=>void){
  const {left,right,start,crest,end,level}=pierEight
  // Tie into the existing stair guard and the glazed hall's parapet.
  emit(-56.26,8.34,bridgeLevel,left,start+eightOffset(left),bridgeLevel)
  emit(-42.79,8.15,bridgeLevel,right,start+eightOffset(right),bridgeLevel)
  for(const x of [left,right]){
    const dz=eightOffset(x)
    emit(x,start+dz,bridgeLevel,x,crest+dz,level)
    emit(x,crest+dz,level,x,end,level)
  }
  emit(left,end,level,right,end,level)
}

// E834731 N816382. The inner guards follow the dark tile borders.
// Keep both returns open across the full plate. The four ceiling posts
// sit between the light bays. Neither run comes down to the quay.
export function pierEightDividers(
  edge:(u:number,v:number,w:number)=>void,post:(u:number,v:number)=>void,
){
  const {left,right,crest,end}=pierEight
  const centre=(crest+.04+end+.11)/2
  for(const side of [-1,1]){
    const u=(left+right)/2+side*3.294
    edge(u,11.42,25.63)
    for(const v of [centre-4.30,centre+4.30])post(u,v)
  }
}

export const movingStair=(x:number)=>x< -57.59?slope(4.88,7.48,(x+62.08)/4.49):slope(7.48,bridgeLevel,(x+57.59)/5.96)
export const lowerStair=(x:number)=>slope(5.15,7.13,(-56.49-x)/3.82)
export const middleStair=(z:number)=>slope(7.13,9.04,(z-.9)/3.86)
export const upperStair=(x:number)=>slope(9.04,bridgeLevel,(x+59.67)/3.41)

// A map pin inside either approach lane sits on the same sloped plate
// as a walker entering from the pavement in front of the escalators.
export function bridgeApronFloor(atlas:Atlas,X:number,Z:number){
  if(!bridgeArea(X,Z))return
  const {x,z}=bridgeLocal(X,Z)
  if(x>=-66.24&&x< -63.84&&z> -7.57&&z< -4.12)
    return slope(atlas.ground(X,Z),4.88,(x+66.24)/2.4)
}

// The floor and shoulder rails share one frame. Keep the street available
// under the upper flights, but never switch levels through the slab.
export function pierBridgeFloor(atlas:Atlas,X:number,Z:number,previous:number):number|null|undefined{
  if(!bridgeArea(X,Z)||previous>11.54)return
  const {x,z}=bridgeLocal(X,Z)
  if(previous>10.36&&onEight(x,z))return eightLevel(x,z)
  if(Math.abs(z)>9.35||Math.abs(x)>66.5)return
  const east=x<0,u=-Math.abs(x),v=east?z:-z
  if(previous>10.36){
    if(x>=-49.78&&x<=46.55&&z> -7.83&&z<7.87){
      // The glazed halls take up the centre, leaving both outer aisles
      // and a transverse passage between them.
      if(Math.abs(x)>2.86&&Math.abs(x)<42.41&&Math.abs(z)<4.24)return null
      return bridgeLevel
    }
    if(east&&x< -49.78&&x>=-56.19&&z> .54&&z<7.87)return bridgeLevel
    if(east&&x< -49.78&&x> -62.87&&z> -2.49&&z< -.19)return bridgeLevel
    if(east&&x>=-55.53&&x< -49.78&&z>=-.19&&z<=.54)return bridgeLevel
    if(!east&&x>55.94&&x<62.88&&z>.64&&z<7.78)return bridgeLevel
  }
  if(u> -41||!east&&x<55.9)return
  const ground=atlas.ground(X,Z)
  if(east&&u>=-66.24&&u< -49.78&&v> -7.57&&v< -4.12){
    const y=bridgeApronFloor(atlas,X,Z)??movingStair(u)
    if(Math.abs(previous-y)<.26||u< -63.84&&Math.abs(previous-ground)<.23)return y
    if(y<ground+2.95)return null
  }
  if(!east&&u>=-56.83&&v>=-4.32&&v< -2.65&&previous<5.6)
    return slope(ground,lowerStair(u),(v+4.32)/1.67)
  if(u>=-62.85&&u<=-53.8&&v>=-2.83&&v<=8.46){
    let y:number|undefined
    if(v>=-.34&&u< -60.27)y=middleStair(v)
    if(v< -.34&&u<=-56.49)y=lowerStair(u)
    if(v>=6.04&&u>=-60.27&&u<=-56.17)y=upperStair(u)
    if(east&&u> -56.49&&v< -.34)y=slope(ground,5.15,(-53.8-u)/2.69)
    if(!east&&u> -56.49&&v< -.34)y=5.15
    if(y!==undefined){
      if(Math.abs(previous-y)<.26)return y
      if(y<ground+2.55)return null
    }
  }
  // Ignore just the old building silhouette at the open colonnades.
  if(previous<ground+.28)return ground
}

// A clipped diagonal against an oblique rail should slide in the direction
// of the flight. World X/Z alone can both be blocked against the same rail.
export function bridgeSlide(x:number,z:number,dx:number,dz:number){
  if(!bridgeOutline(x,z))return
  const u=dx*c+dz*s,v=dz*c-dx*s
  return [[u*c,u*s],[-v*s,v*c]].filter(([a,b])=>a*a+b*b>1e-10)
}

// Rendering and collision use identical sloping handrail segments, even
// before the detailed bridge is resident. The inner western rail ends
// early so the street entrance can turn onto the first flight.
export const escalatorRails=[-7.45,-6.36,-5.37,-4.25] as const
export const escalatorEnds=[-63.91,-62.08,-57.59,-51.63,-49.84] as const
export function stairRails(emit:(x:number,z:number,y:number,a:number,b:number,h:number)=>void){
  for(const q of [-1,1]){
    const rail=(x:number,z:number,y:number,a:number,b:number,h:number)=>emit(q*x,q*z,y,q*a,q*b,h)
    rail(-62.78,-2.76,7.13,-60.32,-2.76,7.13)
    for(const z of [-2.76,-.29]){
      const end=q<0&&z< -2?-57.12:-56.49
      rail(-60.32,z,7.13,end,z,lowerStair(end))
    }
    for(const x of [-62.78,-60.29]){
      rail(x,x< -62?-2.76:-.32,7.13,x,.9,7.13)
      rail(x,.9,7.13,x,4.76,9.04)
      rail(x,4.76,9.04,x,x< -62?8.34:6.05,9.04)
    }
    for(const z of [6.05,8.34]){
      rail(z>8?-62.78:-60.29,z,9.04,-59.67,z,9.04)
      rail(-59.67,z,9.04,-56.26,z,bridgeLevel)
    }
  }
}

export function bridgeBarriers(m:Barriers){
  const line=(x:number,z:number,h:number,u:number,v:number,k:number,w=.056,bottom=-.72,top=1.05)=>{
    const a=bridgePoint(x,z),b=bridgePoint(u,v)
    m.span(a.x,a.z,h,b.x,b.z,k,w,bottom,top)
  }
  for(const z of escalatorRails)for(let i=1;i<escalatorEnds.length;i++){
    const a=escalatorEnds[i-1],b=escalatorEnds[i]
    line(a,z,movingStair(a),b,z,movingStair(b),.056,i===2||i===3?-1.24:-.72)
  }
  // The two rails in the middle enclose a solid divider. Keep the
  // forecourt open in front of its end so either lane can be reached.
  for(let i=1;i<escalatorEnds.length;i++){
    const a=escalatorEnds[i-1],b=escalatorEnds[i]
    line(a,-5.865,movingStair(a),b,-5.865,movingStair(b),.49,-.49)
  }
  // Ground-level piers in the middle bays and four additional columns
  // on the deck approaches are independent of the old building outlines.
  const post=(x:number,z:number,w:number,d:number,h:number)=>{
    const p=bridgePoint(x,z)
    m.box(p.x,p.z,bridgeYaw,w,d,2,h)
  }
  for(const x of [-34.72,-28.06,-20.81])for(const q of [-1,1]){
    post(q*x,q*8.96,1.06,1.09,14.46)
    post(q*x,q*-8.44,1.04,1.04,14.46)
  }
  for(const [x,z] of [[-56.17,10.15],[-41.52,10.05],[41.96,11.67],[56.02,11.4]])
    post(x,z,.59,.77,10.48)
  // Pier 7's low concrete coping sits 45 cm above the public paving
  // on either side of the opening. Stop at the lip before the wall.
  const f=terminalFrame(-1)
  for(const [left,right] of [[1.46,9.83],[17.9,29.07]]){
    const p=f.world((left+right)/2,0,50.57)
    m.box(p.x,p.z,f.yaw,right-left,.68,3.7,4.5)
  }
  // Guard the open gallery for guides as well as manual strides.
  // The return slopes run from the straight rail to the landing.
  const guard=(x:number,z:number,u:number,v:number)=>{
    const a=f.world(x,sevenGalleryLevel(x),z),b=f.world(u,sevenGalleryLevel(u),v)
    m.span(a.x,a.z,a.y,b.x,b.z,b.y,.042,-.08,1.1)
  }
  const {left,right,stop,start}=sevenGallery
  guard(left,stop,left,openingFar)
  guard(right,stop,right,openingNear)
  guard(left,stop,right,stop)
  guard(left,openingFar,right,openingFar)
  for(const z of [openingNear,openingFar]){
    guard(right,z,start,z)
    guard(start,z,sevenTip,z)
  }
  stairRails(line)
  pierEightRails(line)
  const {level}=pierEight
  pierEightDividers(
    (u,v,w)=>line(u,v,level,u,w,level,.064,0,1.08),
    (u,v)=>line(u,v,level,u,v,level,.155,0,2.55),
  )
  for(const z of [-2.76,-.29])line(-56.49,z,5.15,-53.92,z,4.65,.045,-.67,.18)
  for(const z of [-7.57,-4.12])line(-66.05,z,4.42,-63.84,z,4.88,.045,-.56,.18)
  for(const q of [-1,1]){
    // Piers, the lift and the two corners of the return stair.
    for(const [x,z,r] of [[-63.2,-8.48,.55],[-63.2,.11,.55],[-63.2,8.92,.55],[-56.14,.1,.37],
      [-56.13,-8.46,.53],[-55.87,8.95,.54],[-42.04,.12,.53],[-42.05,8.94,.54],[-42.03,-8.45,.54],
      ...q>0?[[-63.23,-2.82,.38],[-49.16,.11,.54],[-49.17,8.95,.54],[-49.16,-8.46,.54]]:[]]){
      line(q*x,q*z,0,q*x,q*z,0,r,2,15)
    }
    for(const x of [-59.04,-56.27])line(q*x,q*1.22,0,q*x,q*4.49,0,.04,2,15)
    for(const z of [1.22,4.49])line(q*-59.04,q*z,0,q*-56.27,q*z,0,.04,2,15)
  }
}
