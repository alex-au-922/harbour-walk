import {treeEnd,treeWalk} from './treeGallery.ts'
import {northApron} from './cultureArcade.ts'
import {centreReturn} from './cultureStairs.ts'
import {piazzaCover,piazzaSteps} from './cultureTerrace.ts'
import {towerSteps} from './heritageSteps.ts'
import {BufferAttribute,type BufferGeometry} from 'three'
import {subtract} from './terminalShell.ts'

type Point=[number,number,number]
type Vertex={id:number,xyz:number[],uv:number[]}
type Box=[number,number,number,number,number,number]

// The survey wraps the buildings, including closed shop fronts, lift
// doors and the sloping enclosure above the moving stair. Work in the
// frame of each public passage. Keep every part of a wall outside the
// opening, including the floors directly above and below the passage.
function passage(half:number,...points:Point[]){
  return points.slice(1).map(([x,y,z],i)=>{
    const [a,b,c]=points[i]
    const l=Math.hypot(x-a,z-c),u=(x-a)/l,v=(z-c)/l,s=(y-b)/l
    // Trim low seams beneath the inserted gallery deck. Elsewhere keep
    // the continuous original tiled floor where the survey covers it.
    const floor=Math.abs(s)>.02||b===6.7||b===8.3?-.14:.018
    const box:Box=[-.26,l+.26,floor,2.38,-half,half]
    const bounds:Box=[Math.min(x,a)-half-.3,Math.max(x,a)+half+.3,
      Math.min(b,y)-.6,Math.max(b,y)+2.96,Math.min(c,z)-half-.3,Math.max(c,z)+half+.3]
    const local=(p:Vertex)=>{
      const X=p.xyz[0]-a,Z=p.xyz[2]-c,t=X*u+Z*v
      return {id:p.id,xyz:[t,p.xyz[1]-b-s*t,Z*u-X*v],uv:p.xyz}
    }
    return {bounds,box,local}
  })
}
const star=passage(1.39,[50,6.7,154.31],[46,6.7,155.21])
const lift=passage(1.22,[-34.4,8.3,147.4],[-32.2,8.3,147.2],[-30,8.3,149.6],[-28.2,8.3,150.7])
// This is an outdoor flight. Remove the sloped envelope right up to
// the sky, preserving the storefronts and the courtyard underneath.
const tower=[
  ...passage(1.48,towerSteps[0],towerSteps[1]),
  ...passage(1.55,...towerSteps.slice(1,4)),
  ...passage(1.22,...towerSteps.slice(3)),
]
// The upper jamb grazes a shoulder at the first tread. Extend only
// the head of the cut by 3 cm so the full stair width meets the lawn.
tower[0].box[0]=-.29
for(const cut of tower){
  cut.box[3]=10
  cut.bounds[3]=19
}
const heritage=[
  ...lift,
  ...passage(1.14,[-35.6,4.2,125.1],[-29,8.3,129.6],[-28.6,8.3,129.8],[-29.5,8.3,131.4],[-30,8.3,132.2]),
  ...passage(.865,[-38.7,4.2,125.2],[-30,8.3,131.1],[-29.5,8.3,131.4]),
  ...tower,
  ...passage(1.13,[-30.2,8.3,138.8],[-30.6,8.3,136.9],[-30.6,8.3,134.4],[-30,8.3,132.2]),
  ...passage(1.245,[-4.3,8.3,132.6],[-3.9,8.3,137],[-5,8.3,142.7],[-9.1,8.3,146.6],[-14.1,8.3,149],
    [-19.4,8.3,149.1],[-24.4,8.3,146.8],...treeWalk,treeEnd),
  ...passage(.95,[-11.2,14.9,142.2],[-7.9,14.9,138.8],[-8.2,14.9,133.7],[-11,14.9,134.1]),
  ...passage(.9,[-27.8,14.9,153.1],[-26.2,14.9,155.7]),
]
// Keep the opening beneath the return flight clear down to the actual
// paving. The packed approach slopes up to 4.6 m over the 4.39 m apron.
const apron=passage(.775,[-135.9,4.4,50.4],[-136,4.5,49.8],[-142,4.6,50.2])
apron[1].box[2]=-.27
// Two metres of usable slab at the top and at the turn. Trim just
// the low lip on the inside of the upper approach and the outside of
// the landing. Keep the taller divider and the sloping screen intact.
const rampTurn=passage(.86,[-201.7,7.3,50.5],[-207.5,6.95,50.966],
  [-221.6,6.1,52.1],[-221.8,5.9,49.5],[-199.9,4.5,47.7],[-198.4,4.5,47.6])
