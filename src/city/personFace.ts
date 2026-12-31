import type {Appearance,Hair} from '../avatar.ts'
import {palettes} from './appearance.ts'
import type {Pattern} from './personShape.ts'
import {earOffsets,irisRadius,sculpt} from './headSurface.ts'
import {eyelid,eyelash} from './headData.ts'
import {femaleSkin,skinCoordinates} from './skinMap.ts'

type V=[number,number,number]
type Head=ReturnType<typeof sculpt>
const brass=0xd8a64d,ink=0x23232c,tau=Math.PI*2
export {irisRadius}
const clamp=(q:number)=>Math.max(0,Math.min(q,1))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function tint(c:number,b:number,q:number){
  const a=clamp(q)
  const channel=(i:number)=>Math.round(mix((c>>i)&255,(b>>i)&255,a))
  return channel(16)<<16|channel(8)<<8|channel(0)
}

// Patches can be separated by untagged geometry, including the earrings.
function feature(k:Pattern,id:number,u:number,v:number){
  const i=k.p.length
  k.faceData[i]=id
  k.faceData[i+1]=u
  k.faceData[i+2]=v
}

// The upper and lower arcs meet in a single vertex at each tip. Sharing
// that vertex prevents collapsed faces and zero normals at the corners.
function lens(k:Pattern,bone:number,cols:number,rows:number,point:Parameters<Pattern['patch']>[3],
              mirror:boolean,both=true){
  let previous:number[]=[]
  for(let i=0;i<=cols;i++){
    const column:number[]=[]
    for(let j=0;j<=rows;j++){
      if(j&&(i===0||both&&i===cols))column.push(column[0])
      else{
        const [x,y,z,col,value]=point(i/cols,j/rows)
        column.push(k.v(bone,col,x,y,z,value))
      }
      if(!i||!j)continue
      const a=previous[j-1],b=column[j-1],c=previous[j],d=column[j]
      if(a!==c)k.ix.push(a,mirror?b:c,mirror?c:b)
      if(b!==d)k.ix.push(b,mirror?d:c,mirror?c:d)
    }
    previous=column
  }
}

// Keep the live samples concentrated over the iris. The ends
// of the 14-edge arcs are already densely sampled by the eyelid mesh.
const liveArc=[0,2,3,4,4.5,5,5.5,6,6.5,7,7.5,8,8.5,9,10,12,14]

