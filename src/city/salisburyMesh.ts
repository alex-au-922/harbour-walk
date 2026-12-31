import { openEscalator, openP1Canopy } from './subwayMesh.ts'
import {Box3,Triangle,Vector3,type BufferGeometry} from 'three'
import {fitEastPodium} from './eastPodiumMesh.ts'
import {inland,station} from './salisbury.ts'
import {stationPlates} from './stationTurn.ts'
import {stationPanels} from './stationPanels.ts'

// The station shell is a closed solid, including sloping caps through
// both entrances. Clear the inside of the playable stair and deck only.
// Transform the triangles into walk coordinates, so a slope is a level
// box and a long cap with all three vertices outside is still detected.
function corridor(x:number,y:number,z:number,a:number,b:number,c:number,half:number,base=-.025){
  const l=Math.hypot(a-x,c-z),u=(a-x)/l,v=(c-z)/l
  const box=new Box3(new Vector3(-.16,base,-half),new Vector3(l+.16,2.05,half))
  const move=(p:Vector3)=>{
    const dx=p.x-x,dz=p.z-z,t=dx*u+dz*v
    p.set(t,p.y-y-t*(b-y)/l,dz*u-dx*v)
  }
  const local=new Triangle()
  return (triangle:Triangle)=>{
    local.copy(triangle)
    move(local.a);move(local.b);move(local.c)
    return box.intersectsTriangle(local)
  }
}
const stationWalk=[
  corridor(-719.7,4.64,240.9,-704,12.165,254.2,.81,-.42),
  corridor(-721.4,4.57,243,-705.6,12.165,256.2,1.07,-.42),
  corridor(-704,12.165,254.2,-703,12.165,256.7,1.28),
  corridor(-705.6,12.165,256.2,-703.8,12.165,257.7,1.46),
  corridor(-721.6,11.81,254.6,-718.1,11.81,250,1.32),
  corridor(-718.1,11.81,250,-710.9,12.034,255.5,1.32),
  corridor(-710.9,12.034,255.5,-705.5,12.165,259.7,1.07),
  corridor(-705.5,12.165,259.7,-703.8,12.165,257.7,1.07),
]
// The shaft contains a second, level 12.127 m bridge, with a
// different rail taper. Retain its tower and the real curved soffit
// in the bridge survey. Replace only the duplicate skin and guards.
function spanSkin(tri:Triangle,building:boolean){
  const axis=stationPlates[0].axis
  let high=-Infinity,low=Infinity,h=-Infinity,start=Infinity,end=-Infinity
  for(const p of [tri.a,tri.b,tri.c]){
    const dx=p.x-axis.x,dz=p.z-axis.z
    const s=dx*axis.u+dz*axis.v
    start=Math.min(start,s);end=Math.max(end,s)
    low=Math.min(low,p.y);high=Math.max(high,p.y)
    h=Math.max(h,p.y-12.165-.010*s)
  }
  // One diagonal closing triangle at the seaward face of the canopy
  // crosses the escalator turn at eye level. The flat lid stays above.
  if(building)return end>.25&&low>10.94&&high<14.64||
    start>-.08&&end<0&&low>12.1&&low<12.14&&high>15.24
  return start> -2.61&&low>12.10&&high<14.67&&h>-.29
}
// KF124. The station's seaward end panel was cut diagonally across
// both stairs. An isolated 39 cm partition followed the discarded high
// flight, rising to 10.415 m over a playable step at 8.2 m. Replace
// just those remnants and the last two triangles of its inclined cap.
// Work in the same frame as the new lintel and stair canopy. Requiring
// all three corners leaves the adjoining cheeks, glazing and roof intact.
function oldStairPanel(p:Vector3,building:boolean){
  const a=stationPlates[1].axis,dx=p.x-a.x,dz=p.z-a.z
  const s=dx*a.u+dz*a.v,w=dz*a.u-dx*a.v
  if(building)return w> -9&&w<-.7&&p.y<11&&Math.abs(s+6.94+.095*w)<.083
  return s>8.30&&s<14.8&&w> -6.94&&w< -2.05&&p.y>8.71&&p.y<10.96||
    s>3.8&&s<12&&w> -6.93&&w< -4.87&&p.y>7.58&&p.y<12.14||
    s> -3.88&&s<13.71&&p.y>5.36&&p.y<13.28&&Math.abs(w+5.065-.035*s)<.24||
    s>9.8&&s<12&&w> -6.63&&w< -4.81&&p.y>10.96&&p.y<12.14
}
// This pane is entirely beyond the 1.02 m deck edge and above its
// guard. The 1.32 m clearance box removed only half of its glazing.
function outsideLiftGlass(p:Vector3){
  const a=stationPlates[1].axis,dx=p.x-a.x,dz=p.z-a.z
  const s=dx*a.u+dz*a.v,w=dz*a.u-dx*a.v
  return s>=-2.22&&s<=13.41&&w<=-1.07&&w>=-1.24&&p.y>=11.72&&p.y<=13.34
}
const b1Stairs=[
  [-841.5,9.61,378.5,-853.4,3.9,389],
  [-820.6,9.94,402,-832.4,4.3,413],
] as const
const shangriLa=b1Stairs.map(([x,y,z,a,b,c])=>corridor(x,y,z,a,b,c,1.01))
const stanford=[
  // A 50 m deck triangle meets the top stair lip 2 cm above its centreline.
  // Start clearing just above the lip so the entire floor stays intact.
  corridor(-997.5,10.5,503.2,-1010.9,4.09,515.2,1.01,.04),
  corridor(-965.2,10.48,540,-978.8,4.3,552.3,1.01),
]

