import { pierTowers } from './pierTowers.ts'
import * as T from 'three'
import { boardingRow, rightDoor, terminalFrame, type TerminalSign } from './terminal.ts'

// Only cut the parts of the survey that are being replaced. The original
// roof, façade and apron share triangles, so dropping an entire intersected
// triangle can leave a large hole on the far side of the building.
type Prism=[number,number,number,number,number,number]
const north:Prism[]=[
  // Only the two Wan Chai access galleries, including the return at the
  // head of the stairs. Retain the shop fronts and the slab between them.
  [-66.25,-62.08,3.31,6.9,4.28,47.82],
  [-63.21,-59.02,8.05,11.38,5.15,40.88],
  [-59.1,-58.55,8.05,11.38,38.34,41.01],
  // Clear the seaward windows behind the new glass. These legacy walls
  // include solid photographic panels looking into the occupied rooms.
  [-.25,6.78,4.25,6.1,1.55,16.56],
  [-.25,6.78,9.21,10.95,1.55,16.56],
  [6.35,14.37,3.22,11.42,boardingRow-4.6,17.05], // waiting room
  [6.34,12.68,8.02,11.42,16.8,53.8], // upstairs corridor
  [2.84,6.54,8.05,11.38,51.3,53.78],
  [13.92,rightDoor(1)+.25,1.78,11.41,boardingRow-1.73,1.58],
  [-.25,6.78,1.78,11.41,boardingRow-1.73,1.58] // landing and hinged ramps
]
const south:Prism[]=[
  [1.4,29.12,3.8,6.6,50.91,52.48], // lower promenade through the pier
  [-.25,6.78,5.02,6.72,1.55,16.56],
  [-.25,6.78,8.42,10.12,1.55,16.56],
  [8.63,17.85,4.92,13.79,69.37,88.22], // public entrance
  [7.38,8.4,5.14,6.77,75.59,75.98], // side entry beside the western return stair
  [10.65,12.77,4.72,9.93,90.25,92.4], // displaced footbridge support
  [9.83,17.9,3.88,13.77,47.29,70.48],
  [9.87,17.88,3.88,11.57,26.63,48.28],
  [6.36,17.86,3.88,11.57,14.58,28.11],
  [6.35,14.37,3.88,11.42,boardingRow-4.6,16.87],
  [6.55,14.13,4.6,6.69,-27.8,-23.36], // windows facing the harbour
  [6.55,14.13,8.0,10.09,-27.8,-23.36],
  [13.92,rightDoor(-1)-6.28,3.88,11.41,boardingRow-1.73,boardingRow+1.62],
  [rightDoor(-1)-6.78,rightDoor(-1)+.25,1.78,11.41,boardingRow-1.73,1.58],
  [-.25,6.78,1.78,11.41,boardingRow-1.73,1.58]
]
// The simplified pier building is a sealed block. Retain its roof, while
// the same permanent deck, steps and supports serve both mesh resolutions.
const bridgeProxy:Prism[]=[[-4,133,1.5,14.01,66.5,91]]
const centralModels=['B346531646401063A0','B346721638201063A1','I347141637503063A2','I344611610703063A0']
type Point={id:number;xyz:number[];uv:number[]}

// Subtract a box by retaining the outside of each successive half-space
// and discarding just the final inside polygon. Interpolate the original
// texture coordinates at every cut, including along the mipmapped roofs.
export function subtract(poly:Point[],box:Prism):Point[][]{
  for(let axis=0;axis<3;axis++){
    if(poly.every(p=>p.xyz[axis]<=box[2*axis])||poly.every(p=>p.xyz[axis]>=box[2*axis+1]))return [poly]
  }
  const kept:Point[][]=[]
  for(let i=0;i<6;i++){
    const axis=i>>1,limit=box[i],s=i%2?-1:1
    const inner:Point[]=[],outer:Point[]=[]
    let a=poly[poly.length-1],da=s*(a.xyz[axis]-limit)
    for(const b of poly){
      const db=s*(b.xyz[axis]-limit)
      if(da*db<0){
        const t=da/(da-db)
        const q={id:-1,xyz:a.xyz.map((v,j)=>v+t*(b.xyz[j]-v)),uv:a.uv.map((v,j)=>v+t*(b.uv[j]-v))}
        inner.push(q);outer.push(q)
      }
      if(db>=0)inner.push(b)
      if(db<=0)outer.push(b)
      a=b;da=db
    }
    if(outer.length>=3)kept.push(outer)
    if(inner.length<3)break
    poly=inner
  }
  return kept
}

