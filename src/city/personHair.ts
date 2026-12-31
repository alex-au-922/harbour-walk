import {Ray,Vector3} from 'three'
import {layeredCut} from './hairProfiles.ts'
import {combed} from './hairCombed.ts'
import {layers as frontLayers} from './hairLayers.ts'
import {fibres} from './hairFibres.ts'
import type {Hair,HairColor} from '../avatar.ts'
import type {Pattern} from './personShape.ts'

type Point=[number,number,number]
const tau=2*Math.PI
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
// Base, shadow and sunlit locks. Dye is baked into the same indexed mesh
// as the clothing, including the moving ends, so no extra draw is needed.
export const hairShades:Record<HairColor,[number,number,number]>={
  black:[0x231e1e,0x151518,0x42352d],
  brown:[0x50342a,0x392321,0x71503b],
  chestnut:[0x874333,0x602e27,0xaa6244],
  copper:[0xc26739,0x8f3c26,0xee975a],
  ash:[0x938276,0x685949,0xb6a695],
  silver:[0xc9c9d2,0x9292a4,0xf4f1e7],
  plum:[0x834678,0x45213f,0xc179ac],
  teal:[0x19797b,0x134752,0x43afb2],
  espresso:[0x382720,0x211814,0x624537],
  inkblue:[0x232a3c,0x111625,0x465875],
  walnut:[0x72503b,0x412d24,0x977358],
  honey:[0xba8054,0x7c4b30,0xe3ad78],
  rose:[0x9e686a,0x613b40,0xd99a93],
  smoke:[0x56565e,0x2e2f37,0x898a96]
}
// The root follows the skull. The lower section can swing from the tie
// without separating from the nape when the character runs or turns.
const ends=(_x:number,y:number):[number,number,number]=>[2,35,clamp((1.603-y)*6.25)]

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const bell=(v:number)=>Math.exp(-v*v)
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
type Tuft=[x:number,y:number,z:number,width:number]

// These control points describe the sweep of a lock, including its taper.
// The portrait mesh adds one or two Catmull-Rom samples between each pair.
function smooth(path:Tuft[],steps:number){
  if(steps===1)return path
  const points:Tuft[]=[]
  for(let i=0;i<path.length-1;i++){
    const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(path.length-1,i+2)]
    for(let j=0;j<steps;j++){
      const t=j/steps
      points.push(b.map((p,q)=>p+.5*t*(c[q]-a[q]+t*(2*a[q]-5*p+4*c[q]-d[q]+t*(3*(p-c[q])+d[q]-a[q])))) as Tuft)
    }
  }
  points.push(path[path.length-1])
  return points
}

// Project onto the wearer's actual skin or hair, including changes to the
// temples and ears. Each ray only visits faces in its own azimuth sector.
function support(k:Pattern,from:number,to:number,limit:number,surface:'skin'|'coarse'|'crown'){
  const crown=surface==='crown'
  const {p,ix,faceData,skinUV}=k
  const ray=new Ray(),a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3()
  const count=48
  const sector=(i:number)=>Math.floor(count*(.5+Math.atan2(p[i],p[i+2]+.013)/tau))%count
  function row(i:number){
    const h=p[i+1]-1.628
    const v=crown?h/Math.hypot(p[i],h,p[i+2]+.013):h*9
    return Math.max(0,Math.min(31,Math.floor((v+1)*16)))
  }
  const slices=Array.from({length:32*count},()=>[] as number[])
  const cols=new Int8Array(p.length/3),rows=new Int8Array(p.length/3)
  const first=crown?ix[from]:0,last=limit/3
  for(let v=first;v<last;v++){
    cols[v]=sector(3*v)
    rows[v]=row(3*v)
  }
  const skin=(v:number)=>surface==='skin'?faceData[3*v]===1:skinUV[2*v]!==undefined
  for(let j=from;j<to;j+=3){
    const u=ix[j],v=ix[j+1],w=ix[j+2]
    if(!crown&&!(skin(u)&&skin(v)&&skin(w)))continue
    const i=cols[u],r=cols[v],s=cols[w]
    const wrap=(x:number)=>x-i>count/2?x-count:i-x>count/2?x+count:x
    const lo=Math.min(i,wrap(r),wrap(s)),hi=Math.max(i,wrap(r),wrap(s))
    const bottom=Math.max(0,Math.min(rows[u],rows[v],rows[w])-(crown?1:0))
    const top=Math.min(31,Math.max(rows[u],rows[v],rows[w])+(crown?1:0))
    for(let col=lo;col<=hi;col++)for(let y=bottom;y<=top;y++)
      slices[(col+count)%count+count*y].push(j)
  }
  return (i:number)=>{
    const y=p[i+1]
    ray.origin.set(0,crown?1.628:y,-.013)
    ray.direction.fromArray(p,i).sub(ray.origin)
    const radius=ray.direction.length()
    ray.direction.normalize()
    let depth=0
    for(const t of slices[sector(i)+count*row(i)]){
      const u=3*ix[t],v=3*ix[t+1],w=3*ix[t+2]
      if(!crown&&(Math.min(p[u+1],p[v+1],p[w+1])>y||Math.max(p[u+1],p[v+1],p[w+1])<y))continue
      if(ray.intersectTriangle(a.fromArray(p,u),b.fromArray(p,v),c.fromArray(p,w),false,hit))
        depth=Math.max(depth,ray.origin.distanceTo(hit))
    }
    return depth?radius-depth:-Infinity
  }
}

