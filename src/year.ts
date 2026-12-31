import {clamp,random} from './world.ts'
import {finaleStart,openingEnd,showSeconds,skyCue} from './score.ts'

// Curved paths measured in tenths of a digit's height, bottom to top.
// Four numbers describe a quadratic control point and its endpoint.
// There is no font, billboard or texture in the particle display.
type Segment=[number,number]|[number,number,number,number]
const zero:Segment[]=[[3.3,10],[6.6,10,6.6,5],[6.6,0,3.3,0],[0,0,0,5],[0,10,3.3,10]]
const paths:Segment[][][]=[
  [zero],
  [[[.8,8.04],[3.71,10],[3.71,0]],[[.7,0],[6.35,0]]],
  [[[.18,7.51],[.68,10,3.52,10],[6.69,9.97,6.38,7.14],[6.24,5.60,4.05,3.87],[.11,0],[6.74,0]]],
  [[[.22,8.15],[.94,10,3.38,10],[6.54,10,6.18,7.32],[6.06,5.19,2.69,5.27],
    [6.62,5.45,6.62,2.65],[6.62,-.02,3.35,0],[1.01,0,.05,1.92]]],
  [[[5.2,0],[5.2,10],[4.79,10],[0,3.25],[0,2.97],[6.88,2.97]]],
  [[[6.24,10],[.85,10],[.37,5.21],[3.49,6.47,5.54,5.32],[7.46,4.02,6.18,1.65],
    [5.12,-.06,3.1,0],[1.21,0,.11,1.44]]],
  [[[5.93,9.16],[4.53,10.36,2.8,9.9],[.02,9.21,.02,4.26],[0,0,3.22,0],
    [6.49,0,6.49,2.99],[6.49,5.97,3.39,5.97],[1.62,5.96,.22,4.58]]],
  [[[0,10],[6.64,10],[6.64,9.7],[3.34,5.32,1.63,0]]],
  [[[3.3,5.24],[.42,5.91,.42,7.75],[.42,10,3.3,10],[6.18,10,6.18,7.75],
    [6.18,5.91,3.3,5.24],[0,4.37,0,2.63],[0,0,3.3,0],[6.6,0,6.6,2.63],[6.6,4.37,3.3,5.24]]],
  [[[.67,.84],[2.07,-.36,3.8,.10],[6.58,.79,6.58,5.74],[6.6,10,3.38,10],
    [.11,10,.11,7.01],[.11,4.03,3.21,4.03],[4.98,4.04,6.38,5.42]]],
]

type Spark={
  x:number;y:number;depth:number;digit:number;seed:number
  scatter:number;vx:number;vy:number;vz:number;phase:number
}
const tau=2*Math.PI
const cache=new Map<number,Spark[]>()

// Sample at uniform arc length, then scatter across a luminous core and
// a wider, sparse plume. Off-axis depth is real, measured in launch units.
function inscription(cue:number){
  const cached=cache.get(cue)
  if(cached)return cached
  const stars:Spark[]=[],rng=random(773901+cue)
  const figures=String(cue)
  for(let digit=0;digit<figures.length;digit++){
    const offset=(digit-(figures.length-1)/2)*9.21-3.3
    for(const path of paths[Number(figures[digit])]){
      let [x,y]=path[0]
      let spacing=0
      for(let j=1;j<path.length;j++){
        const seg=path[j],x0=x,y0=y
        const steps=seg.length===4?16:1
        for(let h=1;h<=steps;h++){
          const t=h/steps,u=1-t
          const targetX=seg.length===4?u*u*x0+2*u*t*seg[0]+t*t*seg[2]:seg[0]
          const targetY=seg.length===4?u*u*y0+2*u*t*seg[1]+t*t*seg[3]:seg[1]
          const length=Math.hypot(targetX-x,targetY-y)
          while(spacing<length){
            const along=spacing/length,seed=rng()
            const scatter=stars.length%3===2?1:0
            const r=(scatter?.58:.195)*Math.sqrt(rng())
            const phi=tau*rng(),theta=tau*rng()
            stars.push({
              x:offset+x+(targetX-x)*along+Math.sin(phi)*r,
              y:y+(targetY-y)*along-5+Math.cos(phi)*r,
              depth:(rng()-.5)*(scatter?3.95:1.28),digit,seed,scatter,
              vx:Math.cos(theta)*(1.6+4*rng()),vy:Math.sin(theta)*(1.6+4*rng()),
              vz:(rng()-.5)*6.61,phase:rng()*tau,
            })
            spacing+=.09
          }
          spacing-=length
          x=targetX;y=targetY
        }
      }
    }
  }
  cache.set(cue,stars)
  return stars
}

