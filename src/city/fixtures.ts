import {museaBarriers} from './musea.ts'
import {shelterBarriers} from './pierShelters.ts'
import { pumpBarrier } from './pumpHouse.ts'
import { quayStoneBarriers } from './quayStones.ts'
import { modyFootingBarriers } from './modyFootings.ts'
import { entranceBarriers } from './entranceSite.ts'
import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'
import { carnivalBarriers } from './carnivalSite.ts'
import { treeSites } from './treeSites.ts'
import { avenueBarriers } from './avenueSite.ts'
import { westStreetBarriers } from './westStreetSite.ts'
import { eastStreetBarriers } from './eastStreetSite.ts'
import { islandStreetBarriers } from './islandStreetSite.ts'
import { publicPierBarriers } from './publicPierSite.ts'

// Metres in the same local grid as the survey. Renderers, camera, pedestrians
// and guided walks use the same rail endpoints and post centres.
// The two information kiosks are part of the surveyed Avenue walkway.
// Keep the glazing, headers and pedestrian clearance on the same footprint.
export const avenueKiosks=[
  {x:-335.045,z:-26.25,yaw:-.69,width:2.62,depth:1.86,bottom:3.79,top:6.23},
  {x:-532.57,z:-47.83,yaw:.67,width:2.81,depth:1.67,bottom:4.8,top:7.13},
]
export const wayfinding=[[27.23,25.36,-.78],[21.6,12.8,-1.25]]
export const bollards=[[27.7,24.3],[30.1,20.6],[34.6,15.12],[37.24,13.66],[42.03,11.89],[44.16,11.22],[48.55,10.76]]
export const shortPosts=[[43.01,5.76],[46,1.4],[48.98,12.12],[43.84,13.92],[36.5,13.8],[38.5,15.9],[39.3,10.3]]
export const busBays=[[73.53,47.321],[77.056,51.301],[81.192,54.78]]
export const stationRails=[
  [36.6,20.1,41.31,16.87,1],[42.72,16.05,47.314,14.24,1],[47.318,14.24,52.14,12.92,1],
  [53.514,12.79,60,12.77,1],[24.82,22.1,27.42,24.04,1],[29.73,25.74,32.12,27.6,1],
  ...busBays.flatMap(([x,z])=>[[x,z,x-16.2,z+21.664,1],
    ...[-1,1].map(s=>[x+.525*s,z+.39*s,x-15.16+.525*s,z+20.211+.39*s,2])])
]
export const stationBins=[[34.09,15.93],[52.3,25.94]]
export const streetLamps=[[32.29,29.91,-.61],[44.44,43.65,2.262],[51.93,25.84,2.87],[76.92,32.2,1.14],[24.42,67.33,0],[27.21,8.42,-.09]]
// The first five columns carry an external downpipe. At 61.91 the
// larger taxi roof support occupied the same spot as a small bollard.
export const canopyPosts=[
  [57.24,20.76],[55.04,25.52],[66.8,25.46],[64.69,30.08],[71.61,15.58],
  [61.91,11.008],[92.034,38.26],[85.222,30.155],[71.509,37.396],[79.986,47.88],
  [68.494,41.36],[93.403,64.623],[106.396,60.634],[107.779,65.515],[86.786,56.249],
  [83.833,60.217],[96.953,68.726],[90.467,68.405],[77.301,51.878],
]
export const timetables=[[37.6,15.76,-.67],[52.2,11.24,-.13],[62.65,24.13,-1.06]]
export const wheelLamps=[[760,-939],[775,-931],[784,-926],[786,-903],[792,-885],[771,-904],[767,-919]]
import { wheel, wheelDeck, wheelPoint } from './wheelTrip.ts'
export { wheel, wheelDeck, wheelPoint }
// Six foundations below the two high-resolution survey support meshes.
// Local x,z, footprint, and the top of the concrete anchor.
export const wheelFeet=[
  [-18.32,-3.54,1.75,2.45,6.25],[18.10,-3.54,1.75,2.45,6.25],
  [-18.70,3.48,1.96,2.72,6.37],[18.52,3.35,1.88,2.92,6.37],
  [-18.26,16.74,1.48,1.46,6.37],[18.65,16.94,1.48,1.46,6.37]
]
export const booths=[[-18.61,20.96],[18.99,21.47]]
import { anchorBarriers } from './anchorSite.ts'
import { oceanChristmasBarriers } from './oceanChristmasSite.ts'
import { ticketBases } from './westFeet.ts'