function seatHair(k:Pattern,hair:Hair,first:number,index:number,close:boolean,waves:boolean){
  if(!first||!index)return
  const {p,hairFlow}=k,step=3*(close?hair==='tied'?80:64:24)
  const skin=support(k,0,index,first,close?'skin':'coarse')
  function pull(i:number,amount:number,crown=false){
    if(!(amount>0))return
    const x=p[i],y=crown?p[i+1]-1.628:0,z=p[i+2]+.013
    const scale=amount/Math.hypot(x,y,z)
    p[i]-=x*scale
    p[i+1]-=y*scale
    p[i+2]-=z*scale
  }
  // Bury the turned-in row and blend the exposed edge back into the
  // volume above it. The loose hem of long hair hangs below the jaw.
  for(let i=first;i<first+step;i+=3){
    const edge=i+step
    if(hair==='long'&&p[edge+1]<1.625)continue
    const trim=Math.max(0,skin(edge)-(hair==='curls'?.005:.0014))
    pull(i,skin(i)+.0026)
    pull(edge,trim)
    pull(edge+step,trim*.56)
    pull(edge+2*step,trim*.18)
  }
  if(!close)return
  let end=first
  while(hairFlow[end]>=8000&&hairFlow[end]<9000)end+=3
  if(end<=first+step)return
  const crown=support(k,index,index+2*(end-first-step),end,'crown')
  const short=waves&&['fringe','wavepart','curtain','softpart','swept','quiff','undercut'].includes(hair)
  for(let i=end;i<p.length;i+=3){
    const u=hairFlow[i],t=hairFlow[i+1]
    if(u>=10000&&u<12000&&t===0)pull(i,skin(i)+.0005)
    if(!(u>=25000))continue
    const x=Math.abs(p[i]),y=p[i+1],z=p[i+2]
    // The lock begins inside the cap, rises at the part and settles
    // against the side of the head. Keep loose strands above the mass.
    // Under a hat only the low temple locks emerge below the cuff.
    const root=(1-ease(t/.32))*(waves?1:1-ease((y-1.632)/.012))
    const side=short?ease((x-.064)/.021)*ease((z+.086)/.057)*(1-ease((y-1.672)/.052)):0
    const rear=short&&hair!=='fringe'?ease(z/.034)*(1-ease((y-1.544)/.032)):0
    if(rear)pull(i,rear*(skin(i)-.0026))
    const top=short?ease((y-1.680)/.035):0
    if((!root&&!side&&!top)||y<1.588)continue
    const distance=crown(i)
    if(distance<-.0012)continue
    const fine=u>=33000||u>=27000&&u<30000
    const gap=Math.max(0,distance)
    const lift=fine?.010:.006
    const trim=gap-lift*Math.tanh(gap/lift)
    pull(i,Math.max((distance+.0012)*root,trim*Math.max(.76*top,.82*side)),true)
  }
}

