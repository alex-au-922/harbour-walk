import type {Kit,V} from '../model.ts'
import type {P} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// The packed end of the middle gallery falls on top of the outer kerb.
// A section 32 cm towards the well in B355381731702063A0 instead reads
// 8.26, 8.04, 7.76, 7.44 m. Keep the shared lift landing level for the
// first quarter, then follow that fall along the original horizontal line.
export const treeWalk:V[]=[
  [-28.2,8.30,150.7],[-27.6,8.30,151.925],[-26.6,8,153.966667],[-25.8,7.45,155.6]
]
export const treeEnd:V=[-25.57,7.45,156.07]
const near=(p:P,[x,,z]:V)=>Math.abs(p.x-x)<.001&&Math.abs(p.z-z)<.001
export function fitTreeWalk(line:P[]){
  if(line.length!==2||line[0].y!==8.3||!near(line[0],treeWalk[0])||!near(line[1],treeWalk[3]))return
  line[1].y=treeWalk[3][1]
  line.splice(1,0,...treeWalk.slice(1,3).map(([x,y,z])=>({x,y,z})))
}
export function treeWalkSlab(a:P,b:P){
  return a.y<=8.3&&b.y>=7.45&&a.y>b.y&&
    (near(a,treeWalk[1])&&near(b,treeWalk[2])||near(a,treeWalk[2])&&near(b,treeWalk[3]))
}

// Use the same three-dimensional polyline for the ironwork and its
// swept collision. Leave the crossway to the lift clear at the high end.
const run=Math.hypot(2.4,4.9),dx=2.4/run,dz=4.9/run
const sides=[-1.21,1.21].map(d=>[...treeWalk.slice(1),treeEnd]
  .map(([x,y,z]):V=>[x+d*dz,y,z-d*dx]))
const rails=[...sides,[sides[0][3],sides[1][3]]]
export function treeWalkBarriers(m:Barriers){
  for(const rail of rails)for(let i=1;i<rail.length;i++){
    const [x,y,z]=rail[i-1],[u,h,v]=rail[i]
    m.span(x,z,y,u,v,h,.065,-.07,1.08)
  }
}

export function treeWalkRails(k:Kit){
  const iron=0x303633,cap=0x9d835a
  for(const rail of rails)for(let i=1;i<rail.length;i++){
    const [x,y,z]=rail[i-1],[u,h,v]=rail[i]
    const horizontal=Math.hypot(u-x,v-z),bays=Math.ceil(horizontal/1.55)
    const point=(t:number,r:number):V=>[x+(u-x)*t,y+(h-y)*t+r,z+(v-z)*t]
    for(const r of [.17,.86,1.035])k.line(r>1?cap:iron,point(0,r),point(1,r),r>1?.034:.02)
    const bars=bays*Math.ceil(horizontal/bays/.15)
    for(let j=0;j<=bars;j++){
      const [a,b,c]=point(j/bars,0)
      if(j%(bars/bays)){
        k.block(iron,a,b+.52,c,.022,.7,.022)
      }else if(rail.length>2?j>0||i===1:j>0&&j<bars){
        k.block(iron,a,b+.505,c,.078,1.065,.078)
        k.block(cap,a,b+1,c,.096,.074,.096)
      }
    }
  }
  const [x,y,z]=treeEnd
  k.block(0xb58570,x,y-.097,z,2.73,.208,1.13,[0,Math.atan2(dx,dz),0])
}
