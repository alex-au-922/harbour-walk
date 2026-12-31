// Thin, sloping and cantilevered surfaces need a height-aware test. In
// particular the same map point may be a clear passage below a stair, the
// closed side of a stair or the walkway on top. Keep these triangles with
// the route data so a distant camera and unloaded detail tiles cannot make
// the sides disappear. Coordinates in the packed arrays are X,Z,Y in mm.
export type WalkWalls = {points:number[],triangles:number[]}

type Face = {
  p:number[]
  west:number
  east:number
  south:number
  north:number
  bottom:number
  top:number
}
const key=(x:number,z:number)=>x*4096+z
const cell=(x:number)=>Math.floor(x/2)
// Physical torso width. Larger route margins used to steer clear of props
// would otherwise seal the shoulder of the shallowest recessed doorways.
const radius=.18
const step=.21

function touches(x:number,z:number,u:number,v:number,r2:number){
  const a=u-x,b=v-z
  const t=Math.min(1,Math.max(0,-(x*a+z*b)/(a*a+b*b||1)))
  return (x+t*a)**2+(z+t*b)**2<r2
}

// Clip the three edges against the ankle and head planes. Each clipping
// plane can create one additional edge. Check these as well as the original
// edges, then the projected interior (for oblique faces wider than the body).
function intersects(p:number[],x:number,z:number,low:number,high:number,r2:number){
  let footX=NaN,footZ=NaN,headX=NaN,headZ=NaN
  for(let i=0;i<9;i+=3){
    const j=(i+3)%9,a=p[i+2]<=p[j+2]?i:j,b=i+j-a
    const y=p[a+2],h=p[b+2]
    if(y>high||h<low)continue
    const dx=p[b]-p[a],dz=p[b+1]-p[a+1]
    let u=p[a]-x,v=p[a+1]-z,s=p[b]-x,t=p[b+1]-z
    if(y<low){
      const f=(low-y)/(h-y)
      u+=f*dx
      v+=f*dz
      if(!Number.isNaN(footX)&&touches(u,v,footX,footZ,r2))return true
      footX=u
      footZ=v
    }
    if(h>high){
      const f=(high-h)/(h-y)
      s+=f*dx
      t+=f*dz
      if(!Number.isNaN(headX)&&touches(s,t,headX,headZ,r2))return true
      headX=s
      headZ=t
    }
    if(touches(u,v,s,t,r2))return true
  }
  const u=p[3]-p[0],v=p[4]-p[1],w=p[6]-p[0],s=p[7]-p[1],d=u*s-v*w
  if(Math.abs(d)<1e-9)return false
  const j=((x-p[0])*s-(z-p[1])*w)/d,k=((z-p[1])*u-(x-p[0])*v)/d
  if(j<0||k<0||j+k>1)return false
  const h=p[2]+j*(p[5]-p[2])+k*(p[8]-p[2])
  return h>=low&&h<=high
}

export class SurveyWalls {
  private cells=new Map<number,Face[]>()
  constructor({points,triangles}:WalkWalls){
    for(let i=0;i<triangles.length;i+=3){
      const p:number[]=[]
      for(let j=i;j<i+3;j++){
        const t=triangles[j]*3
        p.push(points[t]/1000,points[t+1]/1000,points[t+2]/1000)
      }
      const face={p,west:Math.min(p[0],p[3],p[6]),east:Math.max(p[0],p[3],p[6]),
        south:Math.min(p[1],p[4],p[7]),north:Math.max(p[1],p[4],p[7]),
        bottom:Math.min(p[2],p[5],p[8]),top:Math.max(p[2],p[5],p[8])}
      for(let x=cell(face.west-radius);x<=cell(face.east+radius);x++){
        for(let z=cell(face.south-radius);z<=cell(face.north+radius);z++){
          const id=key(x,z),bin=this.cells.get(id)
          if(bin)bin.push(face)
          else this.cells.set(id,[face])
        }
      }
    }
  }
  hit(x:number,y:number,z:number,r:number,height:number){
    const bin=this.cells.get(key(cell(x),cell(z)))
    if(!bin||height<=step)return false
    r=Math.min(radius,Math.max(.001,r))
    const low=y+step,high=y+height
    for(const a of bin){
      if(x+r<=a.west||x-r>=a.east||z+r<=a.south||z-r>=a.north||low>=a.top||high<=a.bottom)continue
      if(intersects(a.p,x,z,low,high,r*r))return true
    }
    return false
  }
}

