import {random} from '../world.ts'
import {Pond,type Atlas} from './atlas.ts'
import {barriers} from './barriers.ts'
import type {Visitor} from './crowdPlan.ts'
import {eastPoint} from './eastStreetSite.ts'
import {stepTarget} from './walking.ts'

// Friends take in the view towards Causeway Bay, in loose groups between
// the access paths. Stations are measured along the actual lower seawall.
// Leave a break for the approach and keep the inner through lane open.
const groups=[
  [248.5,3,3],[258.4,2,2],[264.9,3.7,4],[270.8,2.7,4],
  [274.3,2.4,5],[282.4,2.1,4],[284.6,2.8,4],
  [291.2,2,3],[296.5,3.4,2],[306.8,2.4,3],[317.4,2.5,2],
]
export function addEastVisitors(atlas:Atlas,list:Visitor[]){
  const guards=barriers(atlas)
  const land=atlas.shore.land.map(line=>new Pond('',line,0))
  const coast={isLand:(x:number,z:number)=>land.some(g=>g.contains(x,z))}
  const local=list.filter(p=>p.x< -934&&p.z>425&&p.z<522&&p.y<7)
  for(const [i,[t,u,n]] of groups.entries()){
    const rng=random(52681+i*817)
    for(let j=0;j<n;j++){
      for(let trial=0;trial<40;trial++){
        const at=t+(rng()-.5)*4.8,back=u+(rng()-.5)*3.5
        if(back<.95||back>4.4||Math.abs(at-278.1)<2.85)continue
        const [x,z]=eastPoint(at,back),y=atlas.ground(x,z)
        if(local.some(p=>(p.x-x)**2+(p.z-z)**2<1.37**2))continue
        if(!coast.isLand(x,z)||atlas.submerged(x,z)||atlas.walls.test(x,z,.8)||
           guards.hit(x,y,z,.78,2.1)||atlas.streets.distance(x,z)<.85)continue
        const floor=stepTarget(atlas,coast,x,z,y,true)
        if(!floor||Math.abs(floor.y-y)>.018||Math.hypot(x-floor.x,z-floor.z)>.001)continue
        // As with the other waterfront groups, Outings gives each member
        // independent walks, stops and shutter cues on the room clock.
        const guest={x,y,z,a:-2.56+(rng()-.5)*.88,phase:48*rng(),pace:1}
        list.push(guest)
        local.push(guest)
        break
      }
    }
  }
}
