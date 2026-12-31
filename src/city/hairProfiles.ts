import type {Hair} from '../avatar.ts'
import type {fibres} from './hairFibres.ts'
import type {Pattern} from './personShape.ts'

type Curve=(line:Guide[],steps:number)=>Guide[]
type Guide=[x:number,y:number,depth:number,halfWidth:number]
type Lock=(points:Guide[],count?:number,live?:boolean,tint?:number,rear?:boolean,raised?:boolean)=>void
type Detail=ReturnType<typeof fibres>|undefined
type Swing=(x:number,y:number)=>[number,number,number]
type Cap=(a:number,height:number)=>number
const {sin,cos,PI}=Math
const clamp=(x:number)=>Math.max(0,Math.min(x,1))
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
const blend=(x:number,y:number,t:number)=>x+(y-x)*t

const cuts=['undercut','quiff','wolf','lob','halfup','hime'] as const
type Cut=typeof cuts[number]
export const layeredCut=(hair:Hair):hair is Cut=>cuts.some(cut=>cut===hair)

// Guides use millimetres from eye level. The first lock on either side
// of the part starts inside the scalp and rolls out into the longer top.
function cropped(quiff:boolean,covered:boolean,detail:Detail,lock:Lock,cap:Cap,seam:(a:number)=>number){
  if(covered)return
  const side=quiff?1:-1
  // Individual sections spring from different places along the brow.
  // Fan them across the part to break up the smooth side sweep.
  for(let i=-4;i<=4;i++){
    const q=i/4,x=q*43+3*sin(4*i),w=8+2*cos(4*i)
    const h=quiff?7:0
    lock([[x,67,78-q*q*22,1],[x+side*3,82+3*sin(i),96-q*q*18,w*.8],
      [x+side*11,91+h,105-q*q*19,w],[x+side*24,102+h,97-q*q*18,w*1.3],
      [x+side*35,108+h,74-q*q*17,w],[x+side*43,94+h,48-q*q*16,.2]],5,false,1.2+.14*sin(i*2))
  }
  for(const s of [-1,1]){
    const full=s===side
    const count=full?10:7
    for(let i=0;i<count;i++){
      const q=i/(count-1),a=1.63*q,h=sin(a),v=1-cos(a)
      const phase=s+3.67*i
      const x=-side*(quiff?29:42)*(1-.57*q)+3*cos(phase)
      const rise=full?(quiff?21:8)*(1-.8*h):0
      const w=1+.16*sin(phase)
      const crest=full?1:-1
      const r=7*sin(phase)-7*h
      const root:Guide=[x,62+50*h,72-71*v,2]
      const line:Guide[]=full?[root,
        [x+3*s,76+48*h,95-92*v,9*w],
        [x+14*s,83+42*h+rise+2*cos(phase),113-103*v,14*w],
        [s*11,91+39*h+rise+r,110-111*v,17*w],
        [s*42,87+29*h+rise*.84+r,100-112*v,18*w],
        [s*68,74+22*h+rise*.46,80-103*v,17*w],
        [s*83,56+19*h+rise*.37+r,55-96*v,13*w],
        [s*(89+r),39+12*h,29-78*v,9*w],
        [s*82,23+11*h,7-54*v,.22]
      ]:[root,
        [x+8*s,70+47*h,92-103*v,8*w],
        [x+21*s,78+35*h+r,84-91*v,14*w],
        [s*73,69+26*h+r,67-88*v,16*w],
        [s*85,49+24*h,45-82*v,13*w],
        [s*88,33+15*h,23-72*v,9*w],
        [s*81,19+13*h,4-47*v,.17]
      ]
      lock(line,5,i%2===0||i===count-1,1+.18*cos(phase)+.06*crest)
      if(!detail||!full)continue
      // The quiff sweeps back on itself in profile. Leave the hairline
      // visible below the crest, with a few high, irregular flyaways.
      const arc=line.map(([x,y,d,w],j):Guide=>{
        const b=sin(PI*j/(line.length-1))
        return [x+s*b*7,y+b*(quiff?13:5)*(.86+.24*sin(phase)),d+b*6*cos(phase),w*.58]
      })
      lock(arc,4,false,1.17+.14*sin(phase))
    }
    for(let i=0;i<7;i++){
      // End the short back above the taper. A quiff has a fuller
      // occipital sweep, with the tips following the neck further down.
      const angle=s*(i+.4)*PI/14,phase=3.12*i+2*s
      const line:Guide[]=[]
      for(let j=0;j<=12;j++){
        const t=j/12,b=sin(PI*t)
        const a=angle+.11*sin(3*t+phase)+side*(.21-.21*t)
        const end=seam(angle)+(quiff?3:21)+5*sin(phase)
        const y=blend(quiff?135:126,end,1-cos(t*1.57))
        const r=cap(a,y)+4*b-4+1.2*sin(3*t+phase)
        line.push([sin(a)*r,y,13-cos(a)*r,.23+18*b**.75])
      }
      lock(line,3,i%3===0,.98+.16*sin(phase),true)
    }
  }
}