export function haircut(k:Pattern,hair:Hair,tone:HairColor,hood:boolean,festive=0,close=false,skin=0xc48b71){
  const [base,dark,light]=hairShades[tone]
  const cap=hair==='beanie',long=hair==='long'
  const crop=hair==='short'
  const buzz=hair==='buzz',braids=hair==='braids',twins=hair==='twins'
  const curled=hair==='curls',tied=hair==='ponytail'||twins||braids
  const back=hood?.079:0,covered=festive===1||cap
  const root=k.p.length,index=k.ix.length
  const detail=close?fibres(k,base,dark,light,skin):undefined
  if(layeredCut(hair)||['softpart','wavepart','airytie','curtain','bob','swept','beanie','fringe','bun','tied'].includes(hair)){
    combed(k,hair,covered,close,base,dark,back,ends,detail,smooth,skin)
    seatHair(k,hair,root,index,close,!covered)
    if(cap&&festive!==1)beanie(k,close)
    if(festive)headpiece(k,festive,hair,close)
    return
  }
  const wisps=(path:Tuft[],count:number,bind:2|typeof ends=2)=>detail?.wisps(bind,smooth(path,3),count)
  const shine=tone==='black'?1.24:tone==='silver'?.62:1
  // Each section is a flattened lens with a slightly darker seam on
  // either edge. Align its wide axis along the scalp as the centre bends.
  const axis=new Vector3(),lateral=new Vector3(),normal=new Vector3()
  const lock=(path:Tuft[],depth=.52,tint=1,bind:2|typeof ends=2,steps=3)=>{
    const points=smooth(path,close?steps:1)
    const start=k.p.length,n=close?(steps===3?12:9):curled?4:tied?5:6
    k.surface(bind,base,n,points.length,(a,t)=>{
      const j=Math.round(t*(points.length-1))
      const [x,y,z,w]=points[j],r=Math.max(w,.00065)
      if(a===0){
        const p=points[Math.max(0,j-1)],q=points[Math.min(points.length-1,j+1)]
        axis.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
        normal.set(x*.86,Math.max(0,y-1.646),z+.01)
        lateral.crossVectors(axis,normal).normalize()
        normal.crossVectors(lateral,axis)
      }
      const s=Math.sin(a),f=Math.cos(a),u=s*r,v=f*r*depth*(1-.13*bell((s-.5)/.15))
      const satin=bell((t-.42+.073*s+.032*x/.09)/.16)*shine*.54
      const value=tint*(.45+.43*clamp(f)+.12*t+satin*(.72+.36*s)+.21*bell((s+.52)/.22)-.23*bell((s-.5)/.18))
      const temper=long||bind===ends?1:curled?.94:tied?.963:.91
      return [x*temper+lateral.x*u+normal.x*v,y+lateral.y*u+normal.y*v,z+lateral.z*u+normal.z*v,value]
    },true)
    if(detail){
      const width=Math.max(...path.map(p=>p[3]))*2000
      const m=detail.lay(start,n,width)
      const count=curled?3:crop?8:bind===ends?7:10
      detail.layer(start,n,m,bind,count)
    }
  }
  // A parted sweep has one continuous outside curve. A closed section
  // with soft channels keeps the part and the temple free of seams.
  const sweep=(profile:(q:number)=>Tuft[],bind:2|typeof ends,side:number,channels=3.2)=>{
    const n=close?(long?(side?30:34):channels>4?40:32):16
    const rows=Array.from({length:n},(_,i)=>smooth(profile(.5-.5*Math.cos(tau*i/n)),close?3:1))
    const m=rows[0].length,start=k.p.length
    k.surface(bind,base,n,m,(a,t)=>{
      const i=Math.round(a*n/tau),j=Math.round(t*(m-1))
      const row=rows[i],p=row[Math.max(0,j-1)],r=row[Math.min(m-1,j+1)]
      const [x,y,z,w]=row[j],u=rows[0][j],v=rows[n/2][j]
      axis.set(r[0]-p[0],r[1]-p[1],r[2]-p[2])
      lateral.set(v[0]-u[0],v[1]-u[1],v[2]-u[2])
      normal.crossVectors(lateral,axis).normalize()
      const q=.5-.5*Math.cos(a),edge=Math.sin(a)
      const flutes=Math.cos(tau*(channels*q+.19*t+.07*Math.sin(12*q+t*7)))
      const depth=w*edge*(1+.19*flutes)*(side?(long?.65:.75)+.18*Math.sin(Math.PI*t):1)
      const shineBand=bell((t-.22-.135*q)/.119)
      const value=.57+.35*Math.abs(edge)+.225*flutes+.42*shine*shineBand
      const fringe=side&&close&&q<.1?ease(t*10)*(1-10*q)*(.00105*Math.sin(37*t+side)+.00061*Math.cos(65*t)):0
      return [x+normal.x*depth,y+normal.y*depth+fringe,z+normal.z*depth,value]
    },true)
    if(detail){
      detail.lay(start,n,side?134:298,'sweep')
      if(side&&!covered)detail.fray(start,n,m,bind,side)
      detail.layer(start,n,m,bind,side?(crop?25:10):14,side)
      if(side===1&&!covered)detail.part(bind,profile)
    }
  }
  // The root turns in under the hairline, meeting the skin even on
  // narrower faces. Flow the lower row around the ears and up the brow.
  const crownStart=k.p.length
  const rise=close?(long?7:10):4,arch=covered?0:close?(curled||tied?7:long?8:9):5,layers=2+rise+arch
  k.surface(long?ends:2,base,close?64:24,layers,(a,t)=>{
    const j=t*(layers-1),under=j<.5,v=clamp((j-1)/rise)
    const dome=arch?clamp((j-rise-1)/arch):0
    const s=Math.sin(a),f=-Math.cos(a)
    const front=ease((f-(long?.405:.285))/(long?.33:.41))
    const temple=bell((f-.36)/.16)
    const nape=long?1.493+.09*ease((f+.52)/.94):1.545+.061*ease((f+.64)/.66)-(buzz?.028:.003)*temple
    const line=(buzz?1.652:long?1.674:crop?1.668+.004*s:1.646+.011*bell((s-.08)/.33))-.018*s*s
    const edge=.0017*Math.sin(7*a)+.0016*Math.sin(11*a+.42)+.00125*Math.cos(26*a)
    const bottom=mix(nape,line,front)+edge
    const fall=1-v,theta=dome*Math.PI*.5
    const twist=(tied?-.63*s:crop?.36:long?.25*s:.18*s)*(v*.5+dome)+(curled?.09*Math.sin(23*t+2*a):0)
    const stripes=Math.cos((tied?21:13)*a+.56*Math.sin(5*a)+twist*.65+(curled?1.36*Math.sin(19*t+4*a):0))
    const wave=1+(buzz?.003:tied?.019:curled?.056:.011)*stripes
    const sin=Math.sin(a+twist),cos=Math.cos(a+twist)
    const parting=!covered&&(long||crop)
    const recess=parting?front*bell((sin-(crop?.26:.046))/(crop?.91:.88)):0
    const rim=(tied?.053:buzz?.023:long?.035:.043)*front*bell(v/.38)
    const neck=!long&&!buzz&&close?.034*clamp(cos)*bell(v/.15):0
    const underside=long?mix(.962,.86,front):mix(.63,.79,front)
    const r=(under?underside:1-rim-neck)*Math.cos(theta)*wave*(1-(long?.279:.19)*recess)
    const top=buzz?1.722:crop||tied?1.73:1.735
    const waist=buzz?1.65+.01*front:1.66+.015*front
    const y=mix(bottom,waist,v)+(under?.003-.004*clamp(cos):0)+(top-waist)*Math.sin(theta)
    // The rear skull rolls into the neck. Fit the lower hairline to this
    // curve, leaving room for the ear and a shorter pile on the buzz cut.
    const taper=1-Math.sqrt(ease((y-1.544)/.09))
    const w=long?.091:(buzz?.08:curled?.095:.084)-.013*taper
    const x=sin*r*w+(crop?-.005:0)*dome
    const frontDepth=buzz?.099:tied?.108:curled?.119:.11
    const rearDepth=(buzz?.096:tied?.098:.102)-(buzz?.03:tied?.032:.036)*taper
    const drape=long?.012*(1-front)*fall:0
    const z=-.013+drape+r*cos*(long?.114:cos<0?frontDepth:rearDepth)
    const value=under?.42:buzz?.89+.07*stripes:.72+(tied?.26:.16)*stripes+.1*Math.sin(8*a)+.125*v+.29*shine*bell((v+dome-1.28+.24*s+.054*stripes)/.21)
    return [x,y,z,value]
  })
  seatHair(k,hair,root,index,close,false)
  if(detail){
    const bind=long?ends:2
    detail.lay(crownStart,64,295,buzz?'buzz':'cap',!tied)
    if(!long)detail.hairline(crownStart,64,bind,buzz,!covered&&crop)
    if(!long&&!buzz)detail.taper(crownStart,64,crop)
    if(!long&&!covered&&!curled&&!buzz)detail.layer(crownStart,64,layers,bind,30)
  }
  if(!long&&(!crop||covered)&&!buzz){
    for(const s of [-1,1]){
      lock([[s*.062,1.665,-.066,.004],[s*.078,1.642,-.073,.014],
        [s*.082,1.618,-.055,.012],[s*.083,1.599,-.042,.008],
        [s*.082,1.586,-.037,.003],[s*.079,1.578+.003*s,-.039,.0008]],.5,.84)
    }
  }
  if(detail&&!long&&!buzz){
    for(const s of [-1,1])wisps([[s*.067,1.64,-.06,.003],[s*.078,1.615,-.05,.004],
      [s*.08,1.594,-.041,.005],[s*.078,1.574+.003*s,-.037,.004]],8)
  }
  if(crop&&!covered){
    // The higher sweep falls across the brow. The smaller one sweeps
    // back from the same curved part, skimming the opposite temple.
    for(const side of [-1,1]){
      sweep(q=>{
        const lift=Math.sin(q*1.48),fall=1-Math.cos(q*1.48)
        const root:Tuft=[.042-.022*q,1.662+.067*lift,-.101+.124*fall,.0003]
        if(side===1)return [root,
          [.055-.013*q,1.659+.066*lift,-.092+.1*fall,.009],
          [.064-.002*q,1.65+.061*lift,-.079+.082*fall,.012],
          [.071+.004*q,1.634+.054*lift,-.073+.089*fall,.011],
          [.078+.003*q,1.618+.045*lift,-.054+.084*fall,.01],
          [.076+.002*q,1.593+.038*lift,-.043+.054*q,.007],
          [.074,1.58+.033*lift,-.038+.025*q,.001]]
        return [root,
          [.026-.029*q,1.667+.064*lift,-.112+.141*fall,.014],
          [-.003-.031*q,1.656+.066*lift,-.115+.138*fall,.016],
          [-.032-.027*q,1.645+.059*lift,-.109+.127*fall,.016],
          [-.056-.015*q,1.638+.056*lift,-.089+.106*fall,.013],
          [-.069-.01*q,1.632+.04*lift,-.072+.098*fall,.012],
          [-.076-.002*q,1.606+.031*lift,-.05+.058*q,.008],
          [-.075,1.581+.034*lift,-.04+.025*q,.001]]
      },2,side,side===1?3.4:4.2)
    }
  }else if(curled&&detail){
    detail.curls(crownStart,64,layers,covered)
  }else if(curled){
    // Rings of curls tilt with the crown. Vary the handedness, pitch and
    // diameter so each group overlaps the one below, instead of stacking.
    const rings=covered?[10]:[10,8,6,3]
    for(const [row,n] of rings.entries()){
      for(let j=0;j<n;j++){
        const phase=j*3.883+row*1.56
        const a=tau*(j+.46*row+.14*Math.sin(phase))/n
        const s=Math.sin(a),c=Math.cos(a),front=clamp(-c),rear=clamp(c)
        const h=Math.cos(7*a+row)
        const y=[1.617+.046*front-.023*rear,1.661+.019*front-.028*rear,
          1.692+.01*front-.013*rear,1.724-.006*rear][row]+.004*h
        const incline=clamp((y-1.664)/.074),radius=Math.sqrt(1-incline*incline)
        const pitch=(j%3?1:-1)*(.81+.21*Math.sin(phase*2.2))
        const roll=.61*Math.cos(phase*.47)
        const path:Tuft[]=[]
        for(let t=0;t<6;t++){
          const u=t*pitch+phase,r=.022-.0018*t
          const x=r*Math.cos(u)+roll*(t-2)*.002
          const z=r*Math.sin(u)
          const side=x*Math.cos(roll)-z*Math.sin(roll)
          const rise=(z*Math.cos(roll)+x*Math.sin(roll))*.8+.003*(2-t)
          const arc=.018*Math.sin(.61*t+.3*h)-.009-(covered?.006:0)
          const drift=arc*radius-rise*incline
          const height=y+rise*radius+arc*incline
          path.push([s*(.094*radius+drift)+c*side,
            height,-.013+c*(.11*radius+drift)-s*side,
            [.008,.018,.017,.012,.008,.001][t]])
        }
        lock(path,.66,1+.23*h,2,2)
      }
    }
  }else if(tied){
    for(const s of [-1,1]){
      lock([[s*.043,1.67,-.082,.004],[s*.068,1.638,-.09,.008],
        [s*.08,1.61,-.081,.007],[s*.081,1.571,-.065,.004],
        [s*.087,1.548,-.052,.002],[s*.083,1.531,-.047,.001]],.58,1.11)
      if(!covered&&close){
        // A loose, fine tendril turns back towards each cheek.
        lock([[s*.046,1.665,-.08,.002],[s*.064,1.644,-.095,.005],[s*.076,1.621,-.084,.004],
          [s*.074,1.596,-.08,.002],[s*.073,1.573,-.076,.0009]],.61,1.13)
        wisps([[s*.061,1.651,-.083,.003],[s*.074,1.625,-.086,.005],
          [s*.077,1.593,-.077,.006],[s*.083,1.568,-.069,.006],[s*.082,1.543,-.054,.004]],7)
      }
    }
    if(twins){
      const lift=covered?-.13:0
      for(const s of [-1,1]){
        k.oval(2,dark,s*.093,1.702+lift,.042,.049,.054,.052,close?16:8,close?10:5)
        for(let i=0;i<6;i++){
          const path:Point[]=[],radii:number[]=[],steps=close?12:6
          for(let j=0;j<steps;j++){
            const t=j*3.03/(steps-1),u=i*tau/6+t*.63,r=.045*Math.sin(t)
            radii.push(.006+.011*Math.sin(t))
            path.push([s*(.093+Math.cos(u)*r),1.702+lift+Math.sin(u)*r,.042-.046*Math.cos(t)])
          }
          const start=k.p.length
          k.cord(2,i===4?light:i%2?base:dark,path,radii,close?10:5)
          if(detail)detail.layer(start,10,detail.lay(start,10,33),2,5)
        }
        k.oval(2,0xc54a41,s*.085,1.664+lift,.005,.021,.009,.009,close?8:6,close?5:3)
      }
    }else if(braids){
      // Three interlaced strands fall forward of the shoulders. Keep
      // the fastening attached to the end when the locks bone moves.
      const spine=smooth([[.045,1.655,.028,.01],[.075,1.633,.045,.012],
        [.083,1.606,.045,.012],[.086,1.568,.041,.012],[.091,1.526,.017,.013],
        [.096,1.496,-.025,.013],[.098,1.472,-.069,.013],[.10,1.451,-.113,.013],
        [.102,1.414,-.153,.013],[.106,1.371,-.168,.012],[.109,1.32,-.171,.011],
        [.112,1.265,-.172,.01],[.114,1.213,-.17,.009]],close?4:1)
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const path:Point[]=[],radii:number[]=[]
          for(const [j,[x,y,z,r]] of spine.entries()){
            const a=spine[Math.max(0,j-1)],b=spine[Math.min(j+1,spine.length-1)]
            const dy=b[1]-a[1],dz=b[2]-a[2]
            const t=j/(spine.length-1),u=i*tau/3+tau*(t*3.12-.1*s)
            const pull=ease((t-.08)*5)*ease((1.055-t)*11)
            const lift=.81*r*Math.sin(2*u)*pull/Math.hypot(dy,dz)
            path.push([s*(x+1.28*r*pull*Math.cos(u)),y+dz*lift,z-dy*lift])
            radii.push(r*(1.18-.17*pull))
          }
          const start=k.p.length
          k.cord(ends,i===1?dark:base,path,radii,close?7:5)
          if(detail)detail.layer(start,7,detail.lay(start,7,26),ends,3)
        }
        if(close)k.fabric=3
        k.cord(2,0x923643,[[s*.074,1.634,.045],[s*.079,1.624,.045]],.0185,close?14:7)
        k.cord(ends,0xb8373c,[[s*.113,1.198,-.171],[s*.113,1.202,-.171],
          [s*.113,1.214,-.171],[s*.113,1.218,-.171]],[.015,.018,.017,.015],close?11:7)
        k.fabric=0
        const start=k.p.length
        k.cord(ends,base,[[s*.113,1.207,-.171],[s*.114,1.182,-.172],
          [s*.116,1.167,-.173],[s*.122,1.151,-.177]],[.012,.015,.011,.0016],close?8:5)
        if(detail){
          detail.lay(start,8,27)
          for(let i=-2;i<=2;i++){
            const tip=1.149+.005*Math.sin(5*i+s)+.002*i*i
            detail.card(ends,[[s*.113,1.201,-.177,.003],
              [s*(.114+i*.005),1.189,-.185,.005],[s*(.115+i*.006),1.177,-.188+.001*i*i,.006],
              [s*(.118+i*.007),1.164,-.186+.001*i*i,.005],[s*(.124+i*.007),tip,-.181,.001]])
          }
        }
      }
    }else{
      // Gather the hair into the band, starting under the scalp so the
      // tie stays connected even in profile and with no hood or hat.
      const root=k.p.length,tie=covered?1.592:1.626
      k.surface(2,base,close?24:10,close?6:3,(a,t)=>{
        const ridge=Math.sin(a*8+1.8*t)
        const r=(.056-.029*t)*(1+.05*ridge)
        return [r*Math.cos(a),tie-.01+.01*t+r*Math.sin(a),.041+.077*t,.87+.23*ridge]
      },true)
      detail?.lay(root,24,93,'cap')
      if(close)k.fabric=3
      k.cord(2,0x713740,[[0,tie-.005,.097],[0,tie-.002,.103],[0,tie+.002,.129],[0,tie+.002,.133]],
        [.035,.037,.032,.03],close?16:10)
      k.fabric=0
      k.cord(2,0xce9968,[[0,tie,.118],[0,tie+.001,.124]],.035,14)
      for(let i=0;i<9;i++){
        const a=tau*i/9,x=Math.cos(a),z=Math.sin(a)
        lock([[.014*x,tie+z*.013,.13,.011],[.025*x,tie+.012+z*.021,.16,.019],
          [.033*x,tie-.034,.198+z*.027,.022],[.028*x,1.502,.195+z*.023+back*.34,.02],
          [.031*x-.006,1.417,.173+.019*z+back,.016],[.025*x+.008,1.321+.047*z,.196+z*.02+back,.002]],
          .83,1+.21*Math.sin(3.57*i),ends,2)
      }
    }
  }else if(long){
    // The side part separates into locks that follow the jaw then fall past the collar.
    for(const s of [-1,1]){
      sweep(q=>{
        const x=s*(.077+.021*q),tip=1.304+.012*s
        const lift=covered?0:Math.sin(q*1.48),fall=covered?0:1-Math.cos(q*1.48)
        const root=covered?1.647:1.661
        const partX=.008-.009*q+.0016*Math.sin(q*8)
        const curve=1-lift
        return [[partX,root+.071*lift,covered?-.082+.021*q:-.104+.115*fall,.0004],
          [partX+s*(.019+.003*q),root+.006+.067*lift-(.004-.0018*s)*curve,covered?-.091:-.109+.119*fall,.009],
          [partX+s*(.04+.003*q),root+.002+.064*lift-(.006+.0015*s)*curve,covered?-.093+.04*q:-.095+.102*fall,.012],
          [s*(.065+.012*q),1.64+.057*lift,covered?-.078+.07*q:-.087+.078*fall,.016],
          [s*(.078+.014*q),1.612+.041*q,covered?-.075+.09*q:-.084+.107*q,.014],
          [s*(.076+.019*q),1.59,-.08+.121*q,.011],
          [x+s*.01,1.516,-.078+.117*q,.012],
          [x+s*.014,1.451,hood?-.132+.046*q:-.105+.075*q,.012],
          [x+s*.011,1.382,hood?-.151+.037*q:-.125+.036*q,.011],
          [x+s*.016,tip+.052,(hood?-.159:-.139)+.025*q,.008],
          [x+s*.01,tip+.023*q+.014*Math.sin(23*q+s),(hood?-.154:-.132)+.018*q,.0005]]
      },ends,s)
      lock([[s*.063,1.647,covered?-.08:-.089,.003],[s*.078,1.6,-.087,.007],
        [s*.082,1.552,-.076,.006],[s*.085,1.528,-.07,.004],[s*.08,1.502,-.061,.0009]],.68,1.14,ends)
    }
    if(detail)for(const s of [-1,1]){
      // A few clumps curve away from the cheek, breaking the straight edge.
      wisps([[s*.044,1.664,-.103,.001],[s*.068,1.638,-.092,.004],
        [s*.073,1.607,-.088,.005],[s*.072,1.572,-.086,.005],
        [s*.078,1.533,-.078,.004],[s*.091,1.509+.012*s,-.064,.003]],7,ends)
      wisps([[s*.075,1.652,-.06,.002],[s*.092,1.611,-.082,.004],
        [s*.091,1.556,-.081,.005],[s*.091,1.511,-.073,.007],
        [s*.08,1.47,-.073,.005],[s*.085,1.449+.01*s,-.066,.006]],8,ends)
      wisps([[s*.074,1.692,-.05,.001],[s*.101,1.646,-.044,.004],
        [s*.107,1.579,-.048,.006],[s*.112,1.526,-.046,.007],
        [s*.117,1.481,-.043,.005],[s*.111,1.448+.01*s,-.048,.002]],6,ends)
      if(!covered)wisps([[.009,1.704,-.083,.001],[.009+s*.02,1.731,-.076,.005],
        [s*.044,1.727,-.068,.005],[s*.071,1.697,-.062,.006],[s*.089,1.67,-.057,.002]],6,ends)
    }
    if(detail){
      // Flow the front layers over the collar rather than through it.
      // Different lengths, widths and curl keep the face frame asymmetric.
      for(const s of [-1,1])for(let i=0;i<7;i++){
        const q=i/6,c=Math.sin(19*i+2*s),d=Math.cos(17*i-s)
        const tip=1.302+.047*q+.024*c+.009*s
        const x=.078+.03*q
        detail.card(ends,smooth([
          [s*(.054+.011*q),1.662+.015*q,-.081+.023*q,.002],
          [s*(.069+.019*q),1.631+.017*q,-.094+.043*q,.006],
          [s*(x-.006),1.59,-.091+.07*q,.008],
          [s*(x+.006*d),1.541,-.083+.069*q,.008],
          [s*(x+.008),1.492,(hood?-.123+.048*q:-.101+.066*q)+.007*c,.008],
          [s*(x+.009*d),1.443,(hood?-.143+.042*q:-.12+.044*q)+.004*c,.008],
          [s*(x+.005),1.409,hood?-.158+.043*q:-.131+.037*q,.011],
          [s*(x+.014+.007*c),(1.409+tip)*.5,(hood?-.161:-.139)+.021*q,.007],
          [s*(x+.01+.011*d),tip,(hood?-.162:-.137)+.015*q,.001]
        ],3))
      }
    }
    const tip=1.279
    const rear=(q:number):Tuft[]=>{
      const a=2.66*(q-.5),x=Math.sin(a),z=Math.cos(a),padded=hood
      const crown:Tuft[]=covered?[[x*.072,1.662,.078*z,.005]]:[
        [x*.008,1.736,.006*z,.004],[x*.054,1.72,.062*z,.01],[x*.094,1.689,.1*z,.016]]
      const wave=.007*Math.sin(10*q+.8),curl=.005*Math.cos(17*q)
      return [...crown,
        [x*.096+.35*wave,1.643,.11*z+.5*curl,.016],
        [x*.096+wave,1.554,.115*z+.7*curl,.015],
        [x*.102-wave,tip+(1.55-tip)*.59,(padded?.117+.076*z:.132*z)-curl,.016],
        [x*.104+curl,tip+.035,(padded?.241+.026*z:.14*z)+wave,.016],
        [x*.092+.004+wave,tip+.02*x*x+.018*Math.cos(q*49),(padded?.244+.025*z:.14*z)+curl,.0004]]
    }
    sweep(rear,ends,0,8)
    if(detail)for(let i=0;i<15;i++){
      // Split the bottom of the fall into different lengths as it rolls
      // over the hood, with the same bones as the underlying locks.
      const q=(i+.46)/15,phase=2.31*i
      const path=rear(q).slice(-4).map(([x,y,z,r],j):Tuft=>[
        x+.011*Math.sin(j*2+phase),y-(j===3?.027+.023*Math.cos(phase):0),
        z+[-.009,.013,.022,.003][j]+.004*Math.sin(j+phase),j===3?.0003:r*.53])
      detail.card(ends,smooth(path,3))
    }
  }
  if(!covered&&(long||crop))frontLayers(hair,(guide,fine=false)=>{
    if(fine&&!detail)return
    const path:Tuft[]=guide.map(([x,y,z,r],i)=>{
      // Seat the roots under the crown. The raised outer layer can lift
      // clear of the scalp before it turns down over the temples.
      const limit=132-42*(x/90)**2-34*((z+13)/102)**2
      const rise=Math.min(0,limit-y)*.84-(i===0?12:0)
      const tuck=clamp((y-28)/56)*clamp((-z-53)/58)*7-(long&&hood?24*clamp((-y-96)/52):0)
      return [x*.001,1.6+(y+rise)*.001,(z+tuck)*.001,r*.001]
    })
    const bind=long?ends:2
    if(detail){
      detail.bundle(bind,smooth(path,3),fine)
    }else{
      // Keep the same silhouette while walking with just the centre strip.
      k.patch(bind,long?1:2,path.length-1,(u,t)=>{
        const j=Math.round(t*(path.length-1)),[x,y,z,w]=path[j]
        const a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)]
        axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
        normal.set(x*.68,.86*Math.max(0,y-1.633),z+.013)
        lateral.crossVectors(axis,normal).normalize()
        normal.crossVectors(lateral,axis)
        const q=2*u-1,r=q*w,d=.5*w*(long?.5:1-q*q)
        return [x+lateral.x*r+normal.x*d,y+lateral.y*r+normal.y*d,
          z+lateral.z*r+normal.z*d,base,.91-.26*q*q+.1*t]
      },true)
    }
  })
  if(festive)headpiece(k,festive,hair,close)
}

