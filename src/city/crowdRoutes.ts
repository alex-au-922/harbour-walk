import { angular } from '../world.ts'
import type { Atlas, P } from './atlas.ts'
import { cityBenches } from './city.ts'
import { aperture, deckLamps, deckRails, inTerrace, nearDeckRail, overQuay, pierEdge, switchback, terrace, upper } from './deck.ts'

type Point=[number,number]
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const lane=(x:number,offset:number):Point=>[x,pierEdge(x)+offset]

// Use the modelled deck, including the stair voids, for both pedestrians
// and guided walks. A bench has a 2.95 m long seat and a 1 m deep back.
const benches=cityBenches.map(([x,z,a])=>({x,z,c:Math.cos(a),s:Math.sin(a)}))
const edges=[terrace,aperture].flatMap(loop=>loop.map(([x,z],i)=>{
  const [u,v]=loop[(i+1)%loop.length],dx=u-x,dz=v-z
  const rail=deckRails.some(({a})=>a[0]===x&&a[1]===z)
  return {x,z,u,v,dx,dz,len2:dx*dx+dz*dz,rail}
}))
const guards=edges.filter(e=>e.rail)
export function clearDeck(x:number,z:number,pad=0){
  // The surveyed main stair terminates a few centimetres beyond the slab.
  if(!inTerrace(x,z))return !pad&&(x-19.2)**2+(z+7.2)**2<.13**2
  for(const g of guards){
    const a=x-g.x,b=z-g.z
    const t=Math.max(0,Math.min(1,(a*g.dx+b*g.dz)/g.len2))
    if((a-t*g.dx)**2+(b-t*g.dz)**2<(.56+pad)**2)return false
  }
  for(const b of benches){
    const dx=x-b.x,dz=z-b.z
    if(Math.abs(dx*b.c-dz*b.s)<1.99+pad&&Math.abs(dx*b.s+dz*b.c)<1.04+pad)return false
  }
  for(const [u,v] of deckLamps)if((x-u)**2+(z-v)**2<(.61+pad)**2)return false
  return true
}
const deckPoint=([x,z]:Point):P=>({x,z,y:upper})
const metres=(a:P,b:P)=>Math.hypot(b.x-a.x,b.z-a.z)
function nearEndpoint(a:P,b:P){
  const n=Math.ceil(metres(a,b)/.08)
  for(let i=1;i<n;i++){
    const x=mix(a.x,b.x,i/n),z=mix(a.z,b.z,i/n)
    if(clearDeck(x,z))continue
    // A player may already be standing beside a bench or leaning on a
    // guardrail. Allow the first step back into the wider walking lane.
    if(!(i<17&&!clearDeck(a.x,a.z)||n-i<17&&!clearDeck(b.x,b.z)))return false
    if(!inTerrace(x,z)||nearDeckRail(x,z)||
      cityBenches.some(([u,v])=>Math.abs(x-u)<1.61&&Math.abs(z-v)<.67))return false
  }
  return true
}
function reachLane(p:P){
  if(clearDeck(p.x,p.z))return p
  // A walk can start anywhere, including right at the end of a bench.
  // Step away from that fixture first, before looking along the promenade.
  for(let radius=.18;radius<1.3;radius+=.18)for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,x=p.x+radius*Math.cos(angle),z=p.z+radius*Math.sin(angle)
    if(!clearDeck(x,z))continue
    const q={x,y:upper,z}
    if(nearEndpoint(p,q))return q
  }
  return p
}
function clearSpan(a:P,b:P){
  if(!clearDeck(a.x,a.z)||!clearDeck(b.x,b.z)||a.z> -7.4||b.z> -7.4)return nearEndpoint(a,b)
  const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz
  if(!len2)return true
  const close=(x:number,z:number,r:number)=>{
    const u=x-a.x,v=z-a.z,t=Math.max(0,Math.min(1,(dx*u+dz*v)/len2))
    return (u-t*dx)**2+(v-t*dz)**2<r*r
  }
  // A straight segment between two clear points must not cross an edge,
  // even where a stair entrance interrupts the railing. For separated
  // segments the nearest pair always includes at least one endpoint.
  for(const e of edges){
    const u=e.x-a.x,v=e.z-a.z,cross=dx*e.dz-dz*e.dx
    if(cross){
      const s=(u*e.dz-v*e.dx)/cross,t=(u*dz-v*dx)/cross
      if(s>0&&s<1&&t>=0&&t<=1)return false
    }
    if(e.rail&&(close(e.x,e.z,.56)||close(e.u,e.v,.56)))return false
  }
  for(const [x,z] of deckLamps)if(close(x,z,.61))return false
  // Separating axes of a segment and the rotated bench rectangle.
  for(const seat of benches){
    const u=(a.x+b.x)*.5-seat.x,v=(a.z+b.z)*.5-seat.z
    const x=u*seat.c-v*seat.s,z=u*seat.s+v*seat.c
    const w=(dx*seat.c-dz*seat.s)*.5,h=(dx*seat.s+dz*seat.c)*.5
    if(Math.abs(x)<1.99+Math.abs(w)&&Math.abs(z)<1.04+Math.abs(h)&&
      Math.abs(x*h-z*w)<1.99*Math.abs(h)+1.04*Math.abs(w))return false
  }
  return true
}

