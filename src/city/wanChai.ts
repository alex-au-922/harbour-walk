import type { Barriers } from './barriers.ts'
import { pierUpper } from './pierPassage.ts'
import { terminalFrame } from './terminal.ts'

// Coordinates in the Tsim Sha Tsui berth frame. Both Lands Department
// lines (354844/354849) keep their full length. The last 1.2 m is for
// turning in front of the locked boarding gates, never a ferry trigger.
export const wanChaiHalls=[
  {upper:false,left:-66.21,right:-62.11,y:3.84,gate:4.35,back:46.15,side:46.15,seats:[11,15]},
  {upper:true,left:-63.14,right:-59.10,y:pierUpper,gate:5.25,back:40.82,side:38.49,seats:[9,13,17,25]}
]
export const wanChaiRamp={foot:47.30,top:41.30,y:3.60}
const {foot,top,y}=wanChaiRamp

export function wanChaiFloor(X:number,Z:number,previous:number,lens=false){
  if(X<69||X>105||Z< -35||Z>6||previous<2||previous>12)return
  const {x,z}=terminalFrame(1).local(X,Z)
  const h=wanChaiHalls[previous>6?1:0],gap=lens?.12:.42
  if(x<h.left-.12||x>h.right+.12||z<h.gate-.12||z>(h.upper?h.back+.12:foot))return
  if(z<h.gate+gap||h.upper&&z>h.back-gap)return null
  if(z<h.back&&(x<h.left+gap||x>h.right-gap&&z<h.side))return null
  // Stay on the adjoining landing across the open side of the turn.
  if(h.upper&&x>h.right)return
  if(h.upper||z<=top)return h.y
  return y+(h.y-y)*(foot-z)/(foot-top)
}

export function wanChaiBarriers(w:Barriers){
  const {world,yaw}=terminalFrame(1)
  for(const h of wanChaiHalls){
    const box=(x:number,z:number,width:number,depth:number,height=2.94)=>{
      const p=world(x,h.y,z)
      w.box(p.x,p.z,yaw,width,depth,h.y-.3,h.y+height)
    }
    const mid=(h.left+h.right)/2,width=h.right-h.left
    box(h.left,(h.back+h.gate)/2,.30,h.back-h.gate)
    box(h.right,(h.side+h.gate)/2,.30,h.side-h.gate)
    box(mid,h.gate,width,.32)
    if(h.upper)box(mid,h.back,width,.18)
    else box(h.right-.18,44.45,.20,.52,1.7)
    for(const z of h.seats)box(h.right-.485,z,.59,3.14,.98)
  }
}
