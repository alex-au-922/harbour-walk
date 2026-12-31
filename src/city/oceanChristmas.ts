import * as T from 'three'
import type { Atlas } from './atlas.ts'
import type { Light } from './weather.ts'
import { arc, Decorations, frame, turn, winterMaterials, type Point } from './christmasLights.ts'
import { star, bow } from './christmasTree.ts'
import { oceanYaw } from './oceanStair.ts'
import { centre, column, feet, hallAt, portals, treeV, treeY } from './oceanChristmasSite.ts'

// Ocean Terminal forecourt, Christmas 2026. The walk-through tree, train
// hall and stair ribbon are original scenery based on the event description.
// https://www.harbourcity.com.hk/tc/article/christmas-togetherness-harbour-city/
const garnet=0x982034,ruby=0xd92639,wine=0x5c1721,pine=0x0a4840,ink=0x092e35
const gold=0xe4a345,brass=0xad6727,cream=0xffefc2,amber=0xffcf68
const sides=[-1,1]
type Frame=ReturnType<typeof frame>
function at(u:number,y:number,v:number):Point{
  const {x,z}=hallAt(u,v)
  return [x,y,z]
}
function block(d:Decorations,p:Frame,x:number,y:number,z:number,w:number,h:number,b:number,color:number,g=79){
  const a=p(x-w/2,y,z-b/2),c=p(x+w/2,y,z-b/2),e=p(x-w/2,y,z+b/2),f=p(x+w/2,y,z+b/2)
  const A=p(x-w/2,y+h,z-b/2),C=p(x+w/2,y+h,z-b/2),E=p(x-w/2,y+h,z+b/2),F=p(x+w/2,y+h,z+b/2)
  d.quad(a,c,C,A,color,g);d.quad(f,e,E,F,color,g)
  d.quad(e,a,A,E,color,g);d.quad(c,f,F,C,color,g)
  d.quad(A,C,F,E,color,g);d.quad(a,e,f,c,color,g)
}
function jewel(d:Decorations,p:Point,r:number){
  const cut=(i:number,k:number,y:number):Point=>[p[0]+r*k*Math.cos(i*turn/8),p[1]+r*y,p[2]+r*k*Math.sin(i*turn/8)]
  for(let i=0;i<8;i++){
    const a=cut(i,1,0),b=cut(i+1,1,0),c=cut(i,.56,.54),e=cut(i+1,.56,.54)
    d.tri(a,b,cut(0,0,-1.23),i%2?amber:0xfff5dc,201)
    d.quad(a,b,e,c,i%2?cream:0xffba56,222)
    d.tri(c,e,cut(0,0,.54),cream,230)
  }
  d.bulb(p,4*r,cream)
}
// Tiers overlap, with little folded boughs and a scalloped line of lights.
// The large tree starts above two dressed piers instead of a solid trunk.
function fir(d:Decorations,p:Point,r:number,h:number,big=false){
  const rows=big?9:4,n=big?48:10
  const point=(a:number,k:number,y:number):Point=>[p[0]+k*Math.sin(a),p[1]+h*y,p[2]+k*Math.cos(a)]
  for(let j=0;j<rows;j++){
    const tier=j/rows,cap=(j+1)/rows,rim=r*(1-tier)**.84
    const edge=(a:number)=>point(a,rim*(.982+.026*Math.cos(a*n/2)),tier+.013*Math.sin(a*n/2))
    const inner=(a:number)=>point(a,rim*(j===rows-1?0:.58),Math.min(1,cap+.043))
    for(let i=0;i<n;i++){
      const a=turn*(i+.35*j)/n,b=a+turn/n,l=edge(a),q=edge(b)
      const tint=[0x114736,0x236047,0x155440,0x1a6350][(i+3*j)%4]
      if(j===rows-1)d.tri(l,q,inner(b),tint,9)
      else d.quad(l,q,inner(b),inner(a),tint,9)
      d.tri(l,q,point(a,0,tier+.039),0x092d23,8)
      const outer=(a:number,t:number)=>point(a,rim*t,tier-.018+.009*Math.sin(a*8))
      if(big){
        d.sprig(point(a-.05,rim*.76,tier+.082),point(b+.05,rim*.76,tier+.082),
          outer(b+.04,1.03),outer(a-.04,1.03),(i+j)%4,215+i%3*14)
        if(i%4===0&&j<8){
          const size=(1-tier*.58)*(.107+.025*Math.cos(i*8+j))
          d.bauble(point(a,rim+size*.51,tier+.004),size,[ruby,amber,0xfff2cb,gold][(i/4+j)%4],6)
        }
      }else{
        d.sprig(point(a-.15,rim*.6,tier+.21),point(b+.15,rim*.6,tier+.21),
          outer(b+.19,1.077),outer(a-.19,1.062),i+j,189+i%4*18)
        if(i%2===0&&j<3){
          const x=point(a,rim*1.028,tier+.019)
          const bauble=frame(x,a,.046-j*.005)
          for(let k=0;k<6;k++){
            const v=(t:number)=>bauble(Math.cos(t*turn/6),Math.sin(t*turn/6))
            d.tri(v(k),v(k+1),bauble(0,0,.76),i%4?ruby:amber,183)
          }
        }
      }
      if(big||i%2===0)d.bulb(point(a,rim*1.018,tier+.006+.022*Math.cos(a*6)),
        big?.37:.151,i%3?cream:amber)
    }
  }
  if(big){
    d.drum(point(0,0,.94),.034,.5,gold,190,8)
    star(d,[p[0],treeY+7.47,p[2]],.53,oceanYaw)
  }
}
function tree(d:Decorations){
  const y=treeY+2.63
  fir(d,at(0,y,treeV),2.63,4.59,true)
  for(const s of sides){
    const f=frame(at(s*2.04,0,treeV),oceanYaw)
    block(d,f,0,4.22,0,1.04,y-4.18,2.57,pine)
    for(const k of sides){
      const p=frame(f(0,4.24,k*1.303),oceanYaw)
      block(d,p,0,0,0,.956,2.09,.066,garnet)
      for(const x of [-.397,.397])block(d,p,x,.055,0,.041,2.01,.08,amber,202)
      star(d,p(0,.97,.052*k),.347,oceanYaw)
      bow(d,p(0,1.865,.058*k),oceanYaw+(k<0?Math.PI:0),.436)
      for(let j=0;j<14;j++){
        const w=k*1.351,x=Math.cos(j*2.39)*.376,h=4.47+.052*Math.sin(j*9)
        d.sprig(f(x-.112,h+.343,w),f(x+.112,h+.356,w),f(x+.177,h-.115,w+.088*k),
          f(x-.177,h-.093,w+.088*k),j%4,217+j%4*9)
        if(j%3===0)d.bauble(f(x,h,w+k*.068),.067,j%2?amber:ruby,6)
      }
    }
    // Warm, ribbed inner walls make a sheltered photo nook.
    const x=-s*.526
    block(d,f,x,4.26,0,.035,2.097,2.51,wine)
    for(let j=-4;j<=4;j++){
      block(d,f,x-s*.021,4.26,j*.292,.026,2.104,.022,gold,204)
      d.bulb(f(x-s*.058,6.21,j*.292),.23,cream)
    }
  }
  for(const s of sides){
    const f=frame(at(0,0,treeV+s*1.341),oceanYaw)
    const border=arc(24,t=>f(1.526*Math.cos(Math.PI*t),5.98+.401*Math.sin(Math.PI*t),0))
    d.tube(border,.078,gold,186)
    for(const p of border)d.bulb(p,.29,cream)
  }
  for(let i=0;i<16;i++){
    const a=i*turn/16
    d.tube([at(0,y+.128,treeV),at(2.61*Math.cos(a),y,treeV+2.61*Math.sin(a))],.025,gold,165)
  }
  jewel(d,at(0,y-.02,treeV),.149)
}