export type SkyBuffer={
  push:(x:number,y:number,z:number,r:number,g:number,b:number,alpha:number,size:number)=>void
}
type RGB=[number,number,number]
const dawn:RGB[]=[[1,.36,.119],[1,.77,.28],[1,.518,.092],[1,.245,.31]]
const night:RGB[]=[[1,.156,.364],[.14,.932,1],[1,.649,.105],[.974,.348,.87]]
const ivory:RGB=[1,.86,.548]
const hand:RGB[]=[[1,.51,.138],[.37,.956,1]]
const ease=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const petals=Array.from({length:84},(_,i)=>{
  const y=1-2*(i+.5)/84,r=Math.sqrt(1-y*y),a=i*2.39996323
  return {x:r*Math.cos(a),y,z:r*Math.sin(a)}
})

// The basis turns only about the vertical. Gravity remains vertical and
// the readout faces the observer on either shore, including in the sea
// mirror. Translation, depth spread and ballistic motion are world-space.
export function skyWriting(points:SkyBuffer,trails:SkyBuffer,
  frame?:(x:number,z:number,radius:number,center:number,scale:number,glow:number)=>void){
  let rightX=1,rightZ=0,frontX=0,frontZ=1
  function lamp(u:number,y:number,w:number,rgb:RGB,a:number,size:number){
    points.push(u*rightX+w*frontX,y,-100+u*rightZ+w*frontZ,rgb[0],rgb[1],rgb[2],a,size)
  }
  function tail(u:number,y:number,w:number,c:RGB,a:number,dx:number,dy:number,dz:number){
    const x=u*rightX+w*frontX,z=-100+u*rightZ+w*frontZ
    trails.push(x,y,z,c[0],c[1],c[2],a,1)
    trails.push(x+dx*rightX+dz*frontX,y+dy,z+dx*rightZ+dz*frontZ,c[0],c[1],c[2],0,1)
  }
  return (elapsed:number,duration:number,eye:{x:number;y:number;z:number},reduced:boolean,projectionX=0,
    fleets?:readonly {x:number;y:number;z:number;w:number}[])=>{
    duration=showSeconds(duration)
    const cue=skyCue(elapsed,duration)
    if(!cue)return 0
    const year=cue===2027,finale=year&&elapsed>=duration-finaleStart
    const age=year?(finale?elapsed-duration+finaleStart:elapsed):elapsed+cue
    const dx=eye.x,dz=eye.z+100,rho=Math.hypot(dx,dz)
    frontX=rho>.001?dx/rho:0
    frontZ=rho>.001?dz/rho:1
    rightX=frontZ;rightZ=-frontX
    // On the farther bank, a foreground willow otherwise covers the
    // first two. Keep the clusters above that angular envelope.
    const anchor=projectionX?clamp(rho*.625,36,84):46.8
    const distance=Math.hypot(rho,anchor-eye.y)
    // Portrait phones need room on either side of the final strokes.
    const fit=projectionX>0?clamp(.79*distance/(projectionX*(year?42:21)),.22,1):1
    let scale=(year?(projectionX?2.38:2.19):cue===10?1.69:2.41)*fit
    let lift=0
    if(year&&fleets&&rho>64){
      // Project each rehearsal formation onto the same plane as the
      // numerals. Keep a gap below the strokes only where they meet.
      for(const p of fleets){
        const depth=-(p.x*frontX+p.z*frontZ)
        if(depth<=0||p.w<=0)continue
        const edge=Math.abs(p.x*rightX+p.z*rightZ)-17*scale*depth/rho
        const overlap=ease((p.w-edge)/(.45*p.w))
        const top=eye.y+(p.y+p.w)*rho/depth
        lift=Math.max(lift,overlap*clamp(top+5*scale+3-anchor,0,.12*rho))
      }
      // The ferry comes much closer than either promenade. Ease out
      // the lift there, and keep space above the digits for the HUD.
      lift*=ease((rho-64)/24)
      scale*=1-.18*ease(lift/11)
    }
    const center=anchor+(year?1.15:-3.5)+lift
    const stars=inscription(cue)
    const gain=(reduced?.73:1)*(year?1:.91)
    const sunset=year?ease((finale?duration-elapsed:openingEnd-elapsed)/.69):1
    const glow=gain*sunset
    if(year)frame?.(frontX,frontZ,rho,center-.43*age,scale,glow)
    const palette=finale?night:dawn
    for(let i=0;i<stars.length;i++){
      const s=stars[i]
      if(reduced&&s.scatter)continue
      const lag=year?s.digit*.072+s.seed*.119:s.seed*.039
      const progress=clamp((age-lag)/(year?.612:.162),0,1)
      if(!progress)continue
      const expand=1-(1-progress)**3
      const loose=year?Math.max(0,age-(finale?5.25:5.10)-s.seed*.53):Math.max(0,age-.704-s.seed*.138)
      const fall=reduced?0:loose*(year?1:2.8)
      const from=year?(s.digit-1.5)*18.7*fit:0
      const drag=1/(1+.25*fall)
      const drift=fall*drag
      const cascade=s.scatter&&!reduced?((age*.726+s.seed)%1):0
      const pulse=reduced?1:.78+.22*Math.sin(s.phase+age*(5.67+s.seed*8.81))
      const e=reduced?1:expand
      const u=from+(s.x*scale-from)*e+drift*s.vx+.049*age
      const y=center+(s.y*scale*e-(1-e)*(year?34:4))+(drift*s.vy-5.46*fall*fall)
        -(year?.43*age:.72*age)-(cascade*cascade)*(year?3.87:1.52)
      const w=s.depth*e+s.vz*(drift+.15*(1-e))
      const alpha=glow*ease(progress*4)*pulse*(year?1-.68*ease(loose/1.71):ease((1-age)/.165))
      const accent=year?palette[s.digit]:hand[cue%2]
      const c=i%8===0?ivory:accent
      const size=(6.72+3.72*s.seed)*(.67+.33*fit)
      if(s.scatter){
        const a=alpha*(1-cascade)*1.49
        lamp(u,y,w,c,a,size*.76)
        if(cascade>.2)tail(u,y,w,c,a*.34,0,cascade*.95,0)
      }else{
        lamp(u,y,w,c,alpha*2.48,size)
        if(i%3===0)lamp(u,y,w,accent,alpha*.308,size*2.59)
        if(!reduced&&progress<1&&i%4===0){
          const a=(1-progress)**2
          tail(u,y,w,c,alpha*.55,(from-s.x*scale)*.49*a,-(s.y*scale+(year?34:4))*.49*a,0)
        }else if(fall>.03&&!reduced){
          tail(u,y,w,c,alpha*.67,-.167*drag*s.vx,.167*(10.92*fall-drag*s.vy),-.167*drag*s.vz)
        }
      }
    }

    // Two satellite shells rise in shallow arcs, then open into full
    // spheres of colour outside the numerals. Their dust falls separately.
    if(year&&!reduced){
      for(let s=-1;s<=1;s+=2){
        const t=age-(s<0?.24:.53)
        const color=finale?night[s<0?1:3]:hand[s<0?1:0]
        const size=scale/2.38
        if(t<0||t>=4.48)continue
        for(let i=0;i<66;i++){
          const a=t-i*.014
          if(a<0||a>=1.72)continue
          const q=a/1.72,brightness=(1-i/66)*glow
          const u=s*(35+18*q+Math.sin(14.61*i)*i*.011)*size
          const y=center+(-33+68*q-29*q*q)*size
          lamp(u,y,1.7*Math.sin(q*tau),i%3?ivory:color,brightness*brightness*1.84,6.42)
        }
        const a=t-1.72
        if(a<0)continue
        const r=12.5*(1-Math.exp(-1.25*a))*size
        const v=1.74*Math.exp(-1.25*a)*size
        const fade=glow*ease(a/.086)*ease((2.76-a)/1.45)
        for(let i=0;i<petals.length;i++){
          const p=petals[i],u=s*53*size+r*p.x
          const y=center+6*size+r*p.y-2.1*a*a
          const c=i%6?color:ivory
          lamp(u,y,r*p.z,c,fade*(2.02+.46*p.z),6.48)
          tail(u,y,r*p.z,c,fade*.81,-v*p.x,-v*p.y+.45*a,-v*p.z)
        }
      }
    }
    // One revolution per second. The outer clock has twelve flaring
    // hour marks and a shortening trail of embers behind its hand.
    if(!year){
      const accent=hand[cue%2]
      for(let j=0;j<168;j++){
        const a=tau*j/168,s=Math.sin(a),c=Math.cos(a),mark=j%14===0
        const d=reduced?.5:(age-j/168+1)%1
        const v=(mark?.89:.45)+(reduced?0:.57*(1-d)**4)
        lamp(18.05*fit*s,center+18.05*fit*c,1.47*Math.sin(a*3),mark?ivory:accent,
          gain*v*1.42,mark?9.56:5.96)
        if(mark)tail(18.05*fit*s,center+18.05*fit*c,1.47*Math.sin(a*3),ivory,.72*gain,
          1.74*fit*s,1.74*fit*c,0)
      }
      if(!reduced)for(let j=0;j<62;j++){
        const a=tau*(age-j*.0028),r=(18.03+.011*j*Math.sin(j*1.93))*fit
        lamp(r*Math.sin(a),center+r*Math.cos(a),1.47*Math.sin(a*3),j%5===0?accent:ivory,1.66*(1-j/62)**2,6)
      }
    }
    return glow*(year?.34:.135)
  }
}

