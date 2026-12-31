// The top slab, its guardrails and the walkable footprint share these edges.
// Coordinates are on the pedestrian network's local X/Z grid (metres).
type XY = [number, number]
type Side = {p:XY,rail:'front'|'rear'|null}
const rear=(p:XY):Side=>({p,rail:'rear'})
const front=(p:XY):Side=>({p,rail:'front'})
const open=(p:XY):Side=>({p,rail:null})
export const upper=8.8
export const pierEdge=(x:number)=>-68.44-x*.0817
// Four flights meet at a 6.5 m landing. Three exit to the top, the fourth
// descends towards the clock tower. All four need an opening in the floor.
export const junction=(u:number,v:number):XY=>[-2.2+.81*u-.58643*v,-51.9+.58643*u+.81*v]
export const localJunction=(x:number,z:number):XY=>[(x+2.2)*.81+(z+51.9)*.58643,-(x+2.2)*.58643+(z+51.9)*.81]
const arm=1.21
const j=junction
const rim:Side[]=[
 front([-1.37,-68.33]),rear([-123.51,-58.35]),
 open([-123.02,-52.56]),rear([-122.75,-49.26]),rear([-122.71,-48.8]),
 rear([-87.27,-51.71]),rear([-41.63,-54.82]),rear([-32.79,-53.66]),rear([-26.92,-52.42]),
 rear([-21.11,-50.44]),rear([-12.46,-46.31]),
 rear(j(-arm,10.49)),rear(j(-arm,2.21)),rear(j(-2.24,2.21)),rear(j(-2.24,arm)),
 open(j(-5.02,arm)),rear(j(-5.02,-arm)),rear(j(-2.24,-arm)),rear(j(-2.24,-2.21)),
 rear(j(-arm,-2.21)),open(j(-arm,-5.02)),rear(j(arm,-5.02)),rear(j(arm,-2.21)),
 rear(j(2.24,-2.21)),rear(j(2.24,-arm)),open(j(4.90,-arm)),rear(j(4.90,arm)),
 rear(j(2.24,arm)),rear(j(2.24,2.21)),rear(j(arm,2.21)),rear(j(arm,10.49)),
 rear([-4.4,-40.59]),rear([1.97,-34.13]),rear([7.22,-28.1]),rear([11.63,-20.58]),
 rear([15.78,-12.31]),open([17.43,-6.74]),rear([21.25,-7.86]),
 front([26.13,-9.8]),front([12.02,-59.82]),front([8.41,-64.31]),front([5.03,-66.42]),
]
// The other stair doubles back below the promenade. Keep a strip of deck
// behind the landing so the sea-facing path and its rail remain continuous.
export const switchback=(u:number,v:number):XY=>[-67+.9968*u-.07975*v,-57.2-.07975*u-.9968*v]
const s=switchback
const well:Side[]=[open(s(-1.15,.01)),rear(s(1.10,.01)),rear(s(3.35,.01)),rear(s(3.35,4.86)),rear(s(-1.15,4.86))]
export const terrace=rim.map(r=>r.p)
export const aperture=well.map(r=>r.p)
export const deckRails=[rim,well].flatMap(edges=>edges.flatMap(({p,rail},i)=>
  rail?[{a:p,b:edges[(i+1)%edges.length].p,style:rail}]:[]))
function inside(loop:XY[],x:number,z:number){
  let hit=false
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const [a,b]=loop[i],[c,d]=loop[j]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
  }
  return hit
}
export const overQuay=(x:number,z:number)=>x>=-124&&x<=27&&z>=-69&&z<=-6.6
export const inTerrace=(x:number,z:number)=>overQuay(x,z)&&inside(terrace,x,z)&&!inside(aperture,x,z)
export function nearDeckRail(x:number,z:number){
  if(!overQuay(x,z))return false
  for(const {a:[ax,az],b:[bx,bz]} of deckRails){
    const dx=bx-ax,dz=bz-az
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
    if((x-ax-dx*t)**2+(z-az-dz*t)**2<.245**2)return true
  }
  return false
}