// The two 14-edge arcs meet at the canthi. Carry the globe, wet margin,
// caruncle and lashes along those same arcs for every expression.
function eye(k:Pattern,s:number,m:Head,a:Appearance,close:boolean,brown:number,skin:number){
  const iris=palettes.iris[a.iris][1]
  const expressive=a.face>=4
  const fine=femaleSkin(a)
  const matched=fine&&(a.face===3||a.face===1)
  const radius=irisRadius(a.face)
  const pupil=(2.83+.14*(radius-6))/6
  const loop=eyelid.map(m.vertex),rim=eyelash.map(m.vertex)
  const line=(u:number,upper:boolean,points=loop):V=>{
    const h=22+(upper?1:-1)*14*u,j=Math.floor(h)%28
    const a=points[j],b=points[(j+1)%28],f=h-Math.floor(h)
    const x=mix(a[0],b[0],f),y=mix(a[1],b[1],f),z=mix(a[2],b[2],f)
    if(!matched||!close)return [x,y,z]
    // A short, smooth turn at the canthus also keeps the wet rim
    // curved between the eyelid's anatomical landmarks.
    const before=points[(j+27)%28],after=points[(j+2)%28]
    const c=.5*f*(1-f)
    const arc=(axis:number)=>c*((1-f)*(2*a[axis]-before[axis]-b[axis])+f*(2*b[axis]-a[axis]-after[axis]))
    return [x+arc(0),y+arc(1),z+arc(2)]
  }
  const top=loop[0],bottom=loop[15]
  // Both levels use the same anatomical loop. Resampling the close
  // globe would move the lid shadow when the tessellation changes.
  k.aperture??=[top[1],bottom[1]]
  // Measured pupil spacing stays independent of each canthus shape.
  const centre=a.face===3?30.31+m.eyeShift:a.face===0?30.95+m.eyeShift:(loop[22][0]+loop[8][0])*.5-(a.face<=2?.892:.26)
  // The relaxed upper lid covers more iris than the lower one. Leave
  // room at the limbus when a wide-open eye is dialled in by hand.
  const lift=[1.69,1.17,1.12,1.62,0,0][a.face]
  const rest=mix(bottom[1],top[1],expressive?.544:.525)
  // Preserve a clear pupil even with a wide grin and minimum aperture.
  const ceiling=Math.min(bottom[1]+radius+.045,top[1]-1.56)
  const height=rest+Math.min(lift,Math.max(0,ceiling-rest))
  const globe=(u:number,v:number):V=>{
    const low=line(u,false),high=line(u,true)
    const x=mix(low[0],high[0],v),y=mix(low[1],high[1],v)
    // Circular sag across a chord of a 12 mm globe plus the corneal dome.
    // Both vanish at the margins, including on a squinting eye.
    const chord=(high[1]-low[1])**2+(high[0]-low[0])**2
    const dome=.73*Math.exp(-((x-centre)**2+(y-height)**2)/29)
    return [x,y,mix(low[2],high[2],v)+.07+v*(1-v)*(chord/24+4*dome)]
  }
  // Wider apertures need more live samples to separate the pupil, iris
  // and limbal ring. Portrait offsets remain unscaled millimetres.
  const cols=close?28:liveArc.length-1
  lens(k,close?2:3,cols,close?8:6,(t,v)=>{
    const u=close?t:liveArc[Math.round(t*cols)]/14
    const [x,y,z]=globe(u,v)
    const dx=(x-centre)*s,dy=y-height
    let col:number=iris
    if(close){
      feature(k,2,dx,dy)
      // The gaze moves within this stationary pair of lid coordinates.
      // Shadow follows the margin even with a tilted, smiling eye.
      const at=k.p.length/3*2
      k.skinUV[at]=clamp(.5+(x-centre)/(6*radius))
      k.skinUV[at+1]=v
    }else{
      // In the walking mesh the iris reuses the skin coordinates. Its
      // centre is (0.5,0.5) and one radius occupies 1/6 of the tile.
      // Raw mode keeps the previous vertex colours.
      feature(k,2,dx,dy)
      const at=k.p.length/3*2
      k.skinUV[at]=clamp(.5+dx/(6*radius))
      k.skinUV[at+1]=clamp(.5+dy/(6*radius))
      const r=Math.hypot(dx,dy)/radius
      const whites=tint(0xe3d7cd,0xa45656,clamp(1-u*5)*.56)
      col=r>1?whites:r<pupil?0x110f14:r>.865?0x26181a:iris
      if(Math.hypot(dx/radius-.355,dy/radius-.32)<.234)col=0xfff8ef
    }
    return [x*s*.001,1.601+.001*y,-z*.001,col,close?1:.54+.34*(1-v)]
  },s<0)
  const dark=tint(0x211719,brown,.27)
  const pink=tint(skin,0xa76465,.65)
  const lashRoot=tint(dark,skin,expressive?.06:fine?.31:.34)
  const mapRim=skinCoordinates(k,a)
  // The three small strips below share the portrait eye material.
  // Separate coordinates keep their specular highlights off the iris.
  if(close)lens(k,2,6,4,(u,v)=>{
    // The caruncle rounds the inner end of the opening. Its lower edge
    // meets the waterline and its outer edge blends into the sclera.
    const reach=matched&&a.face===1?.192-.058*v+.032*Math.sin(Math.PI*v)
      :.209-(matched?.055:0)-.053*v+.022*Math.sin(Math.PI*v)
    const [x,y,z]=globe(u*reach,v)
    const flesh=Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
    feature(k,1.625,u,v)
    return [x*s*.001,1.601+y*.001,-(z+.12+.29*flesh)*.001,pink,.54+.37*flesh]
  },s<0,false)
  for(const upper of [true,false]){
    if(!close&&!upper)continue
    const sweepLid=expressive&&upper
    k.patch(close?2:3,close?28:14,close?3:1,(u,v)=>{
      const p=line(u,upper,rim)
      const edge=Math.sin(Math.PI*u)**.63,root=clamp((u-.086)*4.2)
      // Tuck the lash roots over the upper edge of the globe. The band
      // broadens over the outer iris, narrowing again at the corner.
      const wing=upper?Math.exp(-((u-.655)**2)/.029)*(expressive?1:matched?0.54:fine?.64:.38):0
      const medial=Math.exp(-((u-.203)**2)/.008)
      const overlap=expressive?.047:fine?.016:.044
      const corner=Math.exp(-((u-.82)**2)/.017)
      const q=upper?globe(u,1-root*(overlap+.055*wing+(matched?0.102:.213)*medial+(matched?.086:.14)*corner)):
        globe(u,.004+(a.face===1?.115:.073)*medial+(matched?.072:.133)*corner)
      // The tarsal plate rises behind the lash roots. Follow the actual
      // orbital surface at the fold as the brow rolls into the temple.
      if(close&&upper){
        const fold=clamp((u-.15)*4.7)*clamp((.91-u)*4.4)*edge
        if(fold>.02){
          p[1]+=fold*(matched?2.09:fine?1.66:.98)
          p[2]=mix(p[2],m.browZ(p[0],p[1])+.19,clamp(fold*3))
        }
      }
      const x=mix(q[0],p[0],v)+.3*wing*v,y=mix(q[1],p[1],v)
      const z=mix(q[2],p[2],v)+.18+(upper?.46:.31)*edge*Math.sin(Math.PI*v)
      const w=(upper?.43*u+.44*wing:-.25)*edge*v
      const liner=expressive?.85:fine?.79:.71
      const lash=tint(pink,dark,root*(liner+.12*u-.34*v*v+.16*wing-.17*medial))
      feature(k,upper?1.875:1.75,u,v)
      if(close){
        // Interpolate the atlas at the same lash vertices as the face.
        // A short strip supplies colour variation only on the lid.
        const i=k.p.length/3,h=22+(upper?1:-1)*14*u,j=Math.floor(h),f=h-j
        mapRim(eyelash[j%28],s,i)
        const a=k.skinUV[2*i],b=k.skinUV[2*i+1]
        mapRim(eyelash[(j+1)%28],s,i)
        const offset=upper?mix(fine?7.4:5.34,fine?-6.5:-4.7,v):mix(fine?-7.5:-6.7,-1,v)
        k.skinUV[2*i]=mix(a,k.skinUV[2*i],f)
        k.skinUV[2*i+1]=mix(b,k.skinUV[2*i+1],f)+offset*edge/887
      }
      return [x*s*.001,1.601+(y+w)*.001,-z*.001,upper?lash:pink,upper?.84:.8+.17*v]
    },upper?s<0:s>0)
    if(!close)continue
    const count=(upper?35:14)+(expressive?4:0)
    for(let i=0;i<count;i++){
      // Adjacent lashes often meet near their tips. Keep the variation
      // deterministic, with a different pattern on each side.
      const seed=i*2.33+1.19*s,group=Math.floor(i/3)*2.42+s
      const t=(i+.45+.27*Math.sin(seed))/count
      const u=expressive?.176+.64*t**.85:matched?.291+.5*t**.86:.269+.56*t**.86
      const [x,y,z]=line(u,upper,rim)
      if(matched){
        // Small tapered ribbons roll out from the tarsal margin. Turn the
        // cross-section with the strand, so a swept lash keeps its width.
        const angle=Math.PI*(u-.12)
        const arch=.26+.72*Math.sin(angle)
        const length=(upper?6.31:2.6)*arch*(.9+.15*Math.cos(1.74*seed))
        const spread=clamp((u-.36)*2.15)
        const direction=(u-.392)*2.07+.096*Math.sin(group)+.065*Math.cos(seed)
        const reach=length*(upper?.984-.215*spread:.74)
        const lift=reach*(upper?1:-1)*(.68+.19*Math.sin(group)+.104*Math.sin(seed))
        const gauge=(upper?.395:.224)*(.86+.33*Math.sin(1.28*seed))
        const bend=upper?.18+.35*spread:.14
        k.patch(2,1,2,(t,v)=>{
          feature(k,.25,t,v)
          const width=(t-.5)*(1-0.87*v)*gauge
          const turn=direction+.265*(1-v)*(i%3-1)
          const dx=turn*reach*v*(1.61-.66*v)
          const dy=lift*v*(.52+.67*v-bend*.62*v*v)
          const phi=Math.atan2(dx,Math.abs(dy)+.46)
          return [s*(x+dx+Math.cos(phi)*width)*.001,
            1.601+.001*(y+(upper?-.27:.12)+dy*1.1-Math.sin(phi)*width*(upper?1:-1)),
            -(z+(upper?.69:.41)+length*v*(1-.23*v))*.001,
            upper?tint(dark,skin,.084):tint(dark,skin,.235),.7+.28*v]
        },upper?s<0:s>0)
        continue
      }
      const length=(upper?5.85:2.68)*(.18+.83*Math.sin(Math.PI*(u-.12)))*(.91+.18*Math.cos(seed*1.74))
      // Over the temporal corner the lashes fan out along the rim.
      const sweep=length*((sweepLid?1.76:1.45)*u-.41+.14*Math.sin(group))
      const bend=(sweepLid?.41:.49)+.16*Math.sin(group)+.09*Math.sin(seed)
      const curl=length*bend*(upper?(expressive?1:fine?.72:.25):-1.12)
      const gauge=(upper?.36:.21)*(expressive?1.18:fine?.86:.84)*(.88+.36*Math.sin(seed*1.28))
      k.patch(2,1,2,(t,v)=>{
        feature(k,.25,t,v)
        const width=(t-.5)*(1-.94*v)*gauge
        const bundle=(i%3-1)*.61*v*v
        return [s*(x+width+sweep*v-bundle)*.001,1.601+(y+curl*v*v-(upper?.48:0))*.001,
          -(z+.39+v*length*(1-.21*v))*.001,upper?lashRoot:tint(dark,skin,.32),.7+.22*v]
      },upper?s<0:s>0)
    }
  }
}

