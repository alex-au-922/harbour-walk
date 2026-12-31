import type { Edge,P } from './atlas.ts'
import { bay } from './coverage.ts'

// The two public ends of the switchback meet the raised gallery and
// ground walk respectively. B356701722402063A0 places the eastern flight
// above the western one and their shared, level return at 5.705 m.
export const centreReturn:[number,number,number][]=[
  [-133.6,7.3,50.3],[-133.2,5.7,56.4],[-135.4,5.7,56.6],[-135.9,4.4,50.4]
]
const forecourt=(p:P)=>Math.hypot(p.x+50.8,p.z-11.7)<.01
export function fitCentreWalk(line:P[],kind:number){
  // Both plaza links have a common paved end at 4.316 m. Round to
  // the survey's decimetres. routeFloor then uses the terrain triangle.
  if(kind===1)for(const p of [line[0],line.at(-1)!]){
    if(p&&forecourt(p)&&(p.y===4.1||p.y===4.4))p.y=4.3
  }
  if(kind!==12||line.length!==centreReturn.length||!line.every((p,i)=>
    Math.hypot(p.x-centreReturn[i][0],p.z-centreReturn[i][2])<.01))return
  for(let i=0;i<line.length;i++)line[i].y=centreReturn[i][1]
}

// The packed stair had isolated nodes at both ends. Join only the two
// verified public thresholds, after the height fix and before adjacency
// is built. Identical plan positions alone do not connect storeys.
export function joinCentreWalk(edges:Edge[]){
  const open=(e:Edge)=>!e.closed&&e.kind===1&&e.name==='香港文化中心'
  const same=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.01
  const plaza=edges.find(e=>open(e)&&forecourt(e.line[0])&&e.line[0].y===4.3)
  const path=plaza&&edges.find(e=>open(e)&&same(e.line.at(-1)!,plaza.line[0]))
  if(plaza&&path)path.b=plaza.a

  const stair=edges.find(e=>westFlight(e)==='turn')
  if(!stair)return
  const high=edges.find(e=>!e.closed&&e.kind===1&&e.name==='香港文化中心平台'&&same(e.line.at(-1)!,stair.line[0]))
  const low=edges.find(e=>open(e)&&same(e.line[0],stair.line.at(-1)!))
  if(high&&low){stair.a=high.b;stair.b=low.a}
}

// Local stair geometry, separate from the surveyed routing polyline.
export function westFlight(e:Edge){
  if(!bay||e.kind!==12)return
  const a=e.line[0]
  if(a.x< -200||a.x>=-80)return
  if(e.name==='香港文化中心樓梯'){
    if(e.line.length===4&&Math.hypot(a.x+133.6,a.z-50.3)<.05)return 'turn'
    if(e.line.length===2&&a.x< -140)return 'straight'
  }
  if(e.name==='香港文化中心平台樓梯'){
    if(Math.hypot(a.x+160.8,a.z-23.2)<.05)return 'west'
    if(Math.hypot(a.x+161.8,a.z-64.7)<.05)return 'straight'
  }
  if(Math.hypot(a.x+122.8,a.z+50.9)<.05)return 'straight'
}

// The turn spans the ends of the two parallel flights. Confine its
// width to the outside of the bend so it cannot cover either flight.
export function returnRun(e:Edge,a:P,b:P){
  if(westFlight(e)!=='turn')return
  const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
  const shift=(p:P,t:number,u=0)=>({x:p.x+(dx*t+dz*u)/l,y:p.y,z:p.z+(dz*t-dx*u)/l})
  if(a===e.line[0])return {a,b:shift(b,-.2),w:2.3}
  if(a===e.line[2])return {a:shift(a,.2),b,w:2.3}
  // Carry the rear guard to the two surveyed masonry returns.
  return {a:shift(a,-.28,.46),b:shift(b,.28,.46),w:1.48}
}

export function westCut(a:P,b:P){
  return bay&&Math.hypot(b.x+160.8,b.z-23.2)<.05&&a.x>b.x&&a.y===7.3?1.18:0
}
