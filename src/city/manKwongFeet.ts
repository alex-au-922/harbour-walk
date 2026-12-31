import { BufferAttribute, type BufferGeometry } from 'three'
import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// The survey stops these columns at the old ground datum. No support
// extends across the intervening space, including the two returns of the
// staircase. Restrict each adjustment to the surveyed ring in plan and Y.
const four=[
  [1187.846,-677.051,5.675,.54,12.511],
  [1190.353,-686.287,5.675,.54,12.511],
]
const link=[
  [913.708,-858.514,5.673,.78,8.738],
  [921.877,-866.999,5.673,.78,11.783],
  [926.658,-863.892,5.673,.78,10.915],
]
const oblong=[
  [911.429,-841.228,5.673,1.26,10.364],
  [941.642,-887.002,5.673,1.13,10.175],
  [907.392,-820.335,5.664,1.13,9.311],
]
const south=[...link,...oblong]

export function fitManKwongFeet(key:string,g:BufferGeometry,atlas:Pick<Atlas,'ground'>){
  const rings=key.endsWith('I342411649003063A0')?four:key.endsWith('I344611610703063A0')?south:null
  if(!rings||!g.index)return
  const p=g.getAttribute('position')
  const toe:number[][]=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<5.60||y>5.69)continue
    if(rings.some(([u,v,base,r])=>Math.abs(y-base)<.004&&(x-u)**2+(z-v)**2<=r*r)){
      p.setY(i,Math.min(y,atlas.ground(x,z)-.072))
    }
    if(rings===south&&Math.abs(y-5.612)<.003&&x>=915.45&&x<=918.81&&z>=-868.55&&z<=-866)
      toe.push([x,y,z])
  }
  p.needsUpdate=true
  if(!toe.length)return
  // The stair soffit meets its inclined top at the old datum. Extend
  // only the four sides of the resulting 68 cm deep seat. Keep both
  // slopes, the headroom at the upper end and the open sides untouched.
  const corners=[915.839,918.799,918.428,915.464].map(u=>toe.find(([x])=>Math.abs(u-x)<.006))
  if(corners.some(q=>!q))return
  const points=new Float32Array(p.array.length+24),indices=Array.from(g.index.array)
  points.set(p.array)
  for(const [j,point] of corners.entries()){
    const [x,y,z]=point!,a=p.count+2*j,b=p.count+2*((j+1)%4)
    points.set([x,y,z,x,atlas.ground(x,z)-.072,z],3*a)
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  g.setAttribute('position',new BufferAttribute(points,3))
  g.setIndex(indices)
}

export function manKwongFeetBarriers(m:Barriers){
  // Three inscribed rectangles cover a hexagonal pier. A circle of
  // circumradius would project ten centimetres beyond each flat face.
  for(const [x,z,,,top] of four)for(let i=0;i<5;i++)
    m.box(x,z,i*Math.PI/5,.337,1.02,5.3,top)
  for(const [x,z,,,top] of link)for(let i=0;i<3;i++)
    m.box(x,z,-.367+i*Math.PI/3,.774,1.337,4.45,top)
  // Rounded ends of the longer six-sided pier either side of the web.
  m.box(911.429,-841.228,-.4,1.774,1.34,4.45,10.364)
  m.span(910.876,-841.462,0,911.982,-840.994,0,.662,4.45,10.364)
  m.box(941.64,-887.004,2.4656,1.874,1.336,4.45,10.175)
  m.box(907.392,-820.338,2.9527,1.875,1.34,4.45,9.311)
  m.span(917.32,-867.557,0,916.946,-866.991,0,1.778,4.45,5.614,true)
}