// Each row is sampled from the inner to the outer tip of a brow in
// the 1774 × 887 portrait atlas. Flatten its natural arch into the
// chosen brow curve using nine centreline heights, in source pixels.
const browStrips=[
  [412,168,208,205,200,196,194,192,195,202,213],
  [519,757,208,205,200,196,194,191,193,200,212],
  [1290,1061,243,240,236,232,229,227,229,236,248],
  [1389,1608,241,236,232,228,225,222,223,231,245],
]

// Centreline heights in mm, read back through the head UVs at equal
// distances along the two native brows. The tips descend on the temples.
const nativeArches=[
  [15,15.75,16.36,16.55,16.16,15.56,14.3,13.12,12],
  [15.1,15.67,16.16,16.71,16.93,16.44,15.21,13.8,12.77],
]
function nativeBrow(face:number,fine:boolean,s:number,u:number):[number,number]{
  const curve=nativeArches[Number(fine)]
  const h=u*8,i=Math.min(7,Math.floor(h))
  const lift=[0,.16,0,.06,.74,1.8][face]
  const tilt=fine?.14*Math.sin(9*(u-.27))-.33*Math.exp(-((u-.8)**2)/.019):.18*(2*u-1)**2
  const centre=mix(curve[i],curve[i+1],h-i)+s*tilt+lift*(1-.56*u**10)
  return [fine?mix(12.8,57.8,u):mix(11.1,61,u),centre]
}

