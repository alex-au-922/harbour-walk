import * as T from 'three'
import {box,type Kit,type V} from '../model.ts'
import {stairHead,stairWell} from './eastPodium.ts'

// The bridge canopy turns up onto the garden in three planes. Its two
// breaks at each side of the cut are offset by 17 cm along the flight.
// Heights follow the survey plus a 75 mm raised kerb around the opening.
const {x,z,y,half,start,end,length}=stairWell,{u,v}=stairHead
const yaw=-Math.atan2(v,u)
const at=(s:number,t:number,h:number):V=>[x+u*s-v*t,h,z+v*s+u*t]
const cheeks=[-1,1].map(side=>{
  const edge=[
    [start-.046,13.724],[0,13.724],[length,16.17],[end+.025,16.17]
  ]
  const outline=[...edge,[end+.025,13.77],[.016,y-.41],[start-.046,y-.41]]
  const face=new T.Shape(outline.map(([a,b])=>new T.Vector2(a,b)))
  const cheek=new T.ExtrudeGeometry(face,{depth:.175,bevelEnabled:false})
  return {side,edge,cheek}
})

export function stationWellMesh(k:Kit){
  function strip(color:number|T.Material,s:number,t:number,h:number,a:number,b:number,d:number,turn=0){
    k.form(box,color,at(s,t,h),[a,b,d],[0,yaw,turn])
  }
  // The existing steps and both handrails remain in place. The inner
  // faces are just outside the outer edge of the rail at ±1.16 m.
  for(const {side,edge,cheek} of cheeks){
    const t=side*half
    k.form(cheek,0xa5afa9,at(0,t-.0875,0),undefined,[0,yaw,0])
    for(let i=1;i<edge.length;i++){
      const [s,h]=edge[i-1],[S,H]=edge[i]
      const run=Math.hypot(S-s,H-h),angle=Math.atan2(H-h,S-s)
      strip(0x455558,(s+S)/2,t,(h+H)/2-.021,run+.018,.073,.213,angle)
      strip(0xbcc4b9,(s+S)/2,t,(h+H)/2+.021,run+.011,.036,.231,angle)
    }
    // Dark inner shadow joint directly below the sloping stringer.
    strip(0x3c5459,length/2,t-side*.095,(y+stairHead.y)/2-.202,
      Math.hypot(length,stairHead.y-y),.166,.079,Math.atan2(stairHead.y-y,length))
    for(let i=0;i<4;i++){
      const s=.086+i*.846,bottom=y+(stairHead.y-y)*s/length
      const h=bottom+.92
      strip(0x7d8986,s,t-side*.09,(bottom+h)/2,.026,h-bottom,.012)
      if(i===3)continue
      const p=s+.404
      strip(0x455558,p,t-side*.099,h-.248,.36,.121,.026)
      k.lit(0xffedc9,...at(p,t-side*.114,h-.271),.276,.028,.007,[0,yaw,0])
    }
  }
  // The lower approach is outdoors. Seat its cross joint below the
  // bridge tiles, keeping the full opening above shoulder level.
  strip(0x788585,end,0,14.39,.134,1.023,2*half-.155)
}