export function streetBarriers(atlas:Atlas,m:Barriers){
  entranceBarriers(atlas,m)
  quayStoneBarriers(atlas,m)
  modyFootingBarriers(atlas,m)
  shelterBarriers(m)
  const post=(x:number,z:number,r:number,h:number)=>{
    const y=atlas.ground(x,z)
    m.span(x,z,y,x,z,y,r,-.15,h)
  }
  for(const {x,z,yaw,width,depth,bottom,top} of avenueKiosks)m.box(x,z,yaw,width,depth,bottom,top)
  for(const [x,z,yaw,w,d,top,u,v] of ticketBases){
    m.box(x,z,yaw,w,d,atlas.ground(x,z)-.045,top)
    m.span(u,v,0,u,v,0,.084,top,6.121)
  }
  for(const [x,z] of wayfinding)post(x,z,.143,3.04)
  for(const [x,z] of bollards)post(x,z,.145,.91)
  for(const [x,z] of shortPosts)post(x,z,.199,1.17)
  for(const [x,z] of stationBins)post(x,z,.32,1.12)
  for(const [x,z] of streetLamps)post(x,z,.161,7.4)
  for(const [x,z] of wheelLamps)post(x,z,.125,4)
  for(const [i,[x,z]] of canopyPosts.entries()){
    post(x,z,.351,4.7)
    if(i<5)post(x-.332,z-.146,.058,4.7)
  }
  for(const [x,z] of busBays)post(x-.892,z+1.11,.253,2.96)
  for(const [x,z,yaw] of timetables){
    const dx=.467*Math.cos(yaw),dz=-.467*Math.sin(yaw),h=atlas.ground(x,z)
    m.span(x-dx,z-dz,h,x+dx,z+dz,h,.085,0,2.1)
  }
  for(const [a,b,c,d,style] of stationRails){
    // Each post sits on its own terrain sample, as in streets.rail().
    const count=Math.ceil(Math.hypot(c-a,d-b)/1.83)
    let x=a,z=b,h=atlas.ground(x,z)
    for(let i=1;i<=count;i++){
      const u=a+(c-a)*i/count,v=b+(d-b)*i/count,y=atlas.ground(u,v)
      m.span(x,z,h,u,v,y,.048,-.08,style===1?1.12:.88)
      x=u;z=v;h=y
    }
  }
  // The four-metre lane between the rails is open up the central stair.
  // The gate blocks free movement even during boarding. A seat selection
  // transfers a passenger across the sill only while the rotor is at rest.
  for(const side of [-1,1]){
    const deck=wheelPoint(side*8,0),stairs=wheelPoint(side*4.865,6.44)
    m.box(deck.x,deck.z,wheel.yaw,12,10.2,4.2,wheelDeck+1.04)
    m.box(stairs.x,stairs.z,wheel.yaw,5.76,2.68,4.2,wheelDeck+1.04)
    const a=wheelPoint(side*2,1.72),b=wheelPoint(side*2,7.78)
    m.span(a.x,a.z,4.2,b.x,b.z,4.2,.07,0,wheelDeck+1.04-4.2)
  }
  const track=wheelPoint(0,-1.67)
  m.box(track.x,track.z,wheel.yaw,4,6.86,4.2,wheelDeck+1.2)
  for(const [a,b] of booths){
    const {x,z}=wheelPoint(a,b+.19)
    m.box(x,z,wheel.yaw,6.61,4.45,4.39,8.34)
  }
  anchorBarriers(atlas,m)
  oceanChristmasBarriers(m)
  pumpBarrier(m)
  for(const [a,b,w,d,top] of wheelFeet){
    const {x,z}=wheelPoint(a,b)
    m.box(x,z,wheel.yaw,w,d,4.42,top)
  }
  carnivalBarriers(atlas,m)
  avenueBarriers(m)
  museaBarriers(m)
  westStreetBarriers(m,atlas)
  eastStreetBarriers(atlas,m)
  islandStreetBarriers(m,atlas)
  publicPierBarriers(m,atlas)
  // The source is shared with grove(), including its planting exclusions.
  for(const {x,y,z,h,radius} of treeSites(atlas))m.span(x,z,y,x,z,y,radius,-.15,h*.62)
}