// Only the two-dimensional links on top of the deck may need a diversion.
// Cache visibility between the few corners of the two stair enclosures.
const corners:Point[]=[
  lane(-118,2.4),lane(-118,6.78),lane(-74,2.4),switchback(-2.55,-1.22),
  switchback(4.73,-1.22),lane(-58,2.4),lane(-37,6.78),lane(-12,2.4),
  ...cityBenches.flatMap(([x])=>[-2.6,2.6].flatMap(d=>[lane(x+d,2.4),lane(x+d,6.68)])),
  lane(-112,6.68),lane(-95,6.68),lane(-99,8.79),lane(-80,8.79),lane(-48,8.79),
  [-12,-48.2],[-7.4,-55.7],[-4,-59.1],[2.2,-58.6],[4.9,-52.5],[3.1,-48.1],
  [-2.6,-41.5],[10.9,-57.2],[10.1,-27],[16.3,-15],[22.2,-17],[17.4,-12.4]
]
const nodes=corners.map(deckPoint).filter(p=>clearDeck(p.x,p.z))
const links:number[][]=[]
function bypass(a:P,b:P){
  const cost=nodes.map(p=>clearSpan(a,p)?metres(a,p):Infinity)
  const prev=nodes.map(()=>-1),done=new Set<number>()
  for(;;){
    let next=-1,best=Infinity
    for(let i=0;i<nodes.length;i++){
      if(done.has(i))continue
      const d=cost[i]+metres(nodes[i],b)
      if(d<best){best=d;next=i}
    }
    if(next<0)return []
    const p=nodes[next]
    if(clearSpan(p,b)){
      const path:P[]=[]
      for(let i=next;i>=0;i=prev[i])path.push({...nodes[i]})
      return path.reverse()
    }
    done.add(next)
    const adjacent=links[next]??=nodes.flatMap((q,i)=>i!==next&&clearSpan(p,q)?[i]:[])
    for(const i of adjacent){
      const d=cost[next]+metres(p,nodes[i])
      if(d<cost[i]){cost[i]=d;prev[i]=next}
    }
  }
}
const onDeck=(p:P)=>Math.abs(p.y-upper)<.06&&overQuay(p.x,p.z)
export function rerouteDeck(points:P[]):P[]{
  if(!points.some(onDeck))return points
  const route:P[]=[]
  for(let i=0;i<points.length;i++){
    const b=points[i],a=route.at(-1)
    if(a&&onDeck(a)&&onDeck(b)){
      // A projection onto the old survey line may itself lie in a stair
      // opening. Keep genuine stair heads and both ends of the journey.
      if(i+1<points.length&&onDeck(points[i+1])&&!clearDeck(b.x,b.z))continue
      const start=reachLane(a),end=reachLane(b)
      if(start!==a)route.push(start)
      if(!clearSpan(start,end))route.push(...bypass(start,end))
      if(end!==b)route.push(end)
    }
    route.push(b)
  }
  return route
}

// Round the approaches to a bend before measuring the route. The quadratic
// stays inside its three control points, including at the stair landing.
function rounded(route:Point[]){
  const points=[route[0]]
  for(let i=1;i<route.length-1;i++){
    const [x,z]=route[i]
    const approach=([u,v]:Point):Point=>{
      const t=Math.min(.4,1.8/Math.hypot(u-x,v-z))
      return [mix(x,u,t),mix(z,v,t)]
    }
    const [a,b]=approach(route[i-1]),[c,d]=approach(route[i+1])
    for(let j=0;j<=8;j++){
      const t=j/8,s=1-t
      points.push([s*s*a+2*s*t*x+t*t*c,s*s*b+2*s*t*z+t*t*d])
    }
  }
  points.push(route.at(-1)!)
  return points
}

