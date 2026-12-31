import {random} from '../world.ts'
import {Pond,type Atlas} from './atlas.ts'
import {barriers} from './barriers.ts'
import type {Visitor} from './crowdPlan.ts'
import {apron} from './ferryApron.ts'
import {treeSites} from './treeSites.ts'
import {stepTarget} from './walking.ts'

// The first three areas run inland from the actual doors of Piers 5, 6
// and 4. Their lengths meet the covered footway across the garden strip.
// These are areas to explore, not centre lines or tracks to follow.
type Strip=[number,number,number,number,number,number]
const areas:Strip[]=[
  [1066.61,-686.57,1073.36,-707.8,11.8,38],
  [973.74,-717.82,981.02,-737.25,10.8,28],
  [1160.34,-657.64,1167.10,-679.9,10.9,28],
  // Seawall and the lower pink-tiled walk. The wider ends stop at
  // the diagonal returns. The stairs between beds stay off limits.
  [931,-735.5,973.7,-718.6,3.27,11],
  [973.7,-718.6,1020.9,-702.4,3.43,12],
  [1020.9,-702.4,1066.9,-687.9,3.45,14],
  [1066.9,-687.9,1114.1,-673.2,3.54,14],
  [1114.1,-673.2,1161.6,-659.7,3.18,12],
  [1161.6,-659.7,1189,-652.3,3.09,7],
  // Man Kwong Street. Both the sheltered walk and the kerbside path
  // turn here. Keep the gaps between them for real planters and poles.
  [933.9,-757.1,980.8,-736.6,2.26,10],
  [980.8,-736.6,1027.1,-721.2,2.58,11],
  [1027.1,-721.2,1072.8,-705.5,2.57,15],
  [1072.8,-705.5,1117.4,-695.6,2.38,13],
  [1117.4,-695.6,1153.9,-684.8,2.48,9],
  [1153.9,-684.8,1167.1,-679.9,2.26,4],
  [1167.1,-679.9,1189.6,-674.6,2.42,6],
  [939.9,-756.7,982.4,-740.6,1.52,6],
  [982.4,-740.6,1035.9,-723.1,1.54,8],
  [1035.9,-723.1,1074.4,-710.5,1.67,8],
  [1074.4,-710.5,1131.4,-694.1,1.62,9],
  [1131.4,-694.1,1153.2,-691.2,1.4,4],
  [1180.3,-678.7,1186.5,-697.8,1.52,4],
  // South side, along the parallel footway. No road or taxi-bay crossing.
  [944,-767.2,990.2,-751,1.62,7],
  [990.2,-751,1039,-733.8,1.65,8],
  [1039,-733.8,1134.9,-702.7,1.56,15],
  [1134.9,-702.7,1142.9,-700,1.56,2],
  // Museum entrance, Pier 7 forecourt, the parking return and both
  // continuations of the lower and covered walks towards Pier 6.
  [786.4,-796.5,796.5,-814.8,7.6,25],
  [768.6,-811.5,801.5,-793.6,4.7,12],
  [798.5,-796.7,832,-777.9,4.15,14],
  [832,-777.9,866.5,-760,4.4,14],
  [866.5,-760,898.7,-747.6,4.2,12],
  [898.7,-747.6,931,-735.5,4.1,13],
  [890.8,-752.3,904.6,-767.7,5,12],
  [904.6,-767.7,933.9,-757.1,2.4,10],
  [928.1,-776.3,951.6,-777.3,1.32,5],
  [951.6,-777.3,979.2,-768.6,1.72,6],
  [979.2,-768.6,993.6,-760.8,1.74,4],
  [993.6,-760.8,1036.2,-747.8,1.78,8],
  [1049.3,-744.5,1068.5,-736.5,1.64,4],
  [1068.5,-736.5,1164,-705.1,1.79,19],
  [962.1,-810.4,975.3,-801.1,1.63,3],
  [975.3,-801.1,1016,-785.1,1.82,8],
  [1016,-785.1,1045.4,-775,1.66,5],
  [1045.4,-775,1121.4,-750.6,1.53,13],
  [994.6,-808.3,1011,-797.2,1.58,3],
  [1009.7,-811.3,1033.7,-794.9,1.46,5],
  [909,-783.5,912.1,-770,1.72,3],
  [912.1,-770,935.2,-760.2,1.57,6],
  [774.8,-806,763.3,-833.8,3.65,9],
  [807.9,-831.8,852.1,-810.5,1.9,9],
]
const walks=areas.map(([x,z,u,v,width,count])=>{
  const length=Math.hypot(u-x,v-z),c=(u-x)/length,s=(v-z)/length
  return {x,z,c,s,width,length,count}
})
// Green polygon 17 covers the entire quay. Use the same closed forecourt
// boundaries as the grass mask, including gaps between the garden beds.
const hardstand=apron.map(p=>new Pond('',[...p,p[0],p[1]],0))
function pavement(atlas:Atlas){
  const land=atlas.shore.land.map(line=>new Pond('',line,0))
  const coast={isLand:(x:number,z:number)=>land.some(g=>g.contains(x,z))}
  const trees=treeSites(atlas).filter(t=>t.x>755&&t.x<1196&&t.z> -844&&t.z< -640)
  const beds=atlas.shore.green.map(line=>new Pond('',line,0))
    .filter(t=>t.x+t.r>755&&t.x-t.r<1196&&t.z+t.r> -844&&t.z-t.r< -640)
  const guards=barriers(atlas)
  return (x:number,z:number)=>{
    if(!walks.some(w=>{
      const u=x-w.x,v=z-w.z,d=u*w.c+v*w.s
      return d>0&&d<w.length&&Math.abs(v*w.c-u*w.s)<w.width
    }))return false
    if(atlas.walls.test(x,z,.81)||atlas.streets.distance(x,z)<.81||atlas.submerged(x,z))return false
    if(trees.some(t=>(x-t.x)**2+(z-t.z)**2<(t.radius+.84)**2))return false
    const y=atlas.ground(x,z)
    if(guards.hit(x,y,z,.73,2.08))return false
    // Keep the rounded pavement cell and the intervening fraction of a
    // stride clear. The survey triangle test caps the torso radius at .18.
    for(const [u,v] of [[x-.2,z],[x+.2,z],[x,z-.2],[x,z+.2]])
      if(guards.hit(u,y,v,.47,2.03))return false
    let garden=false
    for(const [u,v] of [[x,z],[x-.68,z],[x+.6,z],[x,z-.6],[x,z+.6]]){
      if(!coast.isLand(u,v))return false
      if(beds.some(b=>b.contains(u,v))&&!hardstand.some(b=>b.contains(u,v)))garden=true
    }
    // The car park turn runs through a bed. Only the mapped, surfaced
    // footpath has the grass cut away there (2.10 m across at distance).
    if(garden&&!atlas.paths.nearest(x,z,undefined,e=>e.kind===1&&e.line[0].y<7,.63))return false
    const q=stepTarget(atlas,coast,x,z,y,true)
    return !!q&&Math.abs(q.y-y)<.023&&Math.abs(q.x-x)+Math.abs(q.z-z)<.001
  }
}

