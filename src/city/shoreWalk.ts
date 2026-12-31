import {museaFloor} from './musea.ts'
// The OSM coastline follows the seawall BEHIND the pile-supported walkway.
// Cross-sections taken from the Avenue's surveyed deck (I358461710903063A0)
// and the eastern section of infrastructure 16523. Each pair runs from the
// sea to the land. The central spur is a third, open way onto the deck.
export type DeckPoint = readonly [x:number,z:number,y:number]
type Section = readonly [DeckPoint,DeckPoint]

const west:Section[]=[
  [[-326.8,-32.1,3.98],[-335.2,-22.39,4]],
  [[-336.7,-40.5,4.28],[-345.1,-31.9,4.25]],
  [[-357.3,-58.24,4.73],[-366.1,-50.03,4.62]],
  [[-366.97,-66.58,4.8],[-374.37,-57.16,4.79]],
  [[-372.21,-69.56,4.8],[-375.5,-58.04,4.8]],
  [[-376.58,-70.64,4.8],[-377.54,-58.75,4.8]],
  [[-380.08,-70.71,4.8],[-381,-58.49,4.8]],
  [[-518.49,-59.89,4.8],[-519.41,-47.88,4.8]],
]
const bend:Section[]=[
  [[-526,-59.31,4.8],[-526.89,-47.31,4.8]],
  [[-531.49,-58.63,4.8],[-528.86,-47.07,4.8]],
  [[-537.41,-55.94,4.8],[-531.11,-45.88,4.8]],
  [[-541.07,-52.79,4.8],[-533.12,-43.79,4.8]],
  [[-599.74,16.03,4.8],[-590.87,25.02,5.13]],
]
const east:Section[]=[
  [[-609.47,27.41,4.91],[-600.87,36.72,5.17]],
  [[-658.5,81.8,4.95],[-652.51,97.23,5.15]],
  [[-666.8,93.7,4.95],[-660.96,109.78,5.15]],
  [[-672.4,101.3,4.95],[-669.96,127.88,5.15]],
  [[-683.4,123.7,4.95],[-680.43,157.83,5.2]],
  [[-687.2,134.2,4.95],[-679.36,169.51,5.25]],
  [[-695.8,159.5,4.95],[-684.63,170.02,5.23]],
  [[-704.8,185,4.95],[-695,199.28,5.19]],
  [[-718.1,223.9,4.86],[-707.38,234.02,4.87]],
]
const spur:Section[]=[
  [west.at(-1)![1],bend[0][1]],
  [[-517.85,-27.65,5.3],[-525.1,-27.12,5.29]],
]

const span=[...west,...bend,...east]
export const seaSide=span.map(s=>s[0])
// Beyond the K11 bend the inside edge meets the mainland directly.
// There is no rail between that pavement and the elevated walkway.
export const easternBank=[bend.at(-1)![1],...east.map(s=>s[1])]
export const innerSides=[
  [...west.map(s=>s[1]),spur[1][0]],
  [spur[1][1],...bend.map(s=>s[1])],
]
// Collision and the visible surface use the very same triangles. In
// particular, do not fill the channel behind the deck with invisible land.
type Face = readonly [DeckPoint,DeckPoint,DeckPoint]
export const deckFaces:Face[]=[]
for(const strip of [span,spur])for(let i=1;i<strip.length;i++){
  const [a,b]=strip[i-1],[c,d]=strip[i]
  deckFaces.push([a,b,c],[b,d,c])
}
const faces=deckFaces.map(([[x,z,y],[x1,z1,y1],[x2,z2,y2]])=>{
  const u=x1-x,v=z1-z,s=x2-x,t=z2-z
  return {x,z,y,u,v,s,t,a:y1-y,b:y2-y,f:1/(u*t-v*s),
    min:Math.min(x,x1,x2),max:Math.max(x,x1,x2)}
})
function deckAt(x:number,z:number){
  if(x< -719||x> -326||z< -71||z>235)return
  for(const p of faces){
    if(x<p.min||x>p.max)continue
    const dx=x-p.x,dz=z-p.z
    const a=(dx*p.t-dz*p.s)*p.f,b=(dz*p.u-dx*p.v)*p.f
    if(a>=-1e-7&&b>=-1e-7&&a+b<=1.0000001)return p.y+a*p.a+b*p.b
  }
}
export const onPromenade=(x:number,z:number)=>deckAt(x,z)!==undefined
export const promenadeFloor=(x:number,z:number,ground:number)=>deckAt(x,z)??museaFloor(x,z,ground)
