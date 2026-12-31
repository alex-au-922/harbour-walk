import type {BufferAttribute,InterleavedBufferAttribute} from 'three'
import type {Kit,V} from '../model'
import type {P} from './atlas.ts'
import {treadCount} from './spans.ts'

type XZ=[number,number]
type Height=[number,number,number]
type Edge=(t:number)=>XZ

// Outer corners measured on the piazza sheet of B356701722402063A0.
// Its diagonal nosings connect stairs 237 and 301. The two walking
// strips have different runs but the same 3.1 m rise.
const left:XZ=[-142.15088,-28.68199],leftTop:XZ=[-140.084,-2.40309]
const right:XZ=[-164.78116,-1.43309],rightTop:XZ=[-163.23158,17.48598]

function line(a:XZ,b:XZ,offset=0):Edge{
  const dx=b[0]-a[0],dz=b[1]-a[1],s=offset/Math.hypot(dx,dz)
  return t=>[a[0]+t*dx-s*dz,a[1]+t*dz+s*dx]
}

const west=(d:number)=>line([-144.1,-26.6],[-142.2,-1.4],d)
const east=(d:number)=>line([-163,-3.6],[-161.5,14.8],d)
// Overlap the 2.18 m treads by 5 mm, just below the walking finish.
// Keep the two walking strips, support beams and upper handrails intact.
const runs=[line(left,leftTop),west(-1.085),west(1.085),east(-1.085),east(1.085),line(right,rightTop)]
const count=treadCount(25.27,3.1)
const height=(p:XZ,y:number):Height=>[p[0],y,p[1]]

// Identify the sloping cover by its surveyed footprint, not a mesh or
// triangle ordinal. The two edges of the soffit and the kerbs share a
// few coordinates with this patch but belong to separate surfaces.
export function piazzaCover(p:BufferAttribute|InterleavedBufferAttribute){
  let toe=false,head=false,interior=false
  const sheet=new Uint8Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<4.125||y>7.96||x>leftTop[0]+.005||z<left[1]-.005||z>rightTop[1]+.005)continue
    if(x<right[0]+.08191*(z-right[1])-.015)continue
    if(Math.abs(x-left[0])<.004&&Math.abs(z-left[1])<.004)toe=true
    if(Math.abs(x-rightTop[0])<.004&&Math.abs(z-rightTop[1])<.004)head=true
    if(x> -155&&x< -149&&z> -8&&z<1&&y>5&&y<7)interior=true
    sheet[i]=1
  }
  if(!toe||!head)return
  if(!interior){
    // The original 13 cm toe runs in a straight diagonal. The two
    // passages now recess its ends, exposing a thin free-standing blade.
    // The continuous first riser closes this edge down to the paving.
    for(let i=0;i<p.count;i++){
      const d=p.getZ(i)-left[1]+1.204*(p.getX(i)-left[0])
      if(p.getY(i)>4.29||Math.abs(d)>.055)sheet[i]=0
    }
  }
  return {sheet,steps:interior}
}

export function piazzaFlight(a:P,b:P){
  return Math.hypot(a.x+142.2,a.z+1.4,b.x+144.1,b.z+26.6)<.04||
    Math.hypot(a.x+161.5,a.z-14.8,b.x+163,b.z+3.6)<.04
}

// The handrail stanchions sit on a low stone string. Carry its bottom
// below even the lowest adjoining corner of each level tread.
export function piazzaRail(k:Kit,a:P,b:P,dx:number,dz:number){
  const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.56)
  const pos=(t:number,h:number):V=>[a.x+dx+t*(b.x-a.x),a.y+h+t*(b.y-a.y),a.z+dz+t*(b.z-a.z)]
  for(const [h,r] of [[1.012,.035],[.638,.021]])k.line(0xbac0c0,pos(0,h),pos(1,h),r)
  for(let i=0;i<=n;i++){
    const t=i/n
    k.line(0x909b9b,pos(t,.095),pos(t,1.015),.028)
    k.line(0x616868,pos(t,.099),pos(t,.162),.051)
  }
}

export function piazzaSteps(base:number,vertices:number[],faces:number[]){
  const quad=(a:Height,b:Height,c:Height,d:Height)=>{
    const i=base+vertices.length/3
    vertices.push(...a,...b,...c,...d)
    faces.push(i,i+1,i+2,i,i+2,i+3)
  }
  // A continuous level landing joins the last riser to the actual
  // diagonal edge of the gallery. Its depth tapers along the frontage.
  const top=(p:XZ):Height=>[p[0],7.301,
    leftTop[1]+(rightTop[1]-leftTop[1])*(p[0]-leftTop[0])/(rightTop[0]-leftTop[0])+.012]
  for(let j=0;j<5;j++){
    const a=runs[j],b=runs[j+1]
    quad(height(a(1),7.301),height(b(1),7.301),top(b(1)),top(a(1)))
    if(j%2)continue
    let previous=4.04
    for(let i=0;i<count;i++){
      const t=i/count,u=(i+1)/count,y=4.2+3.1*(t+u)/2
      const l=a(t),r=b(t),nextL=a(u),nextR=b(u)
      quad(height(l,y),height(r,y),height(nextR,y),height(nextL,y))
      quad(height(l,previous),height(r,previous),height(r,y),height(l,y))
      // Close the shallow reveal under the original masonry cap. The
      // walkway below it must still clear the sloping soffit.
      if(j===0||j===4){
        const edge=j===0?a:b
        const rim=(p:XZ)=>j===0
          ?Math.min(7.303,4.858+(p[1]+24.31)*.11864)
          :Math.min(7.303,4.818+(p[1]-1.63)*.17325)
        const start=edge(t),end=edge(u)
        quad(height(start,y),height(end,y),height(end,rim(end)),height(start,rim(start)))
      }
      previous=y
    }
    quad(height(a(1),previous),height(b(1),previous),height(b(1),7.301),height(a(1),7.301))
  }
}
