import type { Atlas, Edge, P } from './atlas.ts'
import { limits, places, width } from './city.ts'
import { coastArea } from './bounds.ts'
import { easternBank } from './shoreWalk.ts'
import { j2Threshold, j2Toe } from './subway.ts'
import { fitAlley } from './starAlley.ts'
import { gardenPatches } from './gardenSteps.ts'
import { raisedPath } from './spans.ts'
import { terminalFloor } from './terminalFloor.ts'

const step=5,stride=width/step+1
const post=(x:number,z:number)=>(x-limits.east)/step+(z-limits.south)/step*stride
const prepared=new WeakSet<Atlas>()

// Work in decimetres like Atlas.grid. The render mesh, wheel contacts and
// walking collision must keep using the same diagonal through each cell.
type Cell={height:number;next:number;limit:number;distance:number;ceiling:number}
function neighbourhood(atlas:Atlas){
  const cells=new Map<number,Cell>()
  function patch(x0:number,z0:number,x1:number,z1:number,limit:number){
    for(let z=z0;z<=z1;z+=step)for(let x=x0;x<=x1;x+=step){
      if(!coastArea(x,z))continue
      const index=post(x,z)
      const street=atlas.streets.distance(x,z)<5
      cells.set(index,{height:atlas.grid[index],next:0,limit:street?2:limit,distance:Infinity,ceiling:Infinity})
    }
  }
  // Only the slopes with ridges or depressions in the 5 m mesh. Leave
  // the independent terraced buildings, pier aprons and ferry cuts alone.
  patch(-620,15,-410,305,4)    // K11, Salisbury / Chatham junction
  patch(-405,130,-295,155,4)   // north kerb of Salisbury Road
  patch(-80,135,-15,155,5)     // lower courtyard below Heritage 1881
  patch(-80,-60,-70,-50,5)     // shoulder beside the switchback
  patch(-60,-75,-10,-55,4)     // under the Cultural Centre viewing deck
  patch(600,-1065,715,-985,4)  // Central promenade bend
  patch(820,-880,915,-825,4)   // Man Kwong Street, inland shoulder
  patch(810,-985,840,-950,4)   // Yiu Sing Street approach
  patch(920,-760,945,-750,5)   // high approach above the two short flights

  // Preserve every triangle crossed by a signed arrival or a driving
  // circuit, including both sides of a possible diagonal.
  function lock(x:number,z:number,pad=0){
    // Half the sample interval catches even a line clipping a corner.
    for(let a=Math.floor((x-pad)/step)*step;a<=x+pad+step;a+=step)
      for(let b=Math.floor((z-pad)/step)*step;b<=z+pad+step;b+=step)cells.delete(post(a,b))
  }
  for(const {x,z} of places)lock(x,z)
  for(let i=1;i<easternBank.length;i++){
    const [x,z]=easternBank[i-1],[a,b]=easternBank[i],count=Math.ceil(Math.hypot(a-x,b-z)/.5)
    for(let j=0;j<=count;j++)lock(x+(a-x)*j/count,z+(b-z)*j/count)
  }
  for(const line of Object.values(atlas.shore.drives))for(let i=0;i<line.length;i++){
    const [x,z]=line[i],[a,b]=line[(i+1)%line.length]
    const count=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)))
    for(let j=0;j<count;j++)lock(x+(a-x)*j/count,z+(b-z)*j/count,.5)
  }
  return cells
}

// Restrict ground control to known lower approaches. In particular a
// FeatureType 1 line can be an upper floor or a below-grade station exit.
function groundControl(e:Edge){
  if(!raisedPath(e)||e.flags&2)return false
  const {x,z}=e.line[0]
  if(e.name==='中西區海濱長廊（中環段）')return true
  if(e.name==='１８８１'||e.name==='１８８１平台')return e.line.every(p=>p.y<4.1)
  if(e.name==='行人道'&&x<30&&z<0)return e.line.every(p=>p.y<3.2)
  return ['維港文化匯','梳士巴利道','漆咸道南','尖東站','行人道'].includes(e.name)&&
    e.line.every(p=>p.x> -625&&p.x< -295&&p.z>20&&p.y>=3.3&&p.y<6)
}
function align(cells:Map<number,Cell>,a:P,b:P,threshold=false){
  const dx=b.x-a.x,dz=b.z-a.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)))
  for(let j=0;j<=n;j++){
    const x=a.x+dx*j/n,z=a.z+dz*j/n,y=10*(a.y+(b.y-a.y)*j/n)
    const u=Math.floor(x/step)*step,v=Math.floor(z/step)*step,k=post(u,v)
    for(let i=0;i<=1;i++)for(let l=0;l<=1;l++){
      const cell=cells.get(k+i+l*stride)
      if(!cell)continue
      const distance=Math.hypot(x-u-i*step,z-v-l*step)
      if(threshold&&distance<4)cell.ceiling=Math.min(cell.ceiling,y+.5)
      if(z< -1000&&x>600&&x<700&&y<30&&distance<3.5)
        cell.ceiling=Math.min(cell.ceiling,y+1)
      if(distance>=cell.distance)continue
      cell.distance=distance;cell.height=y
    }
  }
}

