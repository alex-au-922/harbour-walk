import type {Edge,P} from './atlas.ts'

// Each surveyed line joins the bridge to street level with a single slope.
// The two glass kerbs in I362621755103063A0 and I364481767703063A0 show
// four distinct flights. Distances are projected on the original centreline,
// heights averaged from each matching pair of rail bases. The edges of the
// path stay at the shared graph nodes, including the pavement approaches.
type Flight={
  x:number,z:number,width:number,offset:number,endOffset:number,
  head:number,rests:[start:number,end:number,y:number][],toe?:[number,number]
}
const flights:Flight[]=[
  {x:-841.5,z:378.5,width:3.22,offset:-.39,endOffset:-.21,head:.67,
    rests:[[2.93,4.60,8.21],[7.09,8.83,6.806],[11.23,13.03,5.432]]},
  {x:-820.6,z:402,width:3.26,offset:.19,endOffset:-.16,head:.46,
    rests:[[2.70,4.38,8.656],[6.88,8.61,7.252],[11.0,12.82,5.877]],toe:[15.36,4.477]},
  {x:-997.5,z:503.2,width:3.30,offset:.018,endOffset:-.16,head:.65,
    rests:[[3.90,5.38,8.81],[8.69,10.14,7.235],[13.49,14.91,5.585]]},
  {x:-965.2,z:540,width:3.22,offset:-.07,endOffset:-.25,head:1.30,
    rests:[[4.54,6.02,8.845],[9.36,10.82,7.31],[14.16,15.57,5.77]]},
]

// Only the four heads have a full solid stair under the crossing.
// Restrict their short approach decks to the actual ends of the slabs.
// Other branches have surveyed return landings beyond the graph's end.
export function bridgeMouth(e:Edge){
  if(e.name!=='梳士巴利道'||e.kind!==12&&e.kind!==2)return false
  const head=(p:P)=>flights.some(f=>Math.abs(p.x-f.x)<.05&&Math.abs(p.z-f.z)<.05)
  return head(e.line[0])||e.kind===2&&head(e.line[e.line.length-1])
}
function profile(e:Edge){
  if(e.kind===12&&e.name==='梳士巴利道'){
    const a=e.line[0]
    return flights.find(f=>Math.abs(a.x-f.x)<.05&&Math.abs(a.z-f.z)<.05)
  }
}
export function splitBridgeFlight(e:Edge){
  const f=profile(e)
  if(!f)return
  const a=e.line[0],b=e.line[e.line.length-1],h=Math.hypot(b.x-a.x,b.z-a.z)
  const cut=(d:number,y:number)=>({x:a.x+(b.x-a.x)*d/h,z:a.z+(b.z-a.z)*d/h,y})
  e.line=[a,cut(f.head,a.y)]
  for(const [s,t,y] of f.rests)e.line.push(cut(s,y),cut(t,y))
  if(f.toe)e.line.push(cut(...f.toe))
  e.line.push(b)
}

// The walking survey was offset slightly to one side of each opening.
// Put the visible steps and both guards in the actual opening together.
export function bridgeSection(e:Edge,a:P,b:P){
  const f=profile(e)
  if(!f)return
  const start=e.line[0],end=e.line[e.line.length-1],dx=end.x-start.x,dz=end.z-start.z
  const l=Math.hypot(dx,dz)
  const t=((a.x+b.x-2*start.x)*dx+(a.z+b.z-2*start.z)*dz)/(2*l*l)
  const offset=f.offset+(f.endOffset-f.offset)*t
  return {width:f.width,x:offset*dz/l,z:-offset*dx/l,landing:Math.abs(b.y-a.y)<.01}
}
