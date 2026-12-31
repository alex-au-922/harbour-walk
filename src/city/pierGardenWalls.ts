import type {Atlas,Walls} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// End walls of the gardens between Piers 4–7. The long axis of each
// capsule follows the base of the tapered survey shell. Coordinates use
// the actual wall, not the adjacent kerb or the raised planting behind it.
export const gardenEnds:[string,number,number,number,number,number][]=[
  ['11-sw-8b/B343341651801063A0',1185.222,-662.265,1186.205,-660.636,1.15],
  ['11-sw-8b/B343731650801063A0',1147.356,-672.930,1145.449,-671.503,1.04],
  ['11-sw-8b/B344341649101063A0',1085.396,-689.841,1086.244,-688.177,1.12],
  ['11-sw-9a/B345601644901063A0',960.446,-732.159,959.180,-731.093,1.25],
  ['11-sw-9a/B346181642601063A0',901.289,-754.990,901.711,-753.385,1.25],
]
const ends=new Set(gardenEnds.map(([key])=>key))
export const gardenWallMode=(key:string)=>ends.has(key)?20:0
const lowBlocks=new Set(['11-sw-8b/B344501639401063A0','11-sw-9a/B346161634501063A0'])

export function fitGardenBlock(key:string,p:Float32Array,atlas:Atlas){
  if(ends.has(key)||lowBlocks.has(key)){
    // These seven parts have only a base ring below 7 m. The sloping end
    // walls otherwise show daylight on the high side. Preserve every roof,
    // parapet and horizontal coordinate, extending the feet into the grade.
    let base=Infinity
    for(let i=0;i<p.length;i+=3)if(p[i+1]<7)base=Math.min(base,p[i+1],atlas.ground(p[i],p[i+2])-.09)
    for(let i=1;i<p.length;i+=3)if(p[i]<7)p[i]=base
    return
  }
}

export function gardenBarriers(m:Barriers){
  for(const [,x,z,u,v,r] of gardenEnds)m.span(x,z,0,u,v,0,r,3.9,9.25)
  // The three short walls on the Man Kwong Street block leave its entire
  // rear accessible. Its lowest shell is too close to grade for a passage.
  m.box(902.434,-834.251,-.4073,10.425,13.095,4.01,10.56)
}

// Survey wall loops are translated up to 92 cm from their visible shells.
// Replace only segments with both endpoints in the same isolated cluster.
// The next wall is over six metres away. Keep the wall push, camera and
// arrival enclosure on the same outline as the body collision above.
const drawn=new WeakMap<Walls,Set<string>>()
export function fitGardenWall(walls:Walls,x:number,z:number,a:number,b:number){
  if(x<896||x>1190||z< -760||z> -655)return false
  for(const [key,u,v,w,q,r] of gardenEnds){
    const cx=(u+w)*.5,cz=(v+q)*.5
    if((x-cx)**2+(z-cz)**2>3.6**2||(a-cx)**2+(b-cz)**2>3.6**2)continue
    let present=drawn.get(walls)
    if(!present)drawn.set(walls,present=new Set())
    if(present.has(key))return true
    present.add(key)
    const yaw=Math.atan2(q-v,w-u),points:[number,number][]=[]
    for(const side of [0,1])for(let i=0;i<=8;i++){
      const angle=yaw+Math.PI*(.5+side+i/8)
      // A 5 cm allowance compensates for the chord and the 28.3 cm
      // legacy wall push versus the 30.6 cm body radius.
      points.push([(side?w:u)+(r+.05)*Math.cos(angle),(side?q:v)+(r+.05)*Math.sin(angle)])
    }
    for(let i=0;i<points.length;i++)walls.add(...points[i],...points[(i+1)%points.length])
    return true
  }
  return false
}
