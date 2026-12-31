import {court,fitStationRamp,stationRamp,stationGuards} from './stationRamp.ts'
import type {P} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// East Tsim Sha Tsui. Positive distance runs up to the pavement. All
// positions use the same local metre grid as the two survey archives.
function axis(x:number,z:number,X:number,Z:number){
  const length=Math.hypot(X-x,Z-z),u=(X-x)/length,v=(Z-z)/length
  return {x,z,u,v,length,
    at:(s:number,y:number,w=0):P=>({x:x+u*s-v*w,z:z+v*s+u*w,y}),
    along:(X:number,Z:number)=>(X-x)*u+(Z-z)*v,
    across:(X:number,Z:number)=>(Z-z)*u-(X-x)*v}
}
// B361811755501063A0 is the lift shaft. Use its local axes for the
// adjoining P1 canopy only. The 49% interpolation on 353001 does not
// represent a walkable incline between street and podium.
export const p1=axis(-660.811,375.218,-656,375.915702)
// B361601749602063A0 wraps around the back of the P1 shaft. Its solid
// frontage reaches the map edge, leaving only 10 cm beside the shaft.
// The generic footprint misses the long diagonal wall towards Mody Road.
const p1Wing=[
  [-646.406,351.155],[-658.532,373.469],[-659.031,376.468],
  [-656.094,376.905],[-645.782,378.157]
]
const p1Faces=p1Wing.slice(1).map(([u,v],i)=>{
  const [x,z]=p1Wing[i]
  return {x,z,u,v,inside:(a:number,b:number)=>(b-z)*(u-x)<(a-x)*(v-z)}
})
// Check after the footprint push. A pin inside the shaft can be
// displaced through the short return into this sealed ground-floor bay.
export function insideP1Wing(x:number,y:number,z:number){
  return x>=p1Wing[2][0]&&x<=-656&&z>368&&z<378&&y>2.8&&y<9.37&&
    p1Faces.every(f=>f.inside(x,z))
}
export const p1Cheeks=[[-4.08,-.997],[-2.636,1.605]] as const
// KF124, CSDI 352926 and 352978. The ground graph stops at the
// exterior of B362421743601063A0. Its surveyed plinth rises from
// y=4.095 to 4.605 across a 94 cm slope. Four treads follow that
// slope, with the lowest nosing on the pavement side.
export const liftApron=axis(-727.245,260.968,-726.651,260.164)
export const liftToe=-.44,liftTop=.95,liftWidth=2.28,liftBack=2.13
export const liftDatum=4.025,liftTread=.15,liftLevel=liftDatum+4*liftTread
export function liftApproach(line:P[]){
  const a=line[0]
  if(a.x< -729||a.x> -725||a.z<259||a.z>263||line.at(-1)!.y!==liftLevel)return false
  return Math.hypot(a.x+727.7,a.z-261.8)<.02||
    Math.abs(liftApron.along(a.x,a.z)-liftTop)<.002&&Math.abs(liftApron.across(a.x,a.z))<.002
}
export const escalator=axis(-433,122.2,-440.7,123.8),ramp=axis(-573.5,167.4,-523.5,145.8)
// Two transverse steps in the CEDD base map, 764005 and 764963.
// B361601749602063A0 has the entrance inclined plane from s=.827,
// y=4.456 to s=4.098, y=6.328. Retain it below the finished steps.
export const chathamFace=axis(-599.45,258.35,-600.4,264.6)
export const stationFlight=axis(-601.3,242.8,-604.986,244.59)
export const stationToe=4.008,stationLanding=6.356
export const stationEnd=stationFlight.along(-614.9,249.4)
// 353725. The CEDD line in plan follows the floor of I360411732304063A0.
// A straight interpolation in height would cross its ceiling. Follow the
// surveyed changes of grade, with 45 mm paving plus 14 mm at the feet.
const base=.694
export const subwayLine:P[]=[
  {x:-580.8,z:179,y:base},{x:-580.9,z:174.9,y:base},{x:-578.7,z:171.4,y:base},
  ramp.at(0,base),ramp.at(8,base),ramp.at(12,1.079),ramp.at(19,1.782),
  ramp.at(27,2.442),ramp.at(35,3.164),ramp.at(39,3.548),ramp.at(43,3.948),
  ramp.at(47,4.305),ramp.at(50,4.674),ramp.at(52,4.874),ramp.at(ramp.length,4.887)
]
// The lower survey sample still controls the surrounding street grade.
// Both ends of the 50 cm link are on the same finished triangle, 4.736 m.
export const j2Toe:P={x:-444,y:4.6,z:124.4}
export function j2Threshold(line:P[]){
  return line.some(p=>Math.abs(p.z-124.4)<.01&&
    (Math.abs(p.x+443.5)<.01||Math.abs(p.x+444)<.01))
}
export function fitSubway(line:P[]){
  if(line.length===2&&j2Threshold(line)&&Math.abs(line[0].x+443.5)<.01&&Math.abs(line[1].x-j2Toe.x)<.01)
    line[0].y=line[1].y=4.736
  // The footway beside the ramp meets the old K11 entrance at 4.788 m.
  // Share the same landing point on all three links at this node.
  for(const p of line)if(p.y===5&&Math.abs(p.x+571.4)<.05&&Math.abs(p.z-162.1)<.05)p.y=4.8
  if(line.length===5&&Math.hypot(line[0].x+580.8,line[0].z-179)<.05&&
    Math.hypot(line[4].x+523.5,line[4].z-145.8)<.05)
    line.splice(0,line.length,...subwayLine.map(p=>({...p})))
}
const covered=subwayLine.slice(1,5).map((p,i)=>axis(subwayLine[i].x,subwayLine[i].z,p.x,p.z))

