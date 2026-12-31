import type {Edge} from './atlas.ts'
import {coastArea} from './bounds.ts'

type Mark=[x:number,z:number,u:number,v:number,length:number,r:number,type:number,style?:number]
type Road={kind:number;w:number;line:number[];x0:number;z0:number;x1:number;z1:number}
type Stripe=[x:number,z:number,u:number,v:number,len:number,r:number]
type Finish='signal'|'studs'|'zebra'|'bus'|'left'|'right'|'give'|'dashes'|'slab'

// Classify visible markings by surveyed endpoint, not by graph index or by
// the fact that a way can be crossed. Directions are for A looking toward B.
// Yellow signals, short yellow bus-bay bars and white warnings are distinct.
// Leave unconfirmed vehicle entrances unstriped.
const key=(x:number,z:number)=>Math.round(x*10)*100000+Math.round(z*10)
const sites=new Map<number,Finish>()
function set(style:Finish,...sitesAt:[number,number][]){
  for(const [x,z] of sitesAt)sites.set(key(x,z),style)
}
set('signal',[1042.6,-767.3],[1028.3,-753.2],[-398.3,115.3],[-408.8,116.2],
  [-252.4,144.9],[-263.1,124.6],[-283.4,156.5],[-304.7,114.8],[-303.8,123.6],
  [-312.7,148.6],[10.2,116.9],[10.9,109.9],[-.2,97.9],[-868.8,548.8],[-857.2,549],
  [-873.3,530],[-812,494.1],[-867.1,524.3])
set('left',[1036.2,-747.8],[1131.6,-694.6],[866.8,-818.5],[990.5,-751.7],
  [-694.4,303.5],[-703.8,403.6],[-657.3,215.4],[-588.9,173.2])
set('right',[1036.5,-725.2],[1064.8,-727.6],[1060.9,-719.9],[948.1,-757.6],
  [878.1,-831.3],[986.8,-741.3],[-122.9,104.1],[-180.7,142.3],[-805,512.1],
  [-700.6,411],[-650.1,207.5],[-574.5,165.8])
set('bus',[1037.4,-803.2],[1033,-794],[1038.4,-805.2],[1013.5,-795.6],
  [80.5,80.3],[65.3,83.7],[73.1,81.9],[57.6,85.5],[82.5,86])
set('give',[-720.1,403.6])
set('dashes',[-753.2,426.9])
set('slab',[-371.8,117.7],[-317,115])
const dotted=new Set([key(1036.2,-747.8),key(-574.5,165.8),key(-588.9,173.2)])
const yieldRoad=key(-122.9,104.1)

// Shallow, raised refuges extend along the carriageway on both sides
// of the through path. The channel at a bus shelter has a much narrower
// end. One set of shapes feeds paint placement and the rendered kerb.
const refuges=new Map<number,number>()
for(const [x,z,treatment] of [
  [1.2,99.4,1],[-405.9,115.9,1],[-803.6,510.8,2],[-868.4,525.5,2],
  [-703.3,404.6,3],[-654,213.3,3],[-585.8,171.6,3],[-304,121.4,4]
])refuges.set(key(x,z),treatment)
function islandShapes({line}:Edge){
  const a=line[0],b=line.at(-1)!,style=refuges.get(key(a.x,a.z))
  const records:Mark[]=[]
  if(style){
    const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
    if(l>0){
      const u=-dz/l,v=dx/l,reach=l>3.4?1.52:1.96
      records.push([(a.x+b.x)*.5-u*reach,(a.z+b.z)*.5-v*reach,u,v,2*reach,l*.5+.59,6,style])
      return records
    }
  }
  const terminal=a.x>35&&a.x<95&&a.z>13&&a.z<95
  for(let i=1;i<line.length;i++){
    const {x,z}=line[i-1],dx=line[i].x-x,dz=line[i].z-z,l=Math.hypot(dx,dz)
    if(l>0)records.push([x,z,dx/l,dz/l,l,.59,6,terminal?5:0])
  }
  return records
}

function contains(routes:Stripe[],x:number,z:number){
  for(const [a,b,u,v,l,r] of routes){
    const t=Math.min(l,Math.max(0,(x-a)*u+(z-b)*v))
    if((x-a-t*u)**2+(z-b-t*v)**2<r*r)return true
  }
  return false
}