// Only relax jumps outside the local grade envelope. These bounds apply
// to adjacent posts, not to stairs, the ramps or a whole hillside.
function grade(atlas:Atlas,cells:Map<number,Cell>){
  // Jacobi updates give both endpoints of a shared edge the same input.
  // Prefer moving unsurveyed posts over an actual entrance or kerb.
  const offsets=[-1,1,-stride,stride]
  // A fixed iteration budget keeps this one-time load independent of
  // convergence at locked corners. Quantise only after fitting.
  for(let i=0;i<48;i++){
    for(const [k,cell] of cells){
      const {height,limit,distance}=cell
      let sum=0,n=0
      for(const offset of offsets){
        const q=k+offset,other=cells.get(q),dy=(other?.height??atlas.grid[q])-height
        const excess=Math.abs(dy)-Math.min(limit,other?.limit??limit)
        if(excess>0){
          const move=distance<4?1:12,share=other?(other.distance<4?1:12):0
          sum+=Math.sign(dy)*excess*move/(move+share)
          n++
        }
      }
      cell.next=Math.min(cell.ceiling,n?height+sum/n:height)
    }
    for(const cell of cells.values())cell.height=cell.next
  }
  for(const [k,{height}] of cells)atlas.grid[k]=Math.round(height)
  // The adjoining district retains its own grades. Keep the north
  // shoulder continuous across the last three columns of this patch.
  for(let z=275;z<=305;z+=step)for(let x=-620;x<=-610;x+=step){
    const k=post(x,z)
    if(cells.has(k))atlas.grid[k]=Math.max(atlas.grid[k],atlas.grid[k-1]-(z>=295?6:7))
  }
}

// Support the high lips of short steps that share a triangle with their
// lower path. Corrections are local post minima in decimetres, estimated
// from the two adjacent survey levels. Do not lift the whole lower path.
const shoulders=[
  // Keep the upper plaza shoulder out of the excavation for the lower
  // switchback. Blend back to its old grade without burying the foot.
  [-80,-50,40],[-75,-50,39],[-70,-50,39],[-65,-50,38],[-60,-50,39],
  [-65,-55,30],
  // Salisbury Garden paths joining the stairs and the ramp.
  [-345,5,54],[-345,10,59],[-340,10,59],[-335,10,52],
  [-350,15,59],[-345,15,58],[-340,15,56],[-335,15,51],
  [-355,20,57],[-350,20,58],[-345,20,57],[-340,20,56],[-335,20,54],[-330,20,49],
  [-340,25,55],[-335,25,55],[-330,25,50],
  [-335,30,54],[-330,30,53],[-330,35,53],
  // West end of Salisbury Road, upper walk alongside the low doors.
  [100,140,54],[100,145,55],[105,145,47],
  [115,140,44],[120,140,42],[115,145,42],[120,145,41],
  // Cultural Centre rear and the Salisbury Garden stair heads.
  [-145,-45,42],[-140,-45,41],[-135,-50,36],
  [-310,75,44],
  [-355,70,55],[-350,70,55],[-340,70,56],
  [-370,90,53],[-375,95,49],[-370,95,47],
  [-340,75,54],[-335,70,55],[-330,70,49],
  // Upper landing of the East Tsim Sha Tsui station stair.
  [-605,245,43],
]