function beanie(k:Pattern,close:boolean){
  if(close)k.fabric=3
  // The crown nests inside a turned-up, ribbed cuff. Shade the knit into
  // the cuff instead of intersecting a row of straight cylinders with it.
  const bands=[[1.63,0,0,.105,.12],[1.666,0,0,.112,.125],
    [1.693,0,0,.108,.122],[1.717,.001,.003,.097,.11],
    [1.739,.003,.007,.081,.091],[1.756,.004,.012,.056,.069],
    [1.765,.004,.015,.021,.029]]
  const rise=(f:number)=>.036*Math.max(0,f)**2-.009
  k.surface(2,0x343849,close?80:16,bands.length,(a,t)=>{
    const [y,x,z,w,d]=bands[Math.round(t*(bands.length-1))]
    const rib=Math.cos(20*a+2*t)*Math.sin(t*Math.PI)
    return [x+Math.sin(a)*(w+.0017*rib),y+rise(-Math.cos(a))*(1-t),z+Math.cos(a)*(d+.0017*rib),1+.18*rib]
  },true)
  const cuff=[
    [1.628,.107,.123,.72],[1.632,.115,.13,.93],[1.639,.118,.134,1],
    [1.665,.119,.134,1],[1.674,.116,.132,.97],[1.678,.111,.127,.86]
  ]
  k.surface(2,0x464956,close?96:24,cuff.length,(a,v)=>{
    const [y,w,d,l]=cuff[Math.round(v*(cuff.length-1))]
    const rib=Math.cos(a*(close?24:8))*Math.sin(v*Math.PI)
    return [Math.sin(a)*(w+.0018*rib),y+rise(-Math.cos(a)),Math.cos(a)*(d+.0018*rib),l*(1+.32*rib)]
  })
  k.fabric=0
  // Sew the label around the curve so its corners sit against the knit.
  const tag=(x:number,y:number,d=.137):Point=>{
    const f=Math.sqrt(1-(x/.12)**2)
    return [x,y+rise(f),-d*f]
  }
  for(let j=0;j<3;j++){
    const x=-.065+.009*j
    k.panel(2,0xc38b57,[tag(x,1.639),tag(x+.009,1.639),tag(x+.009,1.664),tag(x,1.664)])
  }
  k.panel(2,0x814a37,[tag(-.061,1.646,.139),tag(-.043,1.646,.139),tag(-.052,1.658,.139)])
}

