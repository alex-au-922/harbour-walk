import {fitTreeWalk} from './treeGallery.ts'
import {fitTowerSteps} from './heritageSteps.ts'
import type {P,Walls} from './atlas.ts'

const at=(p:P,x:number,z:number)=>Math.abs(p.x-x)<.01&&Math.abs(p.z-z)<.01

// The ground-level return of House 2 meets House 1. The surveyed walls
// along the 11 m common frontage are just 1–6 cm apart. Keep the sealed
// room unpickable even for a direct map destination or a late arrival.
const room=[
  [-80.24,147.33],[-59.98,146.19],[-59.63,150.26],[-62.12,153.55],
  [-64.37,153.46],[-68.44,153.99],[-68.8,149.46],[-80.04,150.32]
]
export function westInterior(x:number,y:number,z:number){
  if(x< -80.24||x> -59.63||z<146.19||z>153.99||y<2.84||y>6.5)return false
  let inside=false
  for(let i=0,j=room.length-1;i<room.length;j=i++){
    const [a,b]=room[j],[c,d]=room[i]
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))inside=!inside
  }
  return inside
}

// Use the packed survey coordinates, not the archive’s edge order. Shared
// junctions must move on both incident links before path lengths are measured.
export function westWalk(line:P[]):'heritage-interior'|undefined{
  fitTowerSteps(line)
  fitTreeWalk(line)
  const [a,b,c]=line
  if(!b||a.y<3||a.y>5)return
  // Preserve the three surveyed interior lines verbatim for inspection.
  if(!c&&(at(a,-80.2,149.6)&&at(b,-65.4,148.5)||
    at(a,-65.4,148.5)&&at(b,-63.9,148.4)||
    at(a,-63.9,148.4)&&at(b,-61.9,148.3)))return 'heritage-interior'
  // Take the public path around the west end to the stairs. The short
  // link on the opposite side terminates outside the east door.
  if(at(a,-59.7,146.7)&&c&&at(c,-62,147.4))line.splice(1,1)
  if(at(a,-61.9,148.3)&&at(b,-61.6,152.8)){
    line.splice(1,0,{x:-58.95,z:150.75,y:a.y},{x:-59.38,z:151.94,y:b.y})
  }
  if(at(a,-61.6,152.8)&&at(b,-61.4,155.7))line.splice(1,0,{x:-61.41,z:153.9,y:b.y})
  for(const p of line){
    if(p.y<3||p.y>5||p.x< -90||p.x>100||p.z<68||p.z>158)continue
    // The small solid block at the bus terminus spans the whole original
    // line. Follow its paved west side, clear of the turning bus lane.
    if(at(p,95,72.6)){p.x=97.83;p.z=73.65}
    else if(at(p,86.5,83.9)){p.x=88.42;p.z=86.36}
    // The Heritage lift has a separate upper landing at the same XZ.
    // Leave the lower destination outside the measured closed door.
    else if(at(p,-34.6,145.8)){p.x=-34.66;p.z=145.01}
    else if(at(p,-34.4,147.4)){p.x=-34.61;p.z=145.33}
    else if(at(p,-59.7,146.7)){p.x=-59.36;p.z=147.24}
    else if(at(p,-62,147.4)){p.x=-58.92;p.z=148.41}
    else if(at(p,-61.9,148.3)){p.x=-58.86;p.z=149.48}
    else if(at(p,-61.6,152.8)){p.x=-60.07;p.z=152.73}
    else if(at(p,-80.2,149.6))p.x=-80.6
  }
  if(!c||line.length!==3)return
  if(at(a,13.8,115.9)&&at(b,18.2,136.7)&&at(c,21.6,153.3)){
    // Star House, Canton Road. Stay on the pavement past the corner
    // and the return at z=130. Keep the surveyed kerb crossing fixed.
    line.splice(1,1,{x:12.94,z:117.38,y:a.y},{x:14.41,z:130.06,y:b.y})
    c.x=20.54
  }
  if(at(a,-76.2,132.5)&&at(b,-80.6,133.6)&&at(c,-84,136.1)){
    line.splice(2,0,{x:-82.8,z:134.2,y:b.y},{x:-83.25,z:134.6,y:b.y})
  }
}

export function westWall(walls:Pick<Walls,'add'>,x:number,z:number,u:number,v:number){
  if(x< -90||x>0||z<130||z>164)return false
  const match=(a:number,b:number,c:number,d:number)=>
    Math.abs(x-a)<.01&&Math.abs(z-b)<.01&&Math.abs(u-c)<.01&&Math.abs(v-d)<.01
  if(match(-73.4,133.9,-82.6,134.6)){
    const [a,b,c,d]=rail
    walls.add(...a,b[0]+dx,b[1]+dz)
    walls.add(b[0]+dx,b[1]+dz,c[0]+dx,c[1]+dz)
    walls.add(c[0]+dx,c[1]+dz,...d)
    return false
  }
  if(match(-77.6,147.5,-77.5,150.4)){
    // The older footprint stops 2.5 m short of the east door.
    walls.add(-80.24,147.33,-80.04,150.32)
    walls.add(-80.04,150.32,u,v)
    return false
  }
  if(match(-36,145.5,-32.2,145.1)){
    // The overhanging lift head projects 40 cm beyond the doors.
    walls.add(x,z,-36.16,145.93)
    walls.add(-36.16,145.93,-33.33,145.61)
    walls.add(-33.33,145.61,u,v)
  }
  // The podium link spans this footway at 11.73 mPD. The ground-level
  // shopfront follows the curved wall to the south. Project neither
  // side of the bridge onto the walking surface across its open span.
  else if(match(-8.4,148,-6.5,153.3))walls.add(x,z,-7.5,150.51)
  else if(match(-6.5,153.3,-6.3,153.7)||match(-6.1,154.2,-6.3,153.7))return true
  else if(match(-6.1,154.8,-6.1,154.2))walls.add(-6.1,154.8,-6.1,154.68)
  else if(match(-17.5,163.1,-18.4,151.5)){
    walls.add(x,z,-18.18,154.3)
    walls.add(-18.38,151.75,u,v)
  }else return false
  return true
}

// The subway guard pinches the public pavement to 55 cm at the corner
// of the former fire station. Fit the inner two posts and the rail between
// them 44 cm inside the canopy. The masonry, canopy and steps stay put.
const rail=[
  [-80.15,132.54],[-82.23,133.75],[-84.23,135.18],[-85.92,137.09]
] as const
const dx=-.26,dz=-.36
const along=(x:number,z:number)=>(x+82.23)*-.815+(z-133.75)*.58
const [start,,end,last]=rail.map(([x,z])=>along(x,z))
export function fitWestRail(key:string,group:number,p:Float32Array){
  if(!key.endsWith('/I355971726504063A0')||group!==2&&group!==8)return
  for(let i=0;i<p.length;i+=3){
    const x=p[i],z=p[i+2],d=(x+82.23)*.58+(z-133.75)*.815
    if(d<-.52||d>.62)continue
    const s=along(x,z)
    // Keep each post vertical and move coincident vertices together.
    const t=group===2?(s>-.25&&s<end+.25?1:0):Math.min(1,1-s/start,(last-s)/(last-end))
    if(t<=0)continue
    p[i]+=dx*t
    p[i+2]+=dz*t
  }
}