// Keep the Man Kwong Street resampling and the two Salisbury Road
// crossings level with the road. Otherwise the threshold in crossings.ts
// can add an isolated elevated slab above a painted refuge island.
export function quayStreet(e:Edge){
  if(e.kind===1&&j2Threshold(e.line))return true
  if(!raisedPath(e)||e.flags&2)return false
  // Follow the paved waterfront bend. This short link joins a low
  // seawall reading to a high landing reading over just three metres.
  if(e.kind===1&&e.name==='行人道'&&e.line.length===2&&
    Math.abs(e.line[0].x+139.7)<.01&&e.line[0].z===-49.2&&
    Math.abs(e.line[1].x+141.7)<.01&&e.line[1].z===-46.8)return true
  // Keep the four at-grade piazza approaches on the paving. A single
  // high end used to draw a 50 m slab through the plaza and leave a
  // second, unreachable walking height inside that slab.
  if(e.name==='香港文化中心'&&e.line.some(p=>Math.abs(p.x+64.1)<.01&&Math.abs(p.z+49.2)<.01))return true
  // These at-grade turns and end stops were surveyed at the adjacent
  // podium height. Keep guided footsteps on the same surface as stride.
  if(e.kind===1&&e.line.some(({x,z})=>
    (x===-159.32&&z===33.48)||(x===-171.62&&z===57.05)||(Math.abs(x+189.1)<.01&&z===80.65)||
    (x===-133.57&&z===74.6)||(x===-214.7&&z===81.9)||(x===-54.51&&z===15.65)||
    (x===-538.15&&z===38.65)||(x===-196.96&&z===47.5)||(x===-145.4&&z===68.03)))return true
  // Keep route arrivals and guided walks on the corrected garden mesh.
  // The separate approach of the upper stair stays on its own deck.
  if(e.name==='梳士巴利花園'){
    const {x,z}=e.line[0]
    return Math.hypot(x+347.3,z-14.4)<.05||Math.hypot(x+329.4,z-42.4)<.05
  }
  if(e.name==='梳士巴利道'&&e.line.every(p=>p.x> -300&&p.x< -235&&p.z>=110&&p.z<=146))return true
  return ['民光街','民耀街','耀星街','過路處','行人道','中環碼頭海濱長廊'].includes(e.name)&&
    e.line.every(p=>p.x>=725&&p.x<=1190&&p.z>= -1085&&p.z< -646&&p.y>=2.9&&p.y<7)
}
// Pier 7's tiled entrance and its sloping shoulders sit above the 5 m
// terrain grid. Keep street pins on the same surface as the walking test.
function streetHeight(atlas:Atlas,e:Edge,x:number,z:number){
  const ground=atlas.ground(x,z)
  return e.name==='民光街'?(terminalFloor(x,z,ground,false,atlas)??ground):ground
}
function followGround(atlas:Atlas,e:Edge){
  const line:P[]=[]
  let length=0
  for(let i=1;i<e.line.length;i++){
    const a=e.line[i-1],b=e.line[i],dx=b.x-a.x,dz=b.z-a.z
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)-1e-8))
    for(let j=i===1?0:1;j<=n;j++){
      const x=a.x+dx*j/n,z=a.z+dz*j/n,y=streetHeight(atlas,e,x,z),last=line.at(-1)
      if(last)length+=Math.hypot(x-last.x,z-last.z,y-last.y)
      line.push({x,y,z})
    }
  }
  if(length>0){e.line=line;e.length=length}
}

export function prepareQuayTerrain(atlas:Atlas){
  if(prepared.has(atlas))return
  const cells=neighbourhood(atlas)
  for(const e of atlas.paths.edges){
    if(groundControl(e))for(let i=1;i<e.line.length;i++)align(cells,e.line[i-1],e.line[i])
    // Hold the posts nearest a buried bottom riser down. The opposite
    // corner can support the upper end of the same short stair.
    if(e.kind===12&&['尖東站樓梯','１８８１樓梯','１８８１平台樓梯','梳士巴利道'].includes(e.name)){
      const foot=j2Threshold(e.line)?j2Toe:e.line.reduce((a,b)=>a.y<b.y?a:b)
      if(foot.y>=3.3&&foot.y<=4.6&&foot.x> -625)align(cells,foot,foot,true)
    }
  }
  grade(atlas,cells)
  for(const [x,z,h] of shoulders){
    const k=post(x,z)
    atlas.grid[k]=Math.max(atlas.grid[k],h)
  }
  // The lower station entrance shares a triangle with the upper landing.
  const entrance=post(-600,245)
  atlas.grid[entrance]=Math.min(atlas.grid[entrance],37)
  // Six support posts close two seams. The last four are the north
  // corners of the triangles containing z=155..158. They sit at z=160
  // even though the bay ends at 158. Do not extend the walkable bounds.
  for(const [x,z,lo,hi] of [
    [-625,75,57,58],[-625,80,62,64],
    [-305,160,39,40],[-300,160,35,36],
    [-265,160,36,37],[-260,160,40,41],
  ]){
    const k=post(x,z)
    atlas.grid[k]=Math.max(lo,Math.min(hi,atlas.grid[k]))
  }
  // The short Ocean Terminal forks inherit Y=3.1 from the former road
  // profile. Each is on a single pavement above 4 m. Retain the original
  // vertices and graph nodes, changing only height and measured distance.
  for(const e of atlas.paths.edges){
    if(e.kind!==1||e.name!=='行人道'||!e.line.every(p=>p.x>111.7&&p.x<114.8&&p.z>142.3&&p.z<=144)||
       !e.line.some(p=>p.y===3.1))continue
    e.length=0
    for(const [i,p] of e.line.entries()){
      const a=e.line[i-1]
      p.y=atlas.ground(p.x,p.z)
      if(a)e.length+=Math.hypot(p.x-a.x,p.z-a.z,p.y-a.y)
    }
  }
  for(const e of atlas.paths.edges)if(quayStreet(e)&&e.line.some(p=>Math.abs(p.y-streetHeight(atlas,e,p.x,p.z))>.001))followGround(atlas,e)
  for(const e of atlas.paths.edges)fitAlley(atlas,e)
  atlas.garden=gardenPatches(atlas)
  prepared.add(atlas)
}
