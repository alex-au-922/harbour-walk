import type { Atlas, Edge, P, Walls } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// Surveyed switchbacks beside Central piers 7 and 8. The rise at each
// turn belongs to one flight only. Share its actual end with the landing
// and both guards, including where two decks have the same plan position.
const half=1.04
function tower(ox:number,oz:number,dx:number,dz:number,sign:number,
               turn:number,width:number,back:number,end:number,mid:number,top:number,lower=5.8){
  const len=Math.hypot(dx,dz),c=dx/len,s=dz/len,yaw=-Math.atan2(s,c)
  const local=(x:number,z:number)=>({x:c*(x-ox)+s*(z-oz),z:sign*(c*(z-oz)-s*(x-ox))})
  const world=(x:number,y:number,z:number)=>({x:ox+c*x-sign*s*z,y,z:oz+s*x+sign*c*z})
  const far=len-.53,near=turn+.53,front=turn-1.08,rear=len+1.1
  const landing=7.5,halfway=len/2
  const posts=[[front+.1,width-half],[rear-.1,width+half-.1],[rear-.1,-half+.1]]
  const sections=(ground:number)=>[
    [0,halfway,-half,half,ground,lower],
    [halfway,far,-half,half,lower,landing],
    [far,rear,-half,width+half,landing,landing],
    [near,far,width-half,width+half,mid,landing],
    [front,near,back-half,width+half,mid,mid],
    [near,end,back-half,back+half,mid,top],
    [end,end+1.07,back-half,back+half,top,top]
  ]
  const rails=(ground:number,add:(a:P,b:P)=>void)=>{
    const line=(x:number,y:number,z:number,u:number,h:number,v:number)=>add(world(x,y,z),world(u,h,v))
    for(const r of [half-.05,.05-half]){
      line(0,ground,r,halfway,lower,r)
      line(halfway,lower,r,far,landing,r)
      line(near,mid,width+r,far,landing,width+r)
      line(near,mid,back+r,end,top,back+r)
      line(end,top,back+r,end+1.02,top,back+r)
    }
    const turnRail=(a:number,b:number,y:number,z:number,v:number)=>{
      const lo=z-half+.05,hi=v+half-.05
      line(a,y,lo,b,y,lo)
      line(b,y,lo,b,y,hi)
      line(b,y,hi,a,y,hi)
      line(a,y,z+half-.05,a,y,v-half+.05)
    }
    turnRail(far,rear-.05,landing,0,width)
    turnRail(near,front+.05,mid,back,width)
    line(end+1.02,top,back-half+.05,end+1.02,top,back+half-.05)
  }
  const opening={x:Math.max(4.5,near+1),z:3.16}
  return {ox,oz,c,s,yaw,local,world,opening,front,rear,near,far,width,back,end,mid,top,sections,rails,posts}
}
export const pierTowers=[
  tower(897.6,-745.6,-6.6,2.8,1,2.46,3.31,.35,7.68,10.5,13),
  tower(865.3,-758.1,3.1,6.6,-1,2.23,3.675,.46,7.64,10.5,13),
  tower(807.4,-785,-6.8,2.9,1,2.43,3.18,.73,7.39,10.3,12.9),
  tower(775.2,-798.6,3.6,8,-1,4.27,4.07,1.16,9.04,10.3,12.9,5.85)
]
// At Pier 8 the old building footprint crosses the public space beneath
// the return flight. Intersect the two outline segments with the same
// open bay cut by terminalShell, retaining a closed hall behind the stair.
export function pierEightCorner(w:Walls,x:number,z:number,u:number,v:number){
  const front=x===801&&z===-787.3&&u===805&&v===-785.9
  const side=x===805&&z===-785.9&&u===796.3&&v===-765.1
  if(!front&&!side)return false
  const t=pierTowers[2],axis=front?'z':'x'
  const a=t.local(x,z)[axis],b=t.local(u,v)[axis]
  const f=(t.opening[axis]-a)/(b-a)
  const i=x+f*(u-x),j=z+f*(v-z)
  const corner=t.world(t.opening.x,0,t.opening.z)
  if(front){
    w.add(x,z,i,j)
    w.add(i,j,corner.x,corner.z)
  }else{
    w.add(corner.x,corner.z,i,j)
    w.add(i,j,u,v)
  }
  return true
}

export function pierTowerEdge(e:Edge){
  const {x,z,y}=e.line[0]
  if(x<770||x>900||z< -803||z> -730)return false
  if(e.kind===12)return true
  // The terminal assemblies supply the upper galleries and their
  // contacts, including the level side passage beside the central stair.
  return e.kind===1&&(y>=13||y>=7.49&&e.length<.7||y>10.7&&e.name==='中環７號碼頭')||
    e.kind===2&&y>10.7&&(e.name==='中環７號碼頭天橋'||e.name==='中環８號碼頭天橋'||e.name==='中環碼頭天橋')
}

export function towerBarriers(atlas:Atlas,m:Barriers){
  for(const t of pierTowers){
    t.rails(atlas.ground(t.ox,t.oz),(a,b)=>m.span(a.x,a.z,a.y,b.x,b.z,b.y,.052,-.22,1.1))
    for(const [x,z] of t.posts){
      const p=t.world(x,0,z)
      m.box(p.x,p.z,t.yaw,.18,.18,3.6,x<t.near?t.mid:15.06)
    }
  }
}

// Below a switchback the back wall can be less than a metre away.
// A camera swung around the flight would look back into the terminal.
export function belowReturn(X:number,Y:number,Z:number){
  if(Y>5.1||X<770||X>901||Z< -803||Z> -736)return false
  for(const t of pierTowers){
    const {x,z}=t.local(X,Z)
    if(x>=t.front-.2&&x<=t.rear+.2&&z>=half&&z<=t.width+half+.2)return true
  }
  return false
}

export function towerFloor(atlas:Atlas,X:number,Z:number,previous:number){
  if(X<770||X>901||Z< -803||Z> -736)return
  for(const t of pierTowers){
    const {x,z}=t.local(X,Z)
    if(x< -1.78||x>t.end+1.35||z< -half-.28||z>t.width+half+.28)continue
    if(x<0){
      if(Math.abs(z)<=half&&previous<5)return atlas.ground(X,Z)
      continue
    }
    for(const [a,b,u,v,h,k] of t.sections(atlas.ground(t.ox,t.oz))){
      if(x<a||x>b||z<u||z>v)continue
      const y=h+(k-h)*(x-a)/(b-a)
      if(Math.abs(y-previous)<.49)return y
    }
    // The first flight has a solid plinth. The open return above the
    // promenade leaves the underlying pedestrian route at street level.
    if(previous>5.1||x<=t.far+.26&&Math.abs(z)<half+.26)return null
  }
}


// An oblique input against the guard still has a component along it.
// Project onto the flight and then the transverse landing direction.
export function towerSlide(X:number,Z:number,dx:number,dz:number){
  if(X<770||X>901||Z< -803||Z> -736)return
  for(const t of pierTowers){
    const {x,z}=t.local(X,Z)
    if(x< -.42||x>t.end+1.35||z< -half-.28||z>t.width+half+.28)continue
    const {c,s}=t,u=dx*c+dz*s,v=dz*c-dx*s
    return [[u*c,u*s],[-v*s,v*c]].filter(([a,b])=>a*a+b*b>1e-10)
  }
}