type Loose=Exclude<Cut,'undercut'|'quiff'>
// Closed crescent with the dark underside returning towards the neck.
// At the lower collar the side sections divide from the rear fall. The
// back fans out above a padded hood instead of falling through it.
function lengths(k:Pattern,hair:Loose,covered:boolean,base:number,detail:Detail,
  swing:Swing,lock:Lock,padded:boolean){
  const wolf=hair==='wolf',lob=hair==='lob',half=hair==='halfup'
  const high=covered?54:wolf?137:130
  const edge=wolf?1.83:lob?2.17:half?1.63:1.93
  const n=detail?64:20,m=detail?(half?17:20):9
  function guide(q:number,t:number,offset:number):Guide{
    // More rings near the crown join the loose fall to the tight cap.
    if(!covered)t*=.41+.59*t
    const angle=q*edge,side=sin(angle),rear=cos(angle)
    const phase=11*angle+5*t,sway=sin(phase)+.38*cos(21*angle+7*t)
    const tip=wolf?-111+16*rear+9*sway:lob?-143+20*rear-7*side+3*sway:
      half?-341+32*sway+22*side**2:-331+8*side**2+4*sway
    const collar=padded?(wolf?16:lob?27:0)*(1-ease((Math.abs(q)-.65)/.32)):0
    const y=blend(high,tip+collar,t)+t**6*2.1*cos(27*angle)
    const taper=clamp((y-30)/(high-30))
    const loft=covered?1:Math.sqrt(1-.995*taper**2)
    const settle=ease((-y-5)/95)
    const roll=(wolf?15:lob?19:4)*t**6
    const ripple=(wolf?3:half?7:lob?2.9:1.2)*sway*settle
    const across=(wolf?104:half?97:101)+offset+5*sin(PI*t)+ripple-roll
    let x=side*loft*across
    let d=13-rear*loft*(across+10)
    const fold=wolf||lob?0:ease((11-y)/(padded?135:174))
    // The upper edge curls round the ear. Below it the same meridians
    // flatten out and sit on the sloping back of the coat.
    const width=112
    const length=ease((-y-124)/155)
    const reach=padded?194+29*length:121+44*length
    const depth=reach-(1-rear)*(padded?49:54)+offset+ripple
    x=blend(x,side*(width+offset+ripple-roll*.42),fold*.73)
    d=blend(d,-depth,fold*(1-ease((Math.abs(q)-.71)/.29)*(1-length*.95)))
    return [x,y,d,.34+17*sin(PI*t)**.54]
  }
  const first=k.p.length
  k.surface(swing,base,n,m,(a,t)=>{
    const q=-cos(a),b=sin(a),roll=1-t**10
    const [x,y,d]=guide(q,t,Math.min(0,b)*19*roll-4)
    return [-x*.001,1.6+(y-2*b*roll)*.001,-d*.001,.61+.19*b+.12*cos(21*q+3*t)]
  })
  if(detail){
    detail.lay(first,n,592,'sweep')
    const origin=k.hairFlow[first]
    for(let i=first;i<k.p.length;i+=3)k.hairFlow[i]+=32200-origin
  }
  const count=detail?(half?15:18):4
  for(let i=0;i<count;i++){
    const q=(2*i+1-count)/count,p=i*2.47
    const line:Guide[]=[],steps=detail?15:8
    for(let j=0;j<=steps;j++){
      const t=j/steps
      const a=q+(half?.072:wolf?.063:.021)*sin(7*t+p)*sin(PI*t)
      const [x,y,d,w]=guide(a,t,-1.3-8*(1-t)**4+2*sin(4*t+p))
      const flip=wolf?15*t**4:0
      line.push([x+flip*q,y-t**5*(wolf?14+11*cos(p):5+4*cos(p)),d-flip,w*(1+.18*cos(p))])
    }
    lock(line,3,true,1.08+.16*sin(p),true)
  }
}