// Cut only the occupied width between the cheek walls. The street above
// the first 21 metres stays closed and keeps its own vehicular level.
export const slots=[
  {frame:escalator,from:-.88,half:.94},
  {frame:ramp,from:8,half:1.46}
]
export function subwayOpening(x:number,z:number){
  if(stationRamp(x,z)!==undefined)return true
  if(x< -568||x> -431||z<120||z>167)return false
  return slots.some(({frame:f,from,half})=>f.along(x,z)>=from&&f.along(x,z)<=f.length&&Math.abs(f.across(x,z))<=half)
}
export const subwayMask=slots.map(({frame:f,from,half})=>{
  const number=(v:number)=>v.toFixed(9)
  return `{
    vec2 rel=p-vec2(${number(f.x)},${number(f.z)}), axis=vec2(${number(f.u)},${number(f.v)});
    float s=dot(rel,axis);
    if(s>=${number(from)} && s<=${number(f.length)} && abs(dot(rel,vec2(-axis.y,axis.x)))<=${number(half)})discard;
  }`
}).join('\n')

function rampHeight(t:number){
  let i=4
  while(i<subwayLine.length-1&&ramp.along(subwayLine[i].x,subwayLine[i].z)<t)i++
  const a=subwayLine[i-1],b=subwayLine[i]
  const s=ramp.along(a.x,a.z)
  return a.y+(b.y-a.y)*(t-s)/(ramp.along(b.x,b.z)-s)
}
// A covered passage and the road above it share x/z, never their heights.
// Return null over the open stairwell if a street-level step would fall in.
export function subwayFloor(x:number,z:number,previous:number){
  if(previous<6){
    const slope=stationRamp(x,z)
    if(slope!==undefined)return Math.abs(previous-slope)<.48?slope+.014:null
  }
  if(x> -730&&x< -723&&z>257&&z<264&&previous<6.5){
    const s=liftApron.along(x,z)
    if(s>=liftToe-1e-6&&s<=liftBack&&Math.abs(liftApron.across(x,z))<=liftWidth){
      const step=Math.min(4,1+Math.floor(4*(s-liftToe+1e-6)/(liftTop-liftToe)))
      const h=liftDatum+liftTread*step+.008
      return Math.abs(h-previous)<.31?h:null
    }
  }
  if(x< -600&&x> -618&&z>241&&z<252){
    const f=stationFlight,s=f.along(x,z)
    if(s>=0&&s<=stationEnd+.66&&Math.abs(f.across(x,z))<=1.12){
      const h=stationToe+(stationLanding-stationToe)*Math.min(1,s/f.length)+.014
      return Math.abs(h-previous)<.48?h:null
    }
  }
  if(x< -584||x> -431||z<120||z>181)return
  if(x> -443){
    const s=escalator.along(x,z),w=Math.abs(escalator.across(x,z))
    if(s<-.88||s>escalator.length+.001||w>.94)return
    const h=1+3.8*Math.max(0,s)/escalator.length+.014
    return Math.abs(h-previous)<.48?h:null
  }
  if(x> -521)return
  const t=ramp.along(x,z),w=Math.abs(ramp.across(x,z))
  if(t>=8&&t<=ramp.length+.001&&w<=1.46){
    const h=rampHeight(t)
    return Math.abs(h-previous)<.48?h:null
  }
  if(previous>1.25||t>9.5)return
  for(const f of covered){
    const s=Math.max(0,Math.min(f.length,f.along(x,z)))
    if((s-f.along(x,z))**2+f.across(x,z)**2<1.46**2)return base
  }
}

