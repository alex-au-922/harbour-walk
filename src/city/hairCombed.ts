import {Color,Vector3} from 'three'
import {hairWaves,waveCrown} from './hairWaves.ts'
import type {Hair} from '../avatar.ts'
import type {Pattern} from './personShape.ts'
import type {fibres} from './hairFibres.ts'

type Guide=[number,number,number,number]
type Swing=(x:number,y:number)=>[number,number,number]
const tau=2*Math.PI
const mix=(x:number,y:number,t:number)=>x+(y-x)*t
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x))

// Heights of the hairline at ten-degree intervals from nape to forehead,
// in millimetres above the eyes. Both arc over the top of the ear.
const pulled=[-59,-58,-57,-57,-56,-51,-37,-22,-2,10,4,-10,8,17,33,52,61,65,64]
const brushed=[-59,-58,-57,-57,-56,-51,-34,-18,-2,10,4,-9,8,16,36,59,67,62,61]
function sample(row:number[],a:number){
  const x=Math.acos(Math.cos(a))*18/Math.PI,i=Math.min(17,Math.floor(x))
  return mix(row[i],row[i+1],x-i)
}

// Measured radial sections around the six face shapes. Fitting the edge
// to the skin lets individual roots emerge cleanly around the forehead.
const temple=[90,89,89,88,86,82,78,77,76,76,76,78,81,87,94,100,102,101,100]
const brow=[84,84,84,82,80,78,74,72,71,71,72,74,76,80,84,87,90,91,90]
const lower=[69,68,67,67,67,67,68,68,67,68,71,74,77,80,83,85,88,90,91]
function radius(a:number,y:number,top:number){
  if(y<14)return mix(sample(lower,a),sample(temple,a),clamp((y+36)/50)**.65)+Math.min(0,y+36)*.42
  const v=clamp((y-14)/46)
  const belt=sample(brow,a)
  if(y<60)return mix(sample(temple,a),belt,v*v)
  const h=top-18
  return belt*Math.sqrt(Math.max(.0001,(h*h-(y-18)**2)/(h*h-42*42)))
}

// Unwrap the forehead, including the curved temples, into a small radial
// height field. Each sample intersects a triangle on this specific head.
// Only portraits need this table. Bare hair meshes have no face to fit.
function forehead(k:Pattern){
  const {p,ix,faceData}=k
  const cols=65,rows=25,scale=(cols-1)/Math.PI
  const depth=new Float32Array(rows*cols)
  const angle=new Float32Array(faceData.length/3)
  for(let i=0;i<faceData.length;i+=3){
    if(faceData[i]===1&&p[i+2]<-.001)angle[i/3]=32+scale*Math.atan2(p[i],-.013-p[i+2])
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3
    if(faceData[a]!==1||faceData[b]!==1||faceData[c]!==1)continue
    const u=angle[ix[i]],v=angle[ix[i+1]],w=angle[ix[i+2]]
    if(!u||!v||!w)continue
    const top=Math.min(rows-1,Math.floor((Math.max(p[a+1],p[b+1],p[c+1])-1.588)*250))
    const bottom=Math.max(0,Math.ceil((Math.min(p[a+1],p[b+1],p[c+1])-1.588)*250))
    if(bottom>top)continue
    const hi=Math.min(cols-1,Math.floor(Math.max(u,v,w)))
    for(let col=Math.max(0,Math.ceil(Math.min(u,v,w)));col<=hi;col++){
      const theta=(col-32)/scale,dx=Math.sin(theta),dz=-Math.cos(theta)
      const x=p[a],z=p[a+2]+.013,offset=dx*z-dz*x
      const bu=dx*(p[b+2]-p[a+2])-dz*(p[b]-x),bv=p[b+1]-p[a+1]
      const cu=dx*(p[c+2]-p[a+2])-dz*(p[c]-x),cv=p[c+1]-p[a+1]
      const area=bu*cv-bv*cu
      if(Math.abs(area)<1e-12)continue
      for(let row=bottom;row<=top;row++){
        const y=1.588+row*.004-p[a+1]
        const f=(-offset*cv-y*cu)/area,g=(y*bu+offset*bv)/area
        if(f<-.0001||g<-.0001||f+g>1.0001)continue
        const r=dx*(x+f*(p[b]-x)+g*(p[c]-x))+dz*(z+f*(p[b+2]-p[a+2])+g*(p[c+2]-p[a+2]))
        const j=row*cols+col
        depth[j]=Math.max(depth[j],1000*r)
      }
    }
  }
  return (a:number,height:number,fallback:number)=>{
    const x=32+scale*Math.atan2(Math.sin(a),-Math.cos(a)),y=(height+12)*.25
    const i=Math.floor(x),j=Math.floor(y)
    if(i<0||i>=cols-1||j<0||j>=rows-1)return fallback
    const offset=i+j*cols
    const r=mix(mix(depth[offset],depth[offset+1],x-i),
      mix(depth[offset+cols],depth[offset+cols+1],x-i),y-j)
    return Math.abs(r-fallback)<12?r:fallback
  }
}

