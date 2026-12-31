import { fitDomePaving } from './domeWalk.ts'
import {bay} from './coverage.ts'
import {prepareSalisbury} from './salisbury.ts'
import type { Atlas, P } from './atlas.ts'
import { terminalFrame,rightDoor } from './terminal.ts'
import { limits, places, width } from './city.ts'
import { easternBank } from './shoreWalk.ts'

// The 5 m terrain grid sometimes follows a terrace or rooftop instead of the
// surveyed entrance below it. Limit excavation to verified approach corridors.
// The return value is the maximum correction in metres for this neighbourhood.
function allowance(x:number,y:number,z:number,kind:number){
  // The two lower entrances beneath the double-deck promenade have their
  // own surveyed paving level. Ignore the upper concourse in this pass.
  if(z>=-64&&z<=-43&&x>=-72&&x<=0&&y>=2.5&&y<4&&[1,12].includes(kind))return 1.1
  if(z>200){
    if(y<2.6||y>30)return 0
    // Haiphong Road and the south, Nathan Road, Canton Road and north gates.
    if(x>=-234&&x<=41&&z>=470&&z<=615&&y>4.3)return 23
    if(x>=-232&&x<=-175&&z>=595&&z<=893&&y>8)return 15
    if(x>=34&&x<=78&&z>=690&&z<=960&&y>=6)return 16
    if(x>=-58&&x<=0&&z>=950&&z<=1048&&y>=6)return 10
    // Surface stairs east of Nathan Road, not the below-grade station exits.
    if(kind===12&&x>=-560&&x<=115&&z>=455&&z<=1045&&y>=4&&y<25)return 14
    // Salisbury Road, Cheong Wan Road and the Science Museum steps.
    if(y<8&&((x>=-867&&x<=-700&&z>=225&&z<=400)||
       (x>=-1170&&x<=-990&&z>=936&&z<=985)||
       (x>=-785&&x<=-740&&z>=811&&z<=862)||(x>=-1034&&x<=-1000&&z>=860&&z<=889)))return 7
  }else if(z< -600){
    // Man Kwong Street has several superimposed pier decks.
    if(x>=1224&&x<=1285&&z>=-672&&z<=-633&&y>=3.2&&y<=6)return 7
    if(kind!==12)return 0
    // Clear five short lower flights on the Central pier promenade.
    if(x>=922&&x<1122&&z>=-750&&z< -668&&y>=3.5&&y<5)return .9
    if(x>=1049&&x<=1090&&z>=-1545&&z<=-1505&&y>=6&&y<15)return 5
    if(x>=1298&&x<=1337&&z>=-1548&&z<=-1510&&y>8&&y<=22)return 9
    if(x>=1692&&x<=1976&&z>=-1320&&z<=-1080&&y>=20&&y<=87)return 8
  }
  return 0
}

const spacing=5, stride=width/spacing+1
const index=(i:number,j:number)=>i-limits.east/spacing+(j-limits.south/spacing)*stride
type Post={d2:number;level:number;min:number}
type Changes=Map<number,Post>

// Use the nearest surveyed grade in the stair cell. Outside the cell, blend
// back into the hillside with a smooth shoulder shared by neighbouring paths.
function sample(grid:Uint16Array,changes:Changes,x:number,y:number,z:number,limit:number,atlasGap:number){
  const radius=12+.9*Math.min(limit,8+atlasGap)
  for(let j=Math.ceil((z-radius)/spacing);j<=(z+radius)/spacing;j++){
    for(let i=Math.ceil((x-radius)/spacing);i<=(x+radius)/spacing;i++){
      const d2=(x-spacing*i)**2+(z-spacing*j)**2
      if(d2>radius*radius)continue
      const k=index(i,j),current=grid[k],old=changes.get(k)
      const d=Math.sqrt(d2),w=Math.min(1,(radius-d)/(radius-4))
      const height=y-.11+.23*Math.max(0,d-3.25)
      const level=current-Math.round(Math.min(limit*10,current-height*10)*w*w*(3-2*w))
      if(level>=current)continue
      if(!old||(d2<25?d2<old.d2:old.d2>=25&&level<old.level))
        changes.set(k,{d2,level,min:Math.max(0,current-limit*10)})
    }
  }
}

