import type { Barriers } from './barriers.ts'
import { easternBank, promenadeFloor } from './shoreWalk.ts'

// Original festival layout. Keep each van parallel to its section of the
// deck, service opening toward the harbour. The eastern bays sit between
// the surveyed planter islands, away from the K11 access spur.
export const foodVans=[
  {x:-342.081,z:-31.800,yaw:2.432,title:'雞蛋仔',sub:'EGG WAFFLES',paint:0xaf3929,trim:0xffb650},
  {x:-356.195,z:-43.915,yaw:2.432,title:'港式奶茶',sub:'MILK TEA',paint:0x08665b,trim:0xf6bf57},
  {x:-399.230,z:-59.052,yaw:-3.064,title:'咖喱魚蛋',sub:'CURRY FISH BALLS',paint:0xd35a21,trim:0x822620},
  {x:-435.120,z:-56.246,yaw:-3.064,title:'菠蘿油',sub:'PINEAPPLE BUNS',paint:0x973042,trim:0xe9984b},
  {x:-476.992,z:-52.973,yaw:-3.064,title:'鮮果雪糕',sub:'FRUIT ICE CREAM',paint:0x29818d,trim:0xe6756c},
  {x:-505.904,z:-50.713,yaw:-3.064,title:'港式燒賣',sub:'SIU MAI',paint:0x38634c,trim:0xe4963d},
  {x:-535.307,z:-43.935,yaw:-2.277,title:'酥皮蛋撻',sub:'EGG TARTS',paint:0xb14929,trim:0xffcd6d},
  {x:-551.007,z:-25.519,yaw:-2.277,title:'凍檸茶',sub:'LEMON TEA',paint:0x145a78,trim:0xf6bc48},
  {x:-582.213,z:11.085,yaw:-2.277,title:'格仔餅',sub:'GRID WAFFLES',paint:0x983151,trim:0xf6ab77},
]
export type Van=typeof foodVans[number]

export function onDeck({x,z,yaw}:Van,u=0,v=0){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const a=x+c*u+s*v,b=z-s*u+c*v
  return {x:a,z:b,y:promenadeFloor(a,b,NaN)}
}

// I358461710903063A0. The western seats bow towards the water at
// the ends. Register the actual arc, not a straight line through the
// lane on the other side. The first seat sits on the inclined section.
export const avenueCurves=[
  [-336.997,-37.298,.7605,.6494],[-355.162,-52.921,.76,.65],
  [-394.496,-66.882,.9964,-.0853],
  [-418.358,-65.053,.9964,-.0851],[-442.181,-63.182,.9963,-.0861],
  [-466.205,-61.307,.9965,-.0835],[-490.142,-59.415,.9962,-.0875],
  [-514.067,-57.539,.9964,-.0842],
]
export const avenueIslands=[[-543.555,-35.617,.71],[-559.177,-17.452,.71],
                             [-574.707,.844,.728],[-590.579,19.273,.714]]
function seatIslands(m:Barriers){
  for(const [x,z,u,v] of avenueCurves){
    const arc=(s:number)=>{
      const t=.211-.025*s*s
      return [x+s*u-t*v,z+s*v+t*u] as const
    }
    for(let i=0;i<6;i++){
      const a=(i-3)*1.405,b=(i-2)*1.405
      m.span(...arc(a),0,...arc(b),0,.562,x> -360?3.79:4.64,x> -350?4.44:x> -360?4.89:5.28,true)
    }
  }
  // The eastern islands have separate rectangular seats and planter ends.
  for(const [x,z,a] of avenueIslands){
    const c=Math.cos(a),s=Math.sin(a)
    m.box(x,z,-a,2.108,7.8,4.77,5.34)
    for(const sign of [-1,1]){
      const d=6.546*sign
      m.box(x-c*.218-s*d,z-s*.218+c*d,-a,2.655,2.69,4.77,6.1)
    }
  }
}

export function avenueBarriers(m:Barriers){
  seatIslands(m)
  // Two sections of 16523 return to the inner edge underneath the
  // cantilever. Leave the opening between them clear in both directions.
  for(const [start,end] of [[38.4,127.6],[142.3,169.5]]){
    for(let i=1;i<easternBank.length;i++){
      const [x,z]=easternBank[i-1],[u,v]=easternBank[i]
      const a=Math.max(start,z),b=Math.min(end,v)
      if(b<=a)continue
      const bank=(t:number)=>x+(u-x)*(t-z)/(v-z)+.14
      m.span(bank(a),a,0,bank(b),b,0,.052,4.4,7.6)
    }
  }
  // The final island abuts the return of the raised planter.
  m.span(-592.349,25.075,0,-592.342,25.613,0,.044,4.806,5.932)
  m.span(-592.342,25.613,0,-592.005,25.749,0,.044,4.806,5.932)
  for(const van of foodVans){
    const {x,z,y}=onDeck(van)
    m.box(x,z,van.yaw,5.04,2.04,y-.18,y+3.07)
    const lip=onDeck(van,-.74,1.13)
    m.box(lip.x,lip.z,van.yaw,3.12,.26,lip.y-.08,lip.y+1.16)
    const canopy=onDeck(van,-.74,1.36)
    m.box(canopy.x,canopy.z,van.yaw,3.31,.72,canopy.y+2.18,canopy.y+2.51)
  }
}
