import type {Frame} from '../avatar.ts'
import type {Pattern} from './personShape.ts'

// Relative to the existing cutting pattern. Shoulder spacing also moves
// the sleeve and every joint down to the fingertips. Heights, head size,
// shin length, shoe soles and all ferry and bench anchors stay fixed.
const profiles=[
  {span:1,   chest:1,    waist:1,    hip:1,    upper:1,    leg:1},
  {span:.951,chest:.932, waist:.908, hip:.958, upper:.934, leg:.927},
  {span:1.095,chest:1.102,waist:.982,hip:1.018,upper:1.116,leg:1.067},
  {span:1.048,chest:1.073,waist:1.139,hip:1.09,upper:1.064,leg:1.097},
] as const

export const shoulderFit=(frame:Frame=0)=>profiles[frame].span

const step=(a:number,b:number,y:number)=>{
  const t=Math.max(0,Math.min(1,(y-a)/(b-a)))
  return t*t*(3-2*t)
}
const blend=(a:number,b:number,t:number)=>a+(b-a)*t

// Called once at mesh creation, in bind space. Use the same weights on
// either side of a seam, including layered lapels, fasteners and trim.
export function fitFrame(k:Pattern,frame:Frame,first:number,legs:number,span:number,hip:number,arm:(side:number)=>number){
  const f=profiles[frame]
  for(let v=first;v<k.p.length/3;v++){
    const i=3*v,x=k.p[i],y=k.p[i+1],z=k.p[i+2],s=x<0?-1:1
    const b=k.ids[4*v],joint=b-arm(b>=arm(1)?1:0)
    if(joint>=2&&joint<12)continue // fitBody already moved the rigid hand
    if(v>=legs){
      if(y<.24)continue
      const seat=step(.61,.82,y)
      const leg=(f.leg-1)*step(.24,.445,y)*(1-seat)
      k.p[i]=x*(1+(f.hip-1)*seat)+(x-s*hip)*leg
      k.p[i+2]=z*(1+(f.hip-1)*seat+leg)
      continue
    }
    const belt=step(.84,1.04,y),rib=step(1.04,1.27,y)
    const collar=step(1.33,1.434,y)*(1-step(.056,.154,Math.abs(x)))
    const width=blend(blend(f.hip,f.waist,belt),f.chest,rib)
    const toSleeve=step(1.277,1.384,y)
    // The shoulder centre received f.span in fitBody. Fade that portion
    // of the extra torso width out before reaching the shoulder pivot.
    const torso=x*(1+(width-1)*(1-toSleeve)*(1-collar))
    const depth=z*(1+(width-1)*(1-collar)*.84)
    if(joint===0||joint===1){
      const spine=k.ids[4*v+1]===1?k.weights[4*v+1]/255:0
      const factor=1+(f.upper-1)*step(.835,1.234,y)
      k.p[i]=blend(s*span+(x-s*span)*factor,torso,spine)
      k.p[i+2]=blend(z*factor,depth,spine)
    }else{
      k.p[i]=torso
      k.p[i+2]=depth
    }
  }
}