function sidePart(hair:Loose,lock:Lock){
  const wolf=hair==='wolf',half=hair==='halfup'
  for(const s of [-1,1]){
    const shift=wolf?5:half?15:-2
    const width=wolf?6:0
    for(let i=0;i<5;i++){
      const q=i/4,h=sin(q*1.42),v=1-cos(1.42*q)
      const r=sin(i*3.61+s),lift=wolf?8+3*s:half?4+3*s:3*s
      const part=shift*(1-.6*q)+2.7*r
      const line:Guide[]=[[part,80+30*h,73-76*v,2],
        [part+s*12,91+36*h+lift,101-85*v,11],
        [part+s*31,81+36*h+lift+3*r,110-87*v,16],
        [s*(55+width*.6+8*h),56+45*h+lift,103-96*v,19],
        [s*(70+width*.6+12*h),24+52*h+lift,92-95*v,18],
        [s*(80+width*.5+16*h),3+42*h+lift,74-99*v,14],
        [s*(84+width+12*h),-15+33*h,58-98*v,9]]
      if(half){
        for(const [j,p] of line.entries()){
          const u=ease((j-2)/4)
          p[1]+=u*(28+7*r-12*h)
          p[2]-=u*(39-74*v)
          p[0]*=1-.08*u
        }
        line.push([s*77,12+35*h,-49,13],[s*54,15+39*h,-72,13],[s*16,30+16*h,-90,.28])
      }else if(wolf){
        line.push([s*(93+19*h),-20+33*h+6*r,37-92*v,7],[s*(81+25*h),-39+39*h+7*r,24-64*v,.18])
      }else{
        line.push([s*92,-48+32*h,43-81*v,8],[s*89,-71+33*h+4*r,24-64*v,.18])
      }
      lock(line,4,i%2===0,1.07+.14*r)
    }
    if(wolf){
      lock([[3,96,61,1],[21*s,103,102,10],[39*s,78,116,13],[52*s,38,109,12],
        [60*s,10,99,10],[75*s,-7,86,8],[90*s,-12,69,5],[108*s,-2,53,.22]],5)
      lock([[4,103,47,1],[33*s,119,93,9],[63*s,90,99,14],[78*s,46,90,14],
        [83*s,12,75,12],[93*s,-8,62,7],[117*s,-4,40,.15]],5)
      // Short, feathered wings lie over longer locks at the ear. Reverse
      // their bend before the tip to separate the two layers in profile.
      for(let i=0;i<4;i++){
        const p=2.34*i+s,f=9*sin(p)
        lock([[s*47,84,62,2],[s*69,53,83-5*i,11],[s*79,19+f,79-7*i,14],
          [s*84,-8+f,69-8*i,10],[s*94,-14+f,53-9*i,7],[s*(109+5*sin(p)),-7+f,30-6*i,.14]],5,false,1+.17*cos(p))
        lock([[s*81,29,19-9*i,1],[s*92,-6,18-7*i,9],[s*(87+4*sin(p)),-39,12-8*i,13],
          [s*83,-68+f,6-11*i,10],[s*88,-92+f,-5-14*i,8],[s*(107+6*cos(p)),-101+f,-29-12*i,.15]],4,i===2,1.09)
      }
      lock([[73*s,38,54,2],[96*s,8,45,15],[98*s,-36,25,13],[91*s,-66,10,10],
        [100*s,-83,-9,7],[114*s,-86,-23,.13]],5)
      lock([[65*s,38,-5,2],[94*s,-13,-13,18],[84*s,-50,-20,14],[80*s,-83,-38,15],
        [91*s,-103,-48,10],[108*s,-109,-63,.15]],4,true,1.02,true)
      lock([[61*s,8,-25,2],[71*s,-33,-42,14],[71*s,-76,-59,12],[77*s,-111,-75,10],
        [88*s,-128,-89,6],[101*s,-133,-98,.17]],4,true,1.17,true)
    }else if(half){
      // Only the upper hair gathers at the tie. Two much lighter
      // S-curves turn out in front of the ear and curl back at the jaw.
      lock([[15,83,77,1],[39*s,74,101,9],[58*s,38,100,12],[69*s,6,92,10],
        [85*s,-23,72,8],[91*s,-41,62,6],[83*s,-65,58,5],[78*s,-83,63,4],[86*s,-105,66,.22]],6)
      lock([[47*s,66,68,1],[66*s,28,92,7],[72*s,0,82,6],[85*s,-27,67,4],
        [87*s,-46,62,4],[77*s,-70,59,3],[83*s,-99,66,.16]],5,false,1.31)
    }else{
      lock([[0,90,67,2],[12*s,79,102,9],[32*s,57,113,10],[50*s,31,105,11],
        [61*s,7,94,8],[76*s,-17,83,5],[82*s,-42,62,.16]],5)
      lock([[32*s,82,64,1],[s*61,52,95,12],[s*72,20,88,10],[s*79,-10,72,8],
        [s*91,-57,66,7],[s*99,-95,80,10],[s*92,-121,95,10],[s*72,-143-8*s,105,.17]],5,false,1.22)
      lock([[41*s,72,67,1],[65*s,39,86,13],[79*s,4,77,17],[89*s,-35,66,14],
        [98*s,-78,70,16],[98*s,-112,88,17],[90*s,-134,100,14],[70*s,-146,104,.28]],5)
      lock([[62*s,56,39,1],[87*s,18,59,15],[98*s,-22,52,17],[105*s,-71,51,15],
        [109*s,-112,68,17],[103*s,-142,92,12],[83*s,-151-6*s,106,.22]],5)
    }
  }
  if(hair==='lob'){
    for(let i=0;i<6;i++){
      const x=i*9-20,w=i===0?2.5:4.3
      lock([[-3,92,76,1],[.23*x,78,104,w],[.58*x,55,115,w],[x,34,117-.008*x*x,w*.7],
        [x+8,21,114-.008*x*x,w*.44],[x+17,13+3*sin(i),112-.008*x*x,.15]],5,i%2===0,1+.1*cos(i))
    }
  }
}

