import type { Atlas } from './atlas.ts'
import { random } from '../world.ts'
import {laneStem,laneSoil,laneTrees} from './eastLane.ts'
import { eastTrees } from './eastStreetSite.ts'
import { stationTreeBase } from './stationBeds.ts'
import { pierTreeHeight } from './pierBridge.ts'
import { bay } from './coverage.ts'

export function parkLane(atlas:Atlas){
  const zs:number[]=[]
  const points:[number,number][]=[]
  function planter(z:number){
    if(zs.some(t=>Math.abs(z-t)<7))return
    const x=-255.36+.065*(z-334)+.39*Math.sin(z*.19)
    if(atlas.streets.distance(x,z)<.92||atlas.walls.test(x,z,.65))return
    zs.push(z);points.push([x,z])
  }
  for(const [x,z] of atlas.shore.trees){
    const offset=x+267-.065*(z-334)
    if(z>532&&z<868&&offset>0&&offset<16)planter(z)
  }
  for(let z=555;z<857;z+=15.18)planter(z)
  return points
}
export type Tree={kind:number;x:number;y:number;z:number;h:number;id:number;d:number;width:number;depth:number;radius:number}
// Fractions of plantShape's horizontal scale at shin through shoulder
// height, including the leaning centre and the broad collars of banyans.
const trunk=[.052,.046,.054,.054,.047]
const sites=new WeakMap<Atlas,Tree[]>()
export function treeSites(atlas:Atlas){
  const existing=sites.get(atlas)
  if(existing)return existing
  const trees:Tree[]=[]
  function grow(x:number,z:number,h:number,terrace=false,bed=false){
    const fromNathan=x+267-.065*(z-334)
    const avenue=Math.abs(fromNathan)<16&&z>532&&z<868
    if(avenue){
      // Mature roadside trees are in planters on the broad park pavement.
      // Reconcile survey offsets between carriageways, kerbs and trunks.
      if(!terrace)return
      x+=11.64-fromNathan+.39*Math.sin(z*.19)
      h=11.8+Math.sin(z*.71)*1.6
    }
    // Keep the identity, age and species at the original survey
    // coordinates. The Mody Road bus shoulder is wider than the raw
    // street centreline used by Streets.distance. Re-seat both trees
    // on its footway, then check the final sites like any other stem.
    const id=Math.abs(Math.floor((x*651.23+z*342.36)*324.213))%15485863
    // Keep the existing station tree's ID and crown elevation. Its root
    // flare belongs inside the raised bed, off the station-side paving.
    if(bay&&x===-647&&z===271){[x,z]=laneStem;bed=true}
    if(bay&&x===-716&&z===419){x=-714.3;z=420.6}
    if(bay&&x===-725&&z===427)z=427.6
    if(atlas.streets.distance(x,z)<.48||atlas.submerged(x,z))return
    if(trees.some(o=>Math.abs(o.x-x)<2.95&&Math.abs(o.z-z)<(avenue?6:2.9)))return
    // Keep the two ornamental pools clear. These palms are already modelled.
    if(x>-60&&x<9&&z<7&&Math.abs(z-.86*x)<12)return
    if(x>35&&x<60&&z>31&&z<61)return
    if(Math.hypot(x-8,z-5)<7||atlas.walls.test(x,z,.52))return
    const hit=atlas.paths.nearest(x,z,undefined,undefined,1.75)
    if(!avenue&&hit&&hit.d<.83)return
    const ground=atlas.ground(x,z)
    if(ground<1.85)return
    // Ambient tree inventory inside the enclosed Auto Plaza shell
    // B362241762402063A0, between its 19.07 and 50.93 m faces.
    if(bay&&x===-702&&z===428)return
    const y=bed?laneSoil:bay?stationTreeBase(x,z,ground):ground
    if(bay)h=pierTreeHeight(x,z,y,h-(y-ground))
    if(h<1)return
    // I346361636003063A0 crosses directly above this tree. The soffit
    // slopes through 10.99 m at the trunk. Leave room for the tallest
    // leaf fan (1.082 times the tree height) on both sides of the stem.
    if(bay&&x===876.6&&z===-802)h=Math.min(h,(10.72-y)/1.09)
    const kind=terrace?2+id%2:id%5
    // Keep the Stanford tree clear of the lift roof. Where a trunk would
    // reach a mapped footway, fit its mesh and collider to the same space.
    const spread=x===-931&&z===629?.49:1
    const aspect=.96+(id%21)*.006
    const factor=trunk[kind]*Math.max(1,aspect)
    let distance=hit&&Math.abs(hit.p.y-y)<1.7?hit.d:Infinity
    if(bay&&x===-957&&z===634){
      // Mody Road (LandsD 353377) crosses the bay cut and is absent
      // from Paths. Project the surveyed crown onto its in-bounds stub.
      const ax=-953.8103,az=632.4429,dx=-957.3974-ax,dz=635.6189-az
      const t=Math.max(0,Math.min((635-az)/dz,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
      distance=Math.min(distance,Math.hypot(x-ax-dx*t,z-az-dz*t))
    }
    const width=Math.min(spread*h*(.84+.128*(id%7)/6),Math.max(.35,distance-.36)/factor)
    trees.push({x,z,h,y,id,kind,d:0,width,depth:width*aspect,radius:width*factor})
  }
  for(const [x,z] of atlas.shore.trees)grow(x,z,6.5+Math.abs((x+z)*3.79)%6)
  if(!bay){
    for(const [x,z] of parkLane(atlas))grow(x,z,12,true)
    // Fill gaps in the surveyed large tree layer with smaller groves set
    // back from the footways. Do not add stems on top of open water.
    const garden=random(891)
    for(let i=0;i<126;i++){
      const x=garden()*231-193,z=610+garden()*261
      if(atlas.paths.nearest(x,z,undefined,undefined,3.9))continue
      grow(x,z,5+garden()*8.5)
      if(i%2)grow(x+3.13,z+3.86,6+garden()*8.4)
    }
  }
  const a=atlas.treeData
  for(let i=0;i<a.length;i+=3)grow(a[i]/10,a[i+1]/10,Math.min(22,a[i+2]/10))
  for(const [x,z,h] of eastTrees)grow(x,z,h)
  if(bay)for(const [x,z,h] of laneTrees)grow(x,z,h,false,true)
  sites.set(atlas,trees)
  return trees
}
