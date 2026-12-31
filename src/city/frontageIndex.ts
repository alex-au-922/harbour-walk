import { eastFront } from './eastFronts.ts'
import { entranceFront } from './entranceSite.ts'
import { watchFront } from './watchArcade.ts'
import { p1 } from './subway.ts'
import type { Atlas } from './atlas.ts'
import { random } from '../world.ts'

export type Row={x:number;z:number;y:number;ax:number;az:number;bx:number;bz:number;mode:number;key:number;h:number;d:number;wall?:ReturnType<typeof eastFront>}
export const bucket=(x:number,z:number)=>Math.floor(x/54)+Math.floor(z/54)*256

// Exterior runs of East TST station B361601749602063A0. The inventory
// sees a wall at every storey, including the stepped planter, the plinth,
// and the folded footbridge. Match both ends so Wing On Plaza stays open.
const stationFaces=[
  // Chatham Road South, upper stair and the two sides of the planter.
  [-600.15,243.65,-617.45,251.90],[-603.30,242.35,-617.80,249.40],[-604.55,240.05,-610.53,242.98],
  // Ventilation grilles, access doors and curved return to the interchange.
  [-600.15,243.65,-598.40,249.05],[-598.40,249.05,-598.50,252.10],[-598.50,252.10,-600.40,264.60],
  [-600.40,264.60,-601.40,267.45],[-601.40,267.45,-603.45,270.35],[-603.45,270.35,-606.95,273.10],
  [-606.95,273.10,-609.70,278.45],[-609.70,278.45,-612.55,285.45],[-612.55,285.45,-614.30,288.45],
  [-614.30,288.45,-615.35,293.82],
  // Salisbury Road station wall, bridge piers and both runs of the return.
  [-623.40,250.70,-620.52,256.52],[-627.55,260.70,-677.45,296.80],
  [-670.58,292.92,-667.10,289.75],[-672.10,296.60,-666.20,291.40],[-674.05,296.10,-668.50,303.85],
  [-672.10,296.60,-667.35,303.15],[-667.35,300.00,-664.80,303.55],[-671.10,305.65,-674.28,301.23],
  // P1 station return beyond the shaft, and KF124's landing B362421743601063A0.
  [-650.56,377.51,-659.05,376.45],[-723.75,260.75,-726.40,258.75]
].map(([x,z,a,b])=>{
  const l=Math.hypot(a-x,b-z),u=(a-x)/l,v=(b-z)/l
  return (X:number,Z:number)=>{
    const s=(X-x)*u+(Z-z)*v
    return s>=-.1&&s<=l+.1&&Math.abs((Z-z)*u-(X-x)*v)<.11
  }
})
function stationFront(ax:number,az:number,bx:number,bz:number){
  if(ax< -727||ax> -598||az<240||az>378)return false
  const onShaft=(x:number,z:number)=>Math.abs(p1.along(x,z)+.12)<2.13&&Math.abs(p1.across(x,z)+.04)<2.05
  return onShaft(ax,az)&&onShaft(bx,bz)||stationFaces.some(on=>on(ax,az)&&on(bx,bz))
}

// The fire station annex has a solid brick stair return and a glazed
// extension. Their survey edges previously received unrelated shop fronts.
const annexEdges=[
  [-84.90,151.70,-84.35,160.15],[-78.75,151.25,-84.90,151.70],[-73.25,150.90,-76.20,151.10],
  [-59.65,150.25,-62.15,153.55],[-68.65,154,-62.15,153.55],[-68.30,159.05,-68.65,154]
]
function annexFront(ax:number,az:number,bx:number,bz:number){
  return ax> -85&&ax< -59&&az>150&&az<160&&annexEdges.some(([x,z,u,v])=>
    Math.abs(x-ax)<.01&&Math.abs(z-az)<.01&&Math.abs(u-bx)<.01&&Math.abs(v-bz)<.01)
}