function eyebrow(k:Pattern,s:number,m:Head,a:Appearance,close:boolean,brown:number,skin:number){
  const [rise,arch,w,tail]=[[.3,4.7,8.7,-1.9],[1.6,6.65,6.35,-2.1],[.4,2.1,7.2,.1],[.6,5.1,7.6,3.4]][a.brows]
  const expressive=a.face>=4
  // The broad, lower ridges wrap further around the temples. Keep the
  // four selectable brow shapes relative to each profile's bone structure.
  const [inner,outer,level,scale,width]=[
    [10.7,61.5,14.2,.69,1.12],[12.45,57.65,14.7,1,1],[12.45,57.65,14.7,1,1],
    [10.4,60.1,14.3,.69,1.04],[12.45,57.65,11.65,.72,.80],[12.45,57.65,12.55,.72,.71],
  ][a.face]
  const fine=femaleSkin(a)
  const native=a.brows===(fine?1:2)
  const matched=native&&((!fine&&a.face===0)||(fine&&a.face===3))
  const softRoot=matched&&fine
  const strip=browStrips[(fine?2:0)+(s>0?0:1)]
  const n=close?28:8,rows=close?4:1
  const col=tint(tint(brown,0x341e19,.25),skin,expressive?.145:.064)
  const points=Array.from({length:n+1},(_,i)=>{
    const u=i/n
    const curve=Math.sin(Math.PI*(.47*u+.49*u*u))
    const arc=a.face===4?mix(curve,Math.min(u/.64,(1-u)/.36),.43):curve
    const lift=s*(.43+.39*Math.sin(5*u))
    const [bx,by]=native?nativeBrow(a.face,fine,s,u):[
      mix(inner,outer,u)+s*(.52-.77*u),
      level+scale*(rise+arch*arc+tail*u*u+lift)+2*(1-scale)*(1-u)**3,
    ]
    // Invert the two brow projections in skinColour. The centreline in
    // the 887 px portrait projects to 4.78 pixels per model millimetre.
    const step=u*8,j=Math.min(7,Math.floor(step))
    const photoY=mix(strip[j+2],strip[j+3],step-j)
    const q=clamp((bx-33)/25),depth=3.6*q*q*(3-2*q)
    const riseY=matched?((fine?306.5:266.6)+depth-photoY)/4.78-by:0
    const [x,centre]=m.browPosition(bx-(softRoot?.43*clamp(1-8*u):0),by+riseY)
    const taper=clamp(1-(1-u)/(outer>60?.44:.53))
    const thickness=close?.76+.24*clamp(7*u):.81*Math.min(1,.38+u*6,.07+(1-u)*7)
    const height=w*(1-.23*u-.51*taper**1.5)*thickness*(native?fine?.83:.95:width)
    const y=centre-.54*height
    // As the temple turns away, a constant offset along Z would bring
    // the middle of a brow triangle back inside the skin.
    const liftZ=(close?.32:.57)+clamp((x-47)/10)**2
    const z=Array.from({length:rows+1},(_,row)=>m.browZ(x,y+height*row/rows)+liftZ)
    return {x,y,height,z,sourceY:photoY-4.78*riseY}
  })
  // Interpolate hairs on the same curved brow ridge as the shaded base.
  const sample=(u:number,v:number):V=>{
    const h=clamp(u)*n,i=Math.min(n-1,Math.floor(h)),p=points[i],q=points[i+1],t=h-i
    const j=Math.min(rows-1,Math.floor(clamp(v)*rows))
    const depth=(r:typeof p)=>mix(r.z[j],r.z[j+1],v*rows-j)
    return [mix(p.x,q.x,t),mix(p.y+v*p.height,q.y+v*q.height,t),mix(depth(p),depth(q),t)]
  }
  k.patch(2,n,rows,(u,v)=>{
    const [x,y,z]=sample(u,v)
    feature(k,3,u,v)
    if(close){
      const at=2*k.p.length/3
      k.skinUV[at]=mix(strip[0],strip[1],u)/1774
      k.skinUV[at+1]=(points[Math.round(u*n)].sourceY+(.5-v)*(fine?39:50))/887
    }
    const end=clamp(1-u*6)+clamp(u*5-4)
    return [s*x*.001,1.601+y*.001,-z*.001,close?col:tint(col,skin,.13+.3*end),close?1:.86]
  },s<0)
  if(!close)return
  const hairs=expressive?40:48
  for(let i=0;i<hairs;i++){
    // Redistribute a few fibres toward the bridge without increasing
    // the portrait mesh or lengthening the thin outer tail.
    const t=i/hairs,u=softRoot?.012+.923*(.59*t+.41*t**1.85):.035+.898*t
    const root=clamp(1-u*3.3),spread=.78+.21*Math.sin(7.8*i+s)
    const tufts=softRoot?root*root:0
    const v=.14+(.67-.38*tufts)*((i*.618034+.073*(s+1))%1)
    const du=Math.min(1-u,spread*(.11-.082*root))
    const dv=spread*((.56-v)*.56+.36*root+.096*Math.cos(5.5*i+s)+.105*tufts)
    k.patch(2,1,2,(a,t)=>{
      const [x,y,z]=sample(u+du*t,v+dv*t+.08*Math.sin(Math.PI*t))
      feature(k,.375,a,t)
      const h=(a-.5)*(native?.114+.027*tufts:.16)*(1-.93*t)
      return [s*(x+h*root)*.001,1.601+(y-h*(1-root*.8))*.001,
        -(z+.19+.13*Math.sin(Math.PI*t))*.001,tint(col,skin,(native?.35+.159*tufts:.24)+.14*t),.93]
    },s<0)
  }
}

