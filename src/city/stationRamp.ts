import type {P} from './atlas.ts'
import type {Barriers} from './barriers.ts'
import {lanePoint,laneYaw} from './eastLane.ts'

// The floor in B361601749602063A0 starts near s=-1.3. At s=0, 8,
// 16 and 24 the mesh gives 3.23, 2.63, 2.03, 1.43 m. Follow that
// plane with a thin wearing course and blend the first 10.8 m back to
// the street. Only the pedestrian trough drops below Salisbury Road.
const u=Math.cos(laneYaw),v=-Math.sin(laneYaw)
export const along=(x:number,z:number)=>(x+649.4)*u+(z-264.3)*v
export const across=(x:number,z:number)=>(z-264.3)*u-(x+649.4)*v
const mix=(a:number,b:number,t:number)=>a+(b-a)*Math.max(0,Math.min(1,t))
export const toe=-10.8,divide=24,cap=30.98,court=1.48
export const low=(s:number)=>s<0?mix(4.4,3.345,(s-toe)/-toe):mix(3.345,court,s/divide)
export const high=(s:number)=>mix(4.4,3.635,(s-toe)/(-1.5-toe))
export const opening=[-1.53,1.97] as const
export const bedEdge=6.34,inner=9.93,back=16.19
export const flightStart=8.76,flightPitch=.28,landing=1.2,risers=9
export const flightMid=flightStart+risers*flightPitch,flightTop=flightMid+landing+risers*flightPitch
export const rise=(4.4-court)/(2*risers)
export const returnLevel=(t:number)=>mix(high(0),4.4,(t-inner)/(flightTop-inner))
export const flightSteps=(t:number)=>Math.max(0,Math.min(risers,Math.floor((t-flightStart)/flightPitch+1.000001)))+
  Math.max(0,Math.min(risers,Math.floor((t-flightMid-landing)/flightPitch+1.000001)))
// s, roadside cheek, planter cheek. The court flares at the foot
// before narrowing into the covered 352698 (outside this walk).
export const rampSections=[
  [toe,-2.25,1.72],[-1.53,-2.21,1.72],[0,-2.16,1.72],
  [1.97,-2.02,1.72],[2.3,-1.995,1.98],[8,-1.51,2.0],
  [10.7,-1.29,2.08],[14,-.88,2.8],[18,-.58,3.81],
  [22,-.72,4.98],[divide,-.92,5.93],[27.12,-1.21,flightStart],
  [28.18,-1.31,flightStart],[28.18,-1.31,3.69],[cap,-1.54,1.94]
] as const
export const outerStart=21.55,outerEnd=27.12
export const sections=rampSections.slice(1).flatMap((b,i)=>{
  const a=rampSections[i]
  return b[0]===a[0]?[]:[{a,b}]
})
export function rampElevation(s:number,t:number){
  if(s<toe||s>cap||t>back||t< -2.25)return
  if(t>flightStart&&s>=divide){
    if(s>outerEnd)return
    return court+rise*flightSteps(t)
  }
  if(t>inner){
    if(s<outerStart)return
    return returnLevel(t)
  }
  for(const {a,b} of sections)if(s<=b[0]){
    const k=(s-a[0])/(b[0]-a[0])
    if(t<mix(a[1],b[1],k))return
    if(s>=divide)return s>28.18&&t>mix(a[2],b[2],k)?undefined:court
    const limit=mix(a[2],b[2],k)
    if(t<=limit)return low(s)
    if(s>=opening[0]&&s<=opening[1])return mix(low(s),high(s),(t-limit)/(bedEdge-limit))
    return high(s)
  }
}
export function stationRamp(x:number,z:number){
  if(x< -660||x> -616||z<244||z>280)return
  return rampElevation(along(x,z),across(x,z))
}

// The same longitudinal sections drive both the street stencil and
// the separate floor triangles. The ordinary 5 m vehicle grid is intact.
const n=(x:number)=>x.toFixed(6)
const boundary=(index:1|2)=>sections.map(({a,b})=>
  `(s<=${n(b[0])}?mix(${n(a[index])},${n(b[index])},(s - ${n(a[0])})/${n(b[0]-a[0])}):`).join('')+'0.'+')'.repeat(sections.length)