export function subwayBarriers(m:Barriers){
  stationGuards(m)
  const line=(a:P,b:P,w:number,bottom:number,top:number)=>m.span(a.x,a.z,a.y,b.x,b.z,b.y,w,bottom,top)
  const grille=chathamFace.at(0,0,-.078)
  m.box(grille.x,grille.z,-Math.atan2(chathamFace.v,chathamFace.u),12.22,.20,3.925,7.83)
  // Keep the shaft solid and the side walls on either side of the
  // covered entrance. The recessed frontage is parallel to 353138.
  const core=p1.at(-.12,0,-.04)
  m.box(core.x,core.z,-Math.atan2(p1.v,p1.u),4.13,3.98,4.02,20.62)
  for(const f of p1Faces)m.span(f.x,f.z,0,f.u,f.v,0,.01,4.5,9.37)
  for(const [s,t] of p1Cheeks){
    const c=p1.at((s-2.23)/2,0,t+(t<0?.033:-.033))
    m.box(c.x,c.z,-Math.atan2(p1.v,p1.u),-2.23-s,.315,4.23,5.42)
  }
  for(const [a,b] of [[-2.05,-.86],[1.34,2.83]])
    line(p1.at(-5.03,0,a),p1.at(-5.03,0,b),.09,4.1,8.5)
  line(p1.at(-5.03,0,-2.05),p1.at(-2.2,0,-2.05),.04,4.1,8.5)
  line(p1.at(.53,0,3.26),p1.at(5.66,0,3.26),.10,4.1,8.5)
  // Do not allow lateral entry through the raised edges or the lift
  // enclosure. The public footbridge above remains entirely separate.
  for(const w of [-liftWidth,liftWidth])
    line(liftApron.at(liftToe,liftDatum,w),liftApron.at(liftBack,liftLevel,w),.055,-.7,.74)
  line(liftApron.at(liftBack,liftLevel,-liftWidth),liftApron.at(liftBack,liftLevel,liftWidth),.06,-.72,2.16)
  // The walking surface is backed by the solid station shell. Keep
  // the ground-level return outside its two cheeks and the closed end.
  for(const w of [-1.12,1.12])
    line(stationFlight.at(0,stationToe,w),stationFlight.at(stationFlight.length,stationLanding,w),.072,-2.8,1.075)
  for(const w of [-1.12,1.12])
    line(stationFlight.at(stationFlight.length,stationLanding,w),stationFlight.at(stationEnd+.66,stationLanding,w),.072,-2.8,1.075)
  line(stationFlight.at(stationEnd+.66,stationLanding,-1.12),stationFlight.at(stationEnd+.66,stationLanding,1.12),.072,-2.8,1.075)
  // Opaque end panel of B361601749602063A0 at the station mouth.
  m.span(-624.344,244.719,0,-622.218,248.593,0,.088,1.24,5.11)
  for(const {frame:f,from,half} of slots){
    const stair=f===escalator
    for(const side of [-1,1]){
      const w=side*(stair?.81:half-.06)
      line(f.at(from,0,w),f.at(f.length,0,w),.075,.34,5.92)
    }
    line(f.at(from,0,-half),f.at(from,0,half),.078,stair?.5:3.25,5.92)
  }
  for(const [i,f] of covered.entries()){
    for(const w of [-1.4,1.4])
      line(f.at(i===0?-.92:0,0,w),f.at(f.length,0,w),.065,.36,3.2)
    if(i===0)line(f.at(-.92,0,-1.46),f.at(-.92,0,1.46),.065,.36,3.2)
  }
}