function mouth(k:Pattern,m:Head,open:boolean,close:boolean){
  // Follow both lips to the corners. Warm reflected light reaches the
  // inner lower lip, fading towards the sides and the upper gum.
  k.patch(2,close?32:12,open&&close?3:1,(u,v)=>{
    const t=2*u-1,x=t*m.halfMouth
    const [y,z]=m.seam(x)
    const h=(open?4.9:1.5)*(1-.63*t**4),depth=open?4.6:.9
    const col=open?tint(0xb56568,0x692e36,v):0x923f41
    return [x*.001,1.601+(y+(2*v-1)*h)*.001,-(z-depth)*.001,col,open?.8-.25*t*t:.48]
  })
  if(!open)return
  const enamel=0xf9efe5
  if(!close){
    k.patch(2,12,1,(u,v)=>{
      const t=2*u-1,x=t*m.halfMouth*.89
      const [y,z]=m.seam(x)
      return [x*.001,1.601+(y-2.25+1.9*t*t+5.9*v)*.001,-(z-2.45)*.001,enamel,.76-.32*t*t-.1*v]
    })
    return
  }
  // Widths projected along the curved upper arch. Crowns share contacts
  // at their sides. Round the cutting edges, deepen the canine tips and
  // let the lip cast a graded shadow towards the gum line.
  const bounds=[0,.3,.55,.743,.865],centre=m.seam(0)[0]
  for(const s of [-1,1])for(let tooth=0;tooth<4;tooth++){
    k.patch(2,6,4,(u,v)=>{
      const q=Math.sin((u-.5)*Math.PI),edge=q**4
      const t=mix(bounds[tooth],bounds[tooth+1],(q+1)*.5)
      const x=t*m.halfMouth*s,[y,z]=m.seam(x)
      const tip=[-2.32,-1.99,-2.21,-1.92][tooth]+s*.08*Math.cos(1.6*tooth)
      const bevel=(tooth===2?.46:.19)*q*q+.14*edge
      // Limit the tilt relative to the skull and taper the exposed
      // crown height as the lips come together at either corner.
      const base=mix(y,centre+3.7*t*t,.38)
      const offset=tip*(1-.86*clamp((t-.43)/.44))+bevel-.09*q+6.35*v*v
      const depth=2.22+.12*q*q+.17*edge+.32*(1-v)**9+.32*v*v
      const shade=[.59,.78,.83,.69,.45][Math.round(v*4)]*(1-.48*t*t-.11*edge)
      return [x*.001,1.601+(base+offset)*.001,-(z-depth)*.001,enamel,shade]
    },s<0)
  }
}