export const stationMask=`
 if(abs(p.x+638.)<24.&&abs(p.y-262.)<19.){
   vec2 st=laneST(p);
   float s=st.x,t=st.y;
   if(s>=${n(toe)}&&s<=${n(cap)}&&t>=${boundary(1)}){
     float limit=s<${n(outerStart)}?${n(inner)}:s<=${n(outerEnd)}?${n(back)}:
       s<=28.18?${n(flightStart)}:mix(3.69,1.94,(s-28.18)/${n(cap-28.18)});
     if(t<=limit)discard;
   }
 }`
export function fitStationRamp(line:P[]){
  const a=line[0],b=line.at(-1)!
  if(!b||a.x< -660||a.x> -622||a.z>279||a.z<246)return
  const at=(p:P,x:number,z:number)=>Math.abs(p.x-x)<.025&&Math.abs(p.z-z)<.025
  const point=(s:number,t:number):P=>{
    const [x,z]=lanePoint(s,t)
    return {x,z,y:rampElevation(s,t)!}
  }
  if(at(a,-632,262.2)&&at(b,-623.3,255.2)){
    // Streetscape 360 (2023-02-27, E836148 N817435 and E836141 N817440)
    // shows two flights opposite the service doors. A straight join
    // between these pins walks through the divider. Turn outside the
    // closed station wall at t=16.4 instead of opening the service yard.
    line.splice(1,line.length-2,...[[19.91,7.68],[21.67,8.36],[22.65,inner],[22.65,flightTop],
      [22.97,15.6],[25.31,15.6],[25.78,flightTop],[25.78,flightMid+landing],
      [25.78,flightMid],[25.78,flightStart-.01]].map(([s,t])=>point(s,t)))
  }else if(at(a,-644.6,271.3)&&at(b,-649.4,264.3)){
    line.splice(1,0,point(0,bedEdge),point(0,1.72))
  }else if(at(a,-659.4,270.9)&&at(b,-649.4,264.3)||at(a,-654.3,278.2)&&at(b,-644.6,271.3)){
    a.y=4.4
    for(const s of [-1.5,toe]){
      const k=(s-along(a.x,a.z))/(along(b.x,b.z)-along(a.x,a.z))
      line.splice(s===toe?1:line.length-1,0,point(s,mix(across(a.x,a.z),across(b.x,b.z),k)))
    }
  }else if(at(a,-630.8,253.6)&&at(b,-628,251)){
    const k=(divide-along(a.x,a.z))/(along(b.x,b.z)-along(a.x,a.z))
    line.splice(line.length-1,0,point(divide,mix(across(a.x,a.z),across(b.x,b.z),k)))
  }
  for(const p of line){
    if(p.y>5||p.y<1.1)continue
    const y=stationRamp(p.x,p.z)
    if(y!==undefined)p.y=y
  }
}

type End=[number,number]
export const returns:[End,End][]=[
  [[divide,5.93],[divide,14.96]],[[outerEnd,flightStart],[outerEnd,back]],
  [[outerEnd,flightStart],[28.18,flightStart]],[[28.18,flightStart],[28.18,3.69]],
  [[28.18,3.69],[cap,1.94]],[[cap,-1.54],[cap,1.94]],[[outerStart,back],[outerEnd,back]],
  [[outerStart,inner],[outerStart,back]],[[-10.8,inner],[outerStart,inner]]
]
export function stationGuards(m:Barriers){
  // B361601749602063A0 has a circular pier projecting into the turn
  // beside the service doors. Its foot is below the upper walkway.
  m.span(-626.327,261.077,0,-626.327,261.077,0,.86,3.242,8.997)
  const rail=(a:End,b:End)=>m.span(...lanePoint(...a),0,...lanePoint(...b),0,.126,1.22,5.57)
  for(const {a,b} of sections){
    rail([a[0],a[1]],[b[0],b[1]])
    if(b[0]<=divide&&(b[0]<=opening[0]||a[0]>=opening[1]))rail([a[0],a[2]],[b[0],b[2]])
  }
  for(const [a,b] of returns)rail(a,b)
}
