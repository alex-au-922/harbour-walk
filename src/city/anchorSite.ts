import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// ARTA's public ground plan and section, 12 Aug 2025, aligned to the
// two surveyed ridge ends (785.9,-873.6) and (779.4,-899.6).
// https://www.hkmaritimemuseum.org/_files/ugd/d6d758_20ee8a3b234a4e3e99805af96d7b6a74.pdf
// +u points along the passage towards Pier 10. -v faces the harbour.
export const plaza={x:782.2,z:-888.34,yaw:Math.PI/2+Math.atan(.25)}
const c=Math.cos(plaza.yaw),s=Math.sin(plaza.yaw)
export function plazaAt(u:number,v:number){
  return {x:plaza.x+c*u+s*v,z:plaza.z-s*u+c*v}
}
export const anchorProxyIds=[6231,6253] as const
// The wall file has no feature IDs. These disjoint boxes isolate just
// the 43 edges of 6231 and 14 edges of its adjoining service cabinet.
export function oldPlazaWall(x:number,z:number,a:number,b:number){
  if(x<776.2||x>791.5||z< -899.6||z> -870.3)return false
  if(x<=788.2&&z<=-873.6)return a>=776.2&&a<=788.2&&b>=-899.6&&b<=-873.6
  return x>=789.1&&z>=-879.2&&a>=789.1&&a<=791.5&&b>=-879.2&&b<=-870.3
}

export const passage=7.89,ramp=5.4
export const deckRise=(u:number)=>Math.min(.18,Math.max(0,(passage+ramp-Math.abs(u))/30))
export function lane(u:number){
  const t=Math.abs(u)/passage,end=u<0?1.4425:1.5
  return t<=1?2.065-(2.065-end)*t*t:end+(u<0?.38:.90)*(t-1)*passage/ramp
}
export function anchorFloor(x:number,z:number,ground:number){
  if(x<775||x>789||z< -903||z> -874)return
  const a=x-plaza.x,b=z-plaza.z,u=c*a-s*b,v=s*a+c*b
  if(Math.abs(u)>passage+ramp||Math.abs(v)>lane(u)+.015)return
  return ground+deckRise(u)+.014
}

// Stations along one flank of the stepped plinth. The stone lips taper
// into the two approach ramps. Rendering and clearance use the same ends.
export const stations=64
export const station=(i:number)=>-passage-ramp+2*(passage+ramp)*i/stations
export function apron(u:number,side:number){
  const t=u/(passage+ramp),width=side<0?6.28:5.69
  return lane(u)+Math.max(0,width-(side<0?3.51:3.22)*t*t-lane(u))*Math.min(1,(1-Math.abs(t))*12)
}
export const cabinet={u:-14.74,v:4.55,yaw:-.155,width:8.58,depth:2.04}
export const displays=[
  {u:-28.75,v:-1.77,yaw:-1.34},{u:-5.73,v:-11.75,yaw:-.72},{u:10.66,v:-7.33,yaw:.02}
]
export const monument={u:2.97,v:-13.85,yaw:.15}
// The anchor and its chain are oblique to the pavilion. The centre of
// the wave seat is shifted slightly towards the toe of the longer step.
export function anchorAt(u:number,v:number){
  const {yaw}=monument
  return {u:monument.u+Math.cos(yaw)*u+Math.sin(yaw)*v,
    v:monument.v-Math.sin(yaw)*u+Math.cos(yaw)*v}
}
export function seatAt(t:number,level:number){
  const a=(6.64-level*.95)*Math.cos(t),b=Math.sin(t)
  return anchorAt(a-.4+level*.155,(b<0?2.48-.355*level:2.65-.43*level)*b+(b<0?0:1.95*b*(1-b)))
}

export function anchorBarriers(atlas:Atlas,m:Barriers){
  function box(u:number,v:number,w:number,d:number,low:number,high:number,yaw=0){
    const {x,z}=plazaAt(u,v),h=atlas.ground(x,z)
    m.box(x,z,plaza.yaw+yaw,w,d,h+low,h+high)
  }
  for(let i=0;i<stations;i++){
    const a=station(i),b=station(i+1),u=(a+b)/2
    for(const side of [-1,1]){
      const edge=lane(u),lip=apron(u,side)
      if(lip>edge)box(u,side*(edge+lip)/2,b-a,lip-edge,-.15,.73)
      if(Math.abs(u)<10){
        // The hull leans over its plinth. A lens outside the pavilion
        // must meet the aluminium ribs before it sees the inner wall.
        const hull=Math.min(lip,4.67-1.05*(u/9)**2)
        box(u,side*(edge+hull)/2,b-a,hull-edge,.64,3.13)
        box(u,side*(edge+.48),b-a,1.78,2.19,3.45)
      }
    }
  }
  // Keep the camera under the flared, sloping entrance lintels.
  for(const side of [-1,1]){
    box(side*9.02,0,2.35,5.6,side<0?2.48:2.60,4.7)
    box(0,side*2.12,15.78,2.97,2.7,4.78)
  }
  box(0,0,15.78,2.55,3.83,5.85)
  for(const {u,v,yaw} of displays)box(u,v,.794,.5,-.12,1.65,yaw)
  // The signboard projects 12 cm beyond the cabinet on the public side.
  const b=cabinet
  box(b.u,b.v,b.width,b.depth+.26,-.17,3.03,b.yaw)
  const point=(u:number,v:number)=>{
    const q=anchorAt(u,v)
    return plazaAt(q.u,q.v)
  }
  const chainA=point(-4.59,3.08),chainB=point(.18,3.08)
  m.span(chainA.x,chainA.z,0,chainB.x,chainB.z,0,.271,4.42,5.22)
  for(let i=0;i<36;i++){
    const t=(i+.5)/36*Math.PI,a=seatAt(t,0),b=seatAt(-t,0)
    box((a.u+b.u)/2,(a.v+b.v)/2,6.64*Math.sin(t)*Math.PI/36,
      Math.hypot(a.u-b.u,a.v-b.v),-.2,.73,monument.yaw)
  }
  // Only the actual hardware reaches camera height above the seat.
  box(monument.u,monument.v,4.45,1.13,.54,5.96,monument.yaw)
  for(const [u,v] of [[0,1.45],[0,2.76]]){
    const p=anchorAt(u,v)
    box(p.u,p.v,.66,1.62,.46,7.62,monument.yaw)
  }
}
