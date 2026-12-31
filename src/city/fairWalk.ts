import { Journey, distance, lerp, project, type Paths, type P } from './atlas.ts'
import { place } from './city.ts'
import { bay } from './coverage.ts'
import { gate } from './carnivalSite.ts'
import { posts, seats } from './publicPierSite.ts'

// Temporary in-game festival paths across the plaza, separate from the
// Lands Department network. Never index them as surveyed footways.
const fair=place('carnival'),front=place('wheel'),ride=place('gondola')
const plaza={x:760,y:4.68,z:-934},turn={x:785,y:4.6,z:-918}
const south={x:742.1,y:3.716,z:-914.2},north={x:764.7,y:4.4,z:-849.3}
const west={x:797,y:4.82,z:-853.1},mouth={x:757.6,y:4.448,z:-839.5}
// The last stretch to the street follows the original gondola projection.
const streetExit={x:815.3,y:5.18,z:-869.1}
const links:P[][]=[
  [fair,front],[fair,plaza,turn,ride,streetExit],[front,plaza,turn,ride,streetExit],
  [south,fair],[south,front],
  // Follow the north side of the event enclosure between Man Kwong
  // Street and the existing path to Pier 7. Keep the pavilion clear.
  [north,{x:771,y:4.42,z:-843},{x:790,y:4.78,z:-844},west],
]

const district=(p:P)=>p.x>=680&&p.x<=819&&p.z>=-1025&&p.z<=-808&&p.y>=3.3&&p.y<=5.7
// Distances from the pier mouth. Each row bounds an outer landing
// between two stair returns and gives a gap through its row of seats.
const crossovers=[
  [0,6,2.60],[6.2,6.88,6.45],[21.12,27.88,24.4],
  [42.12,48.88,44.62],[63.12,68.5,66.4],[68.8,73,72.8],
]

// Keep visitors in the open gate and the covered middle aisle of Pier 9.
// A chord to the nearest street cuts across the pier benches and columns.
function approach(p:P){
  if(!district(p))return [p]
  const x=p.x-mouth.x,z=p.z-mouth.z,width=Math.hypot(5.8,17)
  const out=(5.8*z-17*x)/width,across=(5.8*x+17*z)/width
  // Keep the remaining length of the short quay crossing on a restart.
  if(out<0&&station([mouth,north],p)!==undefined)return [p,north]
  if(out>=-1.01&&out<=77.6&&Math.abs(across)<9.1){
    const aisle=[mouth,north]
    if(Math.abs(across)<=4.15)return [p,...aisle]
    const at=(u:number,v:number)=>({x:mouth.x+(5.8*u-17*v)/width,y:p.y,z:mouth.z+(17*u+5.8*v)/width})
    const behind=posts.some(v=>Math.abs(out-v)<.69)||seats.some(v=>Math.abs(out-v)<1.54)
    if(Math.abs(across)>5&&behind){
      const landing=crossovers.find(([a,b])=>out>a-.4&&out<b+.4)
      if(landing){
        const [lo,hi,gap]=landing,u=Math.sign(across)*6.3
        return [p,at(u,Math.max(lo,Math.min(hi,out))),at(u,gap),at(0,gap),...aisle]
      }
    }
    return [p,at(0,out),...aisle]
  }
  if(p.z>=-1025&&p.z<fair.z&&Math.abs(p.x-gate.x)<=5)
    return p.z<gate.z?[p,{x:gate.x,z:gate.z,y:4.8},fair]:[p,fair]
  for(const q of [fair,front,ride])if(distance(p,q)<2.4)return [p,q]
  return [p]
}

// A cancelled guide can resume anywhere along a connector. Use a narrow
// strip around its centre and keep the turns ahead of the walker.
function station(line:P[],p:P){
  let best=1.15,at:number|undefined
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],t=project(p.x,p.z,a.x,a.z,b.x,b.z)
    const d=distance(p,lerp(a,b,t))
    if(d<best){best=d;at=i-1+t}
  }
  return at
}

export function festivalWalk(graph:Paths,from:P,to:P){
  if(!bay||!district(from)&&!district(to))return graph.route(from,to)
  const start=approach(from),end=approach(to),a=start.at(-1)!,b=end.at(-1)!
  if(a===b){
    if(start.includes(mouth)!==end.includes(mouth))
      return new Journey([...start.slice(0,-1),...end.slice(0,-1).reverse()])
    if(start.includes(mouth)&&(start.length>3||end.length>3)){
      const centre=(p:P[])=>p.length>3?p.slice(0,-2):[p[0]]
      return new Journey([...centre(start),...centre(end).reverse()])
    }
    return new Journey([from,to])
  }
  const direct=graph.route(a,b)
  if(!direct)return null
  let walk=direct
  // Only splice at a known plaza entrance. Leave the choice of ferry,
  // closed links and all street projections to the original graph.
  for(const path of links){
    const i=station(path,a),j=station(path,b)
    if(i===undefined&&j===undefined)continue
    const consider=(points:P[])=>{
      const candidate=new Journey(points)
      if(candidate.length<walk.length)walk=candidate
    }
    if(i!==undefined&&j!==undefined){
      const middle=path.slice(Math.floor(Math.min(i,j))+1,Math.ceil(Math.max(i,j)))
      consider([a,...(i<=j?middle:middle.reverse()),b])
    }else{
      const at=(i??j)!
      for(const arm of [path.slice(0,Math.ceil(at)).reverse(),path.slice(Math.floor(at)+1)]){
        if(!arm.length)continue
        const exit=arm.at(-1)!,street=i!==undefined?graph.route(exit,b):graph.route(a,exit)
        if(!street)continue
        const run=arm.slice(0,-1)
        consider(i!==undefined?[a,...run,...street.points]:[...street.points,...run.reverse(),b])
      }
    }
  }
  if(start.length===1&&end.length===1)return walk
  const points=[...start.slice(0,-1),...walk.points,...end.slice(0,-1).reverse()]
  return new Journey(points.filter((p,i)=>!i||distance(p,points[i-1])>.001))
}
