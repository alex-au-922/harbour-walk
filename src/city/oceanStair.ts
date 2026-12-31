import type {Atlas} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// Ocean Terminal main stair. u spans the treads, v rises from the forecourt.
// The bottom edge is measured on B353581737001063A0.
export const oceanYaw=Math.atan2(1.899,9.089)
const c=Math.cos(oceanYaw),s=Math.sin(oceanYaw)
export function oceanPoint(u:number,v:number){
  return {x:119.56+c*u+s*v,z:145.15-s*u+c*v}
}

// Four ramps and intervening landings, including a shallow entrance apron.
// The survey resolves the pitch breaks but not individual risers. The
// paving hugs its upper face and reaches the sloping quay on both sides.
export const oceanRuns=[
  [-1.83,.86,4.93,6],
  [3.72,6.72,6.58,10],
  [8.4,11.54,8.4,11],
  [13.28,16.18,9.99,10],
] as const
export const oceanSide=3.69,oceanEnd=18.1

export function oceanLevel(atlas:Atlas,u:number,v:number,feet=false){
  let h=0
  for(const [a,b,y,n] of oceanRuns){
    if(v>=b){h=y;continue}
    if(!h){
      const p=oceanPoint(u,a)
      h=atlas.ground(p.x,p.z)
    }
    // Meet the middle of each tread and ease off the preceding landing.
    const t=(v-a)/(b-a)+(feet?.5/n:0)
    return h+(y-h)*Math.max(0,Math.min(1,t))
  }
  return h
}

export function oceanFloor(atlas:Atlas,x:number,z:number,previous:number){
  if(x<114||x>128||z<142||z>164)return
  const u=c*(x-119.56)-s*(z-145.15),v=s*(x-119.56)+c*(z-145.15)
  if(Math.abs(u)<=oceanSide&&v>=oceanRuns[0][0]&&v<=oceanEnd){
    const y=oceanLevel(atlas,u,v,true)
    return Math.abs(previous-y)<.45?y:null
  }
  // The extension of the map beyond the old north limit is just the
  // upper flight and its landing. No basement or extra street below.
  if(z>158||v>=0&&Math.abs(u)<4.6)return null
}

export function oceanRails(m:Barriers){
  for(const side of [-1,1]){
    const a=oceanPoint(side*oceanSide,oceanRuns[0][0]),b=oceanPoint(side*oceanSide,oceanEnd)
    m.span(a.x,a.z,0,b.x,b.z,0,.034,3.4,11.1)
    const jamb=oceanPoint(side*oceanSide,0),post=oceanPoint(side*4.65,0)
    m.span(jamb.x,jamb.z,0,post.x,post.z,0,.07,3.4,11.1)
  }
  const a=oceanPoint(-oceanSide,oceanEnd),b=oceanPoint(oceanSide,oceanEnd)
  m.span(a.x,a.z,0,b.x,b.z,0,.04,9.7,11.1)
}
