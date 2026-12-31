import type {Atlas} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// Envelopes in metres from the surveyed walking axes. Ground only. The
// two red beds flank the short side path across the hotel walk. The grey
// beds face the alley beside P2 and turn at the back, not across the path.
function axis(x:number,z:number,dx:number,dz:number){
  const l=Math.hypot(dx,dz),u=dx/l,v=dz/l,yaw=-Math.atan2(v,u)
  const at=(s:number,t:number)=>({x:x+u*s-v*t,z:z+v*s+u*t})
  return {at,yaw}
}
const hotel=axis(-799,414.5,17,19)
const p2=axis(-660,416.3,-1.2,7.8)
function box(frame:typeof hotel,s:number,end:number,t:number,back:number){
  const {at,yaw}=frame
  return {...at((s+end)/2,(t+back)/2),at,yaw,s,t,width:end-s,depth:back-t,red:frame===hotel}
}
export const modyBeds=[
  box(hotel,-14.52,-7.89,2.39,7.31),
  box(hotel,-4.25,23.37,2.39,7.31),
  box(p2,-.45,10.59,-3.27,-2.08),
  box(p2,9.42,10.59,-2.08,2.35)
]

// Paired dark bollards at the Mody Road end, and pale ones on the
// passage between planters. Both pairs straddle the route centreline.
export const hotelPosts=[-1,1].flatMap(side=>[
  {...hotel.at(25.22,side*1.35),radius:.118,height:.779,light:false},
  {...hotel.at(-5.94+side*1.41,3.47),radius:.143,height:.716,light:true},
])

// Match the masonry and the volume of low foliage. Keep a clear
// 3.64 m opening at the hotel and leave the footbridge above traversable.
export function modyPlanters(atlas:Pick<Atlas,'ground'>){
  return modyBeds.map(bed=>{
    const {x,z,s,t,width,depth,at,red}=bed
    const levels=[atlas.ground(x,z)]
    for(const d of [t,t+depth])for(let i=0;i<=5;i++){
      const p=at(s+i*width/5,d)
      levels.push(atlas.ground(p.x,p.z))
    }
    const bottom=Math.min(...levels)-.12
    const top=Math.max(...levels)+(red?.425:.476)
    return {...bed,bottom,top}
  })
}
export function modyBedBarriers(atlas:Pick<Atlas,'ground'>,walls:Barriers){
  for(const {x,z,yaw,width,depth,bottom,top} of modyPlanters(atlas))
    walls.box(x,z,yaw,width,depth,bottom,top+.29)
  for(const {x,z,height,radius} of hotelPosts){
    const y=atlas.ground(x,z)
    walls.span(x,z,y,x,z,y,radius,-.08,height)
  }
}