// The falling lengths pass over the front of the shoulder. A soft wave
// on the half-up becomes a long straight plane on the hime cut.
// A narrow, closed core keeps a lock solid from the far side of a turn.
// The outer cards follow the same curve and can separate at the tips.
function core(k:Pattern,base:number,detail:Detail,swing:Swing,curve:Curve,guide:Guide[],depth:number){
  const first=k.p.length,n=detail?8:5,line=curve(guide,detail?2:1)
  k.surface(swing,base,n,line.length,(a,t)=>{
    const [x,y,d,w]=line[Math.round(t*(line.length-1))]
    return [.001*(w*cos(a)-x),1.6+y*.001,.001*(depth*w*sin(a)-d),.62+.1*cos(5*a+3*t)]
  },true)
  if(detail){
    detail.lay(first,n,69,'sweep')
    const origin=k.hairFlow[first]
    for(let i=first;i<k.p.length;i+=3)k.hairFlow[i]+=32200-origin
  }
}
function frontLengths(k:Pattern,base:number,detail:Detail,swing:Swing,curve:Curve,hime:boolean,padded:boolean,lock:Lock){
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const q=i/4,p=i*3.61+s
      const tip=hime?-335+9*cos(p):-344+16*sin(p)
      const line:Guide[]=[[s*60,54,37,1],[s*84,11,53-59*q,14],[s*(91+12*q),-34,46-48*q,19],
        [s*(89+17*q),-80,59-45*q,18],[s*(93+16*q),-116,90-38*q,18],
        [s*(93+19*q),-146,125-32*q,17],[s*(94+22*q),-188,152-29*q,16],
        [s*(94+27*q),-236,166-22*q,18],[s*(88+37*q),-277,177-26*q,17],
        [s*(87+39*q),tip+21,177-22*q,14],[s*(90+38*q),tip,179-24*q,hime?5:.25]]
      for(let j=0;j<line.length;j++){
        const v=ease((j-1)/4),sway=hime?0:v*10*sin(j*1.76+.73*s+1.37*q)
        line[j][0]+=s*sway
        line[j][2]+=(padded?36*ease(j/4):0)+.52*sway
      }
      if(i===2)core(k,base,detail,swing,curve,line,.87)
      lock(curve(line,detail?2:1),4,i===0,1.09+.16*cos(p),true)
    }
  }
}