// Use exactly the same round-ended ribbons and refuge cutouts as GLSL.
// A patch clipped by the shader on a bend can leave little triangles of
// paint. Measure clear strips once, then fit complete bars to the longest
// continuous run. Extra inset bounds the unsampled distance within a cell.
export function crossingPlanner(roads:Road[],edges:Edge[]){
  const plans=new Map<Edge,Mark[]>()
  const islands:Mark[]=[]
  for(const e of edges)if(e.kind===6&&coastArea(e.line[0].x,e.line[0].z)){
    const shapes=islandShapes(e)
    plans.set(e,shapes)
    islands.push(...shapes)
  }
  function fit(edge:Edge,output:Mark[]){
    const a=edge.line[0],b=edge.line.at(-1)!,dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    if(!length)return
    const id=key(a.x,a.z),site=sites.get(id)
    const finish=edge.kind===30?(site==='signal'?site:'studs'):edge.kind===31?'zebra':site
    if(!finish)return
    const u=dx/length,v=dz/length
    const lanes:Stripe[]=[],avoid:Stripe[]=[]
    const cx=(a.x+b.x)*.5,cz=(a.z+b.z)*.5,limit=length*.5+2.6
    function add(rows:Stripe[],x:number,z:number,X:number,Z:number,r:number){
      if(Math.max(x,X)<cx-limit-r||Math.min(x,X)>cx+limit+r||Math.max(z,Z)<cz-limit-r||Math.min(z,Z)>cz+limit+r)return
      const l=Math.hypot(X-x,Z-z)
      if(l>0)rows.push([x,z,(X-x)/l,(Z-z)/l,l,r])
    }
    for(const {kind,w,line,x0,z0,x1,z1} of roads){
      if(kind<0||x0>cx+limit+w/2||x1<cx-limit-w/2||z0>cz+limit+w/2||z1<cz-limit-w/2)continue
      for(let j=2;j<line.length;j+=2)add(lanes,line[j-2],line[j-1],line[j],line[j+1],w/2-.45)
    }
    for(const [x,z,U,V,l,r] of islands)add(avoid,x,z,x+U*l,z+V*l,r+.45)
    function clear(half:number){
      let start=0,end=0,lo=0
      const n=Math.ceil(length/.07),m=Math.ceil(half/.045)
      for(let i=0;i<=n;i++){
        const pos=i*length/n
        for(let j=-m;j<=m;j++){
          const t=j*half/m,x=a.x+pos*u-t*v,z=a.z+pos*v+t*u
          if(!contains(lanes,x,z)||contains(avoid,x,z)){lo=i+1;break}
        }
        if(i-lo>end-start){start=lo;end=i}
      }
      return [length*start/n,length*end/n]
    }
    function strip(pos:number,offset:number,len:number,half:number,type:number,reverse=false){
      output.push([a.x+pos*u-offset*v,a.z+pos*v+offset*u,reverse?-u:u,reverse?-v:v,len,half,type])
    }
    function rows(from:number,to:number,pitch:number,width:number,draw:(pos:number)=>void){
      const count=1+Math.floor((to-from-width)/pitch)
      for(let i=0;i<count;i++)draw(.5*(from+to-width+(2*i-count+1)*pitch))
    }
    if(finish==='slab'){
      strip(0,0,length,1.66,11)
      return
    }
    if(finish==='left'||finish==='right'){
      for(const half of [1.27,1.12,.96,.8]){
        const [low,high]=clear(half)
        if(high-low<1.86*half)continue
        const h=.76*half,pad=Math.min(.18,(high-low-2*h)*.25)
        strip(low+pad,0,h,half,finish==='left'?8:9)
        strip(high-pad,0,h,half,finish==='left'?9:8,true)
        break
      }
    }
    if(finish==='signal'||finish==='studs'||finish==='zebra'||finish==='bus'||dotted.has(id)){
      const marked=finish==='signal',bus=finish==='bus',zebra=finish==='zebra'
      const paint=bus||zebra||marked
      const radius=bus?1.08:zebra?1.6:marked?1.762:1.64
      for(const ratio of [1,.88,.72,.6]){
        const half=radius*ratio,[low,high]=clear(half)
        if(high-low<(paint?1.27:.91)&&ratio>.61)continue
        const width=bus?.29:paint?.42:.2
        rows(low,high,bus?.68:paint?.92:.78,width,t=>{
          if(paint)strip(t,0,width,marked?half-.302:half,marked?5:bus?7:3)
          if(marked||!paint)for(const j of [-1,1])strip(t+(width-.2)/2,j*(half-.082),.2,.082,4)
        })
        break
      }
    }
    if(finish==='give'||finish==='dashes'||id===yieldRoad){
      const [low,high]=clear(1.39),mid=(low+high)/2
      if(high-low<1.6)return
      for(const j of (finish==='dashes'?[1]:[1,1.29]))
        rows(low,high,.91,.47,t=>strip(t,j,.47,.072,4))
      if(finish==='dashes')return
      // Three thin strokes form a hollow give-way triangle, directed at
      // approaching traffic. Clear of any edge lettering.
      const half=Math.min(.66,(high-low)/2-(id===yieldRoad?1.24:.08))
      if(half<.38)return
      strip(mid-half,.45,2*half,.055,4)
      const run=Math.hypot(half,1.48)
      for(const j of [-1,1])output.push([a.x+mid*u+1.03*v,a.z+mid*v-1.03*u,
        (u*half*j-v*1.48)/run,(v*half*j+u*1.48)/run,run,.055,4])
    }
  }
  return (edge:Edge)=>{
    const known=plans.get(edge)
    if(known)return known
    const marks:Mark[]=[]
    fit(edge,marks)
    plans.set(edge,marks)
    return marks
  }
}
