import type { Barriers } from './barriers.ts'
import { oceanPoint, oceanYaw } from './oceanStair.ts'

// The 40 m Christmas hall occupies the open strip between Star House and
// the covered quay walk. Fit the centre aisle to surveyed path 257. These
// are game placements, not a survey of the temporary event.
export const centre=-1.22,treeV=-45.32,treeY=3.79,column=2.48
export const portals=[-38.8,-32.88,-26.96,-21.04,-15.12,-9.2]
export const hallAt=(u:number,v:number)=>oceanPoint(u+centre,v)
export const feet=[
  ...portals.flatMap(v=>[-column,column].map(u=>({u,v,w:1.18,d:2.31}))),
  ...[-2.04,2.04].map(u=>({u,v:treeV,w:1.095,d:2.64}))
]

export function oceanChristmasBarriers(m:Barriers){
  function box(u:number,v:number,w:number,d:number,lo:number,hi:number){
    const p=hallAt(u,v)
    m.box(p.x,p.z,oceanYaw,w,d,lo,hi)
  }
  // Solid footings stop direct joins and free-roaming visitors. Keep the
  // entire central aisle open, including the arch through the tree.
  for(const {u,v,w,d} of feet)box(u,v,w,d,3.28,8)
  const t=hallAt(0,treeV)
  m.span(t.x,t.z,0,t.x,t.z,0,2.67,treeY+2.48,treeY+5.04)
  for(const v of portals)box(0,v,5.45,.76,7,10.72)
  for(const s of [-1,1]){
    box(s*column,-24,1.08,29.65,6.95,9.77)
    box(s*4.22-centre,.04,.92,.65,3.65,10.93)
  }
  box(-centre,.01,8.47,.92,7.41,10.8)
}
