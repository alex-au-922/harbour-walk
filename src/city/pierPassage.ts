import type { P, Walls } from './atlas.ts'

// Local metres along the scanned frontage (+u) and out towards the bus
// concourse (+v). The lower-deck sign on the survey is directly over 0,0.
const c=.61,s=Math.sqrt(1-c*c)
export const pierYaw=-Math.acos(c)
export const pierLevel=3.72,pierCeiling=6.63,pierUpper=8.32
export const pierApron=9.9
export const pierLocal=(x:number,z:number)=>({u:c*(x-121.8)+s*(z-58.3),v:-s*(x-121.8)+c*(z-58.3)})
export const pierWorld=(u:number,v:number):P=>({x:121.8+c*u-s*v,y:pierLevel,z:58.3+s*u+c*v})
export const gangway=(v:number)=>.78+.2725*v
export const pierGate=pierWorld(gangway(-39),-39)
export const pierEnd=-43.5
export const pierWidth=2.60
// The right-hand upper landing joins the Central departure gallery.
// The Wan Chai flight meets the surveyed 354849 turn at 5.545 m.
export const pierFlights=[
  [-32.118,-5.164,-13.643,-6.212,6.37],
  [-47.367,-4.535,-67.536,-3.909,5.545]
].map(([u,v,x,z,landing])=>{
  const length=Math.hypot(x-u,z-v)
  return {u,v,x,z,length,landing,du:(x-u)/length,dv:(z-v)/length}
})
export function pierStairBlocked(x:number,y:number,z:number){
  if(x<78||x>125||z< -3||z>51||y<3.4||y>8.85)return false
  const {u,v}=pierLocal(x,z)
  for(const f of pierFlights){
    const along=(u-f.u)*f.du+(v-f.v)*f.dv
    if(along<0||along>f.length+f.landing+1)continue
    const side=Math.abs((u-f.u)*f.dv-(v-f.v)*f.du)
    if(side>2.2||Math.abs(y-(pierLevel+(pierUpper-pierLevel)*Math.min(1,along/f.length)))>1)continue
    return side>(along<f.length?.765:.89)
  }
  return false
}
// Ground-floor frontage in walking order. Each third value identifies the
// source texture from this corner to the next. The old footprint misses the
// folded shop walls by up to two metres.
export const pierFront=[
  [55.48,3.22,15],[57.06,4.33,9],[64.92,-5.29,1],[77.64,4.89,15],
  [80.72,7.35,12],[79.7,11.98,0],[83.86,17.33,2],[88.01,22.67,9],
  [89.60,24.73,11],[94.50,24.89,7],[98.60,30.13,12],[97.84,34.77,0],
  [103.90,42.12,3],[108.74,47.98,4],[114.25,48.38,1],[123.59,60.70,8],
  [128.49,67.11,-1]
]
// Bay 2 on the taxi side. The third shutter faces the 354844 access
// aisle. Keep the other four bays and the columns flanking it solid.
export const wanChaiDoor=[8.684,12.854]
const hall=(u:number,v:number)=>u>=-5.6&&u<=3.05&&v>=-8.8&&v<=0
const bridge=(u:number,v:number)=>v<=-8.8&&v>=pierEnd&&Math.abs(u-gangway(v))<=pierWidth
const ticketOffice=(u:number,v:number)=>u>=-41.68&&u<=-36.47&&v>=-6.65&&v<=1.23
const stairFoot=(u:number,v:number)=>u>=-36.47&&u<=-32.08&&v>=-6.65&&v<=-3.75||
  u>=-47.4&&u<=-41.68&&v>=-6.65&&v<=-3.06
const angle=Math.atan2(7.35,6.06),a=Math.cos(angle),b=Math.sin(angle)
const shop=(u:number,v:number)=>({x:97.84+a*u-b*v,z:34.77+b*u+a*v})
export function pierLobby(x:number,z:number){
  const {u,v}=pierLocal(x,z)
  return hall(u,v)||bridge(u,v)||ticketOffice(u,v)||stairFoot(u,v)
}
export function pierBoarding(x:number,z:number,y=pierLevel){
  const {u,v}=pierLocal(x,z)
  if(y>7.95&&y<8.75)return pierFlights.some(f=>{
    const d=(u-f.x)*f.du+(v-f.z)*f.dv
    return d>=0&&d<=f.landing&&Math.abs((u-f.x)*f.dv-(v-f.z)*f.du)<1.14
  })
  return v<=-6&&(hall(u,v)||bridge(u,v))
}
export function pierLanding(a:P,b:P){
  return a.y<4&&b.y<4&&a.x>=84&&a.x<157&&a.z>=14&&a.z<74&&
    (pierLobby(a.x,a.z)||pierLobby(b.x,b.z))
}
export function pierArcade(x:number,z:number){
  const {u,v}=pierLocal(x,z)
  if(u>=-62&&u<=11.4&&v>=-.1&&v<=14.05)return true
  if(x<35||x>80||z< -6||v<.4)return false
  return z<(x<40?17.5:40.6-Math.sqrt(27.5**2-(x-55.4)**2))
}

