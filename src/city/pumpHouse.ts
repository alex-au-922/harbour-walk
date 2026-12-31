import type {Kit} from '../model.ts'
import type {Barriers} from './barriers.ts'

// Site 3 seawater pumphouse at the landward bend of the promenade.
// HFC TFHK/02/2025 p.4 and Annex A. The event roof is a future proposal.
// https://www.hfc.org.hk/filemanager/files/TFHK_02_2025.pdf
// The eight original block corners fix the roof. Its 6 m lower plane
// floats up to 2.8 m above the path, while the rear is built into a bank.
export const pumpProxy=6124
const x=690.575,z=-1015.4,yaw=-Math.atan2(14.6,23.55)
const c=Math.cos(yaw),s=Math.sin(yaw)
const width=Math.hypot(23.55,14.6),depth=Math.hypot(10.85,17.4)
export function pumpBarrier(m:Barriers){
  m.box(x,z,yaw,width+.12,depth+.24,2.98,8.32)
}

export function pumpHouse(k:Kit){
  function box(color:number,u:number,v:number,lo:number,hi:number,w:number,d:number){
    k.block(color,x+c*u+s*v,(lo+hi)/2,z-s*u+c*v,w,hi-lo,d,[0,yaw,0])
  }
  // Muted precast panels and a bank of weather louvres on the low,
  // harbour-facing wall. Joint layout and finishes are an interpretation.
  const a=width/2,b=depth/2
  box(0x615e58,0,0,2.98,8.03,width-.12,depth-.12)
  for(const side of [-1,1]){
    for(let i=-5;i<=5;i++){
      const w=width/11
      box(i%2?0xc2c1b8:0xbab8ad,i*w,side*(b-.04),3,7.91,w-.027,.08)
    }
    for(let j=-4;j<=4;j++){
      const d=depth/9
      box(j%2?0xb4b2aa:0xbebdb3,side*(a-.04),j*d,3.01,7.91,.08,d-.025)
    }
    box(0x868782,side*(a-.105),0,8.11,8.3,.21,depth-.348)
    box(0x888984,0,side*(b-.087),8.11,8.3,width,.174)
    for(const u of [3.35,8.48]){
      box(0x344347,side*u,b+.022,6.04,7.33,4.39,.062)
      for(let i=0;i<9;i++){
        const lo=6.083+i*.143
        box(0x788587,side*u,b+.069,lo,lo+.053,4.37,.092)
      }
      for(const e of [-1,0,1])box(0x525f60,side*u+e*2.18,b+.081,6.01,7.36,.055,.079)
    }
    // Recessed equipment hatches on the service edge of the flat roof.
    box(0x737a77,side*9.32,-6.85,8.12,8.18,3.6,2.32)
    for(const e of [-1,1])box(0x999e9b,side*9.32+.872*e,-6.85,8.17,8.218,1.71,2.23)
  }
  box(0xd1d0c7,0,0,7.97,8.146,width+.083,depth+.083)
  box(0x93918c,0,0,8.14,8.159,width-.32,depth-.26)
}