export function fitSalisburyMesh(key:string,g:BufferGeometry){
  const p=g.getAttribute('position'),index=g.index
  if(!index)return
  if(key.endsWith('B361841756201063A0'))return openP1Canopy(g)
  if(key.endsWith('I357871726504063A0'))return openEscalator(g)
  if(key.endsWith('B361601749602063A0'))return fitEastPodium(g)
  if(key.endsWith('B363531755101063A0')){
    // B1 lift shell: the independent closed sill was 1.23 m above
    // the pavement. Seat its base while leaving the top landing fixed.
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)
      if(y<8.6)p.setY(i,y-(y<5.2?1.32:.93))
    }
    p.needsUpdate=true
    return
  }
  if(key.endsWith('I364971769207063A0')){
    // Feather just the toe of the raised road into the two lower lanes.
    // Keep the median, parapets and upper spans at their surveyed heights.
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i),u=station(x,z),v=inland(x,z)
      if(u<333&&v>16&&v<42&&y>4&&y<4.94)
        p.setY(i,y+Math.min(1,(333-u)/13)*(4.17+.003*Math.max(0,v-27)-y))
    }
    p.needsUpdate=true
    return
  }
  const building=key.endsWith('B362421743601063A0')
  const clear=key.endsWith('I361821741303063A0')||building?stationWalk:
    key.endsWith('I362621755103063A0')?shangriLa:key.endsWith('I364481767703063A0')?stanford:undefined
  if(!clear)return
  const kept:number[]=[],tri=new Triangle()
  const panels=building?stationPanels(g,kept):undefined
  if(!building&&clear===stationWalk){
    // The rounded support immediately outside the escalator foot
    // stops up to 41 mm above the paving on the road side.
    for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-4.211)<.002&&
      p.getX(i)>-709.8&&p.getX(i)<-707.9&&p.getZ(i)>244.7&&p.getZ(i)<246.6)p.setY(i,4.147)
    // The taper of the garden-side crosshead starts at 8.973 m.
    // Preserve its full bearing and the road-side pier footprint,
    // but tuck the flare under the 9.89 m girder over the live lane.
    for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-8.973)<.004&&
      p.getX(i)>-671&&p.getX(i)<-667&&p.getZ(i)>283&&p.getZ(i)<287)p.setY(i,9.777)
    p.needsUpdate=true
  }
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    tri.a.fromBufferAttribute(p,a);tri.b.fromBufferAttribute(p,b);tri.c.fromBufferAttribute(p,c)
    if(clear===stationWalk&&spanSkin(tri,building))continue
    if(clear===stationWalk&&oldStairPanel(tri.a,building)&&oldStairPanel(tri.b,building)&&oldStairPanel(tri.c,building))continue
    if(panels?.trim(a,b,c))continue
    const cut=clear.findIndex(intersects=>intersects(tri))
    if(cut<0||clear===stationWalk&&!building&&[tri.a,tri.b,tri.c].every(outsideLiftGlass)){
      kept.push(a,b,c)
      continue
    }
    if(clear!==shangriLa)continue
    // Both B1 landing panels reach a few centimetres into the stair.
    // Seat their outer edge on the top riser instead of dropping whole
    // triangles, which would leave holes either side of the walking strip.
    const [x,y,z,X,,Z]=b1Stairs[cut]
    const l=Math.hypot(X-x,Z-z),u=(X-x)/l,v=(Z-z)/l
    const points=[tri.a,tri.b,tri.c]
    if(points.some(q=>Math.abs(q.y-y)>.012))continue
    const along=points.map(q=>(q.x-x)*u+(q.z-z)*v)
    if(Math.min(...along)>-1||Math.max(...along)>.3)continue
    for(const [j,id] of [a,b,c].entries()){
      const d=along[j]
      if(d>0)p.setXYZ(id,points[j].x-d*u,points[j].y,points[j].z-d*v)
    }
    kept.push(a,b,c)
    p.needsUpdate=true
  }
  panels?.finish()
  if(panels||kept.length!==index.count)g.setIndex(kept)
}
