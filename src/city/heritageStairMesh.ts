import * as T from 'three'
import {box,type Kit,type V} from '../model.ts'
import {towerRails,towerSection,towerSteps} from './heritageSteps.ts'
import type {Edge,P} from './atlas.ts'
import {treadCount} from './spans.ts'

// Only the four treads beside the two bends need their own shape.
// The local Z of both meeting ends follows one shared mitre line.
const bentTreads=new Map<string,T.BoxGeometry>()
function towerTread(width:number,depth:number,start:number,end:number){
  if(!start&&!end)return box
  const key=[width,depth,start,end].join(',')
  let g=bentTreads.get(key)
  if(!g){
    g=new T.BoxGeometry()
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i)
      p.setZ(i,z+p.getX(i)*width/depth*(z<0?start:end))
    }
    g.computeVertexNormals()
    bentTreads.set(key,g)
  }
  return g
}

export function towerFlightMesh(k:Kit,stone:T.Material,e:Edge,a:P,b:P){
  const tower=towerSection(e,a,b)
  if(!tower)return false
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,w=tower.width
  const run=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),n=treadCount(run,dy)
  const rot=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(dy,run),yaw,0,'YXZ'))
  const point=(t:number,h:number):V=>[a.x+t*dx+tower.x,a.y+t*dy+h,a.z+t*dz+tower.z]
  // Recess the tilted slab under the inside of the bend too. Its
  // projected upper corner must stay below the neighbouring riser.
  k.form(box,0xacaba1,point(.5,-.445),[w-.13,.30,Math.hypot(run,dy)-.21],rot)
  const depth=run/n+.014
  for(let i=0;i<n;i++){
    const start=i===0?tower.start:0,end=i===n-1?tower.end:0
    const tread=towerTread(w-.12,depth,start,end)
    k.form(tread,stone,point((i+.5)/n,-.207),[w-.12,.42,depth],[0,yaw,0],i%2?0xaea797:0x9a968d)
    k.block(0xb39158,...point((i+.886)/n,.006-.386*dy/n),w-.21,.009,.035,[0,yaw-Math.atan(end),0])
  }
  return true
}

export function towerStepRails(k:Kit){
  outerReturn(k)
  const iron=0x323833,bronze=0xa98555
  const [x,y,z]=towerSteps[2]
  // Stone support beneath the chamfer between the two landing strips.
  k.block(0x9c9892,x-.035,y-.12,z-.38,1.98,.206,1.14,[0,-.07,0])
  for(const side of towerRails)for(let i=1;i<side.length;i++){
    const [x,y,z]=side[i-1],[u,h,v]=side[i],dx=u-x,dz=v-z
    const point=(t:number,r:number):V=>[x+dx*t,y+(h-y)*t+r,z+dz*t]
    const run=Math.hypot(dx,dz),len=Math.hypot(run,h-y)
    const rot=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(h-y,run),Math.atan2(dx,dz),0,'YXZ'))
    // Close the stringers to the stepped stone without leaving windows
    // under the railing at the terrace or a slit under either nosing.
    k.form(box,0xb69d83,point(.5,-.34),[.215,.79*run/len,len+.18],rot)
    k.form(box,0xe2cfb0,point(.5,.069),[.247,.084,len+.073],rot)
    k.form(box,0x705642,point(.5,-.094),[.227,.027,len+.08],rot)
    for(const rise of [.16,.82,1.01])k.line(rise===1.01?bronze:iron,point(0,rise),point(1,rise),rise===1.01?.034:.018)
    const bays=Math.max(1,Math.ceil(Math.hypot(dx,dz)/1.65))
    for(let j=0;j<=bays;j++){
      if(j===0&&i>1)continue
      const [a,b,c]=point(j/bays,0)
      k.block(iron,a,b+.452,c,.071,1.144,.071)
      k.block(bronze,a,b+.951,c,.093,.058,.093)
      k.orb(bronze,a,b+1.025,c,.054)
    }
    const bars=Math.max(1,Math.round(Math.hypot(dx,dz)/bays/.149))
    for(let j=1;j<bars*bays;j++)if(j%bars){
      const [a,b,c]=point(j/(bars*bays),.49)
      k.block(iron,a,b,c,.021,.668,.021)
    }
  }
}

// The curved outer stone wall is modelled by the survey as a thin
// open shell. Line the inside and cap the exposed ends at the turn.
// Radii are measured from the centre of the Time Ball Tower drum.
function outerReturn(k:Kit){
  const rim=[[18,15.26],[22,15.12],[26,15.14],[30,15.46],[34,15.82],
    [38,15.96],[42,15.88],[46,15.56],[50,15.18],[54,14.76]]
  let last:V|undefined
  rim.forEach(([degrees,r],i)=>{
    const t=degrees*Math.PI/180,x=-17.36+r*Math.sin(t),z=135.68-r*Math.cos(t)
    if(last){
      const [u,,v]=last,dx=x-u,dz=z-v,h=Math.hypot(dx,dz)
      const course=(color:number,y:number,w:number,d:number)=>
        k.block(color,(u+x)/2,y,(v+z)/2,w,d,h+.055,[0,Math.atan2(dx,dz),0])
      course(0xc6b195,13.28,.165,1.87)
      course(0xb19777,12.94,.275,.21)
      course(0xe1ccaa,13.11,.233,.064)
      course(0xb19777,14.265,.235,.081)
      course(0xead7ba,14.378,.325,.155)
    }
    if(i%3===0){
      k.block(0xc7b49d,x,13.56,z,.44,1.95,.454,[0,-t,0])
      k.block(0xf1e0c7,x,14.557,z,.535,.099,.535,[0,-t,0])
      k.block(0xb29772,x,14.652,z,.305,.089,.305,[0,-t,0])
      k.orb(0xdbc5a9,x,14.887,z,.213)
    }
    last=[x,0,z]
  })
}
