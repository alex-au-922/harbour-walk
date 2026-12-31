import * as T from 'three'
import {random} from './world.ts'
import {shellAscent,type Shell} from './score.ts'

const tau = 2 * Math.PI

export type Star = {
  x: number
  y: number
  z: number
  life: number
  r: number
  g: number
  b: number
  glitter: number
  size: number
  delay?: number
}

const scatter=Math.PI*(3-Math.sqrt(5))
const gold=new T.Color(1,.62,.19)
const white=new T.Color(1,.934,.755)
const aqua=new T.Color(.21,.86,1)
const counts={fan:19,cross:26,plume:105,bauhinia:295,crown:255,palm:92,willow:186,ring:216,peony:205,bloom:205,
  dahlia:96,crossette:90,heart:216,star:210,pinwheel:210,halo:216}

// Each shell is a deterministic little 3D sculpture. The eye, frame rate
// and time of joining the room never enter the distribution of its stars.
export function starField(event:Shell){
  const rng=random(event.seed)
  const kind=event.pattern,variant=event.variant??0
  const low=kind==='fan'||kind==='cross'||kind==='plume'
  const figure=kind==='heart'||kind==='star'||kind==='pinwheel'||kind==='halo'
  const count=event.supporting?(kind==='willow'?96:figure?counts[kind]/2:counts[kind]):counts[kind]
  // Lift the break independently of the score's ascent time. Small
  // flowers gain most, while the long-lived willow already travels
  // farther before its trails turn down towards the water.
  const h=event.height
  const spread=low?1.12:kind==='willow'?1.42:kind==='palm'||kind==='bauhinia'?1.8:
    event.supporting?2.14-.008*(h-18):2.3-.018*(h-23)
  const peak=low?h:kind==='willow'?h*1.18:kind==='palm'?h*1.16:h*1.09+7.6
  const rgb=new T.Color(event.color).convertLinearToSRGB()
  const accent=event.accent===undefined?gold:new T.Color(event.accent).convertLinearToSRGB()
  const stars:Star[]=[]
  const phase=rng()*tau
  // Ribbed fans and petals face the axis between the two promenades.
  // Their curved relief is visible both across the harbour and in profile.
  const yaw=figure?-.53:low||kind==='bauhinia'?-.68+(rng()-.5)*.23:phase
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  for(let i=0;i<count;i++){
    // Restart the Fibonacci distribution for each nested sphere. Reusing
    // the end of the outer sphere would put every small spark on one side.
    let index=i,n=count,tier=0
    if(kind==='crown'){
      const a=variant===1?128:variant===2?192:180
      const b=variant===1?208:count
      if(i<a){n=a;if(variant===2){index=Math.floor(i/6);n=32}}
      else if(i<b){index=i-a;n=b-a;tier=1}
      else{index=i-b;n=count-b;tier=2}
    }else if(kind==='peony'&&variant===0){
      if(i<153)n=153
      else{index=i-153;n=52;tier=1}
    }else if(kind==='peony'&&variant===1){
      index=Math.max(0,i%17-1);n=16;tier=Math.floor(i/17)
    }else if(kind==='bloom'&&variant!==0){
      if(i<168)n=168
      else{index=i-168;n=count-168;tier=1}
    }else if(kind==='ring'&&variant===1){
      if(i<144)n=144
      else{index=i-144;n=72;tier=1}
    }else if(kind==='bauhinia'&&i>=215){
      index=i-215;n=80;tier=1
    }
    let y=1-2*(index+.2+.6*rng())/n
    const radius=Math.sqrt(Math.max(0,1-y*y))
    const theta=index*scatter+(rng()-.5)*.115+tier*1.24
    let x=Math.sin(theta)*radius,z=Math.cos(theta)*radius
    let speed=(9.5+rng()*.98)*event.height/24
    let life=1.99+rng()*.97
    let colour=rgb,delay=0,scale=1
    switch(kind){
      case 'heart':{
        // Rounded lobes over a raised rim and a recessed inner heart.
        const inner=i%3===2,a=tau*(inner?Math.floor(i/3)*3:Math.floor(i/3)*3+i%3*1.5)/count
        const r=inner?.68:.99
        x=r*Math.sin(a)**3
        y=r*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2)/16
        // Both lobes meet at the same depth at the notch and the tip.
        // A side view must never turn those two cusps into loops.
        z=(inner?-.23:.14)+.154*Math.cos(2*a)
        if(inner){colour=accent;delay=.28}
        if(variant===1)delay+=.15*Math.abs(a/Math.PI-1)
        if(variant===2&&i%3===1){x*=.88;y*=.88;colour=gold}
        speed=h*.44;life=2.67+rng()*.22
        break
      }
      case 'star':{
        // Five faceted points, a second nested outline and a hot centre.
        const ring=i%3,k=Math.floor(i/3),u=30*k/count,j=Math.floor(u),f=u-j
        const a=j*Math.PI/5,b=a+Math.PI/5
        const r=j%2?.43:1.12,s=j%2?1.12:.43
        const factor=ring===0?1:ring===1?.86:variant===2?.27:.55
        x=factor*((1-f)*r*Math.sin(a)+f*s*Math.sin(b))
        y=factor*((1-f)*r*Math.cos(a)+f*s*Math.cos(b))
        z=ring===2?-.38:.16-.09*ring+.065*Math.cos(Math.PI*u)
        if(ring===2)colour=variant===0?white:accent
        else if(variant===1&&j%2)colour=gold
        delay=ring*.11+(variant===2?.042*Math.floor(j/2):0)
        speed=h*.46;life=2.62+rng()*.26
        break
      }
      case 'pinwheel':{
        // Five spiral arms sweep out from the core on a twisted surface.
        const arm=i%5,t=(i-arm+2.5)/count,r=.14+.97*t
        const a=arm*tau/5+(variant===1?-1:1)*(variant===2?5.4:3.7)*t
        x=r*Math.sin(a);y=r*Math.cos(a);z=.76*(.44-t)
        if(arm%2)colour=accent
        if(t>.93){colour=white;scale=1.21}
        delay=.44*t;speed=h*.46;life=2.48+rng()*.26
        break
      }
      case 'halo':{
        // Interlocking hoops turn about opposite axes in depth.
        const side=i%2?1:-1,a=tau*Math.floor(i/2)*2/count
        const u=.8*Math.cos(a)+side*.38,v=.82*Math.sin(a)
        x=variant===2?v:u;y=variant===2?u:v
        z=side*(.17+.47*Math.sin(a+variant*.51))
        if(side<0){colour=accent;delay=.23}
        if(variant===1)y+=side*.23
        speed=h*.42;life=2.6+rng()*.27
        break
      }
      case 'dahlia':{
        // Twelve curving ribbons. Stagger their tips across the poles
        // so the small flowers stay round even in a side-on ferry view.
        const rib=Math.floor(i/8),u=((i%8)+.32+.36*(rib%2))/8
        const q=Math.PI*u,r=Math.sin(q)
        const a=tau*rib/12+(variant===1?1.52*u:variant===2?.72*r:.22*Math.sin(2*q))
        x=r*Math.cos(a);y=Math.cos(q);z=r*Math.sin(a)
        speed=event.height*(.421+.012*rng())*(rib%2===0?1.04:.985)
        if(rib%2){colour=accent;delay=.19}
        life=1.9+rng()*.46
        break
      }
      case 'crossette':{
        // Each moving pearl splits into four flecks in its own tangent
        // plane. Keep one star per centre and reveal the arms in flight.
        const group=Math.floor(i/5),arm=i%5
        const h=1-2*(group+.5)/18,r=Math.sqrt(1-h*h),a=group*scatter
        const c=Math.cos(a),s=Math.sin(a)
        const spin=arm*tau/4+group*.47+variant*.52
        const u=arm?.224*Math.cos(spin):0,v=arm?.224*Math.sin(spin):0
        x=.91*r*c-s*u-h*c*v;y=.91*h+r*v;z=.91*r*s+c*u-h*s*v
        if(arm){
          delay=.245+.074*variant
          if(arm%2)colour=accent
        }else{scale=1.32;colour=group%3===0?gold:rgb}
        life=1.83+rng()*.51
        break
      }
      case 'plume':{
        const group=Math.floor(i/15)-3,stroke=i%15
        const angle=group*(variant===1?.242:.313),d=stroke*tau/14
        const stem=stroke===14,r=stem?0:variant===2?.22:.148
        x=Math.sin(angle)+r*Math.cos(d)
        y=Math.cos(angle)+r*.76*Math.sin(d)
        z=.26*Math.sin(phase+group*2.33)+r*Math.sin(2*d+.68)
        speed=event.height*(1.67-Math.abs(group)*.051)
        life=1.86+rng()*.3
        if(stem)colour=gold
        else if(group%2===0)colour=variant===0?aqua:accent
        if(variant===2)delay=Math.abs(group)*.061
        break
      }
      case 'fan':
      case 'cross':{
        const fan=kind==='fan',side=i%2===0?1:-1,t=i/(count-1)
        const a=fan?(t-.5)*(variant===1?1.47:1.86):side*(.61+.155*rng())
        x=Math.sin(a);y=Math.cos(a)
        z=variant===1?side*.35+.09*Math.sin(phase+i):.215*Math.sin(phase+i*2.4)+.16*Math.sin(a*2.9)
        speed=event.height*1.69+rng()*.4
        if(variant===2){
          speed*=.74+.26*Math.cos(a*3)**2
          delay=.22*t
        }
        if(fan?i%3===0:side>0)colour=accent
        life=1.22+.53*rng()
        break
      }
      case 'ring':{
        // Intersecting great circles, a tilted orbit round a small planet,
        // or three differently sized orbits revealed from the inside out.
        const orbit=Math.floor(i/72),a=(i%72+.27*rng())*tau/72
        const u=Math.sin(a),v=Math.cos(a),w=(rng()-.5)*.06
        if(variant===1){
          if(!tier){speed*=.62;colour=i%7?rgb:white;break}
          x=u;y=.82*v-.57*w;z=.57*v+.82*w
          speed*=1.18;colour=accent;delay=.21;scale=1.19
        }else{
          const q=orbit===0?v:orbit===1?u:w,h=orbit===0?w:orbit===1?v:u
          x=orbit===0?u:orbit===1?w:v
          y=.85*q-.52678*h
          z=.85*h+.52678*q
          speed=event.height*(.421+.014*rng())
          if(variant===2){speed*=.61+orbit*.22;delay=.19*orbit}
          if(orbit===2)colour=gold
          else if(orbit===1)colour=accent
        }
        life=2.43+rng()*.18
        break
      }
      case 'bauhinia':{
        if(tier){
          speed*=variant===1?.42:.73;colour=variant===2?white:gold
          life*=.85;delay=.29
          break
        }
        const petal=Math.floor(i/43),s=i%43,b=petal*tau/5+.063*variant
        const a=tau*s/36,stamen=s>=36
        const u=stamen?.13+(s-36)*.069:.57+.5*Math.cos(a)
        const v=stamen?.09*u:.34*Math.sin(a)*(.52+.61*u)+u*u*.21
        x=u*Math.sin(b)+v*Math.cos(b)
        y=u*Math.cos(b)-v*Math.sin(b)
        z=.62*u*u-.18+.27*Math.sin(2*a+b)+.07*rng()
        if(stamen)colour=gold
        else if(variant===2&&s<9)colour=accent
        if(variant===1)delay=.087*petal
        speed=.51*event.height;life=2.69+rng()*.28
        break
      }
      case 'crown':{
        if(tier){
          speed*=tier===2?.35:variant===1?.66:.57
          colour=tier===2?white:variant?accent:gold
          delay=tier===2?.44:.23
        }else if(variant===2){
          // Segmented spokes radiate from the heart towards pearl tips.
          const t=(i%6)/5
          speed*=.56+.54*t;colour=t===1?white:rgb
          scale=.82+.46*t;delay=.17*t
        }else if(variant===0)colour=white
        life+=.18
        break
      }
      case 'palm':{
        const branch=Math.floor(i/7),f=(i%7)/6
        const a=branch*tau/13+(variant===1?.71*f:.07*rng())
        const bend=Math.sin(phase+branch*scatter)
        const r=.156+.97*f+.056*bend
        x=r*Math.sin(a);z=r*Math.cos(a)
        y=.42+.68*Math.sin(Math.PI*f)-.23*f+.18*bend
        if(variant===1){
          y=.33+.56*Math.sin(Math.PI*f)+.31*bend
          delay=.034*(branch%7)
        }else if(variant===2){
          // A shorter inverted set of fronds beneath the high canopy.
          y=(.45+.55*Math.sin(Math.PI*f)-.22*f)*(branch%2?.92:-.66)+.12*bend
          if(branch%2===0)delay=.32
        }
        speed*=.91;life+=.38
        if(i%7===6){colour=white;scale=1.28}
        else if(branch%3===1)colour=accent
        break
      }
      case 'willow':{
        if(variant===1){
          // Bundles of hanging chains, each bent around its own azimuth.
          const f=(i%6)/5,branch=Math.floor(i/6),a=branch*tau/(count/6)+.092*f
          const r=.29+.73*Math.sin(1.53*f)
          x=r*Math.sin(a);z=r*Math.cos(a)
          y=.86-1.22*f+.19*Math.sin(phase+branch*scatter)+.08*rng()
          if(i%6===0)colour=white
          delay=.28*f
        }else{
          y=.76*y+.17
          if(variant===2&&i%3===0){
            colour=accent;speed*=.62;delay=.35
          }
        }
        life+=1.15;speed*=1.06
        break
      }
      case 'peony':{
        if(variant===0){
          if(tier){speed*=.53+.136*rng();colour=accent;delay=.29}
        }else if(variant===1){
          // Twelve small satellite bouquets on a second sphere. Their
          // centres travel with the first wave before the flecks appear.
          if(i===204){speed*=.14;colour=gold;scale=1.52;break}
          const cluster=Math.floor(i/17)
          const h=1-2*(cluster+.5)/12,r=Math.sqrt(1-h*h),a=cluster*scatter
          const seed=i%17===0,k=seed?0:.172
          x=.87*r*Math.sin(a)+k*x
          y=.87*h+k*y
          z=.87*r*Math.cos(a)+k*z
          colour=seed?white:cluster%2?rgb:accent
          delay=seed?0:.29+.155*rng()
          if(seed)scale=1.42
        }else{
          // Five ribbons wrap the entire sphere from pole to pole.
          const group=Math.floor(i/41),t=(i%41+.5)/41
          const a=tau*(group/5+t*1.36),r=Math.sin(t*Math.PI)
          x=r*Math.cos(a);z=r*Math.sin(a);y=Math.cos(t*Math.PI)
          delay=.29*t
          if(group%2)colour=accent
        }
        break
      }
      case 'bloom':{
        if(tier){
          speed*=.53;colour=accent;delay=.26;scale=1.16
        }else if(variant===1){
          // Twelve twisting ribs of a chrysanthemum.
          const rib=Math.floor(i/14),t=(i%14+.5)*Math.PI/14
          const a=tau*rib/12+.4*Math.sin(t)
          x=Math.sin(t)*Math.cos(a);z=Math.sin(t)*Math.sin(a);y=Math.cos(t)
          if(rib%2)colour=accent
        }else if(variant===2){
          const lobe=.5+.5*Math.sin(theta*5+y*4)
          speed*=.82+.25*lobe
          if(lobe>.72)colour=accent
        }
        break
      }
    }
    const pearl=!low&&kind!=='willow'&&kind!=='bauhinia'&&i%(event.supporting?17:7)===0
    if(figure)scale*=1.24
    speed*=spread
    stars.push({
      x:(x*cos+z*sin)*speed,y:y*speed,z:(z*cos-x*sin)*speed,life,delay,
      r:pearl?1:colour.r,g:pearl?.9:colour.g,b:pearl?.78:colour.b,
      glitter:rng()*13,size:((low?4.3:3.45)+rng()*2.14)*scale*(1+.16*(spread-1)),
    })
  }
  return {stars,peak,spread,ascent:low?0:shellAscent(h)}
}
