import type { Edge, P } from './atlas.ts'
import { bridgePoint, movingStair, pierEightLine, sevenGallery as side, sevenGalleryLevel } from './pierBridge.ts'
import { centralFlightTop, centralLink, centralLobby, terminalFrame } from './terminal.ts'
import { centralFloor } from './terminalFloor.ts'

// The outdoor survey ends at the indoor thresholds. Match both ends
// (packed decimetres), before indexing the lines for pins and guidance.
const frame=terminalFrame(-1)
const upper=(x:number,z:number)=>frame.world(x,centralLink,z)
const gallery=(x:number)=>frame.world(x,sevenGalleryLevel(x),side.entry)
const bridge=(x:number,z:number)=>({...bridgePoint(x,z),y:centralLink})
const matches=(p:P,x:number,z:number)=>Math.abs(p.x-x)<.01&&Math.abs(p.z-z)<.01

export function pierSurvey(line:P[]){
  const a=line[0],b=line.at(-1)!
  if(!a||a.x<780||a.x>900||a.y<12.9||a.z< -800||a.z> -749)return
  // The short transverse pin between the halls was surveyed at roof
  // level. Use the public aisle below, inside the seaward glazing.
  if(matches(a,871.5,-794.6)&&matches(b,872,-795.9))
    return [bridge(23.24,-6.32),bridge(23.2,-7.7)]
  if(matches(a,786.7,-792.4)&&matches(b,798.1,-808.8))return pierEightLine()
  if(matches(a,889.2,-760.3)&&matches(b,885,-750.1)){
    const p=frame.local(a.x,a.z),q=frame.local(b.x,b.z)
    const x=p.x+(q.x-p.x)*(centralFlightTop-p.z)/(q.z-p.z)
    return [upper(p.x,p.z),upper(x,centralFlightTop),frame.world(q.x,centralFloor('upper',q.z),q.z)]
  }
  if(!matches(a,891,-760.5))return
  if(matches(b,886.5,-749.4))return [gallery(side.axis),frame.world(side.axis,side.level,side.end)]
  if(matches(b,889.2,-760.3))return [gallery(side.axis),gallery(side.start),gallery(side.finish),
    ...line.slice(1).map(p=>({...p,y:centralLink}))]
}

// Modelled indoor walks are routing arcs, not new survey records. Use the
// existing public stairs, never a vertical link to the pavement below.
export function pierLinks(edges:Edge[]){
  const end=pierEightLine().at(-1)!,foot=bridgePoint(-64.45,-4.83)
  const seven=edges.find(e=>e.kind===2&&matches(e.line[0],889.2,-760.3))
  const eight=edges.find(e=>e.kind===2&&matches(e.line.at(-1)!,end.x,end.z))
  const door=edges.find(e=>e.kind===1&&matches(e.line[0],891.8,-769.6))
  const apron=edges.find(e=>e.kind===1&&matches(e.line[0],foot.x,foot.z))
  const links:Edge[]=[]
  function add(a:number,b:number,line:P[]){
    let length=0
    for(let i=1;i<line.length;i++){
      const p=line[i-1],q=line[i]
      length+=Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
    }
    links.push({a,b,line,length,kind:2,name:'中環碼頭連接大樓',flags:0})
  }
  if(seven&&door)add(seven.a,door.a,[seven.line[0],upper(13.7,72),upper(10.35,73.6),
    frame.world(10.35,centralLobby,85.6),frame.world(10.35,centralLobby,86.2),
    frame.world(13.7,centralLobby,86.2),frame.world(13.7,centralLobby,73.6),
    {...door.line[0],y:centralFloor('lower',frame.local(door.line[0].x,door.line[0].z).z)}])
  if(eight&&apron)add(eight.b,apron.a,[eight.line.at(-1)!,bridge(-48,7.21),bridge(-48,-4.83),
    ...[-51.63,-57.59,-62.08,-63.84].map(x=>({...bridgePoint(x,-4.83),y:movingStair(x)})),
    {...apron.line[0],y:4.72}])
  if(eight&&seven)add(eight.b,seven.a,[eight.line.at(-1)!,bridge(44,7.21),bridge(44,-6.35),
    upper(13.7,84.93),upper(13.7,72),seven.line[0]])
  return links
}
