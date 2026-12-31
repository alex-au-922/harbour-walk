import type {Edge,P} from './atlas.ts'
import type {Barriers} from './barriers.ts'
import type {V} from '../model.ts'

// Public stair around the south-west of the Time Ball Tower. The packed
// walkway graph puts a 5.3 m fall into just 3.44 m of run. On the survey
// shell B355381731702063A0, the two arms meet a flat return at 12.79 m
// (12.85 after the west gallery datum adjustment). Retain the public
// endpoints and use the surveyed breakpoints to distribute the descent.
export const towerSteps:V[]=[
  [-11.8,14.9,129.2],[-9.8,12.85,126.4],[-9,12.85,125.4],[-7.3,12.85,127],
  [-6,11.5,128.4],[-5.2,10.25,130],[-4.3,8.3,132.6]
]
const at=(p:P,[x,,z]:V)=>Math.abs(p.x-x)<.01&&Math.abs(p.z-z)<.01
export function fitTowerSteps(line:P[]){
  const a=line[0]
  if(a.x< -12||a.x> -7||a.z<126||a.z>130||a.y<9)return
  const [top,elbow,,turn]=towerSteps
  const tail=line.at(-1)!
  if(at(a,top)&&at(tail,elbow)||at(a,turn)&&(at(tail,elbow)||at(tail,towerSteps[6]))){
    for(const p of line){
      const site=towerSteps.find(s=>at(p,s))
      if(site)p.y=site[1]
    }
  }
}
// The path below the round tree planter is a flush piazza. The sloping
// terrain is the walking surface even at the outside of the bend.
export function piazzaFoot(e:Edge){
  const p=e.line[0]
  return e.kind===12&&Math.abs(p.x+33)<.01&&p.z===151&&p.y<4
}

// Join the rails at shared returns. At the outside of the sharp bend
// bevel the corner rather than continuing past the edge of the stone.
const normals=towerSteps.slice(1).map(([x,,z],i)=>{
  const dx=x-towerSteps[i][0],dz=z-towerSteps[i][2],h=Math.hypot(dx,dz)
  return [dz/h,-dx/h]
})
// On the lower flight two shallow bends meet inside a tread. The
// perpendicular bisector is the common edge in both local stair frames.
// Its signed slope along a flight is tan(half the change in heading).
const mitres=normals.map(([a,b],i)=>{
  if(i<4)return 0
  const [c,d]=normals[i-1]
  return (a*d-b*c)/(1+a*c+b*d)
})
// Keep the map pin beside the upper doorway on the tread, clear of
// the guard. Its outer cheek is 35 cm farther from the survey line.
export function towerSection(e:Edge,a:P,b:P){
  if(e.kind!==12||a.x< -12||a.x> -4||a.z<126||a.z>131)return
  const i=towerSteps.findIndex(s=>at(a,s))
  if(i<0||i===1||i===2||i>=6||!at(b,towerSteps[i+1]))return
  const dx=b.x-a.x,dz=b.z-a.z,t=i===0?.175/Math.hypot(dx,dz):0
  return {x:t*dz,z:-t*dx,width:i===0?2.65:2.3,
    start:mitres[i],end:-(mitres[i+1]??0)}
}
function sideRail(width:number){
  const line:V[]=[]
  towerSteps.forEach(([x,y,z],i)=>{
    const side=width>0?(i<2?1.39:i===2?1.24:width):width
    const [a,b]=normals[Math.max(i-1,0)],[c,d]=normals[Math.min(i,normals.length-1)]
    if(i===2&&side>0)line.push([x+a*side,y,z+b*side],[x+c*side,y,z+d*side])
    else{
      const t=side/(1+a*c+b*d)
      line.push([x+(a+c)*t,y,z+(b+d)*t])
    }
  })
  return line
}
export const towerRails=[sideRail(-1.04),sideRail(1.04)]
export function towerStepBarriers(m:Barriers){
  for(const side of towerRails)for(let i=1;i<side.length;i++){
    const [x,y,z]=side[i-1],[u,h,v]=side[i]
    m.span(x,z,y,u,v,h,.06,-.14,1.08)
  }
}
