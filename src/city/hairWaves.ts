import {Vector3} from 'three'
import {layeredCut,profileLayers} from './hairProfiles.ts'
import {ribbons} from './hairRibbons.ts'
import type {Hair} from '../avatar.ts'
import {framing,rolledBob,topknot,shortLayers,longLayers} from './hairCuts.ts'
import type {Pattern} from './personShape.ts'
import type {fibres} from './hairFibres.ts'

// Millimetres from eye level, with positive depth toward the face camera.
// Width is the half-width of a lock, measured across its direction of travel.
type Guide=[x:number,y:number,depth:number,width:number]
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const {sin,cos,PI}=Math

// A shared dome gives the hair its volume. Clipping only excess lift keeps
// the separated curls seated on the skull, even when seen from behind.
export function waveCrown(tied:boolean,rise=0,cropped=false){
  const x=cropped?90:tied?93:102,y=(tied?96:104)+rise,z=tied?101:104
  const radius=(a:number,h:number)=>Math.sqrt(Math.max(.00001,1-((h-34)/y)**2))/Math.hypot(sin(a)/x,cos(a)/z)
  return {top:y+34,x,y,z,radius}
}

export function hairWaves(k:Pattern,hair:Hair,tied:boolean,covered:boolean,base:number,
  detail:ReturnType<typeof fibres>|undefined,curve:(path:Guide[],steps:number)=>Guide[],
  cap:(angle:number,height:number)=>number,seam:(angle:number)=>number,
  swing:(x:number,y:number)=>[number,number,number],parted:boolean,back:number){
  const layered=layeredCut(hair)
  const drape=hair==='bob'||hair==='beanie'||(layered&&hair!=='undercut'&&hair!=='quiff'),knot=hair==='bun'
  const classic=hair==='wavepart'||parted
  const bind=drape?swing:2
  const along=new Vector3(),across=new Vector3(),out=new Vector3()
  const crop=!covered&&hair==='swept',shag=!covered&&hair==='fringe'
  const crown=waveCrown(tied,hair==='undercut'?-7:hair==='quiff'?6:0,crop||layered&&!drape)
  function tuckFringe(x:number,y:number,z:number){
    const front=clamp((-z-.089)/.019)*clamp((.057-Math.abs(x))/.034)
    return z+front*clamp((1.681-y)/.028)*(tied?.005:.008)
  }
  let seed=38234
  const sample=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function wisp(arc:Guide[]){
    if(!detail)return
    const first=k.p.length
    detail.card(bind,arc,1,'wisp')
    for(let j=first;j<k.p.length;j+=3)k.hairFlow[j]+=layered?21000:15000
  }

  // A domed section holds the mass of a wave. Narrower, independently
  // tapered strands break away from either edge and drift past the tip.
  function lock(points:Guide[],count=3,live=true,tint=1,rear=false,raised=false){
    if(!detail&&!live)return
    const tip=points.at(-1)!
    if(covered&&tip[1]>23)return
    const phase=sample()*6.28
    const hanging=!rear&&tied&&!drape&&tip[1]<-45
    const wispy=!rear&&(Math.abs(tip[0])<38||hanging)
    const ridge=!covered&&!rear&&points[0][1]>95&&points[0][2]>=-6
    const thin=wispy&&tied&&!layered
    const soft=classic||hair==='curtain'||(hair==='fringe'&&Math.abs(tip[0])>65)||hair==='swept'&&Math.abs(tip[0])<75
    const steps=!detail||rear?1:wispy||raised||(!tied&&live&&soft)?3:2
    const path=curve(points,steps).map(([x,y,d,w],j):Guide=>{
      if(!rear&&!raised&&hair==='curtain'&&y>13){
        const shift=clamp((y-13)/69)
        x+=shift*(10-6*sin(phase*.4))
        y+=shift*(x>20?-5:6)
      }else if(!rear&&!raised&&hair==='swept'&&y>32){
        const stir=clamp((y-32)/57)
        x+=stir*(3.9*sin(phase+y*.06)-2)
        y+=stir*(4.8*cos(phase+x*.057)+3)
        if(crop){
          const close=clamp((Math.abs(x)-45)/39)*clamp((94-y)/63)
          x*=1-.113*close
          y+=close*5
          w*=1-.12*close
        }
      }else if(!rear&&!raised&&hair==='fringe'&&y>22){
        x+=4.4*sin(y*.074+phase)*clamp((y-22)/56)
        x-=shag?10*clamp((y-57)/35)*clamp(1-Math.abs(x-16)/31):0
      }
      const tuck=covered?clamp((y-(hair==='beanie'?40:20))/25):0
      if(!layered&&ridge&&!raised&&(!classic||tied)){
        const f=clamp((y-78)/32)
        const part=tied?-2:shag?5:16
        const radius=Math.sqrt(((x-part)/crown.x)**2+((y-34)/crown.y)**2+((d-13)/crown.z)**2)
        const up=f*(1.012+.028*cos(phase)-.092*clamp(1-j/steps)-radius)*crown.y*(hair==='swept'?.51:1)
        y+=.85*up*(y-34)/crown.y
        d+=up*(d-13)/crown.z
        w+=f*clamp(1-Math.abs(x-part)/34)*5
      }
      if(classic&&!tied&&!covered&&!rear&&!raised){
        // Sink the first point, then let each crest roll up out of the
        // part independently. The left sweep sits higher than the right.
        const rise=clamp((y-59)/36)*clamp((d+16)/32)
        const peak=sin(PI*clamp(j/(steps*3.9)))
        const arch=7.1
        const root=clamp(1-j/steps)
        const s=Math.sign(points[1][0]-points[0][0])
        x+=rise*(root*(3.7*sin(phase)-s*3)+3.3*sin(phase+.07*y))
        y+=rise*(peak*(arch+4*cos(phase))-root*13)
        d+=rise*(peak*(2+4*sin(phase))-root*16)
        w*=1-rise*.38*root
      }else if(!layered&&!raised&&(!classic||tied)&&!covered&&!rear&&j===0){
        // Sink the fine starting edge into the scalp even at a raised part.
        y-=11
        d*=.85
        x*=.94
      }
      if(hair==='fringe'&&Math.abs(x)<32&&y<29)w*=.48+.52*clamp((y-6)/23)
      if(thin)w*=hanging?.8:.4+.56*clamp((y-42)/28)
      if(!layered&&wispy&&y<38&&!hanging)w*=.68+.32*clamp(y/38)
      if(!covered&&!raised&&hair==='curtain'&&y<73){
        const scoop=clamp((73-y)/39)
        x+=scoop*(x<18?-8:4)*clamp((85-Math.abs(x))/49)
        w*=1-.31*scoop
      }
      if(!layered&&!tied&&!classic&&Math.abs(x)>60&&d>33&&d<70&&y<13){
        w*=.51+.49*clamp((y+16)/29)
        x+=Math.sign(x)*3.8*clamp((13-y)/34)
      }
      return [-.001*x*(1-.18*tuck),1.6+.001*(y*(1-tuck)+Math.min(61,y)*tuck),
        -.001*(d-17*tuck),.001*Math.max(.055,w)*(1-.4*tuck)]
    })
    const rows=path.length-1
    const span=Math.max(...path.map(p=>p[3]))
    function frame(j:number){
      const [x,y,z]=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(rows,j+1)]
      along.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      if(raised)out.set(x*.21,0,Math.min(-.011,z))
      else out.set(x*.84,Math.max(0,y-1.632),z+.013)
      across.crossVectors(along,out).normalize()
      out.crossVectors(across,along)
    }
    function settle(x:number,y:number,z:number):[number,number,number]{
      if(drape&&(!layered||y>1.555)){
        // Keep the visible contour on a curved lip above the spectacles.
        const f=clamp((1.647-y)/.022)*(layered?clamp((y-1.555)/.03):1)
        const front=.13-.019*Math.min(1.3,(x/.064)**2)
        z+=f*Math.max(0,-z-front)
      }
      if(!layered&&!covered&&!rear&&!drape)z=tuckFringe(x,y,z)
      if(raised){
        // As the crest crosses the forehead roll it back onto the
        // underlying sweep, instead of leaving a tunnel in profile.
        const lift=clamp((y-1.663)/.047)*clamp((-z-.045)/.035)
        return [x,y,z+lift*(tied?.003:.0065)]
      }
      if(covered||y<1.644)return [x,y,z]
      const norm=Math.hypot(x*1000/crown.x,(y-1.634)*1000/crown.y,(z+.013)*1000/crown.z)
      const amount=layered?clamp((y-1.642)/.024):clamp((y-1.644)/.038)
      const extra=Math.max(0,norm-1)
      const lift=(layered?(hair==='quiff'?.139:hair==='wolf'?.114:.087):classic?tied?.076:.158:tied?.057:hair==='swept'?.175:hair==='curtain'?.152:.12)+.031*sin(phase)
      const scale=1-amount*(extra-lift*Math.tanh(extra/lift))/Math.max(.1,norm)
      const crest=hair==='curtain'||hair==='swept'||hair==='fringe'
      const wave=crest&&!rear?clamp((y-1.668)/.061)*clamp((-z+.036)/.088):0
      const height=wave*(hair==='curtain'?.013:shag?-.005:.012)
        *(.44+.49*clamp((x+.035)/.06)+.19*sin(phase))
      const wing=rear?0:hair==='wavepart'?.068:crop?-.077:hair==='curtain'?.04:shag?.025:0
      return [scale*x*(1+wing*clamp((Math.abs(x)-.05)/.04)),1.634+scale*(y-1.634)+height,-.013+scale*(z+.013)]
    }
    const start=k.p.length,cols=detail?(rear||span<.007?3:5):layered&&drape?1:2
    k.patch(bind,cols,rows,(u,t)=>{
      const j=Math.round(t*rows),[x,y,z,r]=path[j]
      if(!u)frame(j)
      const q=u*2-1,w=r*q*(1-.21*clamp((t-.68)/.21))
      const flute=cos(8*q+.95*sin(4*t+phase)+phase)
      const depth=r*(((classic&&!rear?.53:.41)+.05*flute)*(1-q*q)+.16*q*sin(3*t+phase))
      const value=tint*(layered?1.03:tied?.74:1)*(.81+.19*flute-.29*q*q+.09*sin(t*PI))
      return [...settle(x+across.x*w+out.x*depth,y+across.y*w+out.y*depth,z+across.z*w+out.z*depth),base,value]
    },true)
    if(!detail)return
    // The first 16 atlas strips carry the broad locks. Narrower groups
    // use the split fringe and wavy pieces on the right of the atlas.
    // Leave eight units of padding between strips at both ends.
    const piece=hanging?24:thin||wispy&&(!layered||span<.009)?16:0
    const strip=piece+Math.floor((piece?7:16)*phase/6.28)
    detail.lay(start,cols+1,48,'bangs')
    for(let j=0;j<=rows;j++)for(let c=0;c<=cols;c++){
      const i=start+3*(j*(cols+1)+c)
      const edge=Math.abs(2*c/cols-1)
      const softEdge=shag&&!rear?.54*clamp((j/rows-.21)/.53):0
      const fade=4.8*edge**1.64+3.9*clamp((j/rows-.51)/.49)+(thin?.92:softEdge)
      k.hairFlow[i]=(layered?30008:25008)+64*strip+48*c/cols
      k.hairFlow[i+2]+=(2+Math.min(5,Math.round(fade)))*2097152
    }
    const filaments=layered&&rear?1:hanging?2:thin?count:Math.max(1,count-(drape?1:2))
    for(let i=0;i<filaments;i++){
      const bias=(i%2?1:-1)*(.56+(thin&&!hanging?1.25:.62)*sample()),roll=sample()*6.28
      const curl=(.5-sample())*(hanging?.014:span>.006?.019:.012)
      const drop=(wispy?.007:.015)*sample()-.004,height=.001+.004*sample()
      const width=(.00016+.00022*sample())*(wispy?.86:classic?1.32:1.16)
      const arc:Guide[]=path.map(([x,y,z,r],j)=>{
        frame(j)
        const t=j/rows,b=sin(PI*t),v=t**3,w=bias*r*(.89+.3*cos(5*t+roll))+curl*v
        const d=b*(height+.36*r+.0017*sin(roll+5*t))
        return [...settle(x+across.x*w+out.x*d+along.x*v*drop,
          y+across.y*w+out.y*d+along.y*v*drop,
          z+across.z*w+out.z*d+along.z*v*drop),width*(.036+b**.59)]
      })
      if(hanging){
        const first=k.p.length
        // A loose tendril is visible on both sides of the head. Give
        // these strands three sides so a profile never cuts the tip off.
        k.cord(2,base,arc.map(([x,y,z])=>[x,y,z]),arc.map(p=>p[3]),3)
        // Put the fine cords in the flyaway range, so their subpixel
        // tips use the same width cutoff as the other loose hairs.
        const loose=hair==='airytie'
        detail.lay(first,3,loose?1.4:1.7)
        for(let j=first;j<k.p.length;j+=3)k.hairFlow[j]+=loose?27000:25000
      }else{
        wisp(arc)
      }
    }
  }
  function tendrils(s:number){
    lock([[34*s,84,66,2],[54*s,60,96,6],[65*s,27,92,5],[73*s,-1,80,4],[84*s,-28,59,3.5],[(92+2*s)*s,-49,48,2.5],[(87+4*s)*s,-72+6*s,48,1.8],[(69+5*s)*s,-97+11*s,47,.16]],5,true,.95)
    lock([[54*s,60,54,1],[71*s,31,75,5],[75*s,-3,74,3],[72*s,-24,75,2],[74*s,-49,66,1.4],[81*s,-67,51,.13]],5,false)
    lock([[65*s,44,38,1],[78*s,26,64,3],[83*s,-10,57,2.8],[(96+3*s)*s,-35,43,3],[101*s,-57,41,2],[(96+2*s)*s,-78+6*s,44,1.3],[(75+4*s)*s,-101+13*s,51,.15]],4,false)
    lock([[61*s,55,42,1],[78*s,34,67,2.4],[83*s,-4,65,2.2],[(86-4*s)*s,-25,43,2],[82*s,-48,37,1.8],[(84+4*s)*s,-70+5*s,45,1.2],[(90+4*s)*s,-89+7*s,54,.12]],3,false,.79)
  }
  if(layered){
    profileLayers(k,hair,covered,base,detail,swing,lock,cap,seam,back,curve)
    return
  }
  if(parted&&!covered){
    ribbons(k,tied,base,detail,curve,cap,seam)
    if(tied)for(const s of [-1,1])tendrils(s)
    return
  }
  // The softer side of the part hangs between the brows, then rolls
  // inwards. A few hairs on the other side cross the outer brow.
  if(drape)rolledBob(k,base,hair==='beanie',covered,detail,swing,lock)
  if(knot)topknot(k,base,covered,detail)
  if(!classic)framing(hair,lock)
  else if(!tied){
    lock([[13,77,88,3],[4,97,102,9],[-12,81,119,15],[-21,52,122,16],[-17,26,121,11],[-5,2,114,.4]],8)
    lock([[20,91,82,2],[3,103,103,12],[-20,92,116,19],[-34,67,118,20],[-39,38,116,15],[-51,16,104,7],[-56,0,97,.2]],6,true,.84)
    lock([[14,78,88,2],[6,86,110,6],[-6,74,118,8],[-9,43,121,6],[-5,17,118,3],[6,5,114,.13]],6,false,1.19)
    lock([[13,76,86,3],[24,89,101,9],[36,61,113,13],[40,34,114,13],[48,11,102,9],[56,-9,96,.15]],6)
    lock([[19,94,80,1],[25,82,104,4],[34,64,111,5],[35,43,115,4],[32,29,115,2.2],[24,18,110,.15]],5,false,.84)
    lock([[14,101,74,4],[31,102,101,10],[51,83,105,17],[59,52,103,17],[64,18,93,14],[62,-12,86,.3]],6)
    lock([[15,100,66,3],[2,116,94,13],[-25,109,108,20],[-50,80,106,21],[-60,52,97,20],[-64,17,95,13],[-57,-13,92,.27]],7,true,1.08)
    lock([[13,99,70,2],[-9,113,101,6],[-36,93,114,10],[-53,59,110,11],[-67,40,93,7],[-79,35,81,.2]],5,false,1.2)
    lock([[17,110,57,3],[-2,126,84,13],[-35,116,96,15],[-55,83,100,18],[-71,60,87,11],[-91,57,66,.18]],6)
    lock([[12,78,88,1],[6,100,108,7],[-12,94,122,10],[-25,74,123,15],[-31,46,124,12],[-26,20,121,7],[-15,0,113,.2]],5,false,.93)
    lock([[14,91,76,1],[9,111,99,7],[-9,111,117,12],[-28,89,127,14],[-44,65,122,10],[-64,53,111,6],[-87,57,87,.14]],5,false,1.36)
    lock([[13,88,74,1],[35,100,101,10],[50,80,114,14],[54,54,111,12],[54,30,109,13],[61,5,97,8],[64,-17,86,.23]],6,false,.86)
    lock([[3,90,85,1],[-12,115,104,9],[-39,101,112,15],[-60,76,113,18],[-63,51,106,15],[-59,24,101,13],[-48,7,98,.18]],6,false,1.18)
    lock([[17,98,69,2],[4,124,94,10],[-14,123,112,14],[-40,108,116,11],[-62,108,105,9],[-76,117,87,.16]],6,false,1.34)
  }else{
    // Thin offset bangs. Leave windows of skin between little groups.
    lock([[-2,92,72,1],[-10,76,103,6],[-12,53,112,4.1],[-10,28,115,2.4],[-5,9,113,.13]],5,false)
    lock([[-2,101,63,2],[-8,82,99,6],[-5,58,114,5.1],[-1,29,117,5.2],[6,15,115,4],[17,3,110,.11]],7)
    lock([[2,91,72,1],[1,77,104,5],[3,57,114,3],[6,30,116,2.7],[12,16,111,1.4],[22,5,108,.1]],4,false)
    lock([[2,95,69,2],[9,79,101,6],[14,56,112,5],[19,32,115,3],[22,18,111,2],[29,8,108,.13]],5,true,.83)
    lock([[-4,93,69,1],[-16,74,102,5],[-22,48,111,2.6],[-23,27,115,1.9],[-18,6,112,.13]],4,true,.9)
    lock([[0,91,73,1],[-8,72,106,5],[-9,52,114,3.9],[-5,29,116,2.4],[0,16,113,1.5],[9,4,111,.11]],4,false,.76)
    lock([[3,94,69,1],[12,75,105,6],[20,51,113,4],[27,30,111,2.7],[35,12,109,.13]],3,false)
    lock([[-3,95,71,1],[-12,78,101,4],[-18,59,111,3.2],[-19,41,114,1.9],[-15,19,114,.13]],4,false,.82)
  }
  if(crop)shortLayers(lock)
  if(shag)longLayers(lock)
  for(const s of [-1,1]){
    const lift=tied?0:shag?-2*s:-6*s,x=tied?-2:shag?6:16
    if(!covered&&!crop&&!shag){
      lock([[x,90,78,2],[x+10*s,98+lift,97,9],[x+29*s,92+lift,108,12],[s*52,70,105,12],[s*69,39,90,9],[s*79,21,72,.18]],6,false)
      lock([[x,107,54,1],[x+12*s,119+lift,73,13],[s*32,118+lift,88,17],[s*53,96+lift,90,14],[s*77,69,80,8],[s*91,69+lift,59,.15]],4,false,1.21)
      lock([[x,120,11,2],[x+6*s,135,37,11],[s*34,130+lift,54,14],[s*56,110+lift,53,10],[s*76,88,61,.1]],4,false)
    }
    if(hair==='airytie'){
      lock([[0,97,66,2],[20*s,88,99,10],[34*s,62,108,12],[48*s,31,105,10],[60*s,8,92,7],[68*s,-10,80,.16]],5)
      lock([[-3,102,60,1],[18*s,94,97,9],[41*s,71,102,13],[55*s,38,100,15],[68*s,6,87,11],[76*s,-24,67,.25]],5)
      tendrils(s)
      lock([[34*s,78,78,2],[46*s,57,99,8],[49*s,36,106,7],[56*s,16,99,5],[67*s,-7,87,4],[71*s,-38,79,.17]],5,false,.94)
    }
    if(!drape&&!crop&&!shag)lock([[s*43,96,55,2],[s*63,73,86,14],[s*76,40,78,15],[s*76,13,68,12],[s*70,-12,61,6],[s*68,-30,56,.2]],5)
    if(!drape&&!crop)lock([[s*60,77,38,2],[s*80,57,63,15],[s*84,33,59,14],[s*81,5,49,8],[s*73,-20,42,.3]],4,!tied)
    lock([[x,101,58,2],[x+23*s,111+lift,84,13],[s*51,95,94,19],[s*71,67,86,16],[s*82,43,74,12],[s*(tied?82:96),23+lift,58,.4]],5)
    lock([[x,110,39,2],[x+25*s,123+lift,66,14],[s*56,108,79,19],[s*77,78,71,16],[s*90,55,55,11],[s*(tied?86:110),47+lift,35,.3]],5)
    lock([[x,114,13,2],[s*23,131+lift,39,18],[s*51,119,47,20],[s*77,94,52,18],[s*90,72,45,12],[s*(tied?88:98),42+lift,28,.3]],5)
    lock([[x,113,-4,2],[s*28,132+lift,5,15],[s*57,116,11,23],[s*84,80,21,19],[s*96,40,22,11],[s*89,8+lift,25,.3]],4,!tied,1,true)
    if(detail&&!covered&&!drape){
      // The rear fan spreads over the occiput, gathering at the elastic
      // on the long style. The short cut turns under below the nape.
      const sections=classic?8:knot?6:7
      for(let i=0;i<sections;i++){
        const angle=(i+.5)*PI/(2*sections-1)
        const phase=3.79*i+2*s
        const line:Guide[]=[]
        for(let j=0;j<9;j++){
          const t=j/8,wave=.41+.59*sin(PI*t)
          const a=angle*(tied?1-.11*t**4:1+.044*sin(t*5+phase))
          const theta=.14+t*(1.49+.07*cos(phase))
          const y=34+crown.y*cos(theta)
          const r=cap(a,y)+.94*sin(phase+4*t)-3*(1-t)**4
          const x=s*sin(a)*r,d=13-cos(a)*r
          line.push([x,y,d,1+14*wave**.63])
        }
        const dx=sin(angle),dz=cos(angle)
        if(knot){
          for(const h of [6,-8,-20,-32,-42]){
            const a=angle*(.91+.0016*h),rad=cap(a,h)-.1-.088*Math.max(0,-h-15)
            line.push([s*rad*sin(a),h,13-rad*cos(a),11*clamp((h+42.4)/27)])
          }
        }else if(tied){
          line.push([s*76*dx,5,-11-74*dz,13],[s*60*dx,-14,-38-38*dz,13],
            [s*45*dx,-30,-50-25*dz,11],[s*23*dx,-41,-61-16*dz,9],[s*8*dx,-48,-74,.27])
        }else{
          const end=seam(angle)+1
          for(const u of [.21,.42,.66,.92,1.16]){
            const a=angle+.045*sin(u*4+phase),y=22+(end-22)*u
            const r=cap(a,y)+2+1.4*sin(phase+3*u)
            line.push([s*sin(a)*r,y,13-cos(a)*r,13*clamp((1.17-u)/.51)])
          }
        }
        lock(line,1,false,.94+.21*cos(phase),true)
      }
    }
    if(!covered&&!crop&&!shag){
      // Wind lifts the upper waves separately from the more tightly
      // gathered hair over the ear. The shorter ends turn away from it.
      if(!tied){
        if(s<0)lock([[16,88,78,1],[6,103,108,7],[-15,104,119,9],[-40,75,118,10],
          [-55,58,110,6],[-74,50,97,3],[-87,54,85,.12]],5,false,1.24)
        lock([[s*22,111,60,2],[s*39,105,90,8],[s*57,87,102,8],[s*75,66,92,7],
          [s*95,52,71,4],[s*114,57+6*s,46,.14]],5,false,1.28)
        lock([[s*44,83,57,1],[s*63,65,98,9],[s*73,41,91,11],[s*81,27,81,8],[s*97,21,61,5],[s*109,25,42,.14]],5,false)
        lock([[s*61,68,37,1],[s*85,64,58,9],[s*96,45,46,10],[s*98,21,33,8],[s*91,-3,27,.12]],4,false)
      }else if(!drape){
        lock([[s*53,92,41,1],[s*77,72,59,10],[s*89,46,47,11],[s*93,19,36,6],
          [s*94,3,13,3],[s*86,-19,-13,.13]],5,false)
        lock([[s*47,82,64,2],[s*66,50,83,7],[s*72,18,76,4],[s*70,-10,75,3],
          [s*74,-35,68,2],[s*81,-53,61,.11]],5,false)
      }
    }
    if(!tied&&!crop&&!shag){
      if(s<0){
        lock([[18,86,82,1],[11,91,103,6],[5,88,110,7],[-2,75,115,5],
          [-3,57,115,3],[1,35,116,.16]],5,false,.78)
        lock([[18,98,72,2],[10,115,103,8],[-13,121,103,9],[-34,105,107,10],
          [-58,97,94,7],[-78,103,67,.14]],6,false,1.18)
      }else{
        lock([[15,97,70,3],[28,99,101,10],[43,88,106,10],[55,68,107,9],
          [68,59,97,5],[87,58,85,.16]],5,false,.94)
      }
      lock([[15,106,62,2],[s*26,113,90,10],[s*49,90+lift,104,10],[s*64,66,98,9],[s*81,48,81,5],[s*106,54+lift,48,.32]],6,false,1.24)
      lock([[s*52,101,30,2],[s*79,86,50,9],[s*93,59,44,12],[s*100,33,28,9],[s*83,5,21,.17]],5)
      lock([[s*32,80,-17,2],[s*66,68,-34,14],[s*84,28,-30,16],[s*75,-12,-25,10],[s*64,-43,-25,.17]],3,true,1,true)
      lock([[s*33,39,-52,2],[s*61,5,-61,14],[s*56,-25,-46,13],[s*49,-48,-36,6],[s*39,-64,-32,.24]],3,true,1,true)
    }
    if(detail&&!covered){
      // A few very fine arcs lift above the silhouette. Bring both
      // ends back under the underlying waves as the head turns.
      const amount=classic?(tied?10:15):crop?17:shag?8:10
      for(let i=0;i<amount;i++){
        const phase=2.398*i+s
        const across=.41+.51*sin(phase*3.28)
        const start=i%3===0?.57:.03+.24*sin(phase*2)
        const arc:Guide[]=[]
        for(let j=0;j<=12;j++){
          const t=j/12,b=sin(PI*t)
          const a=start+t*(1.08+.39*cos(phase))
          const w=across+.12*sin(5*t+phase)
          const r=.968+b*((classic?tied?.16:.196:crop?.233:shag?.172:.127)+.054*sin(phase))+.019*sin(11*t+phase)
          arc.push([-s*.001*crown.x*r*sin(a),1.634+.001*crown.y*r*cos(a)*cos(w),
            -.013-.001*crown.z*r*cos(a)*sin(w),.00002+.00034*b**.54])
        }
        wisp(arc)
      }
    }
  }
  if(detail&&!covered&&!crop&&!shag){
    // These crests break the outline of the fitted cap. Their guide
    // points describe the bend in front view and the lift in profile.
    const crest=(path:Guide[],tone=1)=>{
      // The curtain falls lower over one temple.
      const lift=hair==='curtain'?3:0
      if(lift)for(const p of path){
        p[0]+=lift*clamp((p[1]-62)/39)
        p[1]+=lift
      }
      lock(path,4,false,tone,false,true)
    }
    function strand(path:Guide[]){
      wisp(curve(path,3).map(([x,y,z,r])=>[-.001*x,1.6+.001*y,
        tuckFringe(-.001*x,1.6+.001*y,-.001*z),.001*r]))
    }
    if(!tied){
      crest([[12,76,75,1],[11,85,112,6],[3,94,122,7],[-11,91,125,9],
        [-25,70,128,10],[-31,47,128,10],[-26,24,123,5],[-13,4,114,.15]],1.2)
      crest([[13,86,78,1],[10,105,102,6],[-4,114,112,9],[-24,105,119,12],
        [-47,77,121,13],[-67,63,108,8],[-83,64,94,4],[-95,72,77,.16]],1.22)
      crest([[12,102,64,1],[8,119,88,6],[-12,129,97,8],[-36,121,108,11],
        [-56,105,110,10],[-75,101,98,6],[-90,109,81,.16]],1.3)
      crest([[12,76,75,1],[20,87,110,5],[35,91,118,10],[52,74,117,11],
        [66,53,111,8],[82,45,94,6],[102,49,62,.17]],1.13)
      crest([[14,90,78,2],[22,105,101,5],[38,110,109,7],[58,93,107,10],
        [78,81,91,7],[91,83,73,.18]],1.16)
      crest([[-29,94,89,1],[-38,83,116,6],[-54,57,121,8],[-75,40,109,7],
        [-95,35,77,5],[-113,42,56,.18]],1.31)
      for(let j=0;j<(classic?6:3);j++){
        const n=sin(j*14.2),r=.31+.083*n
        strand([[9,76,90,.04],[0,85+j,123,r],[-9+n*6,62,130,r],
          [-7+n*6,31+j*2,124,r],[6+n*5,8+j*3,116,.04]])
        if(classic)strand([[13,75,91,.06],[22+n*4,85,122,r],[30+n*6,64,122,r],
          [32+n*7,43,119,r],[21+n*9,13+j*2,113,.05]])
      }
    }else{
      for(const s of [-1,1]){
        crest([[-3,94,79,1],[10*s,106,92,8],[30*s,100,94,9],[49*s,81,100,11],
          [67*s,52,94,11],[79*s,27,80,6],[81*s,3,65,.14]],1.08)
        if(classic)crest([[-2,82,88,1],[10*s,90,104,7],[28*s,75,110,8],[42*s,50,111,9],
          [53*s,25,106,7],[68*s,4,89,.14]],1.15)
        for(let j=0;j<(classic?4:0);j++){
          const n=sin(j*3.7+s),r=.26+.075*n
          strand([[0,85,86,.07],[s*(8+j),71,111,r],[s*(10+2*j)+6*n,49,117,r],
            [s*(13+3*j)+n*7,25,119,r],[9+s*(16+2*j)+n*7,5+j*2,111,.05]])
        }
      }
    }
  }
}
