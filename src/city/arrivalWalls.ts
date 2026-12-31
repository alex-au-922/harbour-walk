import type { Walls } from './atlas.ts'

type Corner={x:number;z:number;next:Corner[];seen?:boolean}
type Loop={a:number;b:number;c:number;d:number;points:Corner[]}
const footprints=new WeakMap<Walls,{size:number;loops:Loop[]}>()

// Walls are undirected edges in arbitrary order. Only a whole component
// with two neighbours at every corner is unambiguously a closed footprint.
// A railing, an opening or a branched junction must not seal a pavement.
function outlines(walls:Walls){
  const size=walls.segments.length,known=footprints.get(walls)
  if(known?.size===size)return known.loops
  const vertices=new Map<string,Corner>(),loops:Loop[]=[]
  const vertex=(x:number,z:number)=>{
    const key=Math.round(x*1000)+','+Math.round(z*1000)
    let p=vertices.get(key)
    if(!p)vertices.set(key,p={x,z,next:[]})
    return p
  }
  for(const [x,z,u,v] of walls.segments){
    const p=vertex(x,z),q=vertex(u,v)
    if(p===q||p.next.includes(q))continue
    p.next.push(q);q.next.push(p)
  }
  for(const start of vertices.values()){
    if(start.seen||start.next.length!==2)continue
    const points:Corner[]=[]
    let a=start.x,b=start.z,c=a,d=b,p=start
    while(!p.seen&&p.next.length===2){
      p.seen=true
      a=Math.min(a,p.x);b=Math.min(b,p.z)
      c=Math.max(c,p.x);d=Math.max(d,p.z)
      const last=points.at(-1)
      points.push(p)
      p=p.next[p.next[0]===last?1:0]
    }
    if(p===start&&points.length>2)loops.push({a,b,c,d,points})
  }
  footprints.set(walls,{size,loops})
  return loops
}

export function enclosed(walls:Walls,x:number,z:number){
  for(const {a,b,c,d,points} of outlines(walls)){
    if(x<a||x>c||z<b||z>d)continue
    let inside=false
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const p=points[j],q=points[i]
      if((p.z>z)!==(q.z>z)&&x<p.x+(q.x-p.x)*(z-p.z)/(q.z-p.z))inside=!inside
    }
    if(inside)return true
  }
  return false
}