// Re-use the same local coordinates for the meshes, walkable landings and
// guard capsules. Landing depth includes the connection to both stair noses.
export const localSwitch=(x:number,z:number):XY=>[(x+67)*.9968-(z+57.2)*.07975,-(x+67)*.07975-(z+57.2)*.9968]
export const landings:[typeof junction,number,number,number,number,number,number][]=[
  [junction,0,-.764,6.5,4.49,2.94,-.62668],
  ...[-1,1].map(side=>[junction,side*1.705,1.462,6.5,1.08,1.52,-.62668] as [typeof junction,number,number,number,number,number,number]),
  [switchback,1.10,5.45,5.2,4.48,1.19,.07983],
]
export function landingFloor(x:number,z:number,y:number){
  if(!overQuay(x,z)||y>7.16||y<4.6)return
  for(const [at,u,v,h,w,d] of landings){
    if(Math.abs(y-h)>.59)continue
    const [a,b]=at===junction?localJunction(x,z):localSwitch(x,z)
    if(Math.abs(a-u)<=w*.5+.012&&Math.abs(b-v)<=d*.5+.012)return h+.012
  }
}
export const landingRails:{a:XY,b:XY,y:number}[]=[]
for(const sx of [-1,1])for(const sz of [-1,1]){
  const a=junction(2.18*sx,2.15*sz)
  landingRails.push({a,b:junction(1.11*sx,2.15*sz),y:6.5},{a,b:junction(2.18*sx,1.11*sz),y:6.5})
}
landingRails.push({a:switchback(-1.06,5.97),b:switchback(3.26,5.97),y:5.2})
for(const side of [-1.06,3.26])landingRails.push({a:switchback(side,5.97),b:switchback(side,5),y:5.2})
export const deckLamps:XY[]=[...[-113,-99,-80,-59,-48,-25,-13].map(x=>[x,pierEdge(x)+7.74] as XY),[7,-58],[13.6,-34],[18,-19]]
// Twin cross-beams straddle the void. A regular row through the stairwell
// used to put a column directly on the landing and a lamp in the railing.
export const quayPosts:XY[]=[]
for(let i=0;i<17;i++)for(const offset of [1,7.4]){
  const x=-117+i*7.2,z=pierEdge(x)+offset
  const [u,v]=localSwitch(x,z),[a,b]=localJunction(x,z)
  if(u>-2&&u<4.2&&v>-1&&v<7.2)continue
  if((Math.abs(a)<2&&b>-6&&b<11.3)||(Math.abs(a)<6&&Math.abs(b)<2))continue
  quayPosts.push([x,z])
}


// Kowloon Public Pier. The paired columns stop short of both the outer
// rail and the low through route. Measured against the actual deck outline
// rather than the approach road, which has a slightly different bearing.
export const quayRadius=.35
const coast=Math.hypot(14.11,50.02)
export const quayTurn=(u:number,v:number):XY=>[26.13-(u*14.11+v*50.02)/coast,-9.8-(u*50.02-v*14.11)/coast]
export const quayPairs:{a:XY,b:XY,n:number}[]=[]
for(const u of [2.8,11.6,20.4,29.2,38,46.8]){
  for(const v of [1.22,7.44]){
    const a=quayTurn(u-.58,v),b=quayTurn(u+.58,v)
    quayPairs.push({a,b,n:v>2?0:u===11.6?6:u===38?5:0})
    quayPosts.push(a,b)
  }
}
// Keep the landward edge of the broad curve supported as the inner row
// diverges from the straight seawall. There is an opening at the stairwell.
for(const p of [[8.1,-29.1],[2.65,-35.25],[-2.78,-41.1],[6.42,-64.21]] as XY[])quayPosts.push(p)
for(let n=1;n<=4;n++){
  const x=-117+(4*n-2)*7.2
  const a:XY=[x,pierEdge(x)+1],b:XY=[x+1.16,pierEdge(x+1.16)+1]
  quayPairs.push({a,b,n})
  quayPosts.push(b)
}