const cache=new WeakMap<Atlas,ReturnType<typeof pavement>>()
export function westPavement(atlas:Atlas,x:number,z:number){
  if(x<762||x>1189.38||z< -837||z> -649)return false
  let open=cache.get(atlas)
  if(!open)cache.set(atlas,open=pavement(atlas))
  return open(x,z)
}

const awayFromEdge=(v:number)=>Math.abs(v-Math.floor(v/21)*21-10.5)<9.72
export function addWestVisitors(atlas:Atlas,list:Visitor[]){
  const occupied=list.filter(p=>p.x>755&&p.z> -844&&p.y<7)
  const open=(x:number,z:number)=>westPavement(atlas,Math.round(x*5)/5,Math.round(z*5)/5)
  for(const [id,w] of walks.entries()){
    // Independent seed per stretch. Give both travel directions an open
    // start and leave space for the walker's first change of heading.
    const rng=random(867759+id*3571)
    for(let n=0;n<w.count;n++){
      for(let trial=0;trial<28;trial++){
        const d=(trial<7?(n+rng())/w.count:rng())*w.length,h=(2*rng()-1)*w.width*.88
        const x=w.x+w.c*d-w.s*h,z=w.z+w.s*d+w.c*h
        if(!awayFromEdge(x)||!awayFromEdge(z))continue
        const gap=trial<14?3.22:2.62
        if(occupied.some(q=>(q.x-x)**2+(q.z-z)**2<gap*gap)||!open(x,z)||!westPavement(atlas,x,z))continue
        const direction=rng()<.5?-1:1,dx=w.c*direction,dz=w.s*direction
        if(!open(x+dx*.75,z+dz*.75)||!open(x+dx*1.55,z+dz*1.55))continue
        const guest={x,z,y:atlas.ground(x,z),a:Math.atan2(dx,dz),
          phase:rng(),pace:.81+.38*rng(),wander:true,neighbourhood:true}
        occupied.push(guest)
        list.push(guest)
        break
      }
    }
  }
}
