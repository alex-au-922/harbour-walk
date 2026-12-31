import type { Material } from 'three'
import { artLandingPoint, artRun, doorDepth, stairCentre, artLandingY as y, landingU, landingV } from './artSite.ts'
import { box, metal, type Kit, type V } from '../model.ts'
import { treadCount } from './spans.ts'

// The original survey supplies the stone parapets, piers and soffit. Seat
// individual treads between the two solid cheeks and run a continuous
// stainless grab rail along the inside, including the three flat landings.
export function artSteps(k:Kit,stone:Material){
  for(let i=1;i<artRun.length;i++){
    const a=artRun[i-1],b=artRun[i]
    const ax=a.x,az=a.z+stairCentre(ax),bx=b.x,bz=b.z+stairCentre(bx)
    const dx=bx-ax,dz=bz-az,dy=b.y-a.y,length=Math.hypot(dx,dz)
    const yaw=Math.atan2(dx,dz),flat=dy<.05
    const n=flat?1:treadCount(length,dy)
    const rot:V=[0,yaw,0]
    const point=(t:number,d:number,h:number,level=t):V=>[ax+dx*t+d*dz/length,a.y+dy*level+h,az+dz*t-d*dx/length]
    for(let j=0;j<n;j++){
      const t=(j+.5)/n
      k.form(box,stone,point(t,0,-.101),[2.235,.222,length/n+(flat?.088:.008)],rot,flat?0x9c9892:0xaea797)
      if(flat)continue
      k.block(0x777571,...point((j+.102)/n,0,.012,t),2.175,.005,.047,rot)
      k.block(0xd6d3c7,...point((j+.046)/n,0,.014,t),2.177,.006,.012,rot)
    }
    for(const side of [-1,1]){
      k.line(metal,point(0,side*.962,.913),point(1,side*.962,.913),.024)
      k.line(metal,point(0,side*.962,.7),point(1,side*.962,.7),.021)
      const mounts=Math.ceil(length/1.36)
      for(let j=0;j<mounts;j++){
        const t=(j+.5)/mounts
        for(const h of [.7,.913]){
          k.line(metal,point(t,side*.962,h),point(t,side*.962,h-.067),.013)
          k.line(metal,point(t,side*.962,h-.067),point(t,side*1.125,h-.067),.013)
        }
      }
    }
  }
}

export function artLanding(k:Kit,stone:Material){
  const yaw=-Math.atan2(landingV,landingU)
  function place(m:Material|number,s:number,h:number,w:number,dx:number,height:number,depth:number){
    const [x,z]=artLandingPoint(s,w)
    k.block(m,x,y+h,z,dx,height,depth,[0,yaw,0])
  }
  // The measured landing and its turn sit on the west wing at 9.222 m.
  for(const [u,v,du,dv] of [[2.117,.008,3.795,2.254],[2.751,3.14,2.438,4.012]]){
    const [x,z]=artLandingPoint(u,v)
    k.form(box,stone,[x,y-.101,z],[du,.222,dv],[0,yaw,0],0x9c9892)
  }
  // Continue the grab rails from the flight, then return the free ends
  // into the masonry. Exposed service ledges have their own slim guards.
  for(const side of [-1,1]){
    const end=side<0?2.77:1.34,w=side*.963
    for(const h of [.7,.913]){
      place(metal,(end+.209)/2,h,w,end-.209,.04,.044)
      for(let s=end;s>.38;s-=.85)place(metal,s,h,w+side*.098,.027,.027,.204)
    }
  }
  for(const s of [1.497,4.006]){
    for(const depth of [1.99,2.97,3.95,4.93]){
      place(metal,s,.559,depth,.049,1.111,.049)
      place(0x525961,s,.03,depth,.122,.042,.12)
      if(depth>4.9)continue
      for(let j=1;j<8;j++)place(0x888d92,s,.574,depth+j*.1225,.016,1.003,.016)
    }
    for(const h of [.087,1.12])place(metal,s,h,3.487,.048,.048,3.20)
  }
  // A threshold and push bars mark the closed doorway. There is no
  // implied way into an unsurveyed room.
  const doorPlane=doorDepth
  place(0x263137,3.2,1.215,doorPlane,2.18,2.46,.053)
  for(const s of [2.715,3.685]){
    place(0x465963,s,1.147,doorPlane-.043,.927,2.204,.039)
    place(0x192d37,s,1.41,doorPlane-.068,.70,1.387,.012)
    place(0x9fb9b9,s,1.256,doorPlane-.087,.705,.062,.015)
    place(metal,s,1.01,doorPlane-.131,.781,.069,.059)
    for(const sign of [-1,1])place(0x3e474e,s+sign*.334,1.01,doorPlane-.086,.063,.081,.093)
  }
  for(const s of [2.18,3.2,4.22])place(metal,s,1.16,doorPlane-.043,.057,2.31,.09)
  place(0x677479,3.2,2.365,doorPlane-.108,2.23,.202,.33)
  const [x,z]=artLandingPoint(3.2,doorDepth-.238)
  k.lit(0xffedc1,x,y+2.261,z,1.53,.017,.066,[0,yaw,0])
}
