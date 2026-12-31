import {westPavement} from './westVisitors.ts'
import {barriers} from './barriers.ts'
import type {Atlas,P} from './atlas.ts'
import {pierFloor} from './pierPassage.ts'
import {promenadeFloor} from './shoreWalk.ts'
import {centralApronFloor,centralFloor} from './terminalFloor.ts'
import {terminalFrame} from './terminal.ts'
import {stepTarget} from './walking.ts'
import {onPromenade} from './shoreWalk.ts'
import type {Visitor} from './crowdPlan.ts'

const south=terminalFrame(-1)
export function footLevel(atlas:Atlas,x:number,z:number){
  const ground=atlas.ground(x,z)
  return centralApronFloor(atlas,x,z)??pierFloor(x,z,ground)??promenadeFloor(x,z,ground)
}
export function publicLevel(atlas:Atlas,x:number,z:number){
  if(x>850&&x<935){
    const q=south.local(x,z)
    if(q.z>53&&q.z<88&&q.x>10.9&&q.x<16.05)return centralFloor('lower',q.z)
  }
  return footLevel(atlas,x,z)
}

function contains(line:number[],x:number,z:number){
  let on=false
  for(let i=2;i<line.length;i+=2){
    const a=line[i-2],b=line[i-1],c=line[i],d=line[i+1]
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))on=!on
  }
  return on
}
const tile=(x:number,z:number)=>Math.floor(x/6)*4096+Math.floor(z/6)
type Strip=P&{r2:number}
// Sample an area around each old density guide. The guide sets where a
// district is busy. No visitor needs to advance around its perimeter.
export function districtSpace(atlas:Atlas,people:Visitor[]){
  const guards=barriers(atlas)
  const land=[...atlas.shore.land,...atlas.shore.piers].map(line=>{
    let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity
    for(let i=0;i<line.length;i+=2){
      a=Math.min(a,line[i]);b=Math.max(b,line[i]);c=Math.min(c,line[i+1]);d=Math.max(d,line[i+1])
    }
    return {line,a,b,c,d}
  })
  const coast={isLand:(x:number,z:number)=>land.some(p=>x>=p.a&&x<=p.b&&z>=p.c&&z<=p.d&&contains(p.line,x,z))}
  const strips=new Map<number,Strip[]>(),cache=new Map<number,boolean>()
  const paths=new Set(people.map(p=>p.path).filter(p=>p?.loop))
  for(const path of paths)if(path){
    const q=path.points[0]
    // Stay inside the paid ramp, shop arcade or covered promenade.
    // On open pavement allow detours across the full promenade.
    const r=q.x< -135?(q.x< -766?3.2:5.4):q.x>850&&q.z> -780?1.42:
      q.x>25&&q.x<200?(q.x<50?1.26:1.05):q.x>810?1.62:3.25
    for(let m=0;m<path.length;m+=Math.min(.81,.62*r)){
      const p=path.at(m),k=tile(p.x,p.z)
      let list=strips.get(k)
      if(!list)strips.set(k,list=[])
      list.push({...p,r2:r*r})
    }
  }
  const inArea=(x:number,z:number)=>{
    const k=tile(x,z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const row=strips.get(k+i*4096+j)
      if(row)for(const p of row)if((x-p.x)**2+(z-p.z)**2<p.r2)return true
    }
    return false
  }
  const posts=[[34.6,15.12],[48.55,10.76],[61.91,11.2],[760,-939],[775,-931],[784,-926],[786,-903],[792,-885],[771,-904],[767,-919]]
  const inspect=(x:number,z:number)=>{
    if(westPavement(atlas,x,z))return true
    if(x>850&&x<935){
      const q=south.local(x,z)
      if(q.z>54.3&&q.z<86.9&&q.x>9.5&&q.x<17&&(q.x<12.52||q.x>14.66))return false
    }
    if(!inArea(x,z)||atlas.walls.test(x,z,.73)||atlas.streets.distance(x,z)<.72||atlas.submerged(x,z))return false
    if(x>0&&posts.some(([a,b])=>(a-x)**2+(b-z)**2<1.12**2))return false
    const y=publicLevel(atlas,x,z)
    if(guards.hit(x,y,z,.66,2.02))return false
    const q=stepTarget(atlas,coast,x,z,y)
    if(!q||Math.abs(q.y-y)>.025||Math.hypot(q.x-x,q.z-z)>.01)return false
    if(x< -518&&x> -607&&z<35){
      const d=.76077*(x+541.07)+.64868*(z+52.79)
      if(d<1.02||d>7.03||!onPromenade(x,z))return false
    }
    if(x< -135&&x> -328&&z<0&&z+32.1+(x+326.8)*.083<.84)return false
    if(x>710&&x<800&&!coast.isLand(x-.78,z))return false
    return true
  }
  return (x:number,z:number)=>{
    const i=Math.round(x*5),j=Math.round(z*5),k=i*32768+j
    let answer=cache.get(k)
    if(answer===undefined)cache.set(k,answer=inspect(i*.2,j*.2))
    return answer
  }
}