function retainRoads(atlas:Atlas,changes:Changes){
  // A lookout can share an XZ cell with the approach to the lower deck.
  // Keep the foundation beneath signed arrival points stable.
  for(const {x,z} of places){
    const k=index(Math.floor(x/spacing),Math.floor(z/spacing))
    changes.delete(k);changes.delete(k+1);changes.delete(k+stride);changes.delete(k+stride+1)
  }
  for(const route of Object.values(atlas.shore.drives)){
    for(let i=1;i<route.length;i++){
      const [x,z]=route[i-1],[u,v]=route[i]
      const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/2))
      for(let j=0;j<=n;j++){
        const k=index(Math.floor((x+(u-x)*j/n)/spacing),Math.floor((z+(v-z)*j/n)/spacing))
        changes.delete(k);changes.delete(k+1);changes.delete(k+stride);changes.delete(k+stride+1)
      }
    }
  }
}

// Correct small remaining ridges on the same triangle as Atlas.ground.
// Barycentric weights keep adjustments local, even on a switchback.
function clearRidge(atlas:Atlas,changes:Changes,p:P){
  const excess=atlas.ground(p.x,p.z)-p.y-.085
  if(excess<.015)return
  const u=p.x/spacing,v=p.z/spacing,i=Math.floor(u),j=Math.floor(v)
  let a=u-i,b=v-j,k=index(i,j),step=1
  if(a+b>1){k+=stride+1;a=1-a;b=1-b;step=-1}
  const c=1-a-b,scale=10*excess/(a*a+b*b+c*c)
  for(const [id,weight] of [[k,c],[k+step,a],[k+step*stride,b]]){
    const post=changes.get(id)
    if(post)atlas.grid[id]=Math.max(post.min,atlas.grid[id]-Math.round(scale*weight))
  }
}

// The surveyed pavement and zebra crossings around Man Kwong Street,
// the pier approaches and the Wheel share one street surface. Resample
// the routes used for guidance and rendering, keeping elevated links,
// the terminal ramps and real stair flights at their own levels.
function streetGrade(atlas:Atlas){
  const pavement=new Set(['民光街','民耀街','耀星街','過路處','行人道','中環碼頭海濱長廊'])
  for(const e of atlas.paths.edges){
    if(e.flags&2)continue
    if(e.kind===12&&e.name==='中環碼頭海濱長廊樓梯'){
      // The 5 m grid spans these short stairs. Meet each adjoining
      // pavement within one riser, including on the high side.
      e.length=0
      for(const [i,p] of e.line.entries()){
        const ground=atlas.ground(p.x,p.z),prev=e.line[i-1]
        p.y=Math.max(ground+.012,Math.min(ground+.14,p.y))
        if(prev)e.length+=Math.hypot(p.x-prev.x,p.z-prev.z,p.y-prev.y)
      }
      continue
    }
    if(!pavement.has(e.name)||![1,5,6,7,23,24,30,31,32,33].includes(e.kind))continue
    if(!e.line.every(p=>p.x>=725&&p.x<=1190&&p.y>=2.9&&p.y<=6.6&&p.z< -646&&p.z>= -1085))continue
    const line:P[]=[]
    let length=0
    for(let i=1;i<e.line.length;i++){
      const a=e.line[i-1],b=e.line[i],dx=b.x-a.x,dz=b.z-a.z
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)))
      for(let j=i===1?0:1;j<=steps;j++){
        const x=a.x+dx*j/steps,z=a.z+dz*j/steps,y=atlas.ground(x,z)
        const prev=line.at(-1)
        if(prev)length+=Math.hypot(x-prev.x,y-prev.y,z-prev.z)
        line.push({x,y,z})
      }
    }
    if(length>0){e.line=line;e.length=length}
  }
}

