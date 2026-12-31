import {Vector3} from 'three'
import type {fibres} from './hairFibres.ts'
import type {Pattern} from './personShape.ts'

// Artist's coordinates in millimetres, as viewed from the front.
// The eye line is zero and depth increases towards the camera.
type Guide=[x:number,y:number,depth:number,halfWidth:number]
type Section='sweep'|'fringe'|'back'
const {cos,sin,PI}=Math
const clamp=(v:number)=>Math.max(0,Math.min(1,v))

const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))

export function ribbons(k:Pattern,tied:boolean,base:number,detail:ReturnType<typeof fibres>|undefined,
  curve:(path:Guide[],steps:number)=>Guide[],cap:(angle:number,height:number)=>number,seam:(angle:number)=>number){
  const tangent=new Vector3(),wide=new Vector3(),out=new Vector3()
  // The tied part starts just off centre, then bends back at the crown.
  // Follow it in both the supporting surface and the locks above it.
  const part=(y:number)=>2.6-.1*(y-82)+1.2*sin(.09*(y-82))
  // Preserve loft at the temples while keeping the leading roots pressed
  // to the part so the crest rolls smoothly onto the neighbouring layer.
  function fit(x:number,y:number,d:number,extra=0):[number,number,number]{
    const a=tied?93:102,b=tied?96:108,c=tied?101:104
    const norm=Math.hypot(x/a,(y-34)/b,(d-13)/c)
    const dist=Math.abs(x-(tied?part(y):14-.052*(y-69)))
    const loft=(tied?.076*(.68+.32*smooth((dist+.7)/12)):.129*(.32+.68*smooth((dist+.7)/20)))+extra
    const raise=loft*(.16+.84*smooth((d-19)/64))
    const loose=Math.max(0,norm-1)
    const weight=smooth((y-27)/42)
    const scale=1-weight*(loose-raise*Math.tanh(loose/raise))/Math.max(.2,norm)
    return [-.001*x*scale,1.634+.001*(y-34)*scale,-.013-.001*(d-13)*scale]
  }
  let seed=78154,previousStrip=-1
  const sample=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Each guide spans an entire sweep. Roll the surface across the flow,
  // with the thin edges buried in the adjoining sweep. At walking distance
  // use only the primary guides and a pair of triangles across each half.
  function lock(points:Guide[],live=true,tint=1,section:Section='sweep',hairs=3){
    if(!detail&&!live)return
    const rear=section==='back',fringe=section==='fringe'
    const steps=!detail||rear?1:fringe?4:3
    const path=curve(points,steps),rows=path.length-1
    const cols=!detail?2:rear?4:fringe?3:6
    const phase=sample()*2*PI
    function frame(j:number){
      const a=path[Math.max(0,j-1)],b=path[Math.min(rows,j+1)],[x,y,z]=path[j]
      tangent.set(a[0]-b[0],b[1]-a[1],a[2]-b[2]).normalize()
      // A broad wave rolls from the top of the head towards the temple.
      out.set(-x,Math.max(0,y-32),13-z)
      wide.crossVectors(tangent,out).normalize()
      out.crossVectors(wide,tangent)
    }
    function point(j:number,offset:number,lift:number,drop=0):[number,number,number]{
      const [x,y,z]=path[j]
      const dx=-x+wide.x*offset+out.x*lift+tangent.x*drop
      const dy=y+wide.y*offset+out.y*lift+tangent.y*drop
      let dz=-z+wide.z*offset+out.z*lift+tangent.z*drop
      if(!rear&&dy<45){
        // Follow the falloff of the brow toward the outer corners.
        const lip=119-23*Math.min(1.5,(dx/64)**2)
        const gap=-dz-lip
        dz+=smooth((45-dy)/19)*.5*(gap+Math.hypot(gap,5))
      }
      if(!rear&&dy>27)return fit(-dx,dy,-dz,.017+.018*sin(phase)+.005*Math.max(0,lift))
      return [.001*dx,1.6+.001*dy,.001*dz]
    }
    const start=k.p.length
    k.patch(2,cols,rows,(u,t)=>{
      const j=Math.round(t*rows),width=Math.max(.055,path[j][3])
      if(!u)frame(j)
      const q=2*u-1
      const twist=.09*sin(3.5*t+phase)
      const arch=(rear?.26:fringe?.32:.46)*(1-q*q)-.09
      const lift=width*(arch+twist*q)
      return [...point(j,q*width,lift),base,tint*(.73+.21*sin(PI*t)-.28*q*q)]
    },true)
    if(!detail)return
    detail.lay(start,cols+1,48,'bangs')
    let strip=fringe?16+Math.floor(8*sample()):Math.floor(16*sample())
    // Adjacent locks on the tie can pick an identical strand pattern.
    // Mirror the pick within its group of eight without reseeding the hair.
    if(tied&&!rear&&strip===previousStrip)strip^=7
    previousStrip=strip
    for(let j=0;j<=rows;j++)for(let c=0;c<=cols;c++){
      const i=start+3*(j*(cols+1)+c),edge=Math.abs(2*c/cols-1)
      // The four open fringe locks cast less shadow than the solid
      // overlapping sweeps. Follow their thinning ends on the skin map.
      const fade=4.3*edge**2+(fringe&&tied
        ?2.4+3.4*clamp((j/rows-.54)/.46)
        :3.4*clamp((j/rows-.69)/.31)+(fringe?1.3:0))
      k.hairFlow[i]=30008+64*strip+48*c/cols
      k.hairFlow[i+2]+=(2+Math.min(5,Math.round(fade)))*2097152
    }
    // Wind separates a few strands from the broad side of the lock.
    // Travel on the same arc until its last bend, then vary the length.
    for(let i=0;i<hairs;i++){
      const side=i%2?1:-1
      const fraction=side*(.57+.53*sample())
      const drift=side*(1+sample()*(fringe?4:6)),roll=sample()*PI*2
      const drop=sample()*(fringe?8:15)-(fringe?4:6)
      const width=(.22+.14*sample())*(fringe?.81:1)
      const lift=1+sample()*(fringe?2:7)
      const path3:Guide[]=[]
      for(let j=0;j<=rows;j++){
        frame(j)
        const t=j/rows,b=sin(PI*t),w=path[j][3]
        const offset=w*(fraction+.17*sin(5*t+roll)) + drift*t*t
        const rise=b*(lift+.17*w+1.14*cos(6*t+roll))
        path3.push([...point(j,offset,rise,drop*t**3),.001*width*(.08+b**.54)])
      }
      const first=k.p.length
      detail.card(2,path3,1,'wisp')
      for(let j=first;j<k.p.length;j+=3)k.hairFlow[j]+=21000
    }
  }

  // An unbroken sweep under each group covers the part in profile.
  // Its first meridian follows the scalp before turning over the ear.
  if(detail)for(const s of [-1,1]){
    const rows=16,cols=15
    const band:Guide[][]=[]
    for(let i=0;i<=cols;i++){
      const q=clamp((i-2)/(cols-2)),v=sin(1.68*q),d=1-cos(1.68*q)
      const x=(tied?part(73+62*v)+1.41*sin(8*q):14-5*q+1.87*sin(8*q))+.49*sin(16*q)
      const h=tied?1.5*s*(1+sin(7*q)):6-3*s,w=tied?0:5
      // Let the two banks meet just below the surrounding crest.
      const rise=tied?3:0
      band.push(curve([[x,73+62*v+rise,103-92*d+rise,0],
        [x+4*s,83+57*v+h,110-96*d,0],
        [x+14*s,84+56*v+h,112-104*d+w,0],
        [x*.76+34*s,61+71*v+h,110-107*d+w,0],
        [x*.41+s*53,40+69*v+h,105-106*d+w,0],
        [s*(69+w*.55),18+67*v+h*.5,89-96*d,0],
        [s*(77+w),6+59*v,71-79*d,0],
        [s*77,-1+46*v,53-66*d,0],
        [s*67,-7+32*v,36-58*d,0]],2))
    }
    const first=k.p.length
    k.patch(2,cols,rows,(u,t)=>{
      const [x,y,d]=band[Math.round(u*cols)][Math.round((band[0].length-1)*t)]
      const returnEdge=clamp(1-u*cols/2)
      return [...fit(x*(1-.084*returnEdge),y-7*returnEdge,d-29*returnEdge),base,.71+.13*sin(19*u+2*t)]
    },s<0)
    detail.lay(first,cols+1,148,'bangs')
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const at=first+3*(j*(cols+1)+i)
      k.hairFlow[at]=32200+250*i/cols+(s>0?300:0)
      // This exposed band starts above the buried roots. Move only
      // its first few rows along the existing root-to-tip light curve.
      if(tied)k.hairFlow[at+1]+=.105*(1-smooth(j/4))
    }
  }

  if(!tied){
    // Deep side part. One curved curtain falls across the brow. Above
    // it, three broader arcs turn up at progressively different heights.
    lock([[14,79,82,2],[7,87,105,9],[-10,78,113,17],[-27,51,115,21],[-25,26,117,16],[-16,13,115,6],[-10,3,111,.4]],true,.83)
    lock([[18,81,77,1],[11,93,101,7],[-4,91,114,13],[-14,75,120,12],[-14,46,120,9],[-9,24,119,6],[4,5,113,.3]],false,.96,'sweep',5)
    lock([[12,76,86,1],[1,75,109,6],[-5,53,115,5],[-2,34,116,3],[6,19,113,.1]],false,.93,'fringe')
    lock([[15,88,72,2],[1,105,100,11],[-25,95,112,21],[-44,67,112,24],[-54,35,106,19],[-58,9,97,9],[-54,-10,94,.35]],true,.8)
    lock([[14,96,65,1],[0,115,95,12],[-24,107,113,17],[-40,85,116,21],[-50,61,114,18],[-60,36,107,11],[-75,23,84,.2]],true,1.06)
    lock([[13,82,78,1],[5,97,107,5],[-10,93,121,9],[-22,73,124,13],[-28,42,124,11],[-22,17,118,5],[-10,4,113,.21]],true,1.13,'sweep',5)
    lock([[14,85,76,1],[6,108,106,8],[-13,111,118,12],[-33,91,124,16],[-48,69,122,14],[-61,58,116,9],[-79,62,96,.21]],true,1.16,'sweep',5)
    lock([[12,101,64,1],[3,123,90,8],[-15,127,104,14],[-40,110,108,19],[-62,84,107,15],[-77,69,99,10],[-96,65,74,.26]],true,.95)
    lock([[13,104,56,1],[-4,129,81,9],[-25,134,95,15],[-49,117,103,14],[-65,109,99,10],[-80,116,84,.19]],false,1.22,'sweep',5)
    lock([[10,99,62,2],[-3,118,99,7],[-25,114,113,9],[-48,95,120,10],[-62,86,115,5],[-76,88,102,.2]],false,1.19)
    lock([[-24,99,91,1],[-40,85,115,10],[-55,69,118,13],[-69,50,110,13],[-89,41,91,8],[-108,49,62,.2]],true,1.03)
    lock([[-40,86,77,1],[-52,66,106,9],[-67,41,107,13],[-83,27,92,11],[-95,24,67,5],[-106,28,44,.2]],false,1.05)
    // On the smaller side, let the inner lock peel away from the brow.
    lock([[15,75,79,1],[26,87,104,10],[42,69,111,16],[54,39,109,16],[56,12,101,10],[51,-7,95,.2]],true,.91)
    lock([[16,78,85,1],[27,82,108,6],[38,69,115,6],[42,45,118,4],[39,27,115,3],[32,15,111,.22]],false,.84,'fringe')
    lock([[16,87,75,1],[30,97,102,11],[48,85,111,19],[61,57,103,20],[67,29,95,17],[67,7,84,10],[63,-13,81,.27]],true,.94)
    lock([[14,87,76,1],[25,95,109,7],[43,83,118,12],[52,61,118,12],[55,35,113,9],[60,7,100,5],[59,-11,96,.2]],false,1.14)
    lock([[16,79,78,1],[24,94,107,8],[42,91,116,12],[61,71,113,16],[76,53,105,13],[93,47,86,7],[108,54,57,.2]],true,1.11)
    lock([[15,95,66,2],[29,114,91,10],[51,103,105,16],[69,83,101,17],[82,74,92,8],[95,78,75,.18]],false,1.11)
    lock([[42,76,80,1],[61,63,105,8],[74,45,105,12],[88,33,91,9],[105,35,66,.23]],false,1)
    for(const s of [-1,1]){
      const lift=-4*s
      lock([[s*39,87,67,2],[s*62,67,90,14],[s*71,42,90,20],[s*72,11,66,10],[s*72,-5,52,5],[s*68,-18,46,.2]],true,.82)
      lock([[s*55,73,42,1],[s*74,58,73,16],[s*82,32,66,19],[s*80,8,47,11],[s*74,-11,42,.25]],true,.87)
      lock([[s*54,87,53,2],[s*77,72,74,16],[s*88,50,69,19],[s*92,28,54,13],[s*94,9,26,.28]],true,1.06)
      lock([[14,104,57,2],[14+s*21,125+lift,76,15],[s*48,113+lift,87,21],[s*74,87+lift,85,21],[s*91,63+lift,74,14],[s*107,60+lift,55,.25]],true,1)
      lock([[13,117,32,2],[14+s*16,139+lift,52,14],[s*47,130+lift,61,21],[s*77,105,64,23],[s*96,68,51,18],[s*99,39,31,10],[s*91,10,22,.23]],true,.98)
      lock([[14,124,10,2],[11+s*24,142+lift,21,15],[s*54,126+lift,32,23],[s*84,95,32,23],[s*104,56,28,16],[s*103,23,11,.18]],true,.91)
      lock([[s*37,96,17,2],[s*76,95,47,13],[s*94,71,57,13],[s*105,49,42,10],[s*110,38+lift,24,.2]],false,1.06)
    }
    lock([[-18,86,85,2],[-32,73,111,13],[-41,44,115,15],[-47,26,111,13],[-55,11,107,7],[-54,-9,92,.18]],false,.81,'sweep',4)
    lock([[17,114,53,1],[28,131,80,14],[50,116,94,18],[65,98,93,19],[81,73,92,17],[91,68,75,7],[101,73,51,.22]],false,1.04)
  }else{
    // The fine fringe opens into two windows above the brows.
    lock([[-2,91,74,1],[-11,75,101,5],[-19,55,111,4.6],[-21,34,114,3],[-14,13,112,.23]],true,.96,'fringe',4)
    lock([[0,88,76,1],[-5,76,104,7],[-3,53,114,4],[0,30,117,4],[6,16,115,3],[15,7,111,.25]],true,.92,'fringe',5)
    lock([[0,88,79,1],[-3,72,105,3],[-11,51,114,2.8],[-12,31,116,2.3],[-6,16,113,.22]],false,1.08,'fringe',2)
    lock([[2,89,75,1],[10,76,102,6],[12,57,112,4.7],[16,38,115,4],[22,23,112,2.6],[31,13,108,.2]],true,1.04,'fringe',4)
    for(const s of [-1,1]){
      const shift=s*3
      lock([[2,81,77,1],[17*s+2,82+shift,103,10],[30*s+2,64+shift,111,14],[43*s,37+shift,110,13],[57*s,12,100,10],[66*s,-12,87,6],[68*s,-28,77,.3]],true,.91)
      lock([[0,93,69,1],[18*s,92,100,12],[36*s-2,76-shift,109,18],[51*s-3,51,105,17],[65*s,21+shift,94,15],[76*s,-3,77,9],[79*s-2,-25+shift,56,.2]],true,1.01)
      lock([[0,99,56,1],[22*s,101,93,13],[49*s,84,99,22],[65*s,61,96,22],[78*s,36,81,17],[84*s,12,59,10],[80*s,0,33,.16]],true,.93)
      lock([[-1,106,39,1],[22*s,115+shift,74,16],[47*s,99+shift,87,23],[72*s,78,79,23],[87*s,54,65,19],[91*s,30,43,14],[86*s,8,13,.2]],true,1.03)
      lock([[0,114,20,1],[22*s,129+shift,46,15],[49*s,115,61,22],[74*s,93,58,21],[91*s,66,44,18],[95*s,35,28,12],[87*s,3,-8,.2]],true,.93)
      lock([[-2,116,2,1],[23*s,131,19,13],[50*s,118,34,17],[78*s,91,37,20],[93*s,56,30,18],[91*s,23,1,10],[79*s,3,-19,.16]],false,.91)
      lock([[-1,88,73,1],[12*s+2,89+shift,105,6],[32*s+3,75,113,10],[47*s+2,52-shift,114,11],[58*s,28,103,8],[69*s-2,6-shift,91,.17]],false,1.14)
      lock([[0,94,53,1],[21*s,106+shift,93,8],[45*s,92,103,13],[64*s,68,103,12],[79*s,47,91,9],[91*s,30,69,.21]],false,1.08)
    }
  }
  if(!detail)return
  for(const s of [-1,1])for(let i=0;i<(tied?10:13);i++){
    const phase=i*2.16+s
    const line:Guide[]=[]
    for(let j=0;j<=12;j++){
      const t=j/12,b=sin(PI*t)
      const a=-.16+.37*sin(phase*2.31)+t*(1.33+.53*cos(phase))
      const side=.31+.38*cos(phase*2.13)+.063*sin(6*t+phase)
      const r=.96+b*((tied?.173:.204)+.056*sin(phase))+.027*sin(8*t+phase)
      line.push([-s*.001*(tied?93:102)*r*sin(a),1.634+.001*(tied?96:104)*r*cos(a)*cos(side),
        -.013-.104*r*cos(a)*sin(side),.00001+.00032*b**.59])
    }
    const first=k.p.length
    detail.card(2,line,1,'wisp')
    for(let j=first;j<k.p.length;j+=3)k.hairFlow[j]+=21000
  }
  // Follow the fitted cap over the occiput. Sink the tips back into the
  // nape, or draw them under the tie, without an exposed second hem.
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const angle=(i+.5)*PI/13,phase=3.97*i+s
    let line:Guide[]=[]
    for(let j=0;j<11;j++){
      const t=j/10,a=angle*(tied?1-.08*t*t:1)+.062*sin(phase+4*t)
      const theta=.11+t*1.62,y=34+(tied?96:108)*cos(theta)
      const lift=(tied?1.6:4.9)*smooth(t/.21)*(1-smooth((t-.35)/.38))
      const r=cap(a,y)+lift*sin(theta)+2.16*sin(PI*t)-3*(1-t)**4+.96*sin(phase+5*t)
      line.push([s*r*sin(a),y+lift*cos(theta),13-r*cos(a),2+15*sin(PI*.79*t)**.72])
    }
    if(tied){
      const x=s*sin(angle),z=cos(angle)
      line.push([77*x,3,-11-74*z,14],[61*x,-14,-36-42*z,13],[46*x,-29,-49-26*z,12],
        [25*x,-40,-60-17*z,8],[9*x,-49,-73,.2])
      // Smooth the change of direction where hair gathers at the band.
      for(let pass=0;pass<2;pass++)line=line.map((p,j)=>{
        if(j<6||j===line.length-1)return p
        return p.map((v,i)=>.5*v+.25*(line[j-1][i]+line[j+1][i])) as Guide
      })
    }else{
      const tip=seam(angle)-1.4-3.4*cos(phase)
      for(const u of [.19,.4,.6,.8,1]){
        const y=17+(tip-17)*u
        const a=angle+.062*sin(phase+4+u*2)
        const r=cap(a,y)+1.9*sin(u*PI)+sin(phase+u*3)-1.7*u*u
        line.push([s*sin(a)*r,y,13-cos(a)*r,13*clamp((1.02-u)/.59)])
      }
    }
    lock(line,false,.96+.16*cos(phase),'back',i%2)
  }
}