// Rotate each ring with the folded crown so the tail drapes over the
// right ear. The same pleats run from under the cuff to the pom-pom.
function santaHat(k:Pattern,close:boolean){
  const rings=[
    [1.651,0,-.004,.109,.126,0,.57],[1.683,0,-.003,.112,.128,0,.73],
    [1.702,.001,0,.115,.125,.03,.98],[1.726,.005,.001,.107,.116,.105,1],
    [1.751,.013,.001,.094,.101,.23,1],[1.769,.029,.001,.077,.083,.425,1],
    [1.781,.049,0,.059,.064,.67,1],[1.787,.073,-.004,.045,.052,1.1,.95],
    [1.785,.096,-.01,.035,.039,1.53,.85],[1.773,.112,-.016,.027,.03,2.2,.81],
    [1.754,.123,-.023,.019,.022,2.65,.78],[1.733,.128,-.03,.012,.014,2.91,.76]
  ]
  if(close)k.fabric=3
  k.surface(2,0xbc1934,close?40:14,rings.length,(a,t)=>{
    const [y,x,z,w,d,tilt,l]=rings[Math.round(t*(rings.length-1))]
    const ridge=.018*Math.cos(4*a+4.3*t)+.021*Math.sin(7*a-3*t)
    const pleat=.097*bell(Math.sin(3*a+1.36*t)/.31)*Math.sin(t*Math.PI)
    const width=w*Math.sin(a)*(1+ridge-pleat)
    return [x+width*Math.cos(tilt),y-width*Math.sin(tilt)+.003*Math.sin(a*3-3*t),
      z+d*Math.cos(a)*(1+ridge-pleat),l*(1+4*ridge-4*pleat)]
  },true)
  const white=0xfbf0e2
  const cuff=[
    [1.635,.106,.121,.59],[1.638,.116,.131,.75],[1.646,.123,.138,.92],
    [1.658,.125,.14,1],[1.671,.123,.138,.97],[1.679,.117,.132,.91],[1.681,.106,.121,.8]
  ]
  const tilt=(a:number)=>.003*Math.cos(2*a+1.2)+.004*Math.sin(a)
  if(close)k.fabric=2
  k.surface(2,white,close?58:18,cuff.length,(a,t)=>{
    const [y,w,d,l]=cuff[Math.round(t*(cuff.length-1))]
    const fleck=Math.sin(73*a+13*t)*Math.sin(19*a-31*t)
    const r=.0017*fleck+.0011*Math.sin(13*a+8*t)
    return [Math.sin(a)*(w+r),y+tilt(a)+.0013*Math.sin(17*a+3*t),-.005+Math.cos(a)*(d+r),l*(1+.17*fleck)]
  },true)
  const pom:Point=[.131,1.723,-.031]
  k.surface(2,white,close?20:10,close?12:6,(a,t)=>{
    const latitude=(t-.5)*Math.PI
    const fleck=.053*Math.sin(5*a+7*t)+.048*Math.cos(13*a-33*t)
    const r=.027*(1+fleck),width=r*Math.max(.04,Math.cos(latitude))
    return [pom[0]+width*Math.sin(a),pom[1]+r*Math.sin(latitude),pom[2]+width*Math.cos(a),.92+1.9*fleck]
  },true)
  // Short tufts break up the outline of the white fleece. Distribute
  // these deterministically so swapping dye never shifts the fibres.
  if(close)for(let i=0;i<191;i++){
    const ball=i>=100,a=i*2.399963,b=ball?Math.asin((i-145)/45.5):1.76*Math.sin(i*1.66)
    const sa=Math.sin(a),ca=Math.cos(a),cb=Math.cos(b),sb=Math.sin(b)
    const w=.00135+.00064*Math.sin(i*1.91)
    const [x,y,z]=ball?pom:[sa*.106,1.658+tilt(a),ca*.121-.005]
    const base=(ball?.027:.019)-.0018,tip=base+(ball?.0045:.0041)+.0014*Math.cos(i*3.52)
    const tuft=(r:number,u:number,v:number,l:number)=>k.v(2,white,
      x+sa*(r*cb-v*sb)+ca*u,y+r*sb+v*cb,z+ca*(r*cb-v*sb)-sa*u,l)
    k.ix.push(tuft(base,-w,0,.95),tuft(base,w,0,.95),tuft(tip,.0015*Math.cos(i),.0072+.0022*Math.sin(i),1.13))
  }
  k.fabric=0
}

