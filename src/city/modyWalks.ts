import type {Edge,P} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// LandsD 353444 and 353494 describe isolated indoor links. The two
// footbridge shells have very different aisles but share a nominal
// 9.72 m network level, below both surveyed walking surfaces.
// Metres from the packed centreline, in the (-v,u) direction.
const walks=[
  // I364021765903063A0 and I363451768603063A0 respectively.
  [-906,501.7,-884.6,483,10.733,1.52,.60,-.47,27.80,-.675],
  [-826,526.1,-843,507.2,10.582,2.36,1.44,.06,24.72,.16]
].map(([x,z,a,b,y,width,d,w,h,r])=>{
  const l=Math.hypot(a-x,b-z),u=(a-x)/l,v=(b-z)/l
  const at=(s:number,t:number)=>({x:x+u*s-v*t,z:z+v*s+u*t,y})
  return {x,z,a,b,width,start:at(d,w),end:at(h,r)}
})

export function fitModyWalks(line:P[]){
  const f=line[0],l=line[line.length-1]
  for(const {x,z,a,b,start,end} of walks){
    if(Math.abs(f.x-x)+Math.abs(f.z-z)+Math.abs(l.x-a)+Math.abs(l.z-b)>.01)continue
    line.splice(0,line.length,{...start},{...end})
    return
  }
}

export function modyWalkWidth(e:Edge){
  if(e.kind!==2)return 0
  const p=e.line[0]
  for(const {start,width} of walks)if(p.x===start.x&&p.z===start.z)return width
  return 0
}

// Guard the glass and the closed ends on this storey alone. The
// pavements and roads underneath are still open in both directions.
export function modyWalkBarriers(e:Edge,walls:Barriers){
  const [a,b]=e.line,l=Math.hypot(b.x-a.x,b.z-a.z),u=(b.x-a.x)/l,v=(b.z-a.z)/l
  const w=modyWalkWidth(e)/2
  const point=(s:number,t:number):[number,number,number]=>[a.x+u*s-v*t,a.z+v*s+u*t,a.y]
  for(const t of [-w,w])walls.span(...point(-.52,t),...point(l+.52,t),.045,-.18,2.32)
  for(const s of [-.52,l+.52])walls.span(...point(s,-w),...point(s,w),.045,-.18,2.32)
}