function bases(d:Decorations,atlas:Atlas){
  for(const {u,v,w,d:depth} of feet){
    const [x,,z]=at(u,0,v),h=atlas.ground(x,z),p=frame([x,0,z],oceanYaw)
    const top=v===treeV?4.28:h+.432
    block(d,p,0,h-.232,0,w,top-h+.232,depth,garnet)
    for(const y of [top-.342,top-.072])block(d,p,0,y,0,w+.019,.059,depth+.023,gold,162)
    if(v===treeV)continue
    block(d,p,0,top,0,.582,7.85-top,.582,pine)
    for(const k of sides){
      for(const l of sides)block(d,p,.272*k,top,.272*l,.053,7.24-top,.053,gold,175)
      const r=.423
      fir(d,p(0,top,k*.723),r,1.69+(v%4)*.065)
      star(d,p(0,top+1.69+(v%4)*.065,k*.723),.134,oceanYaw+Math.PI*.43)
      // Lacquered gift boxes with a separate metal band and dimensional bow.
      const f=frame(p(.39*k,top,-k*.87),oceanYaw+(k===1?0:Math.PI))
      block(d,f,0,0,0,.332,.334,.352,k>0?ruby:pine)
      block(d,f,0,.292,0,.357,.06,.364,amber,162)
      block(d,f,0,0,0,.047,.355,.365,cream,149)
      bow(d,f(0,.38),oceanYaw,.185)
    }
    for(const [y,b,h,c] of [[top,.71,.12,brass],[top+.12,.631,.1,gold],[6.75,.62,.061,amber],
      [6.84,.684,.11,garnet],[6.95,.787,.084,gold],[7.044,.729,.104,brass]])
      block(d,p,0,y,0,b,h,b,c,176)
  }
}

