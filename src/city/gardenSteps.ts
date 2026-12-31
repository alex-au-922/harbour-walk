import type { Atlas, Edge } from './atlas.ts'
import { treadCount, typeWidth } from './spans.ts'

// Four short flights share their 5 m elevation cells with both approaches.
// Replace only those sixteen coarse cells. Samples shrink to their original
// height at all four boundaries to join the adjacent triangles exactly.
const count=50,row=count+1,spacing=10/count
export type GardenPatch={x:number,z:number,height:Float32Array}
const clamp=(v:number)=>Math.max(0,Math.min(v,1))
const ease=(t:number)=>t*t*(3-2*t)
export const gardenRail={returnLength:.3,footing:.2}
export function gardenFlight(e:Edge){
  if(e.kind!==12||e.name!=='梳士巴利花園樓梯'||e.line.length!==2)return false
  const [a,b]=e.line
  return a.z>=68&&a.z<=97&&a.x>=-373&&a.x<=-307&&Math.abs(a.y-b.y)>.01
}
// Interpolate between the original edge vertices and the two landings.
// Balance the steepest uphill and downhill grades in each of eight directions.
// The enclosed sides of the stair bed never pull the open path up a riser.
const fixed=0,open=1,cheek=2
const neighbours=[-row,-1,1,row,-row-1,-row+1,row-1,row+1]
function easeBanks(height:Float32Array,mask:Uint8Array){
  for(let pass=0;pass<48;pass++)for(let k=row;k<height.length-row;k++){
    if(mask[k]!==open)continue
    let lo=0,hi=0
    for(let m=0;m<8;m++){
      const q=k+neighbours[m]
      if(mask[q]===cheek)continue
      const delta=(height[q]-height[k])*(m<4?1:Math.SQRT1_2)
      lo=Math.min(lo,delta)
      hi=Math.max(hi,delta)
    }
    height[k]+=(lo+hi)*.5
  }
}
export function gardenPatches(atlas:Atlas){
  const patches:GardenPatch[]=[]
  for(const e of atlas.paths.edges){
    if(!gardenFlight(e))continue
    const [a,b]=e.line
    const low=a.y<b.y?a:b,high=a.y<b.y?b:a
    const run=Math.hypot(high.x-low.x,high.z-low.z),rise=high.y-low.y
    const u=(high.x-low.x)/run,v=(high.z-low.z)/run,n=treadCount(run,rise)
    const depth=run/n,top=high.y-rise/(2*n)-.012
    const x=5*Math.round((low.x+high.x)/10)-5,z=5*Math.round((low.z+high.z)/10)-5
    const height=new Float32Array(row*row),mask=new Uint8Array(height.length)
    const half=typeWidth(e)*.5
    for(let j=0;j<=count;j++)for(let i=0;i<=count;i++){
      const X=x+i*spacing,Z=z+j*spacing,h=atlas.ground(X,Z)
      const along=(X-low.x)*u+(Z-low.z)*v,side=Math.abs((X-low.x)*v-(Z-low.z)*u)
      const k=j*row+i
      height[k]=h
      if(!i||!j||i===count||j===count)continue
      if(side>half+.01||along<-.14||along>run+spacing){
        mask[k]=open
        continue
      }
      // Hold the earth below every nosing, then roll it up to the back
      // of the last tread. Preserve the clear landing beyond each end.
      const base=low.y+.004+rise*Math.max(0,along-depth*.5-.13)/run
      const lift=ease(clamp((along-run+depth*.89)/(depth*.89-.11)))
      const bed=base+(top-base)*lift
      height[k]=bed+.009*(1-clamp(along/run))
      mask[k]=side<.46?fixed:cheek
    }
    easeBanks(height,mask)
    patches.push({x,z,height})
  }
  return patches
}

// Same diagonal and vertex buffer as the visible height field.
export function gardenHeight(patches:GardenPatch[],x:number,z:number){
  for(const p of patches){
    if(x<p.x||x>=p.x+10||z<p.z||z>=p.z+10)continue
    const u=(x-p.x)/spacing,v=(z-p.z)/spacing
    const i=Math.floor(u),j=Math.floor(v),dx=u-i,dz=v-j,k=i+j*row,h=p.height
    return dx+dz<1?h[k]+(h[k+1]-h[k])*dx+(h[k+row]-h[k])*dz:
      h[k+row+1]+(h[k+row]-h[k+row+1])*(1-dx)+(h[k+1]-h[k+row+1])*(1-dz)
  }
}

export function gardenMesh(patches:GardenPatch[],x:number,z:number,n:number,m:number,positions:Float32Array,triangles:Uint16Array|Uint32Array){
  const local=patches.filter(p=>p.x>=x&&p.z>=z&&p.x+10<=x+5*n&&p.z+10<=z+5*m)
  if(!local.length)return
  const pos=new Float32Array(positions.length+3*local.length*row*row)
  const idx=new Uint16Array(triangles.length+6*local.length*(count*count-4))
  pos.set(positions)
  let a=positions.length,b=0
  for(let k=0;k<triangles.length;k+=6){
    const h=3*triangles[k],X=positions[h],Z=positions[h+2]
    if(local.some(p=>X>=p.x&&X<p.x+10&&Z>=p.z&&Z<p.z+10))continue
    for(let i=0;i<6;i++)idx[b++]=triangles[k+i]
  }
  for(const p of local)for(let j=0;j<=count;j++)for(let i=0;i<=count;i++){
    const k=a/3
    pos[a++]=p.x+spacing*i;pos[a++]=p.height[j*row+i];pos[a++]=p.z+spacing*j
    if(i<count&&j<count){
      idx[b++]=k;idx[b++]=k+row;idx[b++]=k+1
      idx[b++]=k+1;idx[b++]=k+row;idx[b++]=k+row+1
    }
  }
  return {pos,idx}
}