type Tower=(typeof pierTowers)[number]
const banks=[
  {keys:['B346531646401063A0','I347141637503063A2'],ids:[6317,6318,6328]},
  {keys:['B347431642801063A1','I346241641203063A1'],ids:[6199,6201,6217,6232,6233,6236]}
]
export function openTerminalShell(g:T.BufferGeometry,key?:string){
  if(!key||key.endsWith('B354191720501063A0')||centralModels.some(k=>key.endsWith(k)))openShell(g,key)
  for(const [i,{keys,ids}] of banks.entries()){
    if(key?!keys.some(k=>key.endsWith(k)):!ids.some(id=>g.getAttribute('meta').array.includes(id)))continue
    for(const t of pierTowers.slice(2*i,2*i+2))openShell(g,key,t,ids)
  }
}
function openShell(g:T.BufferGeometry,key?:string,tower?:Tower,ids?:number[]){
  const packed=key===undefined
  const cut:Prism[]=tower?[
    [-1.48,tower.opening.x,4.03,9.14,-1.61,tower.opening.z],
    [-1.48,tower.rear+.24,3.8,4.45,-1.42,tower.width+1.28],
    [-1.08,tower.rear+.24,4.36,9.14,-1.31,1.53],
    [tower.front-.22,tower.end+1.27,6.5,14.96,-1.3,tower.width+1.27]
  ]:[]
  // A thin green canopy and its two channels project beyond the surveyed
  // side stairs. Replacing the flight cut away their supports but left the
  // last 1.27 m hanging above the public walkway at Pier 7 (4 cm at 8).
  if(tower===pierTowers[1]||tower===pierTowers[3])cut.push([-2.81,-1.44,6.49,6.69,-.61,2.99])
  // The defunct curved return also leaves pieces of the upper landing
  // and glass rail forward of three new switchbacks. Stop below the cap.
  if(tower&&tower!==pierTowers[0])cut.push([.74,tower.front-.13,8.70,10.51,.57,tower.width+.62])
  // Pier 7's original apron at 4.348 m continues through the new brick
  // walk. Trim the low slab in each stair frame only. The outside lip and
  // fender stay on the seaward side. Upper walls and posts stay grounded.
  const trim:Prism[]=tower&&(tower===pierTowers[0]||tower===pierTowers[1])?
    [...cut,[-6.02,tower.rear+.23,3.75,4.43,tower===pierTowers[0]?-1.79:-.80,8.64]]:cut
  const p=g.getAttribute('position'),uv=g.getAttribute('uv'),meta=g.getAttribute('meta'),index=g.index!.array
  const extra:number[]=[],attrs:number[]=[],faces:number[]=[]
  // Transform each referenced vertex only once. Most of the survey is
  // outside the replacement rooms, even in a tile containing a terminal.
  const vertices:Point[]=[]
  const vertex=(j:number,f:Pick<ReturnType<typeof terminalFrame>,'world'|'local'>):Point=>{
    const cached=vertices[j]
    if(cached)return cached
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
    const q=packed?f.local(600+.1*x,.1*z):f.local(x,z)
    return vertices[j]={id:j,xyz:[q.x,packed?.1*y:y,q.z],uv:packed?[]:[uv.getX(j),uv.getY(j)]}
  }
  const isNorth=key?.endsWith('B354191720501063A0')
  let cursor=0
  for(let i=0;i<index.length;i+=3){
    const first=index[i]
    const id=packed?meta.getW(first):0
    if(packed&&(ids?!ids.includes(id):id!==5136&&id!==6317&&id!==6246))continue
    const sign:TerminalSign=(packed?id===5136:isNorth)?1:-1
    const f=tower??terminalFrame(sign)
    const a=vertex(first,f),b=vertex(index[i+1],f),c=vertex(index[i+2],f)
    const x0=Math.min(a.xyz[0],b.xyz[0],c.xyz[0]),x1=Math.max(a.xyz[0],b.xyz[0],c.xyz[0])
    const y0=Math.min(a.xyz[1],b.xyz[1],c.xyz[1]),y1=Math.max(a.xyz[1],b.xyz[1],c.xyz[1])
    const z0=Math.min(a.xyz[2],b.xyz[2],c.xyz[2]),z1=Math.max(a.xyz[2],b.xyz[2],c.xyz[2])
    const boxes=tower?(y1<=4.42?trim:cut):id===6246?bridgeProxy:sign>0?north:south
    let mask=0
    for(let k=0;k<boxes.length;k++){
      const v=boxes[k]
      if(x1<=v[0]||x0>=v[1]||y1<=v[2]||y0>=v[3]||z1<=v[4]||z0>=v[5])continue
      if(x0>v[0]&&x1<v[1]&&y0>v[2]&&y1<v[3]&&z0>v[4]&&z1<v[5]){
        mask=-1 // Fully enclosed. Nothing remains of this triangle.
        break
      }
      mask|=1<<k
    }
    if(!mask)continue
    let pieces=mask<0?[]:[[a,b,c]]
    for(let k=0;k<boxes.length&&pieces.length;k++)
      if(mask&(1<<k))pieces=pieces.flatMap(poly=>subtract(poly,boxes[k]))
    for(;cursor<i;cursor++)faces.push(index[cursor])
    cursor=i+3
    function emit(point:Point){
      if(point.id>=0)return point.id
      point.id=p.count+extra.length/3
      const q=f.world(point.xyz[0],point.xyz[1],point.xyz[2])
      if(packed){
        extra.push(Math.round((q.x-600)*10),Math.round(q.y*10),Math.round(q.z*10))
        attrs.push(meta.getX(first),meta.getY(first),meta.getZ(first),meta.getW(first))
      }else{
        extra.push(q.x,q.y,q.z)
        attrs.push(...point.uv)
      }
      return point.id
    }
    for(const poly of pieces)for(let j=2;j<poly.length;j++)faces.push(emit(poly[0]),emit(poly[j-1]),emit(poly[j]))
  }
  if(!cursor)return
  for(;cursor<index.length;cursor++)faces.push(index[cursor])
  const extend=(name:string,values:number[])=>{
    const old=g.getAttribute(name),array=packed?new Int16Array(old.array.length+values.length):new Float32Array(old.array.length+values.length)
    array.set(old.array);array.set(values,old.array.length)
    g.setAttribute(name,new T.BufferAttribute(array,old.itemSize))
  }
  extend('position',extra);extend(packed?'meta':'uv',attrs)
  g.setIndex(faces)
}