// Cast ribs with a stepped face, lit soffit and a scalloped lamp string.
function arch(d:Decorations,f:Frame,span:number,rise:number){
  const rib=(t:number,r:number,z:number)=>f((span+r)*Math.cos(t*Math.PI),6.99+(rise+r)*Math.sin(t*Math.PI),z)
  for(const k of sides){
    const face=(t:number,r:number)=>rib(t,r,k*.239)
    for(let i=0;i<20;i++){
      const a=i/20,b=(i+1)/20
      d.quad(face(a,0),face(b,0),face(b,.215),face(a,.215),i%2?garnet:wine,85)
      if(k>0)d.quad(face(a,0),face(b,0),rib(b,0,-.239),rib(a,0,-.239),brass,155)
    }
    for(const r of [0,.218])d.tube(arc(16,t=>face(t,r)),.037,gold,198,4)
    for(const l of arc(25,t=>rib(t,.109,k*.265)))d.bulb(l,.243,cream)
  }
}
function clock(d:Decorations,f:Frame){
  const edge=(a:number,r:number,z:number)=>f(Math.sin(a)*r,Math.cos(a)*r,z)
  for(let i=0;i<48;i++){
    const a=i*turn/48,b=(i+1)*turn/48
    d.tri(f(0,0),edge(a,.944,0),edge(b,.944,0),cream,219)
    d.quad(edge(a,.927,-.01),edge(b,.927,-.01),edge(b,1.111,-.031),edge(a,1.111,-.031),pine)
    d.bulb(edge(a,1.025,.044),.22,amber)
    const k=i%4===0
    d.tube([edge(a,k?.698:.83,.019),edge(a,.871,.019)],k?.033:.009,ink,43)
  }
  for(const r of [.936,1.097])d.tube(arc(48,t=>edge(t*turn,r,.026)),.044,gold,175)
  for(const [t,r,w] of [[-1,.563,.053],[1,.733,.038]])
    d.tube([edge(t,-.111,.041),edge(t,r,.041)],w,ink,27,6)
  d.orb(f(0,0,.069),.091,garnet)
}
// Enamel name over the outside of each end arch. Each letter is a path
// of brass strokes on a 3 × 5 grid, independent of fonts and canvas DPI.
function nameplate(d:Decorations,p:Frame){
  const glyphs:Record<string,string[]>={
    H:['0c','2e','68'],A:['c3015e','68'],R:['c012586','7e'],B:['c012576','78bedc'],
    O:['012bec0'],U:['09db2'],C:['20ce'],I:['02','1d','ce'],T:['02','1d'],Y:['07d','27']
  }
  block(d,p,0,-.252,0,3.77,.531,.127,gold,159)
  block(d,p,0,-.215,.066,3.69,.45,.031,ink,47)
  for(const [i,letter] of [...'HARBOUR CITY'].entries()){
    const x=(i-5.5)*.298
    for(const path of glyphs[letter]??[]){
      const line=[...path].map(c=>{
        const j=parseInt(c,16)
        return p(x+(j%3-1)*.09,.169-Math.floor(j/3)*.081,.105)
      })
      d.tube(line,.021,cream,237,4)
    }
  }
}
function pavilion(d:Decorations){
  for(const v of portals){
    const f=frame(at(0,0,v),oceanYaw)
    arch(d,f,column,.893)
    block(d,f,0,7.96,0,5.13,.224,.587,pine)
    for(const h of [7.927,8.192])block(d,f,0,h,0,5.14,.058,.612,gold,169)
    if(v===portals[2]||v===portals[3])continue
    for(const s of sides){
      const sign=frame(f(0,8.155,s*.332),oceanYaw+(s<0?Math.PI:0))
      const end=v===(s<0?portals[0]:portals.at(-1))
      if(end)nameplate(d,sign)
      else bow(d,sign(0,0,-.057),oceanYaw+(s<0?Math.PI:0),.762)
      for(let i=1;i<=4;i++){
        const x=.502*i
        const y=7.93-.28*(x/2.12)**2
        d.tube([sign(s*x,-.116,-.061),sign(s*x,y-8.53)],.009,gold)
        jewel(d,sign(s*x,y-8.58),.109)
      }
    }
    for(const t of [-1,0,1]){
      const x=t*.874,drop=t?.57:.906
      d.tube([f(x,7.94),f(x,7.94-drop)],.012,gold)
      star(d,f(x,7.94-drop),t?.16:.254,oceanYaw)
    }
  }
  // Two exposed galleries. The seaward one carries a narrow-gauge train,
  // the other has potted fir finials. Leave the sky open over the aisle.
  for(const s of sides){
    const f=frame(at(column*s,0,-24),oceanYaw)
    block(d,f,0,7.964,0,.911,.253,30.35,garnet)
    for(const y of [7.923,8.191])block(d,f,0,y,0,.94,.06,30.4,gold,172)
    for(let i=1;i<portals.length;i++){
      const mid=(portals[i-1]+portals[i])*.5
      const side=frame(at(s*column,0,mid),oceanYaw-Math.PI/2)
      arch(d,side,2.96,.892)
      for(const along of sides){
        const cord=arc(21,t=>side(5.92*(t-.5),7.93-.82*Math.sin(t*Math.PI),along*.381))
        d.tube(cord,.024,brass,137)
        for(const p of cord)d.bulb(p,.314,amber)
        bow(d,side(0,7.099,along*.39),oceanYaw-along*Math.PI/2,.448)
      }
    }
    if(s>0){
      for(const x of [-.269,.269])block(d,f,x,8.242,0,.067,.064,30.22,brass,140)
      for(let j=-36;j<=36;j++)block(d,f,0,8.246,j*.41,.809,.034,.098,ink)
    }else for(const v of portals){
      d.drum(at(-column,8.22,v),.34,.233,gold,146,12)
      fir(d,at(-column,8.412,v),.54,1.447)
      star(d,at(-column,9.93,v),.183,oceanYaw+.75)
    }
  }
  // Three levels at the central clock hall. The glazed barrel sits between
  // the two galleries and is capped by the brass handles of a gift bag.
  const mid=frame(at(0,0,-24),oceanYaw)
  for(let i=0;i<=8;i++){
    const z=(i-4)*.745
    const pane=(t:number,dz:number)=>mid(1.705*Math.cos(t*Math.PI),8.364+1.98*Math.sin(t*Math.PI),z+dz)
    d.tube(arc(24,t=>pane(t,0)),.055,gold,175)
    if(i===8)continue
    for(let j=0;j<16;j++){
      const a=j/16,b=(j+1)/16
      d.quad(pane(a,0),pane(b,0),pane(b,.745),pane(a,.745),j%2?0x246066:0x194952,183)
    }
  }
  for(const s of sides){
    const sign=frame(mid(0,8.2,s*2.96),oceanYaw+(s<0?Math.PI:0))
    block(d,sign,0,0,0,3.41,2.333,.32,garnet)
    block(d,sign,0,2.28,0,3.49,.13,.394,gold,157)
    for(const k of sides){
      block(d,sign,1.542*k,.027,.17,.192,2.301,.054,amber,178)
      d.orb(sign(k*.947,2.15,.195),.109,brass)
    }
    d.tube(arc(28,t=>sign(.947*Math.cos(t*Math.PI),2.15+1.048*Math.sin(t*Math.PI),.221)),.078,amber,180,8)
    clock(d,frame(sign(0,1.13,.19),oceanYaw+(s<0?Math.PI:0)))
    bow(d,sign(0,2.481,.269),oceanYaw+(s<0?Math.PI:0),.681)
    const strand=arc(24,t=>mid(1.904*(t*2-1),8.281-.443*Math.sin(t*Math.PI),1.461*s))
    d.tube(strand,.017,gold)
    for(const p of strand)d.bulb(p,.24)
    for(let k=-2;k<=2;k++){
      const y=7.91-.511*(1-Math.abs(k)*.31)
      d.tube([mid(.611*k,8.326,1.46*s),mid(.611*k,y,1.46*s)],.011,gold)
      jewel(d,mid(.611*k,y,1.46*s),.136)
    }
  }
}