export function combed(k:Pattern,hair:Hair,covered:boolean,close:boolean,
    base:number,dark:number,back:number,swing:Swing,detail:ReturnType<typeof fibres>|undefined,
    curve:(path:Guide[],steps:number)=>Guide[],skin:number){
  const waves=hair!=='tied'
  const tied=['tied','airytie','bun','bob','beanie','lob','halfup','hime'].includes(hair)
  const parted=['softpart','airytie'].includes(hair)
  const n=close?(waves?64:80):24,rise=close?(waves?7:9):4,arch=covered?0:close?(waves?7:9):5
  const root=k.p.length
  const taper=hair==='undercut'||hair==='quiff'
  const seam=(a:number)=>{
    const edge=.91*Math.sin(7*a)+.97*Math.sin(13*a+.73)+.62*Math.cos(26*a)
      +clamp(Math.cos(a))*(1.34*Math.sin(11*a)+.92*Math.sin(6*a))
    // The helix sits above the canal. Part the hair over that arc
    // so that its rounded top stays visible when the head turns.
    const tip=(Math.cos(a)+.12)/.145
    const across=Math.sin(a)
    const part=waves?(tied?.03:-.17):tied?.092:.326
    const line=(tied?3.2:4.6)*Math.exp(-(((across-part)/.138)**2))
      +2.76*Math.sin(8*a+.83)+(tied?1.07:2.7)*across
    // The loose part opens above one brow. A soft peak and two
    // scallops keep the exposed roots from ending in a straight line.
    if(!tied&&waves&&!covered&&Math.cos(a)<-.86){
      if(taper)return 64+1.25*Math.sin(across*9)+.26*edge
      const offset=across+.11
      return 65-4.1*Math.exp(-((offset/.108)**2))+1.3*Math.sin(29*offset)+.42*edge
    }
    const limit=hair==='bun'?65-6*Math.exp(-((across/.21)**2)):63
    return Math.min(covered?44:waves?limit:69,sample(tied?pulled:brushed,a)+edge+4.73*Math.exp(-tip*tip)
      +smooth((-Math.cos(a)-.44)/.3)*line)
  }
  const fit=detail&&k.faceData.length?forehead(k):undefined
  // Lift the scalp with the crest so a part never opens onto empty space.
  const crest=taper?(hair==='quiff'?6:-7):hair==='fringe'?2:hair==='curtain'?8:hair==='swept'?9:['wavepart','softpart'].includes(hair)?4:0
  const crown=waves&&!covered?waveCrown(tied,crest,taper||hair==='swept'):undefined
  const top=crown?.top??(tied?124:134)
  const roof=(height:number)=>smooth((height-60)/(top-60))
  function cap(a:number,height:number){
    const front=clamp(-Math.cos(a))
    const gap=height-seam(a),full=smooth(gap/39)
    const skin=1.83*front*(1-smooth((height-57)/10))*(1-smooth(gap/18))
    const thickness=(close?2.35-skin:3.9)+full*((tied?6:9.1)-front*(tied?2:1.2)+.89*Math.sin(19*a+Math.cos(7*a)))
    // Lift the short side sweeps away from the head above the ear.
    // Keep the extra volume clear of the roots, helix and winter hat.
    const lift=(tied?4.9:3.7)+(tied?3.1:4.6)*smooth((height-33)/34)+1.25*Math.sin(a*3+.064*height)
    const side=covered?0:lift*Math.sin(a)**4*smooth((height+11)/35)
      *(1-smooth((height-52)/62))*smooth(gap/19)*(1-smooth((front-.22)/.45))
    let outer=radius(a,height,top)*(1+thickness/80)+side
    if(crown){
      const fullness=smooth(gap/(front>.67?25:32))*smooth((height+32)/74)
      outer=mix(outer,crown.radius(a,height),fullness)
      // Back the raised sweep with a little volume at the roots. Ease
      // it into the temples and the top before the scalp closes.
      const sweep=smooth((front-.72)/.25)*smooth((gap-6)/24)*(1-smooth((height-top+34)/28))
      // The two continuous sweeps already back the part down to the brow.
      if(!parted)outer+=sweep*(tied?2.6:7.5)
      else if(!tied){
        // Roll the cap up behind the loose crown. Avoid a gap from
        // behind where the front-facing layer turns away from view.
        outer+=4.5*smooth((height-48)/38)*(1-smooth((height-116)/24))*(1-smooth((front-.31)/.44))
      }
    }
    if(!fit||front<.22)return outer
    if(gap>17||gap< -10)return outer
    const blend=smooth((front-.22)/.24)*(1-smooth((gap-3)/14))
    const skinR=fit(a,height,outer-1.4)
    return mix(outer,skinR-.4+.07*smooth((.95-front)/.32)+.218*Math.max(-1,gap),blend)
  }
  // In the silhouette the direction is almost vertical over the brows,
  // oblique further out and nearly horizontal across the top of the ears.
  const rows=2+rise+arch
  k.surface(2,base,n,rows,(a,t)=>{
    const j=Math.round(t*(rows-1)),under=j===0
    const v=clamp((j-1)/rise),theta=arch?clamp((j-rise-1)/arch)*Math.PI*.5:0
    const s=Math.sin(a),front=clamp(-Math.cos(a))
    const waist=covered?64:76+4*Math.cos(2*a)+2.4*Math.sin(3*a)
    const height=mix(seam(a),waist,v*(.36+.64*v))+(top-waist)*Math.sin(theta)+(under?-2.5:0)
    const amount=clamp((height-seam(a))/(top-seam(a)))
    const angle=crown?a-.16*s*amount:a-(tied?1.34:.87)*s*amount+(tied?.081:.28)*front*amount
    const comb=Math.sin(a*19+.52*Math.cos(a*5)+t*.85)
    const tuck=(1-smooth((height-57)/10))*smooth((front-.1)/.32)*(1-smooth((height-seam(a))/12))
    // Keep the lower return inside the neck, including in profile.
    const nape=close?smooth((Math.cos(angle)-.13)/.24)*(1-smooth((Math.cos(angle)-.34)/.28))
      *(1-smooth((height-seam(a))/13)):0
    // The short back rounds into the narrower top of the neck.
    const neck=close&&(!tied||hair==='bun')?smooth((Math.cos(angle)-.37)/.51)*Math.max(0,-height-49)*.82:0
    const r=cap(angle,height)-(under?8:2.86*tuck*(fit?1-smooth((front-.22)/.24):1))-(tied?.74:2.68)*nape-neck
    const gather=tied&&hair!=='bun'?smooth((Math.cos(angle)-.3)/.39)*(1-smooth((height+57)/30)):0
    const tuckNape=tied&&hair!=='bun'?(1-smooth((height-seam(a))/18))*smooth((Math.cos(angle)-.24)/.19)*(1-smooth((Math.cos(angle)-.55)/.14)):0
    const x=r*Math.sin(angle)*(1-.047*gather-.083*tuckNape)+(crown?0:(tied?1:-6)*roof(height))
    const z=-13+r*Math.cos(angle)+(crown?0:5*roof(height))+3.15*gather+4.5*tuckNape
    return [x*.001,1.6+height*.001,z*.001,under?.54:.76+.09*comb+.11*Math.sin(a*11-.46*t)+.13*v]
  })
  if(taper){
    // The cropped nape and temples let a little of the wearer's skin
    // show through. The longer hair above the fade remains fully dyed.
    const tint=new Color(skin)
    for(let at=root;at<k.p.length;at+=3){
      const x=k.p[at],y=k.p[at+1],z=k.p[at+2]+.013
      const a=Math.atan2(x,z),gap=1000*(y-1.6)-seam(a)
      const side=smooth((Math.cos(a)+.83)/.69),under=hair==='undercut'
      const fade=side*(under?.24:.093)*(1-smooth(gap/(under?51:30)))
      k.rgb[at]=mix(k.rgb[at],tint.r,fade)
      k.rgb[at+1]=mix(k.rgb[at+1],tint.g,fade)
      k.rgb[at+2]=mix(k.rgb[at+2],tint.b,fade)
    }
  }
  if(detail){
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const at=root+(j*n+i)*3
      const gap=1000*(k.p[at+1]-k.p[root+3*(n+i)+1])
      const nape=smooth((Math.cos(i*tau/n)-.27)/.47)
      const front=smooth((-Math.cos(i*tau/n)-.21)/.26)
      const fall=(.36+.089*Math.cos(i*2.1)+.064*Math.cos(i*.69))*(1-nape*(tied?.25:.55))
      const frontFall=(!tied&&waves?.39:tied?.457:.538)+.135*Math.sin(2.78*i)+.094*Math.cos(i*6.91)
      const coverage=j===0?5:Math.max(0,Math.round(4+.92*front-gap*mix(fall,frontFall,front)))
      const edge=tied?Math.round(coverage*(1-.89*smooth((Math.cos(i*tau/n)-.33)/.39))):coverage
      const h=(k.p[at+1]*1000-1556)/(top+44),q=Math.sqrt(Math.max(.001,1-h*h))
      const y=-44+h*(top+44)
      const x=k.p[at]*1000-(crown?0:(tied?1:-6)*roof(y))
      const z=k.p[at+2]*1000+13-(crown?0:5*roof(y))
      const a=Math.atan2(x,z),c=Math.cos(a),s=Math.sin(a)
      const length=clamp(.5+c*q*.54)
      const side=smooth((.9-Math.abs(c))/.75)
      const vertical=32+Math.log1p(Math.exp((y+4)/11))*11
      const rear=tied?Math.atan2(x,y+74)*135:x*1.72+4.8*Math.sin(2.4*h+3.83*a)
      const scalp=mix(Math.atan2(x,vertical+.19*z)*154,rear,smooth((c-.31)/.62))
      // A shallow part on the low tie spreads out from slightly left of
      // centre. On the short cut, the crest lifts across the forehead.
      const fringe=smooth((-c-.18)/.72)*smooth((top-y)/38)
      const part=Math.atan2(x-8,Math.max(13,y-21))
      const arc=Math.atan2(s,-c)
      const fan=tied?Math.tanh((arc-.08)*3.9)*(.31+.8*Math.abs(s)):mix(-.74+.27*s,s*1.56,smooth((Math.abs(s)-.33)/.46))
      const sprout=112*arc-1.1*(y-53)*fan
      const u=mix(mix(scalp,tied?98*part:scalp+1.02*(y-45),fringe),sprout,front*(1-smooth((gap-6)/33)))
      const sweep=fringe*(tied?Math.sin(part)*1.56:-.97)
      detail.meridian(at,420+1.58*u+2.16*Math.sin(a*5+.91*h),length,sweep-(tied?.13+.79*nape:.13)*s,mix(-c*q,.17,side),h+.083+s*sweep,edge)
    }
  }

  // Sparse, inclined follicles cross the edge at slightly different
  // heights. A buried tip, short arch and returning end give the fine
  // hairs a continuous taper in both profile and front views.
  if(detail){
    const share=(i:number)=>.5+.5*Math.sin(57.262*i+8.02*Math.cos(i*.27))
    const roots=taper?120:waves?(hair==='bun'?55:42):167
    const extra=hair==='wavepart'&&!covered?24:0
    for(let i=0;i<roots+extra;i++){
      const u=(i+share(i))/roots-.5
      const a=Math.PI+(i>=roots?.12+(i-roots-extra*.5+share(i))*.012:2.55*u*(1+.26*(1-4*u*u)))
      const s=Math.sin(a),phase=i*4.1,side=Math.abs(s)
      const height=seam(a)-2.1+4.42*share(i+11)+1.74*Math.sin(a*19)-6.6*side**2
      const span=8.9+7.4*share(i+32)+3*side
      const direction=tied?Math.tanh((s-.084)*4.9)*(.29+.78*side):mix(-.68+.28*s,s*1.4,smooth((side-.32)/.47))
      const drift=.011*span*(direction+.32*Math.sin(phase))
      const width=(.143+.108*share(i+9))*(1+.33*side)
      const path:Guide[]=[]
      for(let j=0;j<5;j++){
        const v=j*.25,b=Math.sin(v*Math.PI)
        const angle=a-drift*v+.021*b*Math.sin(phase)
        const y=height+span*(v-.14)+.88*b*Math.cos(phase)
        const edge=cap(angle,y)
        const skin=fit?.(angle,y,edge-1.6)??edge-1.6
        const r=mix(skin-.68,edge+.22,smooth(v/.67))+.49*b-.72*v**7
        const x=r*Math.sin(angle),z=-13+r*Math.cos(angle)
        path.push([x*.001,1.6+y*.001,z*.001,(.007+b)*width*.001])
      }
      detail.card(2,path,1,'root')
    }
  }

  const along=new Vector3(),across=new Vector3(),out=new Vector3()
  // Hair paths are expressed relative to the eyes, in millimetres.
  function lock(points:Guide[],fine=false){
    if(fine&&!detail)return
    const path=points.map(([x,y,z,w]):Guide=>[x*.001,1.6+y*.001,z*.001,w*.001])
    if(detail){
      const first=k.p.length
      detail.bundle(2,curve(path,2),fine,true)
      for(let i=first;i<k.p.length;i+=3){
        k.hairFlow[i]+=14000
        const edge=Math.floor(k.hairFlow[i+2]/2097152)
        const h=k.p[i+1]*1000-1600,up=roof(h)
        if(h>88){
          // Keep the loose outer fibres within a few millimetres of
          // the round crown. A wide bundle can lift away at a bend.
          const x=1000*k.p[i]-(tied?1:-6)*up,z=1000*k.p[i+2]+13-5*up
          const a=Math.atan2(x,z),horizon=top-18
          const belt=cap(a,98)/Math.sqrt(1-(80/horizon)**2)
          const span=Math.hypot(Math.hypot(x,z)/belt,(h-18)/horizon)
          if(span>1){
            const limit=(tied?.031:.049)*(edge<2?1:.65)
            const pull=(span-1-limit*Math.tanh((span-1)/limit))/span*smooth((h-88)/20)
            k.p[i]-=x*pull*.001
            k.p[i+1]-=(h-18)*pull*.001
            k.p[i+2]-=z*pull*.001
          }
          continue
        }
        if(k.p[i+2]>-.024)continue
        // Follow the scalp across the full width of the swept locks.
        // Tuck the coarse edges in first so only fine filaments emerge
        // near the skin, even when the temple falls away steeply.
        const x=1000*k.p[i]-(tied?1:-6)*up,z=1000*k.p[i+2]+13-5*up
        const a=Math.atan2(x,z),gap=h-seam(a)
        const fall=1-smooth((gap-3)/(edge<2?13:16))
        const raised=Math.hypot(x,z)-cap(a,h)
        const sink=fall*Math.max(0,raised+(edge<2?.55:1.85))
        const pull=sink+Math.max(0,raised-(edge<2?5.6:3.71))*.81*(1-fall)
        k.p[i]-=.001*pull*Math.sin(a)
        k.p[i+2]-=.001*pull*Math.cos(a)
        if(edge>=2)k.hairFlow[i+2]+=Math.min(Math.round(3.5*fall),7-edge)*2097152
      }
      return
    }
    k.patch(2,2,path.length-1,(u,t)=>{
      const j=Math.round(t*(path.length-1)),[x,y,z,w]=path[j]
      const p=path[Math.max(0,j-1)],q=path[Math.min(path.length-1,j+1)]
      along.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
      out.set(x,Math.max(0,y-1.625),z+.013)
      across.crossVectors(along,out).normalize()
      out.crossVectors(across,along)
      const l=2*u-1,d=.36*w*(1-l*l)
      return [x+across.x*l*w+out.x*d,y+across.y*l*w+out.y*d,z+across.z*l*w+out.z*d,
        base,.96-.21*l*l]
    },true)
  }

  if(waves){
    hairWaves(k,hair,tied,covered,base,detail,curve,cap,seam,swing,parted,back)
  }else if(!covered){
    // Project a family of long curved arcs onto the same surface used by
    // the roots. The arc is nearly a meridian at the brow and a flatter
    // diagonal above the ears. The low tie gathers layers at the nape.
    for(let i=-11;i<=11;i++){
      if(!close&&(i%3!==0&&i%3!==-2&&i%3!==2))continue
      const f=i/12,side=f*f,phase=i*3.71,wave=Math.sin(phase)
      const a0=Math.PI+f*1.254+.027*wave
      const y0=seam(a0)+.62*wave
      const initial=clamp((y0+24)/(top+24))
      const h0=(y0-18)/(top-18),m=Math.sqrt(1-h0*h0)
      const lateral=Math.sin(a0)*m
      const start=Math.atan2(h0,-Math.cos(a0)*m)
      const end=Math.PI+(tied?.51:.09+.27*side+.12*wave)
      const w=8.1+1.62*Math.cos(i*2.36)+1.9*initial
      const guide:Guide[]=[],fine:Guide[]=[]
      const count=close&&Math.abs(i)<11?8:6
      for(let j=0;j<=count;j++){
        const t=j/count
        const u=fit?t*(.24+1.88*t-1.12*t*t):t
        const bend=Math.sin(u*Math.PI),theta=mix(start,end,u)
        const p=mix(lateral,lateral*(tied?.31:.7),u*(.73+.27*u))
        const spread=tied?Math.tanh((lateral-.082)*4.6)*.59*Math.exp(-u*1.55):-.485*Math.exp(-u*.63)
        const skew=bend**.82*((tied?.029:.059)*Math.sin(phase+u*5)+spread*(1-side))
        const x=clamp((p+skew)*.5+.5)*2-1
        const q=Math.sqrt(1-x*x)
        const a=Math.atan2(x,-Math.cos(theta)*q)
        const y=18+Math.sin(theta)*q*(top-18)
        const r=cap(a,y)
        const crest=(tied?1.75+1.36*wave:4.1+3.17*wave)*bend-1.85-3*u**5+1.08*Math.sin(u*6+phase)
          +(tied?1.26:3.56)*Math.exp(-(((u-.27-.11*wave)/.16)**2))*(1-side)
        const rootLift=-1.79+(2.28+.33*wave)*smooth((y-seam(a)-1)/(13+2.7*wave))+.14*Math.cos(phase)
        const d=fit?mix(rootLift,crest,smooth(u/.3)):crest
        const up=roof(y)
        const v=clamp((y-37)/(top-37))
        const dx=Math.sin(a)*(1-v),dz=Math.cos(a)*(1-v)
        const cx=r*Math.sin(a)+(tied?1:-6)*up
        const cz=-13+r*Math.cos(a)+5*up
        const width=.17+w*Math.pow(bend,.68)*(fit?1+.23*(1-smooth(u/.19)):1)
        guide.push([cx+d*dx,y+d*v,cz+d*dz,width])
        const drift=Math.sin(7*u+phase)*bend*(1-.4*smooth((y-89)/35))
        const offset=d+1.72*drift+.87*(fit?smooth(u/.121):1)
        fine.push([cx+offset*dx+2*drift*Math.cos(a),y+offset*v+1.8*drift,cz+offset*dz-2*drift*Math.sin(a),width*.44])
      }
      lock(guide)
      if(tied?i%3===0&&Math.abs(i)<9:i%2===0||Math.abs(i)<9)lock(fine,true)
    }
  }
  if(detail&&!covered&&(!waves||hair==='swept')){
    // An angle around the brow, height and radial lift let the loose
    // ends touch this head even on a wider brow. Each group has its
    // own curvature, and the narrow outer hairs fall a little further.
    const bangs:Guide[][]=tied?[
      [[23,95,-7,1],[18,83,1,4],[18,72,2.5,3],[22,64,1.75,1.3],[30,57,1,.12]],
      [[-16,93,-6,1],[-9,78,1,5],[-12,69,1,2.8],[-20,63,1.7,1.3],[-31,56,1,.15]],
      [[-44,84,-6,1],[-39,63,1,4],[-50,39,3,2.2],[-57,16,2.9,1.4],[-60,-33,3,.15]],
      [[46,73,-6,1],[49,49,1,3],[57,24,3,2],[63,2,3.3,1.3],[58,-32,3.25,.08]]
    ]:[
      [[-29,106,-8,1],[-13,89,2,7],[1,76,4,7],[9,66,4,4],[12,60,2,1.4],[9,55,1,.1]],
      [[-34,98,-7,1],[-23,84,3,7],[-10,76,3,6],[-5,69,2,3],[-8,64,1,.13]],
      [[-4,97,-9,1],[9,81,2,7],[18,71,3,4.2],[22,64,2,1.9],[24,59,1,.14]],
      [[43,89,-9,1],[36,73,1,5],[35,62,3,3],[41,53,2,1.7],[50,43,1,.14]],
      [[-43,89,-6,1],[-35,74,2,5],[-34,62,2.3,4],[-41,51,2,1.3],[-50,39,1,.17]],
      [[-43,99,-6,1],[-32,85,2,4],[-23,73,2,3.5],[-22,65,1.3,1.6],[-26,59,1,.12]]
    ]
    for(const [i,section] of bangs.entries()){
      const cheek=section.at(-1)![1]<0,path=curve(section,cheek?4:3)
      for(let w=0;w<(tied?4:5);w++){
        const phase=2.38*w+1.53*i
        const arc:Guide[]=path.map(([degrees,h,lift,width],j)=>{
          const t=j/(path.length-1),b=Math.sin(t*Math.PI)
          const twist=cheek?2.35*Math.sin(phase+8.7*t)*b:0
          const spread=3.5*Math.sin(phase+3.7*t)+4.32*t*Math.cos(phase)
          const theta=degrees+twist+(w?spread*(cheek?.64:1):0)
          const a=Math.PI-theta*Math.PI/180
          const y=h+(w?2.5*b*Math.cos(phase+2*t)-t*(2.5+3.62*Math.sin(phase))+(cheek?9.2*Math.cos(3*phase)*t*t:0):0)
          const core=cap(a,y)
          const browRadius=radius(a,y,top),skin=fit?.(a,y,browRadius)??browRadius
          const r=mix(skin,core,smooth((y-seam(a)+2)/16))+lift+(w?.77*b+.92*Math.cos(phase+5*t)*b:0)
          const strand=cheek?.74*b**.54:(tied?.286:.33)*b**.57
          const widthHere=w?(.024+strand)*(1+.22*Math.cos(phase)):width
          return [r*Math.sin(a)*.001,1.6+y*.001,(r*Math.cos(a)-13)*.001,widthHere*.001]
        })
        if(w)detail.card(2,arc,1,'wisp')
        else detail.card(2,arc,4,'fringe')
      }
    }
    // Short flyaways spring out above each ear and across the part.
    // Use the same cap as the roots and sink both ends into its surface.
    const wisps=waves?0:28
    for(let i=0;i<wisps;i++){
      const s=i%2?1:-1,phase=i*2.41
      const band=(i+.62*Math.sin(i*4.47))/wisps
      const high=i%3!==0,start=high?.83+.6*band:.34+.48*band
      const span=.92+.46*Math.cos(phase*2.46)
      const line:Guide[]=[]
      for(let j=0;j<=8;j++){
        const t=j/8,b=Math.sin(t*Math.PI),wave=Math.sin(phase+4*t)
        const q=high?.74*Math.sin(phase*3.29)+.19*(t-.5)*s+.038*wave:
          s*(.84+.104*Math.sin(phase)+.033*wave)
        const angle=start+t*span
        const u=Math.sqrt(1-q*q),a=Math.atan2(q,-u*Math.cos(angle))
        const y=18+(top-18)*u*Math.sin(angle),v=roof(y)
        const height=(5.6+(tied?3.7:5.5)*(.5+.5*Math.cos(phase)))*b+1.45*wave-2.96
        const r=cap(a,y)+height*(1-v)
        const x=r*Math.sin(a)+(tied?1:-6)*v,z=r*Math.cos(a)-13+5*v
        line.push([x*.001,1.6+(y+v*height)*.001,z*.001,(.03+.43*b**.54)*.001])
      }
      detail.card(2,line,1,'wisp')
    }
  }
  for(const s of [-1,1]){
    if(detail&&!covered&&!waves){
      // A sheet of overlapping, curved strips follows the sweep towards
      // the nape. Sample the scalp at both edges so that the centre can
      // be thin without flattening or cutting through the temple.
      for(let i=0;i<10;i++){
        const band=i/9,phase=i*2.42+s
        const angle=1.89+.87*band
        const first=seam(angle*s)+2.1+2.6*Math.sin(phase)
        const end=(tied?-39:-42+62*band)+6.2*Math.cos(phase)
        const offset=k.p.length
        const cols=3,rows=11
        k.patch(2,cols,rows,(v,t)=>{
          const lateral=s*(2*v-1)
          const b=Math.sin(Math.PI*t),a=mix(angle,.18+.52*band,t)*s
          const line=mix(first,end,t*t)+b*(17+36*band+3.1*Math.sin(phase+5*t))
          const width=(9.1+1.2*Math.cos(phase))*(.035+b**.59)
          const y=line+width*lateral
          const height=1.46+1.28*Math.sin(phase+t*6.4)-1.71*lateral*lateral-(3.21+1.26*Math.cos(phase))*(1-b)**2
          const r=cap(a,y)+height-(fit?1.33*(1-smooth(t/.09)):0)
          const x=r*Math.sin(a)+(tied?1:-6)*roof(y)
          const z=-13+r*Math.cos(a)+5*roof(y)
          return [x*.001,1.6+y*.001,z*.001,base,1.09+.09*Math.sin(t*7+phase)]
        },true)
        detail.lay(offset,cols+1,42,'bangs')
        for(let j=0;j<=rows;j++)for(let col=0;col<=cols;col++){
          const edge=col===0||col===cols?5:Math.min(5,Math.max(0,6-Math.min(j,rows-j)))
          const at=offset+3*(j*(cols+1)+col)
          k.hairFlow[at]=9000+.74*k.hairFlow[at]
          k.hairFlow[at+2]+=(2+edge)*2097152
        }
      }
    }
    if(detail){
      // Let small groups of hairs sweep forward over the temple and
      // turn back at different heights. The longest hairs taper before
      // the lobe to keep the ear visible in profile and at three-quarters.
      for(let i=0;i<(waves?9:tied?16:24);i++){
        const phase=i*2.67+s,long=tied&&i>=12
        const offset=long?-4.1+2.3*Math.cos(phase):((i+.5)/(tied?12:24)-.5)*14.2
        const length=long?35+7*Math.sin(phase):tied?18+10*Math.cos(i*1.83+s):26+10*Math.sin(phase)
        const path:Guide[]=[]
        const steps=long?9:7
        for(let j=0;j<=steps;j++){
          const u=j/steps,bend=Math.sin(Math.PI*u)
          const y=mix(24,-length,u)
          const curl=1.86*Math.sin(5*u+phase)
          const alongJaw=.5*(-y-18+Math.hypot(y+18,14))
          const gather=long?Math.sin((u-.48)*5.9+.19*s):0
          const lift=long?4.4:(tied?6.25:6.37)+.4*offset
          const x=73.27+lift*Math.sin(3.15*u)+.92*curl-.123*alongJaw-2.7*(1-u)**2-2.49*gather
            +(tied?0:1.27*smooth((u-.46)/.39))
          const z=-42+5.2*Math.sin(3*u)+offset*(1-.32*u)+1.97*Math.cos(6*u+phase)-.08*alongJaw+2.1*Math.sin(7.6*u)-5.9*gather
          const width=(long?.000255:tied?.000335:.00047)*bend*(1-.45*u)+.000025
          path.push([s*x*.001,1.6+y*.001,z*.001,width])
        }
        detail.card(2,path,1,'wisp')
      }

      // Fine roots continue from the temple onto the narrow strip of
      // skin in front of the helix. The short cut has a thicker taper.
      const start=k.p.length
      const cols=6,rows=10
      k.patch(2,cols,rows,(u,v)=>{
        const q=2*u-1
        const y=mix(22,tied?-19:-31,v)+(2.73*Math.sin(11*u+s)+1.49*Math.cos(18*u+2*s)-.85*q)*v
        const r=tied?10.9*(1-.9*v**1.65):12.4*(1-.9*v**1.91)
        const z=-39+3.68*Math.sin(3*v)+r*q*(1-.34*clamp(q))
        const x=70.69+(z+43)*.38+(tied?1.93:2.78)*(1-q*q)+(tied?1.98:2.37)*Math.sin(Math.PI*v)-.15*Math.max(0,-y-7)+1.24*clamp(q)
          -(tied?2.25:3.77)*smooth((v-.684)/.31)
        return [s*x*.001,1.6+y*.001,z*.001,base,.7+.13*q]
      },s>0)
      detail.lay(start,cols+1,24,'bangs')
      for(let j=0;j<=rows;j++)for(let col=0;col<=cols;col++){
        const at=start+3*(j*(cols+1)+col)
        const edge=Math.min(col,cols-col,j)
        const fade=Math.min(5,Math.max(tied?1:0,5-(tied?3:4)*edge,j-rows+6+(tied?Math.round(.89*Math.sin(col*4.19)):0)))
        k.hairFlow[at]=8000+.71*k.hairFlow[at]
        k.hairFlow[at+1]=.56+.44*k.hairFlow[at+1]
        k.hairFlow[at+2]+=(2+fade)*2097152
      }
      // Some hairs turn around the ear and tuck back into the side
      // sweep, while a few are left loose in front of the lobe.
      for(let i=0;i<(waves?3:8);i++){
        const path:Guide[]=[]
        const phase=i*2.72+s
        const curl=i%3===0
        const height=19+2.7*Math.sin(phase)
        const tip=curl?-18+5*Math.cos(phase):1.2+6.3*Math.cos(phase)
        for(let j=0;j<8;j++){
          const v=j/7,b=Math.sin(Math.PI*v)
          const y=mix(height,tip,v)-3.35*b+1.26*Math.sin(phase+v*4)
          const z=-46+(curl?10:14)*v+2.2*Math.sin(phase)+.9*b
          const x=73.4+(curl?4.6:5.38)*b+.88*Math.cos(phase+v*1.8)-1.6*v
          path.push([s*x*.001,1.6+y*.001,z*.001,.000027+.00029*b])
        }
        detail.card(2,path,1,'wisp')
      }
    }else{
      lock([[s*68,19,-38,1],[s*72,10,-37,tied?4:10],
        [s*73,-4,-38,tied?2.2:8],[s*71,-21,-37,tied?.94:5],[s*67,-34,-37,.25]])
    }
  }
  if(hair==='tied'||hair==='airytie'){
    // The roots gather from the sides of the neck into a rounded elastic.
    // Each row lists depth, height above the eyes, and two radii in mm.
    const gathered=[
      [-12,1,44,33],[5,-11,48,39],[20,-21,55.3,41],[32,-28,56,43],
      [43,-29,50,41],[53,-33,41,36],[62,-37,32,30],[69,-48,21.4,19.5],
      [74.5,-48.5,15.5,14.5],[80,-50,14,14]
    ]
    const knot=k.p.length,nape=close?16:10
    k.surface(2,base,nape,gathered.length,(a,t)=>{
      const [z,y,w,h]=gathered[Math.round(t*(gathered.length-1))]
      const lock=1+.024*Math.sin(a*8+1.3*t)
      const tilt=.32*smooth((t-.59)/.18)
      const radius=h*lock*Math.sin(a)
      return [w*lock*Math.cos(a)*.001,1.6+(y+radius*Math.cos(tilt))*.001,
        (z+radius*Math.sin(tilt))*.001,.87+.091*Math.sin(a*9-.82*t)]
    },true)
    if(detail){
      detail.lay(knot,nape,94,'cap')
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const band=i/3,phase=i*2.87+side
        const path:Guide[]=[]
        for(let j=0;j<=8;j++){
          const t=j/8,b=Math.sin(Math.PI*t)
          const z=mix(23-band*6,76,t)+1.7*Math.sin(phase+4*t)*b
          const y=mix(-28+42*band,-56+17*band,t)-b*(3+6*band)+1.3*Math.cos(phase+t*6)
          // Fit each crossing to the rounded skull and the gathered hair.
          let r=80
          for(let h=0;h<3;h++)r=cap(side*Math.acos(clamp((z+13)/r)),y)
          const scalp=Math.sqrt(Math.max(0,r*r-(z+13)**2))
          const next=gathered.findIndex(row=>row[0]>z),low=gathered[next-1],high=gathered[next]
          const v=(z-low[0])/(high[0]-low[0])
          const dy=(y-mix(low[1],high[1],v))/mix(low[3],high[3],v)
          const gatheredX=mix(low[2],high[2],v)*Math.sqrt(Math.max(0,1-dy*dy))
          const x=Math.max(scalp,gatheredX)-.54+.38*Math.sin(phase+5*t)-6.3*(1-b)**2-2.5*t**3
          path.push([side*x*.001,1.6+y*.001,z*.001,.00014+.0034*b])
        }
        detail.card(2,path)
      }
    }
    // The band and the compressed tips use the same sloped axis.
    const sin=Math.sin(.32),cos=Math.cos(.32)
    const band=close?[[-10.7,19.5],[-9.8,19.7],[-8.8,20],[-2,20.3],[3,20.1],[9.8,19.9],[11.6,19.6],[12.8,19]]:
      [[-10.7,19.5],[-9.8,19.7],[0,20.3],[11.6,19.6],[12.8,19]]
    if(close)k.fabric=3
    k.surface(2,0x452f3a,close?20:10,band.length,(a,t)=>{
      const [along,r]=band[Math.round(t*(band.length-1))],rise=r*Math.sin(a)
      return [r*Math.cos(a)*.001,1.549+(cos*rise-sin*along)*.001,.082+(cos*along+sin*rise)*.001,.83+.21*Math.sin(Math.PI*t)]
    },true)
    k.fabric=0
    // Keep the compressed hair still until it has cleared the elastic.
    const tail:Swing=(x,y)=>[2,35,swing(x,y)[2]*smooth((1.525-y)/.068)]
    // The four-sided sections used in the street need slightly wider
    // shoulders to keep the same contact inside the band.
    for(let i=0;i<7;i++){
      const angle=i*tau/7,c=Math.cos(angle),s=Math.sin(angle)
      const path=curve([[.0075*c,1.549+.0075*s*cos,.082+.0075*s*sin,.0067],
        [.008*c,1.5444+.008*s*cos,.095+.008*s*sin,close?.008:.0088],
        [.022*c,1.527+.015*s,.127,.016],[.029*c,1.493+.005*s,.154+.019*s+back*.38,.018],
        // Keep the inner strands clear of the hood during a turned dance.
        [.03*c+.006,1.439,.173+.024*s+back*1.32,.018],[.029*c-.004,1.37,.195+.019*s+back*1.56,.016],
        [.025*c-.009,1.302+.014*s,.213+.016*s+back*1.37,.01],
        [.019*c+.005,1.266+.036*s,.208+.02*s+back*1.3,.0006]],close?3:1)
      const start=k.p.length
      const cross=close?7:4
      k.cord(tail,i===1||i===6?dark:base,path.map(([x,y,z])=>[x,y,z]),path.map(p=>p[3]),cross)
      if(detail)detail.layer(start,cross,detail.lay(start,cross,39),tail,3)
    }
  }
}