function headpiece(k:Pattern,kind:number,hair:Hair,close:boolean){
  const red=0xd02f3b,gold=0xf6ba4c
  if(kind===1)return santaHat(k,close)
  const cap=hair==='beanie',buzz=hair==='buzz',curls=hair==='curls'
  const lift=cap?.022:buzz?-.024:curls?.002:-.01
  const radius=cap?.118:curls?.115:hair==='bob'||hair==='long'?.108:buzz?.096:.101
  const band:Point[]=[[-radius*.97,1.613,-.03]]
  for(let j=0;j<=12;j++){
    const a=Math.PI*j/12
    band.push([-radius*Math.cos(a),1.66+(.09+lift)*Math.sin(a),-.03])
  }
  band.push([radius*.97,1.613,-.03])
  k.cord(2,kind===2?red:gold,band,.009,close?6:5)
  for(const s of [-1,1]){
    if(kind===2){
      const antler=0xbf8346
      k.cord(2,antler,[[s*.064,1.708+lift,-.03],[s*.104,1.778+lift,-.033],
        [s*.109,1.826+lift,-.021],[s*.131,1.872+lift,-.028]],[.015,.014,.011,.005],close?7:5)
      k.cord(2,antler,[[s*.106,1.782+lift,-.032],[s*.151,1.801+lift,-.03],[s*.166,1.835+lift,-.04]],[.011,.009,.004],close?7:5)
      k.cord(2,antler,[[s*.109,1.824+lift,-.022],[s*.083,1.846+lift,-.024],[s*.079,1.869+lift,-.032]],[.01,.007,.003],7)
      k.oval(2,red,s*.092,1.737+lift,-.054,.017,.017,.017,6,4)
    }else{
      k.cord(2,gold,[[s*.055,1.721+lift,-.03],[s*.099,1.808+lift,-.042]],.003)
      // Five diamond facets meet at a highlight on each gold star.
      const centre:Point=[s*.1,1.812+lift,-.042]
      const outline:Point[]=[]
      for(let j=0;j<10;j++){
        const t=tau*j/10,r=j%2?.017:.035
        outline.push([centre[0]+Math.sin(t)*r,centre[1]+Math.cos(t)*r,centre[2]])
      }
      for(let j=0;j<10;j++)for(const back of [true,false]){
        const apex:Point=[centre[0],centre[1],centre[2]+(back?.009:-.009)]
        k.panel(2,j%2?0xffdf79:gold,[apex,outline[j],outline[(j+1)%10]],back)
      }
    }
  }
}