// Fold a broad metallic ribbon back on itself. The bright selvage follows
// the same curve as the shaded lining and the loops have an actual void.
function stairRibbon(d:Decorations){
  const p=frame(at(-centre,0,.029),oceanYaw+Math.PI)
  block(d,p,0,8.736,0,8.56,.507,.157,brass,132)
  for(const s of sides){
    const x=4.22*s
    block(d,p,x,3.531,0,.76,6.405,.415,pine)
    for(let i=0;i<6;i++){
      const h=4.203+i*.921
      for(const k of sides){
        const border=[p(x,h,.221),p(x+k*.394,h+.462,.221),p(x,h+.921,.221)]
        d.tube(border,.037,amber,218)
        for(const a of border)d.bulb(a,.306,cream)
      }
      jewel(d,p(x,h+.451,.335),.232)
    }
    for(const h of [4.17,8.804,9.765])block(d,p,x,h,0,.911,.174,.553,gold,173)
    jewel(d,p(x,10.276),.451)
    const loop=(t:number,k:number)=>{
      const a=t*turn,u=Math.sin(a*.5)
      return p(s*(.064+2.713*u+.12*k*Math.sin(a)),
        9.04+.463*u+.47*Math.sin(a)+k*(.154+.357*u),.127+.399*Math.sin(a)+.19*u+.059*k)
    }
    const tail=(t:number,k:number)=>p(s*(.061+t*2.251+k*(.166+.167*t)),
      8.914-t*1.294+.174*Math.sin(t*turn)-.206*Math.abs(k)*t**10,
      .121+.289*Math.cos(t*turn-.73)+.124*k)
    for(const edge of [loop,tail]){
      for(let j=0;j<32;j++){
        const t=j/32,b=(j+1)/32
        d.quad(edge(t,-1),edge(t,0),edge(b,0),edge(b,-1),gold,164)
        d.quad(edge(t,0),edge(t,1),edge(b,1),edge(b,0),0xffcd64,170)
      }
      for(const k of sides){
        const wire=arc(32,t=>edge(t,k))
        d.tube(wire,.025,cream,222)
        for(let j=0;j<wire.length;j+=2)d.bulb(wire[j],.263,cream)
      }
    }
    for(let j=0;j<13;j++)d.bulb(p(s*(2.773+.115*j),8.994,.101),.212,amber)
  }
  d.orb(p(0,9,.358),.418,gold,14)
  star(d,p(0,9,.763),.293,oceanYaw+Math.PI)
}