function halfTail(k:Pattern,covered:boolean,base:number,detail:Detail,swing:Swing,padded:boolean,lock:Lock,curve:Curve){
  const y=covered?-25:36,z=covered?101:98
  const start=k.p.length,n=detail?16:8
  k.cord(2,base,[[0,1.6+y*.001,.061],[0,1.6+y*.001,.091],[0,1.6+y*.001,.12]],[.043,.032,.018],n)
  detail?.lay(start,n,93,'cap')
  if(detail)k.fabric=3
  k.cord(2,0x4b2831,[[0,1.6+y*.001,(z-2)*.001],[0,1.6+y*.001,(z+10)*.001]],.027,n)
  k.fabric=0
  for(let i=-3;i<=3;i++){
    const q=i/3,p=i*3.24
    const r=padded?65:0
    const line:Guide[]=[[13*q,y,-102,8],[16*q,y+5,-117,12],[25*q,y-6,-126-4*sin(p),14],
      [31*q+5,y-36,-126-r*.10,17],[39*q-4,-69,-125-r*.49,16],[44*q+9,-119,-143-r,17],
      [47*q-7,-174,-154-r,16],[44*q+3,-222,-164-r,12],[48*q+12,-258+16*cos(p),-172-r,.26]]
    if(!i)core(k,base,detail,swing,curve,line.map(([x,y,d,w])=>[x,y,d+4,w*1.51]),.78)
    lock(line,3,i%2===0,1.1+.13*sin(p),true)
  }
}