rampTurn[0].box[5]=1.10
rampTurn[2].box[4]=-1.10
// Allow 2.70 m of apron at the foot of the generated flight.
// Recess only the obsolete bottom risers outside the walking strip.
const [stairMouth]=passage(1.35,[-161.7,4.4,66.6],[-161.8,4.5,64.7])
stairMouth.box[3]=.41
const culture=[
  ...apron,
  ...passage(1.075,...centreReturn),
  ...passage(1.075,[-142.2,7.3,-1.4],[-144.1,4.2,-26.6]),
  ...passage(1.075,[-161.5,7.3,14.8],[-163,4.2,-3.6]),
  ...passage(1.16,[-160.8,7.3,23.2],[-160.3,4.5,29.6]),
  ...passage(1.075,[-160.3,4.5,29.6],[-160,4.5,32.6]),
  stairMouth,
  ...passage(1.16,[-161.8,4.5,64.7],[-162.5,7.3,56.4]),
  ...rampTurn,
  ...passage(.84,[-157.9,7.3,23.1],[-160.8,7.3,23.2]),
  ...passage(.82,[-134.1,7.3,44.3],[-133.7,7.3,48.4],[-133.6,7.3,50.3]),
  ...passage(.82,[-135.7,7.3,48.5],[-133.7,7.3,48.4]),
  ...passage(1.29,[-161.2,7.3,19],[-173.9,7.3,29.7],[-178.2,7.3,33.4]),
]
// The measured upper surfaces of the Cultural Centre are at 7.955 m,
// those of the lower and upper Heritage walks at 9.09 and 14.547 m.
// Taper the difference through the slab. Keep the clearance under it,
// the base of the building, the level of the road and the roof intact.
const ramp=(v:number)=>Math.max(0,Math.min(1,v))
function grade(x:number,y:number,z:number,centre:boolean){
  if(centre){
    if(y<7.06)return northApron(x,y,z)
    // Feather into the descending ramp and leave the distant museum alone.
    const region=ramp((x+222)/20)*ramp((-x-106)/10)*ramp((z+24)/20)*ramp((71-z)/13)
    return y-.652*region*ramp((y-7.06)/.89)*ramp((11.2-y)/1.66)
  }
  return y-.788*ramp((y-7.6)/1.487)*ramp((12.45-y)/2.15)
    +.355*ramp((y-12.45)/2.096)*ramp((18.19-y)/1.1)
}

export function openWestPassage(key:string,g:BufferGeometry){
  // The lower shop has a 4.00 m sill and a short wedge through the
  // pavement. Meet the existing 3.67 m entrance and its level landing.
  if(key.endsWith('B355961733501063A0')){
    const p=g.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(x< -65.9&&x> -68.75&&z>153.8&&z<158.6&&y>3.7&&y<=4.002)
        p.setY(i,3.67)
    }
    return
  }
  // The restaurant stands on the same platform. Move the sill and the
  // one corner against the public diagonal, keeping its windows closed.
  if(key.endsWith('B356651719501063A0')||key.endsWith('B356751722601063A0')){
    const p=g.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(Math.abs(y-7.955)<.02)p.setY(i,7.3)
      if(Math.abs(x+152.226)<.02&&Math.abs(z-11.6)<.02&&y<11){
        p.setX(i,x+.54)
        p.setZ(i,z+.61)
      }
    }
    return
  }
  const corridors=key.endsWith('B354561730702063A0')?star:key.endsWith('B355381731702063A0')?heritage:
    key.endsWith('B356701722402063A0')?culture:
    key.endsWith('B355541732701063A0')||key.endsWith('I355501732503063A0')?lift:null
  if(!corridors||!g.index)return
  const p=g.getAttribute('position'),ix=g.index.array
  // The short lift bridge has its own survey datum. Bring just the old
  // 8.96–9.13 m wearing surface under the new 8.30 m walking slab. Keep
  // the lower ceiling, side glazing and the higher bridge at their levels.
  if(key.endsWith('I355501732503063A0'))for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(y>8.94&&y<9.15)p.setY(i,8.275)
  }
  const piazza=corridors===culture?piazzaCover(p):undefined
  if(corridors===heritage||corridors===culture)
    for(let i=0;i<p.count;i++)p.setY(i,grade(p.getX(i),p.getY(i),p.getZ(i),corridors===culture))
  const faces:number[]=[],added:number[]=[]
  if(corridors===culture)for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    // Two thin lower apron returns intersect the corrected plaza.
    // Set just their low edges on the paving. Preserve the deck above.
    if(x> -198.3&&x< -197.25&&z>46.8&&z<48.6&&y>4.5&&y<4.64)p.setY(i,4.451)
    if(x> -176&&x< -172.8&&z>49.15&&z<49.55&&y>4.44&&y<4.48)p.setY(i,4.3)
  }
  const point=(id:number):Vertex=>({id,xyz:[p.getX(id),p.getY(id),p.getZ(id)],uv:[]})
  const index=(q:Vertex)=>{
    if(q.id<0){q.id=p.count+added.length/3;added.push(...q.xyz)}
    return q.id
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(piazza?.sheet[a]&&piazza.sheet[b]&&piazza.sheet[c])continue
    const x=p.getX(a),u=p.getX(b),m=p.getX(c),y=p.getY(a),v=p.getY(b),n=p.getY(c),z=p.getZ(a),w=p.getZ(b),o=p.getZ(c)
    const left=Math.min(x,u,m),right=Math.max(x,u,m),low=Math.min(y,v,n),high=Math.max(y,v,n),near=Math.min(z,w,o),far=Math.max(z,w,o)
    let pieces:Vertex[][]|undefined
    for(const cut of corridors){
      const d=cut.bounds
      if(left>d[1]||right<d[0]||low>d[3]||high<d[2]||near>d[5]||far<d[4])continue
      pieces??=[[point(a),point(b),point(c)]]
      const remaining:Vertex[][]=[]
      for(const piece of pieces){
        // Reuse the terminal cutter's interpolated payload for world
        // positions. Source UVs have finished serving their only purpose.
        const local=piece.map(cut.local)
        for(const part of subtract(local,cut.box))
          remaining.push(part===local?piece:part.map(q=>({id:q.id,xyz:q.uv,uv:[]})))
      }
      pieces=remaining
      if(!pieces.length)break
    }
    if(!pieces)faces.push(a,b,c)
    else for(const part of pieces)for(let j=2;j<part.length;j++)
      faces.push(index(part[0]),index(part[j-1]),index(part[j]))
  }
  if(piazza?.steps)piazzaSteps(p.count,added,faces)
  if(added.length){
    const all=new Float32Array(p.count*3+added.length)
    all.set(p.array);all.set(added,p.count*3)
    g.setAttribute('position',new BufferAttribute(all,3))
  }
  g.setIndex(faces)
}