// All three fastenings share the same pierced point at the free lobe.
export function earring(k:Pattern,s:number,kind:number,close:boolean,ears=0){
  const [side,liftY]=earOffsets[ears]
  const lobe=.077+(liftY?side*.001:0),lift=liftY*.001
  if(kind===1)k.oval(2,brass,s*lobe,1.56+lift,-.021,.0037,.0037,.0037)
  if(kind===2){
    // A curved hook passes through the lobe. The thin drop on its own
    // can miss the reduced silhouette at walking distance.
    k.cord(2,brass,[[s*(lobe-.003),1.561+lift,-.018],[s*lobe,1.561+lift,-.021],
      [s*(lobe+.001),1.558+lift,-.021],[s*(lobe+.002),1.543+lift,-.019]],.0011)
    k.oval(2,0xffedc8,s*(lobe+.002),1.542+lift,-.019,.0047,.006,.0047)
  }
  if(kind===3){
    const hoop:V[]=[]
    const count=close?18:9
    for(let j=0;j<=count;j++)hoop.push([s*(lobe+.002+.008*Math.sin(tau*j/count)),1.55+lift+.011*Math.cos(tau*j/count),-.02+.004*Math.sin(tau*j/count)])
    k.cord(2,brass,hoop,.001,5)
  }
}