// The pier exclusion in the source inventory also removed the south
// shops on Star House. Station distances along the actual ground-floor
// face of B354561730702063A0, measured from its western end. Leave the
// two broken wall sections and the through passage unoccupied.
function missingShutters(atlas:Atlas,bins:Map<number,Row[]>,add:(row:Row)=>void){
  const length=Math.hypot(83.12,18.68),dx=-83.12/length,dz=18.68/length
  const east=(s:number)=>98.92+dx*s,north=(s:number)=>96.84+dz*s
  for(const [start,end,units] of [[.48,25.38,5],[41.12,47.79,1],[60.27,82.77,5]]){
    const span=(end-start)/units
    for(let i=0;i<units;i++){
      const a=start+i*span,b=a+span,x=east((a+b)/2),z=north((a+b)/2)
      const y=atlas.ground(x,z)
      const walk=atlas.paths.nearest(x,z,y,e=>e.kind===1,8)
      if(!walk||Math.abs(walk.p.y-y)>.85||dx*(walk.p.z-z)-dz*(walk.p.x-x)<1)continue
      // Use both meshes. A solid polygon alone could cover an open
      // arcade, a pier concourse, or the edge of an elevated footbridge.
      let clear=true
      for(let t=a;t<b;t+=.32){
        const u=east(t),v=north(t)
        if(!atlas.walls.test(u,v,.17)||atlas.walls.test(u-dz*.58,v+dx*.58,.27)
          ||Math.abs(atlas.ground(u,v)-y)>.21||atlas.paths.nearest(u,v,y,undefined,.95)){
          clear=false
          break
        }
      }
      if(!clear)continue
      const id=bucket(x,z)
      for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
        const nearby=bins.get(id+j+256*k)
        if(nearby?.some(q=>2*Math.hypot(q.x-x,q.z-z)<span+Math.hypot(q.bx-q.ax,q.bz-q.az)-.08))clear=false
      }
      if(clear)add({x,z,y,ax:east(a),az:north(a),bx:east(b),bz:north(b),
        mode:5,key:Math.floor(97*a),h:3.174,d:0})
    }
  }
}

export function frontageIndex(atlas:Atlas,data:ArrayBuffer){
  if(data.byteLength%20)throw Error('invalid street data')
  const raw=new DataView(data)
  const bins=new Map<number,Row[]>()
  const add=(row:Row)=>{
    const id=bucket(row.x,row.z)
    let bin=bins.get(id)
    if(!bin){bin=[];bins.set(id,bin)}
    bin.push(row)
  }
  for(let p=0;p<data.byteLength;p+=20){
    const ax=raw.getInt32(p,true)*.01,az=raw.getInt32(p+4,true)*.01
    const bx=raw.getInt32(p+8,true)*.01,bz=raw.getInt32(p+12,true)*.01
    const code=raw.getUint16(p+16,true),kind=raw.getUint16(p+18,true)
    const x=(ax+bx)*.5,z=(az+bz)*.5,y=atlas.ground(x,z)
    if(entranceFront(x,z)||stationFront(ax,az,bx,bz)||annexFront(ax,az,bx,bz))continue
    // The captured shutter crosses the 6.7 m Star House gallery. Its
    // return wall is opened in westPassage at the same location.
    if(Math.abs(ax-47.6)<.01&&Math.abs(az-152.15)<.01&&Math.abs(bx-48.95)<.01&&Math.abs(bz-158.65)<.01)continue
    if(watchFront(ax,az,bx,bz))continue
    const wall=eastFront(ax,az,bx,bz)
    if(wall){
      add({x,z,y,ax,az,bx,bz,mode:8,key:code,h:0,d:0,wall})
      continue
    }
    const nathan=Math.abs(x+267-.065*(z-334))
    const retail=nathan>8&&nathan<28&&z>169&&z<898
    const rng=random(code*19+Math.floor(x*17-z*21))
    const key=Math.floor(rng()*32766)
    const mode=kind<2&&!retail?kind:rng()>(retail?.979:.922)?5:2+((key+kind)%3)
    const h=mode===0?2.787:mode===1?3.64+.65*rng():3.137+.206*rng()
    // A glazed survey panel sometimes has two nearly parallel skins.
    // Keep the outer one so a shutter cannot slice through a lit case.
    if(mode>=2){
      const bin=bins.get(bucket(x,z))
      const dx=bx-ax,dz=bz-az,w=Math.hypot(dx,dz)
      const duplicate=bin?.find(q=>{
        if(q.wall||q.mode<2||Math.abs(q.x-x)>2||Math.abs(q.z-z)>2)return false
        const ux=q.bx-q.ax,uz=q.bz-q.az,L=Math.hypot(ux,uz)
        return (dx*ux+dz*uz)>.998*w*L&&Math.abs(dx*(q.z-z)-dz*(q.x-x))<.52*w
          &&Math.abs(dx*(q.x-x)+dz*(q.z-z))<.21*w*Math.min(L,w)
      })
      if(bin&&duplicate){
        if(dx*(duplicate.z-z)-dz*(duplicate.x-x)>=0)continue
        bin.splice(bin.indexOf(duplicate),1)
      }
    }
    add({x,z,y,ax,az,bx,bz,mode,key,h,d:0})
  }
  missingShutters(atlas,bins,add)
  return bins
}
