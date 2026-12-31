import type {Barriers} from './barriers.ts'

// LandsD Streetscape 360, 18 April 2023, E836064 N817203 and
// E836090 N817204. Both openings show three yellow nosings. Set out
// the benches from the orthophoto, relative to the sea end of #1006.
// s goes inland, w goes east. The west planter stops short of the
// winter photo approach. The walk around the far end remains step-free.
const u=1/Math.sqrt(170),v=u*13
export const museaYaw=Math.atan2(u,v)
export const museaPoint=(s:number,w:number)=>({x:-539.4+s*u-w*v,z:22.4+s*v+w*u})
export const museaBeds=[[-14.64,-3.82],[3.82,28.87],[36.54,43.89]] as const
export const seatFront=1.32,seatBack=4.17
export const thresholds=[[museaBeds[0][1],museaBeds[1][0]],[museaBeds[1][1],museaBeds[2][0]]] as const
export const courses=[[2.88,5.24],[3.31,5.35],[3.74,5.46]] as const

// Three faces meet without a lip. Sink their outer edges below the
// original 5 m terrain triangles, never lowering the surrounding street.
const crown=courses[2][1]
export const apron=[
  {a:-11,b:39,start:seatBack,end:8,fall:0,cross:0},
  {a:-11,b:39,start:8,end:16.5,fall:.012,cross:0},
  {a:39,b:43.89,start:seatBack,end:8,fall:0,cross:.107},
]
export const apronHeight=(panel:typeof apron[number],s:number,w:number)=>
  crown-panel.fall*(s-panel.start)-panel.cross*(w-panel.a)

export function museaFloor(x:number,z:number,ground:number){
  if(x< -584||x> -526||z<24||z>43)return ground
  const s=(x+539.4)*u+(z-22.4)*v,w=(z-22.4)*u-(x+539.4)*v
  if(s>=seatBack){
    for(const p of apron)if(w>=p.a&&w<=p.b&&s>=p.start&&s<=p.end)
      return Math.max(ground,apronHeight(p,s,w))
  }else if(s>=courses[0][0]){
    for(const [a,b] of thresholds)if(w>=a&&w<=b)
      return Math.max(ground,s<courses[1][0]?courses[0][1]:s<courses[2][0]?courses[1][1]:crown)
  }
  return ground
}

export function museaBarriers(walls:Barriers){
  for(const [a,b] of museaBeds){
    // The low stone seat projects 45 cm beyond the hedge. Its top is
    // below the seated lens, even though the entire bed blocks walkers.
    const front=museaPoint(seatFront+.225,(a+b)*.5),back=seatFront+.45
    walls.box(front.x,front.z,museaYaw,b-a,.45,4.7,5.84)
    const {x,z}=museaPoint((back+seatBack)*.5,(a+b)*.5)
    walls.box(x,z,museaYaw,b-a,seatBack-back,4.7,6.92)
  }
}
