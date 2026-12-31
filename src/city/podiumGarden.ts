import * as T from 'three'
import {Kit,metal,type V} from '../model.ts'
import {stationTuft} from './stationTrim.ts'
import {podiumWell,podiumTile} from './eastPodium.ts'

const pane=new T.MeshPhongMaterial({color:0x72acaf,specular:0xc6ecf2,shininess:84,
  transparent:true,opacity:.27,depthWrite:false})

// The two quadrilateral survey faces narrow to different widths at
// each end. Interpolate both cheeks independently, so neither end of
// a nosing hangs over the wall or leaves a sliver of the sloped face.
type Edge=[number,number,number,number,number]
function descent(){
  const xyz:number[]=[],rgb:number[]=[]
  function face(a:V,b:V,c:V,d:V,color:number){
    const tint=new T.Color(color).toArray()
    for(const p of c===d?[a,b,c]:[a,b,c,c,d,a]){
      xyz.push(...p)
      rgb.push(...tint)
    }
  }
  function flight(a:Edge,b:Edge,n:number){
    const at=(t:number,h:number):[V,V]=>[0,2].map(i=>[
      a[i]+(b[i]-a[i])*t,h,a[i+1]+(b[i+1]-a[i+1])*t
    ]) as [V,V]
    const dh=(a[4]-b[4])/n
    for(let i=0;i<n;i++){
      const y=a[4]-i*dh+.006
      const [l,r]=at(i/n,y),[p,q]=at((i+.8)/n,y),[u,v]=at((i+1)/n,y)
      const [s,t]=at((i+1)/n,y-dh-.012)
      face(l,p,q,r,i%3?0xa19f95:0xaca89e)
      face(p,u,v,q,0x525a58)
      face(u,s,t,v,0x848987)
      face(l,u,s,s,0x818a88)
      face(r,t,v,v,0x818a88)
    }
  }
  flight([-604.594,257.844,-602.531,260.907,15.081],[-607.031,259.47,-605.094,262.344,12.637],15)
  flight([-608.032,260.281,-606.218,262.968,12.637],[-610.718,262.031,-608.968,264.532,11.063],10)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  return g
}
const stairs=descent(),stone=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85})

export function podiumGarden(k:Kit){
  planting(k)
  k.form(stairs,stone,[0,0,0])
  const sill=podiumTile(-606,14.941,259)
  for(let i=1;i<podiumWell.length;i++){
    const [x,z]=podiumWell[i-1],[u,v]=podiumWell[i],dx=u-x,dz=v-z,l=Math.hypot(dx,dz)
    const rot:V=[0,Math.atan2(dx,dz),0],n=Math.ceil(l/1.25)
    const at=(s:number,y:number):V=>[x+s*dx,y,z+s*dz]
    const rail=(m:number|T.Material,h:number,w:number,d:number,s=.5,length=l+.022)=>
      k.block(m,x+s*dx,h,z+s*dz,w,d,length,rot)
    const gate=i===podiumWell.length-1
    rail(0x8d9c99,gate?15.125:sill,.127,gate?.122:.087)
    rail(0x537174,15.272,.062,.052)
    rail(0x537174,16.106,.046,.036)
    k.line(metal,at(-.016/l,16.196),at(1+.016/l,16.196),.036)
    for(let j=0;j<n;j++){
      const s=j/n
      rail(0x96a7a7,15.687,.059,1.021,s,.065)
      rail(0x4d5f63,15.218,.108,.091,s,.111)
      rail(pane,15.685,.016,.812,(j+.5)/n,l/n-.08)
      // Twin safety marks on the closed top, leaving a view of both flights.
      if(gate)for(const h of [15.702,15.763])rail(0xdbe4df,h,.022,.022,(j+.5)/n,l/n-.05)
    }
  }
}

// Film Promotion and Facilitation Section, location 01503. Keep the
// slatted seats on the four measured stone returns around the rills.
// These are trim on the plinths, clear of the pedestrian strips.
function planting(k:Kit){
  for(const [x,z,u,v,y] of [
    [-653.527,311.145,-651.872,310.040,15.184],
    [-648.649,319.712,-647.043,317.959,15.203],
    [-647.040,323.118,-644.787,322.533,15.204],
    [-644.120,331.214,-642.984,330.024,15.204]
  ]){
    const dx=u-x,dz=v-z,l=Math.hypot(dx,dz),h=podiumTile(x,y,z)
    const rot:V=[0,Math.atan2(dx,dz),0]
    for(const t of [.09,.5,.91])
      k.block(0x3f504d,x+dx*t,h+.063,z+dz*t,.39,.186,.069,rot)
    for(let j=-2;j<=2;j++){
      const w=j*.087/l
      k.block(j%2?0x926348:0x986b4b,x+dx*.5+w*dz,h+.172,z+dz*.5-w*dx,.078,.046,l,rot)
    }
  }
  // Bands within the raised beds at the turn, north wall and east
  // promenade. Follow the longitudinal grade at the two tree pockets.
  for(const [x,z,u,v,y,width] of [
    [-664.39,304.5,-670.13,309.22,15.787,.86],
    [-664.6,305.78,-669.618,310.556,15.787,1.01],
    [-631.966,305.04,-644.981,313.7,15.383,.68],
    [-633.39,307.02,-642.86,314.52,15.383,1.03],
    [-632.409,311.48,-640.301,319.235,15.383,1.05],
    [-616.998,274.11,-618.69,285.13,15.235,.79],
    [-616.066,274.72,-617.463,284.24,15.235,.74],
    [-618.91,287.97,-619.386,290.322,15.235,.59],
    [-619.01,294.02,-623.25,307.52,15.235,1.0],
    [-617.95,294.64,-620.52,311.6,15.235,1.1],
    [-670.96,329.29,-667.85,332.43,15.313,.86],
    [-671.821,330.19,-668.49,333.03,15.313,.97],
    [-667.578,333.35,-662.81,339.37,15.313,.91],
    [-663.19,341.23,-660.73,346.92,15.313,1.16],
  ]){
    const dx=u-x,dz=v-z,l=Math.hypot(dx,dz),n=Math.ceil(l/.38)
    for(let j=0;j<=n;j++)for(const side of [-1,1]){
      const a=dx*1.279+j*17.38+side*2.12,t=(j+.166*Math.sin(a))/n
      const w=width*side*(.202+.064*Math.cos(a))/l
      const X=x+t*dx+w*dz,Z=z+t*dz-w*dx,r=.47+.065*Math.cos(a)
      const h=.44+.105*Math.sin(1.32*a)+.06*Math.sin(j*.45)
      const c=[0x526e35,0x617d46,0x3f602e,0x72894b,0x486b3d][(3*j+side+2)%5]
      k.form(stationTuft,c,[X,podiumTile(X,y,Z)-.046,Z],[r,h,r],[0,a,0])
    }
  }
}