// Each pier meets the waterfront at a corner absent from the coarser
// coast polygon. Share the actual corner so canvas hit-testing and the
// terrain mask cannot leave a narrow strip of water across the approach.
function joinPierAprons(atlas:Atlas){
  for(const line of atlas.shore.land){
    for(let i=line.length-4;i>=0;i-=2){
      const a=line[i],b=line[i+2]
      if(a===772.4&&b===861.9)line.splice(i+2,0,810.3,-784.7)
      if(a===861.9&&b===914.2)line.splice(i+2,0,902.8,-745.3)
      if(a===954.3&&b===1006.9)line.splice(i+2,0,995.1,-710.8)
      if(a===1140.4&&b===1195.9)line.splice(i+2,0,1181.5,-654.4)
    }
  }
}
const prepared=new WeakSet<Atlas>()
export function prepareTerrain(atlas:Atlas){
  if(prepared.has(atlas))return
  const targets:P[]=[],changes:Changes=new Map()
  for(const {kind,flags,line} of atlas.paths.edges){
    if(flags&2||![1,5,7,11,12,23].includes(kind))continue
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i]
      if(!allowance(a.x,a.y,a.z,kind)&&!allowance(b.x,b.y,b.z,kind))continue
      const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,h=Math.hypot(dx,dz)
      if(h<.1||Math.abs(dy)>1.5*h)continue
      const n=Math.ceil(h/1.6)
      for(let j=0;j<=n;j++){
        const t=j/n,x=a.x+dx*t,z=a.z+dz*t,y=a.y+dy*t
        const limit=allowance(x,y,z,kind)
        if(!limit)continue
        const gap=atlas.ground(x,z)-y
        if(gap<=.25||gap>limit)continue
        sample(atlas.grid,changes,x,y,z,limit,gap)
        targets.push({x,y,z})
      }
    }
  }
  // The east promenade is open to the bank, unlike the sections over
  // water. A ridge of up to 83 cm in the 5 m grid used to protrude
  // through this edge. Match the cells touching it to the slab height.
  for(let j=1;j<easternBank.length;j++){
    const [x,z,y]=easternBank[j-1],[u,v,h]=easternBank[j]
    const n=Math.ceil(Math.hypot(u-x,v-z)/.5)
    for(let i=0;i<=n;i++){
      const t=i/n,a=x+(u-x)*t,b=z+(v-z)*t
      const key=index(Math.floor(a/spacing),Math.floor(b/spacing))
      const level=Math.floor(10*(y+(h-y)*t))
      for(const k of [key,key+1,key+stride,key+stride+1]){
        const current=atlas.grid[k]
        if(current>level&&current-level<=12&&level<(changes.get(k)?.level??current))
          changes.set(k,{d2:0,level,min:level})
      }
    }
  }
  retainRoads(atlas,changes)
  for(const [k,post] of changes){
    const x=k%stride*spacing+limits.east,z=Math.floor(k/stride)*spacing+limits.south
    // Eight metres covers a complete cell diagonal beyond each water polygon.
    if(atlas.ponds.some(p=>(x-p.x)**2+(z-p.z)**2<(p.r+8)**2))changes.delete(k)
    else atlas.grid[k]=post.level
  }
  for(const p of targets)clearRidge(atlas,changes,p)
  // The terrain grid treats both lower pontoons as part of the solid
  // quay. Lower just the grid vertices below their independent decks.
  for(const sign of [1,-1]){
    const {local,world}=terminalFrame(sign),centre=world(3.7,0,-6.6)
    for(let i=Math.floor(centre.x/5)-13;i<=Math.ceil(centre.x/5)+13;i++)
      for(let j=Math.floor(centre.z/5)-13;j<=Math.ceil(centre.z/5)+13;j++){
        const {x,z}=local(i*5,j*5)
        const k=index(i,j)
        if(x>= -6.8&&x<=rightDoor(sign)+6.8&&z>= -26.6&&z<=7.8)atlas.grid[k]=Math.min(atlas.grid[k],19)
        else if(sign>0&&x>1&&x<19&&z> -29&&z<18)atlas.grid[k]=Math.min(atlas.grid[k],32)
        else if(sign<0&&x>1&&x<23&&z> -29&&z<56)atlas.grid[k]=Math.min(atlas.grid[k],39)
      }
  }
  // The lower Salisbury Garden walk at 4.5 m meets a short stair
  // only 1.7 m from its upper landing. Keep the shared upper post.
  if(bay)for(const x of [-360,-355]){
    const k=index(x/spacing,80/spacing)
    atlas.grid[k]=Math.min(atlas.grid[k],45)
  }
  if(bay)fitDomePaving(atlas.grid,index)
  prepareSalisbury(atlas)
  joinPierAprons(atlas)
  streetGrade(atlas)
  prepared.add(atlas)
}