// The terrain is as much as 60 cm below the surveyed threshold. A broad
// approach apron meets both sides of the doorway without a vertical step.
export function apronHeight(u:number,v:number,ground:number){
  const weight=Math.max(0,Math.min(1,(pierApron-v)/5.35,(10.4-Math.abs(u))/3))
  return ground+Math.max(0,pierLevel-ground)*weight
}
export function pierFloor(x:number,z:number,ground:number){
  if(x<81||x>157||z<14||z>75)return
  const {u,v}=pierLocal(x,z)
  if(hall(u,v)||bridge(u,v))return pierLevel
  if(v>=0&&v<=pierApron&&Math.abs(u)<10.4)return apronHeight(u,v,ground)
  if(ticketOffice(u,v)||stairFoot(u,v))return pierLevel
  if(v>=1.23&&v<=2.8&&u>=-41.68&&u<=-36.47)return ground+(pierLevel-ground)*(2.8-v)/1.57
  if(x>=101&&x<104&&z>=38&&z<=41){
    const r=a*(x-97.84)+b*(z-34.77),d=-b*(x-97.84)+a*(z-34.77)
    if(r>=5.88&&r<=7.46&&d>=-1.24&&d<=0)return 3.96
  }
}

// The network gives 3.32 m at both stair feet (354854/5). The visible
// terrain reaches 3.66 m inside the entrance and the modelled doorway
// starts at 3.70 m. Keep the lobby and the two feet on one finished floor.
export function pierPath(p:P){
  // Restore the upper landings and galleries (354848/9) after packing to dm.
  if(p.y===8.3&&p.x>80&&p.x<152&&p.z>=-28&&p.z<50)p.y=pierUpper
  if(p.x<85||p.x>157||p.z<14||p.z>62||p.y>4)return p
  const {u,v}=pierLocal(p.x,p.z)
  if(v< -43&&v> -46&&Math.abs(u-gangway(v))<1.5)return pierWorld(gangway(-42.6),-42.6)
  if(hall(u,v)||ticketOffice(u,v)||u>=-47.5&&u<=-32&&v>=-5.5&&v<=-4.3)p.y=pierLevel
  return p
}

// The footprint file uses a single building outline across several real
// entrances. Replace only that run, leaving both flanks of the pier intact.
function frontage(x:number,z:number){
  if(x>=53.79&&x<80.5&&z>=-5.71&&z<=11.91){
    return x===62&&z===-5.7||x<54&&z===4.5||z===-.6&&x<58||
      z===1.4&&x>71||x>=80&&z>=8.4
  }
  if(x<80.5||x>129.2||z<12.9||z>66.5)return false
  const {u,v}=pierLocal(x,z)
  return v>=-1&&v<=5.4
}
export const pierFacadeWall=(x:number,z:number,a:number,b:number)=>frontage(x,z)&&frontage(a,b)
export const pierPosts=[
  [-32,13.06],[-56.59,13.67],[-40.17,7.81],[-27.56,7.28],[-50.76,9.55],
  [-58.87,12.27],[-46.42,7.75],[-53.06,13.08],[-56.53,8.23],[-21.27,6.96],
  [-46.34,12.82],[-8.21,12.39],[-3.77,6.61],[-40.04,12.92],[3.81,12.13],
  [8.25,6.36],[-22.75,12.67],[-12.43,6.91],[-16.88,12.68],[-61.87,13.31]
]
// The central doorway has a ticket booth on the left and a splayed
// counter on the right. Reuse their actual wall runs to exclude private
// space behind the shutters even when a ground pin starts inside it.
const booth=[[-3.05,0],[-3.05,-3.6],[-5.6,-3.6],[-5.6,-8.8]]
const counter=[[3.05,-8.8],[3.05,-4.3],[2.1,-4.3],[2.1,-2.2],[3.05,-1.25],[3.05,0]]
export function behindPierCounter(x:number,y:number,z:number){
  if(y>pierCeiling||x<110||x>139||z<42||z>69)return false
  const {u,v}=pierLocal(x,z)
  if(v>=0||v< -8.8||u< -12.45||u>11.08)return false
  const run=u<0?booth:counter
  for(let i=1;i<run.length;i++){
    const [a,b]=run[i-1],[c,d]=run[i]
    if((b>v)!==(d>v))return Math.abs(u)>Math.abs(a+(c-a)*(v-b)/(d-b))
  }
  return false
}
export function pierWalls(w:Walls){
  const run=(...points:{x:number,z:number}[])=>{
    for(let i=1;i<points.length;i++)w.add(points[i-1].x,points[i-1].z,points[i].x,points[i].z)
  }
  const p=pierWorld
  const front=pierFront.slice(0,10).map(([x,z])=>({x,z}))
  const a=front[2],dx=front[3].x-a.x,dz=front[3].z-a.z
  const [left,right]=wanChaiDoor.map(d=>({x:a.x+dx*d/Math.hypot(dx,dz),z:a.z+dz*d/Math.hypot(dx,dz)}))
  run({x:53.8,z:4.5},...front.slice(0,3),left)
  run(right,...front.slice(3),p(-40.25,1.23))
  run(p(-41.68,1.23),p(-41.68,-3.06),p(-47.4,-3.06))
  run(p(-47.4,-6.65),p(-32.08,-6.65))
  run(p(-32.08,-3.75),p(-36.47,-3.75),p(-36.47,1.23),p(-37.25,1.23))
  run(p(-36.47,1.23),shop(0,0),shop(5.88,0),shop(5.88,-1.24),
    shop(7.46,-1.24),shop(7.46,0),shop(9.53,0),p(-16.14,4.05),
    p(-12.45,0),p(-3.05,0))
  run(p(3.05,0),p(11.08,0),{x:129.1,z:66.4})
  const edge=(v:number,side:number)=>p(gangway(v)+pierWidth*side,v)
  run(...booth.map(([u,v])=>p(u,v)),edge(-8.8,-1),edge(pierEnd,-1))
  run(edge(pierEnd,1),edge(-8.8,1),...counter.map(([u,v])=>p(u,v)))
  for(const [u,v] of pierPosts){
    const {x,z}=p(u,v)
    w.add(x-.2,z,x+.2,z)
    w.add(x,z-.2,x,z+.2)
  }
}