// Square cheek pieces stand forward of the main lengths. Each part is
// opaque across its centre, with individual locks extending past the edge.
function blunt(k:Pattern,covered:boolean,base:number,detail:Detail,swing:Swing,lock:Lock){
  function panel(side:number){
    const start=k.p.length,cols=detail?(side?12:34):side?4:12,rows=detail?12:6
    function point(q:number,t:number):Guide{
      const bend=sin(PI*t),top=covered?54:122
      const y=blend(top,side?-55:22,t)+t**7*(.82*sin(18*q)+1.16*cos(33*q))
      if(!side){
        const theta=blend(covered?1.36:.25,1.687,t)
        const x=q*(11+50*sin(theta))
        const height=34+96*cos(theta)+t**7*(.81*sin(21*q)+1.09*cos(33*q))
        const d=13+sin(theta)*(102-22*q*q)+3.4*bend
        return [x,height,d,1+8*bend]
      }
      const h=covered?0:ease((y-39)/71)
      const x=side*blend(71+14*q,18+13*q,h)
      const d=blend(81-11*q,52-17*q,h)+9*bend
      return [x,y,d,1+7*bend]
    }
    k.patch(swing,cols,rows,(u,t)=>{
      const q=2*u-1,[x,y,d]=point(q,t)
      return [-x*.001,1.6+y*.001,-d*.001,base,.87+.1*cos(26*q+1.3*t)]
    },side===-1)
    if(detail){
      detail.lay(start,cols+1,side?64:195,'bangs')
      for(let j=start;j<k.p.length;j+=3)k.hairFlow[j]=32200+((j-start)/3%(cols+1))*(side?73:240)/cols
    }
    const count=side?5:13
    for(let i=0;i<count;i++){
      const q=(2*i+1-count)/count
      const line:Guide[]=[]
      for(let j=0;j<=7;j++){
        const t=j/7,[x,y,d,r]=point(q,t)
        line.push([x+1.5*sin(i+t*5),y-t**5*(3.7+1.6*sin(i)),d+1.2,r+4*t])
      }
      lock(line,3,false,1.13+.13*cos(i),true)
    }
  }
  panel(0)
  for(const s of [-1,1]){
    panel(s)
    for(let i=0;i<5;i++){
      const q=i/4
      lock([[0,108,41-54*q,2],[s*27,119,69-64*q,14],[s*51,99,84-68*q,20],
        [s*72,64,82-66*q,21],[s*(85+8*q),23,71-64*q,18],[s*(85+13*q),-12,58-64*q,11],
        [s*(81+19*q),-46,51-58*q,.3]],4,i%2===0,1.19)
    }
  }
}

// Fine strands arc a few millimetres above the main shape. The roots
// and tips sink back below the cap so they also read well in profile.
function flyaways(k:Pattern,hair:Cut,detail:NonNullable<Detail>){
  const short=hair==='quiff'||hair==='undercut'
  const wolf=hair==='wolf',high=hair==='quiff'
  const height=high?110:short?97:wolf?104:96
  const width=short?90:wolf?102:93
  const amount=hair==='halfup'?8:hair==='hime'?14:26
  for(let i=0;i<amount;i++){
    const s=i%2?1:-1,phase=i*2.389+s*.3
    const line:Guide[]=[]
    for(let j=0;j<=10;j++){
      const t=j/10,a=-.19+t*(1.25+.48*cos(phase)),b=sin(PI*t)
      const v=.12+.77*sin(phase*1.42)+.11*sin(t*7+phase)
      const r=.935+b*(.185+.07*cos(phase*3.2))+.018*cos(phase+7*t)
      line.push([-.001*s*width*r*sin(a),1.634+.001*height*r*cos(a)*cos(v),
        -.013-.102*r*cos(a)*sin(v),.00002+.00035*b**.54])
    }
    const start=k.p.length
    detail.card(2,line,1,'wisp')
    for(let j=start;j<k.p.length;j+=3)k.hairFlow[j]+=21000
  }
}

export function profileLayers(k:Pattern,hair:Cut,covered:boolean,base:number,detail:Detail,
  swing:Swing,lock:Lock,cap:Cap,seam:(a:number)=>number,back:number,curve:Curve){
  if(!covered&&detail)flyaways(k,hair,detail)
  if(hair==='undercut'||hair==='quiff'){
    cropped(hair==='quiff',covered,detail,lock,cap,seam)
    return
  }
  const padded=back>0
  lengths(k,hair,covered,base,detail,swing,lock,padded)
  if(hair==='hime'||hair==='halfup')frontLengths(k,base,detail,swing,curve,hair==='hime',padded,lock)
  if(hair==='halfup')halfTail(k,covered,base,detail,swing,padded,lock,curve)
  if(hair==='hime')blunt(k,covered,base,detail,swing,lock)
  else sidePart(hair,lock)
}