// The two street spurs meet opposite faces of the station. The intervening
// 352698 lies wholly inside the subway. Its roof (I360411732304063A0)
// descends to 2.82 m where 352864 would otherwise emerge through it at
// 4.25 m. Keep the original lower link in the archive for inspection.
export function stationMouth(line:P[]):'ets-subway'|undefined{
  const [a,b,c]=line
  if(!b)return
  fitStationRamp(line)
  if(a.x< -726&&a.x> -728&&a.z>260&&a.z<262){
    if(Math.hypot(a.x+727.7,a.z-261.8)<.02&&Math.hypot(b.x+727.1,b.z-260.7)<.02){
      a.y=liftDatum
      Object.assign(b,liftApron.at(liftTop,liftLevel))
      line.splice(1,0,liftApron.at(liftToe,liftDatum))
    }else if(Math.hypot(a.x+727.1,a.z-260.7)<.02&&Math.hypot(b.x+723.7,b.z-257.1)<.02){
      Object.assign(a,liftApron.at(liftTop,liftLevel))
      Object.assign(b,{x:-726.24,z:259.79,y:liftLevel})
    }
  }
  if(a.x< -600&&a.x> -605&&a.z>242&&a.z<245){
    if(Math.hypot(a.x+601.3,a.z-242.8)<.02){
      a.y=stationToe
      if(Math.hypot(b.x+604.8,b.z-244.5)<.02)Object.assign(b,stationFlight.at(stationFlight.length,stationLanding))
    }
    if(c&&Math.hypot(a.x+604.8,a.z-244.5)<.02&&Math.hypot(b.x+614.9,b.z-249.4)<.02){
      Object.assign(a,stationFlight.at(stationFlight.length,stationLanding))
      b.y=stationLanding
      Object.assign(c,stationFlight.at(stationEnd,stationLanding,-.63))
    }
  }
  if(a.x< -624||a.x> -605||a.z<238||a.z>247)return
  const near=(p:P,x:number,z:number)=>Math.abs(p.x-x)<.02&&Math.abs(p.z-z)<.02
  if(a.y===1&&near(a,-623.3,246.9)){
    if(b.y===1&&near(b,-620.9,245.8))return 'ets-subway'
    if(near(b,-628,251))Object.assign(a,{x:-624.18,z:247.67,y:court})
  }
  if(a.y===1&&near(a,-620.9,245.8)&&near(b,-606.1,238.5)){
    Object.assign(a,{x:-616.14,z:243.69,y:4.44})
    line.splice(1,0,{x:-614.7,z:242.76,y:4.44},{x:-609.6,z:240.23,y:4.19})
  }
  // Pass the projecting end of the stair hood outside the solid return.
  if(c&&near(a,-606.1,238.5)&&near(b,-603,239)&&near(c,-600.3,242.4))
    line.splice(1,1,{x:-602.67,z:238.84,y:3.97},{x:-600.47,z:240.96,y:3.84})
}
