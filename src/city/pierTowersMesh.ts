import type { Kit, V } from '../model.ts'
import type { Atlas, P } from './atlas.ts'
import { pierTowers } from './pierTowers.ts'

export function pierTowersMesh(k:Kit,atlas:Atlas){
  for(const t of pierTowers){
    const ground=atlas.ground(t.ox,t.oz)
    const block=(color:number,x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const p=t.world(x,y,z)
      k.block(color,p.x,y,p.z,w,h,d,[0,t.yaw,0])
    }
    for(const [a,b,u,v,h,g] of t.sections(ground)){
      const n=h===g?1:Math.ceil(Math.abs(g-h)/.17),step=(b-a)/n
      for(let j=0;j<n;j++){
        const x=a+(j+.5)*step,y=h+(g-h)*(j+.5)/n,z=(u+v)/2
        const base=h<7.5?3.72:y-.233
        block(j%2?0xb6b09f:0xbdb8aa,x,(y+base)/2,z,step+.003,y-base,v-u)
        if(n>1)block(0xe4b854,x-Math.sign(g-h)*(step/2-.038),y+.005,z,.045,.011,v-u-.17)
      }
    }
    const point=(a:P,h:number):V=>[a.x,a.y+h,a.z]
    t.rails(ground,(a,b)=>{
      for(const rise of [.117,.56,1.04]){
        k.line(rise===.56?0x8f9c94:0x32645d,point(a,rise),point(b,rise),rise<.2?.072:.043)
      }
      const count=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.25)
      for(let i=0;i<=count;i++){
        const f=i/count
        k.block(0x587971,a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f+.47,a.z+(b.z-a.z)*f,.065,1.147,.065,[0,t.yaw,0])
      }
    })
    // The original pitched cap remains over the stair. Carry its end
    // beam and the landings down to the quay using the same solid posts.
    for(const [x,z] of t.posts){
      const h=x<t.near?t.mid:15.06
      block(0xe1d5bc,x,(3.6+h)/2,z,.18,h-3.6,.18)
    }
    block(0x57695f,t.rear-.1,15.04,t.width/2,.22,.23,t.width+2.11)
  }
}