function express(){
  const d=new Decorations()
  const black=0x201f29,scarlet=0xd11328,coach=0x08534d
  for(let j=0;j<4;j++){
    const p=frame([3.15-2.1*j,0,0])
    block(d,p,0,.278,0,1.977,.104,.712,ink)
    if(j<3)block(d,p,-1.05,.296,0,.205,.058,.151,gold)
    for(const s of sides){
      for(const x of [-.636,0,.636]){
        const axle=(z:number)=>p(x,.192,z*s)
        d.tube([axle(.206),axle(.303)],.192,black,113,12)
        d.tube([axle(.304),axle(.323)],.153,scarlet,146,12)
        for(let i=0;i<10;i++){
          const a=i*turn/10
          d.tri(axle(.331),p(x+.154*Math.cos(a),.192+.154*Math.sin(a),s*.323),
            p(x+.154*Math.cos(a+.629),.192+.154*Math.sin(a+.629),s*.323),i%2?gold:scarlet,137)
        }
        d.orb(axle(.344),.048,gold,6)
      }
      block(d,p,0,.326,s*.373,1.953,.037,.024,amber,191)
      block(d,p,-.072,.157,s*.368,1.382,.034,.026,gold,162)
    }
    const cab=j===0?-.596:0,width=j===0?.676:1.811
    block(d,p,cab,.375,0,width,.895,.763,j%2?coach:scarlet)
    block(d,p,cab,1.226,0,width+.12,.075,.853,gold,169)
    block(d,p,cab,1.301,0,width+.037,.051,.77,ink)
    for(const s of sides){
      const n=j?5:2,step=width/n
      for(let i=0;i<n;i++){
        const x=cab+step*(i+.5-n*.5)
        block(d,p,x,.79,.387*s,step*.81,.345,.021,amber,245)
        block(d,p,x,1.011,.402*s,step*.819,.017,.011,brass)
        d.bulb(p(x,.96,.422*s),.358,cream)
      }
      block(d,p,cab,.699,.389*s,width,.042,.03,gold,187)
      star(d,p(cab,.543,.396*s),.101,0)
    }
    if(j===0){
      const boiler=(x:number)=>p(x,.695)
      d.tube([boiler(-.274),boiler(.793)],.319,scarlet,148,14)
      for(const x of [-.018,.416,.781])d.tube([boiler(x),boiler(x+.066)],.336,gold,170,14)
      d.orb(boiler(.831),.303,black,12)
      d.drum(p(.544,.967),.112,.441,ink,128,10)
      d.drum(p(.544,1.271),.163,.128,gold,174,12)
      d.drum(p(.544,1.395),.205,.078,ink,82,12)
      d.orb(p(.054,.995),.144,gold)
      d.orb(boiler(1.105),.115,cream)
      d.bulb(boiler(1.206),.78,cream)
      for(const s of sides)block(d,p,-.253,.79,.203*s,.014,.312,.251,amber,233)
    }
  }
  return d
}
// The real installation dispatches on the hour and half-hour. The short
// out-and-back run is staged here on a single clear track. Both multiplayer
// clients and previews use the shared scenic clock, never a local timer.
export function expressPosition(ms:number,reduced:boolean){
  const seconds=(ms%1800000)/1000
  const t=reduced?0:Math.max(0,Math.min(1,seconds/62))
  return -24-10.37*Math.cos(turn*t)
}

export function oceanChristmas(scene:T.Scene,atlas:Atlas,light:Light,phase:{value:number},firMap:T.Texture){
  const mat=winterMaterials(light,phase,firMap)
  const d=new Decorations()
  bases(d,atlas)
  tree(d)
  pavilion(d)
  stairRibbon(d)
  const hall=d.build('Ocean Terminal Christmas station',mat.paint,mat.bulbs,0)
  const train=express().build('Ocean Terminal brass express',mat.paint,mat.bulbs,0)
  const carriage=new T.Group()
  carriage.add(train.solid,train.bulbs)
  carriage.rotation.y=oceanYaw-Math.PI/2
  scene.add(hall.solid,hall.bulbs,carriage)
  return (eye:T.Vector3,scenicMs:number,reduced:boolean)=>{
    const dist=eye.distanceToSquared(hall.bounds.center)
    hall.solid.visible=dist<162**2
    carriage.visible=dist<116**2
    hall.bulbs.visible=train.bulbs.visible=dist<111**2&&light.sun.value<1
    if(carriage.visible)carriage.position.set(...at(column,8.306,expressPosition(scenicMs,reduced)))
  }
}