// Equal distance samples give a constant walking speed and a local tangent
// in one lookup. Both directions use the same positions and turns.
export class CrowdRoute {
  readonly points:(P&{yaw:number})[]
  readonly length:number
  constructor(atlas:Atlas,route:Point[],level?:number|((x:number,z:number)=>number),readonly loop=false){
    const line=rounded(route),dist=[0]
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[x,z]=line[i]
      dist.push(dist[i-1]+Math.hypot(x-a,z-b))
    }
    this.length=dist.at(-1)!
    const count=Math.ceil(this.length/.42)
    let j=1
    this.points=Array.from({length:count+1},(_,i)=>{
      const m=i/count*this.length
      while(dist[j]<m)j++
      const [a,b]=line[j-1],[c,d]=line[j],t=(m-dist[j-1])/(dist[j]-dist[j-1])
      const x=mix(a,c,t),z=mix(b,d,t)
      const y=typeof level==='function'?level(x,z):level??atlas.ground(x,z)
      return {x,y,z,yaw:0}
    })
    let yaw=0
    for(let i=0;i<=count;i++){
      const a=this.points[i?i-1:loop?count-1:0],b=this.points[i<count?i+1:loop?1:count]
      yaw+=angular(Math.atan2(b.x-a.x,b.z-a.z)-yaw)
      this.points[i].yaw=yaw
    }
  }
  at(m:number){
    const n=this.points.length-1,t=n*m/this.length,i=Math.min(n-1,Math.floor(t))
    const a=this.points[i],b=this.points[i+1],f=t-i
    return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),z:mix(a.z,b.z,f),yaw:mix(a.yaw,b.yaw,f)}
  }
}

export function promenadeRoutes(atlas:Atlas){
  // Walk between the benches and the lifebuoys. The two lanes bend inland
  // *before* the U-shaped stair, leaving room for the top step and its rails.
  return [
    new CrowdRoute(atlas,[lane(-112,2.37),lane(-76,2.37),switchback(-3.5,-1.1),
      switchback(5.05,-1.1),lane(-56.8,2.37),lane(-39,2.37)],upper),
    new CrowdRoute(atlas,[lane(-10.65,3.37),lane(-57.3,3.37),switchback(4.82,-2.18),
      switchback(-3.87,-2.18),lane(-77.3,3.37),lane(-101.01,3.37)],upper),
  ]
}

export function plazaRoutes(atlas:Atlas){
  // Follow the gaps between Star Ferry's blue railings, bollards, notice
  // boards and columns. Stay on the concourse side of the taxi lanes.
  const routes:Point[][]=[
    [[31.6,20.64],[32.84,16.95],[32.91,14.35],[35.96,11.72],[38.17,10.31],[40.88,8.05]],
    [[28.44,26.21],[31.72,22.93],[36.3,19.04],[37.33,17.93],[40.86,15.78],[42.4,14.9]],
    [[40.6,13.3],[44.71,12.67],[45.75,11.78],[47.68,9.33],[50.25,8.99],[54,9.4],[57.93,10.54]],
    // Keep to the concourse side of both columns in the curved taxi bay.
    [[58.72,10.38],[62.41,10.03],[64.87,11.14],[71.42,13.24],[75.81,17.5]],
    [[24.63,15.19],[35.08,6.66]],
    [[34.9,13.21],[27.92,19.38]],
    // Clock Tower paths run along the outside of both rows of palm wells.
    [[-14.1,-33.74],[7.344,-14.94]],
    [[-21.79,-35.62],[1.74,-15.42]],
    [[-30.84,-10.6],[-7.93,8.49]],
    [[-32.01,-8.72],[-12.39,8.03]],
  ]
  return routes.map(route=>new CrowdRoute(atlas,route))
}

// Measured from the same kerbs as the Nathan Road fence posts. The two
// pavements have different alignments, widths and station entrances.
export const nathanKerb=(side:number,z:number)=>side>0?-257.22+.063*(z-383):-276.86+.068*(z-383)
export const nathanBlocks=[[275,345],[364,423],[441,485],[536,587],[623,653],[691,735],[777,812]]
export function nathanRoutes(atlas:Atlas,block:number,side:number){
  const [lo,hi]=nathanBlocks[block]
  const lane=(offset:number,start=lo,end=hi)=>{
    const p=(z:number):Point=>[nathanKerb(side,z)+side*offset,z]
    return new CrowdRoute(atlas,[p(start),p(end)])
  }
  // Split at cross streets and the deep setbacks of buildings and stairs.
  // These intervals leave a continuous channel on narrow stretches.
  if(side<0){
    if(block===0)return [1.1,2,2.9,3.8].map(q=>lane(q,275,304.4))
    if(block===1)return [lane(1.1,343,374),lane(2.23,344,374),lane(.85,383.4,420.5),lane(1.64,383.4,422.3)]
    if(block===2)return [lane(.82,425,451.9),lane(1.65,425,451.9),lane(.8,458,485),lane(1.61,458,485)]
    if(block===3)return [lane(.78,536,569),lane(1.54,536,569),lane(2.21,536,569),lane(1.87,578,589)]
    return [1.4,2.21,3.03,3.84].map(q=>lane(q))
  }
  if(block===0)return [lane(3.4,275,321),lane(4.24,275,321),lane(1.3,275,290),lane(1.6,330,345)]
  if(block===1)return [lane(2.43,364,415.8),lane(3.27,364,415.8),lane(4.1,379.7,415.8),lane(1.3,397,422)]
  if(block===2)return [1.1,1.92,2.74,3.56].map(q=>lane(q))
  return [1.31,2.02,2.73,3.44].map(q=>lane(q))
}
