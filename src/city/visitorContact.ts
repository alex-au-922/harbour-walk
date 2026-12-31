import type {P} from './atlas.ts'

// Player body radius 0.29 m, coat and shoulders of a visitor 0.27 m.
// Only the current local sample is solid. Prediction influences which
// side to pass on, never the distance at which a visitor blocks the path.
export const personalSpace=.56
export type VisitorBody=P & {vx:number,vz:number,previous?:P}

type Contact={body:VisitorBody,t:number}
export function firstContact(from:P,to:P,visitors:readonly VisitorBody[],radius=personalSpace,relative=false):Contact|undefined{
  let first:Contact|undefined
  for(const b of visitors){
    const start=relative?b.previous:b
    if(!start)continue
    const x=from.x-start.x,z=from.z-start.z
    const dx=to.x-b.x-x,dz=to.z-b.z-z
    const a=dx*dx+dz*dz
    if(a<1e-12)continue
    const along=x*dx+z*dz
    // Walking away or tangent must also work when unpausing in a crowd.
    if(along>=-1e-10)continue
    const c=x*x+z*z-radius*radius
    const discriminant=along*along-a*c
    if(discriminant<=1e-12)continue
    const t=Math.max(0,(-along-Math.sqrt(discriminant))/a)
    if(t>=1||t>=(first?.t??1))continue
    if(Math.abs((1-t)*(from.y-start.y)+t*(to.y-b.y))<1.45)first={body:b,t}
  }
  return first
}

// On a slow frame a walker can cross the guide's segment and be clear
// by the time it ends. Shorten the step until both swept paths are free.
export function crossingStep(from:P,to:P,people:readonly VisitorBody[]){
  let q=to
  for(let i=0;i<6;i++){
    if(!firstContact(from,q,people,personalSpace,true))return q
    q={x:(from.x+q.x)/2,y:(from.y+q.y)/2,z:(from.z+q.z)/2}
  }
  return from
}

const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z)
const occupied=(p:P,b:P,r=personalSpace)=>Math.abs(p.y-b.y)<1.45&&(p.x-b.x)**2+(p.z-b.z)**2<r*r-1e-9
// An arrival or a moving visitor can coincide with a stationary player.
// Omit that silhouette locally until it clears. It must neither displace
// the player nor change the walk seen elsewhere. Fixed groups still need
// openArrival so a map pin can be resolved onto a free spot.
export const insidePlayer=(player:P,p:P)=>occupied(player,p)
type Floor=(from:P,x:number,z:number)=>P|undefined

// The map point can land in one or more overlapping shoulder circles.
// Try the nearest boundary first and keep only exits on connected floor.
export function openArrival(p:P,people:readonly VisitorBody[],floor:Floor){
  const hit=people.find(b=>occupied(p,b))
  if(!hit)return p
  let best=Infinity,spot:P|undefined
  const r=personalSpace+.012
  const start=Math.atan2(p.z-hit.z,p.x-hit.x)
  for(let i=0;i<32;i++){
    const angle=start+i*Math.PI/16,dx=Math.cos(angle),dz=Math.sin(angle)
    let d=0
    for(let j=0;j<people.length;j++){
      const q={x:p.x+d*dx,y:p.y,z:p.z+d*dz}
      const b=people.find(b=>occupied(q,b,r))
      if(!b)break
      const x=b.x-p.x,z=b.z-p.z,side=x*dz-z*dx
      d=x*dx+z*dz+Math.sqrt(Math.max(0,r*r-side*side))
    }
    if(d>=best||d>2)continue
    const q=floor(p,p.x+d*dx,p.z+d*dz)
    if(!q||people.some(b=>occupied(q,b)))continue
    best=d;spot=q
    if(i===0&&d<=r-distance(p,hit)+1e-6)break
  }
  return spot
}

// Look around the whole group before stepping between two shoulders.
// Search a short strip of walkable floor with the route as its axis.
// As soon as the exit is visible, discard the unnecessary grid points.
export function aroundVisitors(from:P,goal:P,people:readonly VisitorBody[],floor:Floor):P[]|undefined{
  const length=distance(from,goal)
  if(length<.001)return [goal]
  const dx=(goal.x-from.x)/length,dz=(goal.z-from.z)/length
  const clear=(a:P,b:P)=>{
    if(firstContact(a,b,people))return false
    const q=floor(a,b.x,b.z)
    return q&&Math.abs(q.y-b.y)<.45
  }
  const queue=[{p:from,i:0,j:0,cost:0,score:length,path:[] as P[]}]
  const seen=new Set<number>([0])
  while(queue.length){
    let next=0
    for(let k=1;k<queue.length;k++)if(queue[k].score<queue[next].score)next=k
    const [node]=queue.splice(next,1)
    const {p,i,j,cost,path}=node
    if(clear(p,goal)){
      const result=[...path,goal]
      for(let k=result.length-2;k>=0;k--)if(clear(result[k-1]??from,result[k+1]))result.splice(k,1)
      return result
    }
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
      const key=u*32+v
      if(u< -3||u*.3>length+.6||Math.abs(v)>8||seen.has(key))continue
      const x=from.x+.3*(dx*u-dz*v),z=from.z+.3*(dz*u+dx*v)
      const q=floor(p,x,z)
      if(!q||firstContact(p,q,people,personalSpace+.026))continue
      seen.add(key)
      const d=cost+distance(p,q)
      queue.push({p:q,i:u,j:v,cost:d,score:d+distance(q,goal)*1.15,path:[...path,q]})
    }
  }
}

// Sweep the whole step, including 12× sightseeing. Slide along the tangent
// at the first shoulder. Never teleport to the far side of a blocked group.
// The terrain callback must validate the adjusted path against rails,
// stairs, cars and land. A correction is not allowed to tunnel back in.
export function passVisitors(from:P,to:P,visitors:readonly VisitorBody[],
  floor:(x:number,z:number)=>P|undefined,guide=false,heading?:P):P{
  if(!visitors.length)return to
  const hit=firstContact(from,to,visitors)
  if(!hit)return to
  const {body,t}=hit
  const dx=to.x-from.x,dz=to.z-from.z
  const x=from.x+t*dx,z=from.z+t*dz
  const separation=Math.hypot(x-body.x,z-body.z)
  if(separation<1e-6)return from
  const tx=(body.z-z)/separation,tz=(x-body.x)/separation
  const length=Math.hypot(dx,dz)
  // The next guide sample is on the centreline, often *behind* the
  // shoulder we have just passed. Use the onward route to choose a
  // consistent tangent until the centreline is reachable again.
  const along=heading ? (heading.x-from.x)*tx+(heading.z-from.z)*tz : dx*tx+dz*tz
  const cross=body.vx*tx+body.vz*tz
  const side=Math.abs(along)>.025*length?Math.sign(along):cross>.12?-1:1
  const slide=(1-t)*Math.min(length,Math.max(Math.abs(along),(guide?.83:.41)*length))
  const check=(offset:number)=>{
    const q=floor(x+tx*offset,z+tz*offset)
    if(!q||(q.x-from.x)**2+(q.z-from.z)**2>length*length+1e-6)return
    const stop=firstContact(from,q,visitors)
    return !stop||stop.t>1-1e-6?q:undefined
  }
  return check(side*slide)??(guide||Math.abs(along)<.18*length?check(-side*slide):undefined)
    ??(t>1e-5?check(0):undefined)??from
}