export function portrait(k:Pattern,a:Appearance,skin:number,brown:number,hair:Hair,close=false){
  const fringe=hair==='fringe'||hair==='beanie'||a.festive===1
  const head=sculpt(k,a,skin,close,fringe,skinCoordinates(k,a))
  for(const s of [-1,1]){
    eye(k,s,head,a,close,brown,skin)
    eyebrow(k,s,head,a,close,brown,skin)
    earring(k,s,a.earrings,close,a.ears)
  }
  mouth(k,head,a.mouth===3,close)
  if(a.glasses)glasses(k,head,a,close,skin)
}

function glasses(k:Pattern,m:Head,a:Appearance,close:boolean,skin:number){
  const round=a.glasses===1,sun=a.glasses===3,frame=round?brass:ink
  // Give the wider apertures inner clearance without moving the hinge.
  const inset=a.face>=4?.00072:0
  const steps=close?40:12,offset=close&&round?2:1
  const edge=(x:number)=>round?x:Math.sign(x)*Math.abs(x)**(sun?.61:.49)
  const bridge:V[]=[]
  for(const s of [-1,1]){
    // Sweep the rim back towards the temples and tilt its lower edge
    // towards the cheeks. Hinge, bridge and lens share the rim profile.
    const rim=(angle:number,v=1):V=>{
      const u=edge(Math.cos(angle)),x=.0358+(round?.0256:.027)*u-inset*(1-u)
      const y=-.0028+1.6*inset+(round?.0216:sun?.0196:.0169)*edge(Math.sin(angle))*v+.0016*u
      const z=-.122+.0094*(x/.064)**2-.084*y
      return [s*x,1.601+y,z]
    }
    const loop=Array.from({length:steps+1},(_,i)=>rim(tau*i/steps))
    const gauge=loop.map((_,i)=>round?.00103:(sun?.00235:.00197)+.00041*Math.sin(tau*i/steps))
    k.cord(2,frame,loop,gauge,5)
    bridge.push(loop[steps/2-offset])
    const hinge=loop[offset]
    const arm:V[]=[hinge,[s*.066,hinge[1],-.109],[s*.074,1.606,-.079],[s*.078,1.607,-.022],
      [s*.077,1.605,-.011],[s*.075,1.586,.009]]
    k.cord(2,frame,arm,round?.0011:[.0026,.0027,.0021,.0018,.0019,.0024],5)
    if(close){
      const pad=-.001*(m.browZ(8,-7)+1)
      k.cord(2,tint(frame,skin,.37),[loop[steps/2+1],[s*.009,1.596,-.114],[s*.008,1.595,pad]],.00064,4)
      k.oval(2,tint(frame,skin,.67),s*.008,1.594,pad,.00128,.0041,.00188,6,3)
      k.oval(2,round?0xf7d786:0x9b9388,hinge[0],hinge[1],hinge[2]-(round?.001:.0022),.0013,.00072,.00052,6,3)
    }
    if(sun)lens(k,2,steps/2,close?6:2,(u,v)=>{
      const [x,y,z]=rim((1-u)*Math.PI,2*v-1)
      const sky=Math.exp(-((v-.73+.09*u*s)**2)/.044)
      const glint=Math.exp(-((u-.5+.18*s-.22*s*(v-.7))**2)/.0055)
      const color=tint(0x141622,0x7688a2,.09*(1-v)+(.44+.24*glint)*sky)
      return [x,y,z-.0032*Math.sin(Math.PI*u)*v*(1-v),color,.79]
    },s<0)
  }
  const [left,right]=bridge
  const arch=Array.from({length:close?9:3},(_,i):V=>{
    const t=i/(close?8:2),curve=4*t*(1-t)
    return [mix(left[0],right[0],t),left[1]+.0035*curve,left[2]-.0019*curve]
  })
  k.cord(2,frame,arch,round?.00124:.0021)
}
