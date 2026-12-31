import { sculptFields, type Appearance } from '../avatar.ts'
import { collar, earCrown, eyelid, lipContact, packedHead } from './headData.ts'
import type { RenderStyle } from './renderStyle.ts'
import type { Pattern } from './personShape.ts'

// Positions in millimetres from the midpoint of the eyes, +z out of the face.
// Each half stores six profiles and comes with a seam-safe distance mesh.
type V=[number,number,number]
const [head,quads,reduction]=packedHead.split('.').map(s=>{
  const b=atob(s),bytes=new Uint8Array(b.length)
  for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i)
  return new DataView(bytes.buffer)
})
const stride=50,n=head.byteLength/stride
const id=(i:number)=>reduction.getUint16(2*i,true)
const mesh=(fine:boolean)=>{
  const tris:number[]=[]
  const tri=(a:number,b:number,c:number)=>{if(a!==b&&b!==c&&c!==a)tris.push(a,b,c)}
  for(let i=0;i<quads.byteLength;i+=8){
    const point=(j:number)=>{
      const k=quads.getUint16(i+j,true)
      return fine?k:id(k)
    }
    const a=point(0),b=point(2),c=point(4),d=point(6)
    tri(a,b,c);tri(a,c,d)
  }
  return new Uint16Array(tris)
}
const coarse=mesh(false),fine=mesh(true)
const square=(x:number)=>x*x
const bell=(x:number,y:number)=>Math.exp(-x*x-y*y)
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const ease=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
export const mouthY=[-72.2,-65.1,-71.2,-70.4,-67,-61.5]
// The eyelid opening, the live iris and the portrait shader all use mm.
const irisRadii=[6.13,6.18,6.08,6.30,6.7,7.5]
export const irisRadius=(face:number)=>irisRadii[face]
// The crown follows the chosen skull, even if the body or skin is changed.
export const earAxis=(face:number)=>head.getInt16(earCrown*stride+6*face+4,true)/32
// Lateral spread of the rim and vertical travel of the free lobe, in mm.
// Both meshes, the piercing and the portrait shader use the same offsets.
export const earOffsets=[[0,0],[-6,0],[5,0],[0,-5],[0,4.25],[3.5,-4]] as const

function adjustments(style:Appearance,open:number,smile:number){
  const {sculpt:s,face}=style
  if(!s||!sculptFields.some(field=>s[field]))return
  const lidY=(index:number)=>head.getInt16(eyelid[index]*stride+6*face+2,true)/32
  // Preserve some overlap with the iris on already tall eye presets.
  // A squint compresses the centre of the lower lid by about 1.1 mm.
  const height=(lidY(0)-lidY(15))*open-1.1*smile
  const extra=2*irisRadius(face)-.35-height
  const aperture=s.aperture>0?Math.min(.4,Math.max(.09,extra/4)):.4
  // One slider step in mm. Horizontal distances are per side. Positive
  // chin extends downwards and a positive bridge projects forwards.
  return {
    cheeks:1.2*s.cheeks,jaw:1.3*s.jaw,chin:1.5*s.chin,eyes:.6*s.eyes,
    height,aperture:aperture*s.aperture,nose:.6*s.nose,bridge:1.1*s.bridge,mouth:s.mouth,
  }
}
const socketMask=(x:number,y:number)=>ease(x/12)*ease((68-x)/15)*ease((26+y)/17)*ease((22-y)/15)
const lidMovement=(y:number,height:number)=>clamp(.5+(y+.85)/height)-.5
// The contact loop runs from the upper lip centre through the corner
// and back along the lower lip. Read actual positions after asymmetry.
const cornerIndex=12
function mouthLine(k:Pattern,front:Uint16Array,back:Uint16Array){
  const halfMouth=1000*k.p[front[lipContact[cornerIndex]]*3]
  function seam(x:number):[number,number]{
    const side=x<0?back:front
    const d=Math.abs(x)*.001
    let y=0,z=0
    for(const step of [1,-1]){
      let j=step===1?0:lipContact.length-1
      let p=3*side[lipContact[j]]
      while(j!==cornerIndex){
        j+=step
        const q=3*side[lipContact[j]]
        const a=Math.abs(k.p[p]),b=Math.abs(k.p[q])
        if(d<=b||j===cornerIndex){
          const t=clamp((d-a)/(b-a))
          y+=k.p[p+1]*(1-t)+k.p[q+1]*t
          z+=k.p[p+2]*(1-t)+k.p[q+2]*t
          break
        }
        p=q
      }
    }
    return [(y-2*1.601)*500,-z*500]
  }
  return {halfMouth,seam}
}
// Changes in millimetres per side at the cheek, jaw angle, chin flank,
// chin drop and cheek projection. Apply the difference between contours
// so switching the same two options works in both directions.
const outlines=[
  [0,0,0,0,0], [2.2,3.7,2.1,-2.6,1.65], [.8,5,3.3,.7,.2],
  [-.65,-2.4,-2.7,1.6,.2], [-1.25,-.65,-.8,2.5,-.45], [1.5,.45,-1.35,.6,1.2],
]
type VertexMap=(index:number,side:number,bufferIndex:number)=>void
export function sculpt(k:Pattern,style:RenderStyle,skin:number,close:boolean,fringe:boolean,onVertex?:VertexMap){
  const {face,eyes,mouth,nose,detail}=style
  // Limit opposed jaw presets to 5 mm per side on the coarse mesh.
  const outline=style.outline===undefined?undefined:
    outlines[style.outline].map((n,i)=>5*Math.tanh((n-outlines[face][i])/5))
  const mid=mouthY[face]
  const span=head.getInt16(lipContact[cornerIndex]*stride+6*face,true)/32
  // The last two closed-mouth contours use a shorter cupid’s bow or fuller centre.
  const rest=face===3?1.55:face===0?.52:.3
  const soft=face%2===1
  const [lift,spread,smile]=[
    [soft?4.32:2.85,3.8,.4],[soft?5.56:4.66,4.65,.72],
    [rest,.11,0],[soft?6.09:5.5,5.18,1],
    [rest+.94,-.82,.1],[rest+1.54,1.06,.22],
  ][mouth]
  // Include the rest correction in the span used by the mouth slider.
  const inset=mouth===3?0:face===1?(mouth===1?1.52:mouth===0?.98:.29):face===2?(mouth===1?1.44:1.13):0
  const pull=spread+(mouth!==2&&(face===0||face===3)?1.22:0)-inset
  const bias=[1,-.81,-.65,.93,-.87,.77][face]
  const expressive=face>=4
  const masks=38+2*face
  const verts=new Float32Array(n*3)
  const front=new Uint16Array(n),back=new Uint16Array(n)
  // Shape the alae, tip and dorsum independently. A round nose has
  // a low bridge, while the upturned tip pivots above the philtrum.
  const [noseW,depth,tip,bridge,curve]=[
    [1,0,0,0,0],[1.21,1.28,-.65,-1.55,-.75],
    [.86,3.47,-.86,3.3,.97],[.93,-.47,2.45,-.98,-1.27],
    [.817,-1.41,.74,.16,-.45],[1.126,1.48,-1.32,2.24,.77],
  ][nose]
  const [stretch,open,angle]=[[1,1,0],[1.005,1.112,-.035],[1.03,1.01,.067],[1.015,.835,.017],
    [1.058,1.071,-.077],[.974,1.138,.043]][eyes]
  // Millimetres at the cheek and lower jaw, then fractional changes to
  // neck width and ear projection. Both follow the head preset.
  const [taper,length,throat,ear]=[
    [0,0,0,0], [4.1,1.45,.13,.54], [5.5,1.53,.18,.81],
    [0,0,0,0], [2.7,1.45,.14,.72], [2.4,1.32,.102,.59],
  ][face]
  const edit=adjustments(style,open,smile),eyeShift=edit?.eyes??0
  // Rest offsets from the frontal portraits in millimetres. Keep the
  // added volume away from the ears and the lip and eyelid loops.
  const fit=style.head===3&&face===2?[.75,1.91,.38]:
    style.head===5&&face===2?[1.86,6.43,.67]:
    style.head===6&&face===1?[3.45,5.46,1.6]:
    style.head===8&&face===3?[-1.55,-3.85,-.32]:undefined
  const [spreadEar,liftLobe]=earOffsets[style.ears]
  for(let i=0;i<n;i++){
    if(!close&&i!==id(i))continue
    const at=i*stride,profile=at+6*face
    let x=head.getInt16(profile,true)/32,y=head.getInt16(profile+2,true)/32,z=head.getInt16(profile+4,true)/32
    const ao=head.getUint8(at+masks)/255,lip=head.getUint8(at+36)/255
    const split=(head.getUint8(at+37)-128)/120
    const neck=head.getUint8(at+masks+1)/255
    const cheek=bell((x-41)/23,(y+25)/16)*clamp((z-46)/32)
    const orbit=bell((x-31)/18,(y-3)/12)*clamp((z-66)/22)
    let drift=0,tilt=0,depthBias=0
    if(z>54&&x<71){
      const w=clamp((z-54)/31)
      const eyesMask=clamp(1.5-square((x-31)/(expressive?23:19))-square((y+1)/(expressive?16:13)))*w
      const noseMask=w*bell(x/17,(y+38)/14)
      const height=y-mid,side=x/span
      const corner=ease((side-.21)/.92)
      const mouthMask=w*bell(Math.max(0,x-span)/19,Math.max(0,Math.abs(height)-4)/16)
      const bow=bell((side-.33)/.25,height/8)-.42*bell(side/.24,height/7)
      // The cheek pushes the lower lid up most under its outer half.
      // Keep the entire aperture and its rim in the eye's local frame.
      const squeeze=smile*ease((x-11)/25)*ease((1-y)/7)
      y+=eyesMask*((open-1)*(y+1.7)+(x-31)*(face===3&&eyes===2?angle*.41:angle)+.37+1.28*squeeze)
      z+=eyesMask*(.92*clamp((y+10)/8)+.34*squeeze)
      x+=eyesMask*(x-31)*(stretch-1)
      // The two resting portraits have compact corners and more room
      // above the lid. Move the entire socket including its supporting
      // rings, blending out before the bridge and cheek landmarks.
      if(face===1||face===2){
        // The round and square meshes share a wide, flat orbital rim.
        // Taper both canthi towards the photographed eyelid span. Drop
        // the tear duct and carry the skin through the socket in depth.
        const u=x-31
        const frame=w*ease((28-Math.abs(u))/10)*ease((19-Math.abs(y+1))/10)
        const inner=ease((-u-3)/11)
        const outer=ease((u-6)/9)
        const upper=ease((y+3)/5)
        const bow=bell((Math.abs(u)-10)/6,(y-2)/5)
        x+=frame*((soft?.92:-.37)-u*(soft?.116:.066))
        y-=frame*((soft?.91:.77)+inner*1.19+outer*.84+upper*.33*bow+.38*bow)
        // Roll the bottom rim up into both corners instead of
        // leaving a peaked cutout on the bridge of the nose.
        const tear=bell((u+12)/6,(y+4.3)/4.9)
        y+=frame*((soft?.73:.44)*tear*(1-upper)+.42*outer*(1-upper))
        x+=frame*tear*.65
        // A low rounded canthus leads into the lid before it rises
        // over the iris. Keep the peak just to the temple side.
        y+=frame*(.94*bell((u+12)/3.7,(y+.25)/4)-.54*bell((u+6)/3.9,y/5))
        y+=frame*(1-upper)*(1.16*bell((u-9)/6,(y+5)/4)+.52*bell((u+6)/6,(y+6)/4))
      }
      if(face===0||face===3){
        const lateral=x-(face===0?31:31.8)
        const frame=w*ease((27-Math.abs(lateral))/11)*ease((16-Math.abs(y+1))/9)
        x-=lateral*frame*((face===0?.073:.029)+.00168*lateral)
        const lid=ease((y+3.5)/4.25)*ease((10-y)/5)

        if(face===0){
          const curve=bell((Math.abs(lateral)-7.7)/4.2,(y-1.5)/5.8)
          const tilt=.66-.21*ease((Math.abs(lateral)-2)/5.5)
          y+=frame*((.39*curve-.253)*lid-tilt)
        }else{
          // Fit the neutral orbital rim in millimetres. Keep a rounded
          // upper arc over the iris and the low point of the lower
          // margin just outside its centre. Offset the entire socket so
          // the adjacent skin and lashes follow changes in expression.
          const inner=ease((-lateral-7)/7)
          const outer=ease((lateral-2)/11)
          const roll=bell((Math.abs(lateral)-8)/5.5,(y-1.5)/6)
          const duct=bell((lateral+10)/3.7,(y+4.5)/3.7)
          const bowl=bell((lateral+.5)/6.3,(y+5.2)/4.1)
          const wing=ease((lateral-4)/9)
          const rise=ease((lateral-7)/6)
          const canthus=bell((lateral+11.4)/3.6,(y+1)/3.4)
          x-=0.6*canthus*frame
          y+=frame*(0.56*canthus-1.37-1.25*inner + 0.13*outer + 0.25*roll*lid + 0.34*duct-0.12*wing*lid+0.72*wing*(1-lid)+0.08*roll*inner-0.49*bowl-0.75*rise)
        }
      }

      // Lift from the cheekbone, leaving a gently curving hollow on
      // the nose side. The fold travels outwards towards the mouth.
      const ridge=18+(span-10)*ease((30-height)/33)
      const fold=bell((x-ridge)/4.6,(height-14)/14)*w
      const pad=bell((x-ridge-9)/10,(height-20)/18)*w
      const liftMask=cheek*ease((69-x)/15)*ease((-y-6)/12)
      y+=smile*(3.2*liftMask+1.86*pad)
      z+=smile*(2.48*liftMask+1.29*pad)-(.93*smile+.41)*fold
      if(style.head===4||style.head===5){
        // Lift the cheek under the outer lid along with the grin.
        const raised=smile*w*bell((x-39)/16,(y+12)/13)
        const dimple=smile*w*bell((x-37-.21*height)/5,(height-1.2)/8)
        y+=1.22*raised
        z+=raised*.95+smile*pad*1.34-1.56*dimple
      }
      z+=detail===2?.25*cheek:detail===1?.047*cheek:0
      x+=x*(noseW-1+smile*.04)*noseMask
      y+=(tip+.78*smile)*noseMask
      if(nose!==0){
        const ridge=bell(x/8,(y+26)/8.5)*w
        z+=noseMask*depth+bridge*bell(x/9,(y+17)/20)*w+curve*ridge
        if(nose===3){
          const turn=bell(x/8,(y+34)/9)*w
          y+=1.4*turn
          z+=1.37*turn
        }
      }

      // The centre of the upper lip stays put as the corners move up,
      // out and slightly back. Carry neighbouring skin with the lips.
      const roll=height+.9-.36*bow
      x+=mouthMask*pull*(.66*side+.34*corner)
      const tipLift=face===3&&mouth===2?.17*ease((side-.62)/.38):0
      // Keep the lip seam nearly level through the middle. The corners
      // turn up most in the outer third of a relaxed smile.
      const arc=mouth===2?corner:mouth===0?Math.exp(-square((side-1.14)/.36)):ease((side-.34)/.86)
      y+=mouthMask*(lift*arc+tipLift+.43*bow-.12)
      if(face===1&&mouth!==3){
        // Give the lip pads a finer edge and keep the resting corners
        // inside the cheek. The open grin retains its full aperture.
        y-=mouthMask*(.285*roll*bell(side/.92,roll/14)+.15*corner)
        y-=(mouth===2?.42:1.71)*mouthMask
        if(style.head===6&&mouth===0){
          x+=1.41*side*mouthMask
          y+=mouthMask*(1.53*arc-1.96)
        }
      }
      // Move both sides of the contact seam together. Shape the lip
      // pads above and below it without pulling the corners open.
      if(mouth===4){
        y+=mouthMask*(1.08*bow-.28*corner)
        z+=.72*lip*bell(side/.62,height/8)
      }else if(mouth===5){
        const centre=mouthMask*bell(side/.79,height/10)
        y+=.145*roll*centre
        z+=1.52*lip*centre
      }
      if((style.head===7||style.head===8)&&mouth===0){
        y-=mouthMask*(style.head===7?.56:.78)*corner
      }
      z-=mouthMask*corner*lift*.34
      z+=lip*smile*(.48*bell((side-.53)/.26,height/7)+.23*bell(side/.36,height/9))
      if(mouth===3){
        const jaw=bell(x/35,(height+25)/16)*w
        const aperture=ease((1.015-side)/.59)*Math.exp(-square(height/18))*w
        const part=split||Math.tanh(roll/6)
        y+=part*(2.02-.21*part)*aperture-1.3*jaw
        z-=lip*(.2+corner*.73)+.52*jaw
      }else{
        // Compress towards one shared contact line. Moving the loops
        // independently can make the upper and lower lip cross.
        const pressure=mouth===2&&(face===0||face===3)?.873:.67
        y-=pressure*roll*Math.exp(-square(roll/4.6))*mouthMask
      }
      z+=lip*(.24-.48*corner)

      // A slight bend of the nose and chin crosses the shared centre
      // seam. Let one corner lead the smile without twisting the eyes.
      const jawLine=bell(x/29,(height+29)/17)*w
      const lowerFace=ease((-y-(expressive?12:10))/13)
      drift=bias*(.76*noseMask-.37*jawLine)*lowerFace*ease((Math.abs(height)-14)/8)
      const asym=bias*ease(x/17)*lowerFace
      tilt=asym*((.35+.75*smile)*mouthMask*(.33+.67*corner)+.51*liftMask-.39*noseMask)
      depthBias=asym*(.51*liftMask-.35*jawLine-.26*pad)
    }
    // Round the pad of the chin into the lower cheek, keeping the
    // earlobe and neck clear. A broader masseter defines the square jaw.
    // Use the same rest shape on both meshes, before any slider offsets.
    if((face===0||face===3)&&y< -22&&z>21){
      const rim=ease((z-21)/19)*(1-neck)*ease((-y-22)/24)
      const angle=bell((x-51)/25,(y+76)/34)*rim*ease((x-24)/20)
      const chin=bell((x-25)/24,(y+103)/17)*rim*ease(x/19)
      const pad=bell((x-48)/18,(y+48)/23)*rim*ease((x-24)/17)*ease((z-41)/31)
      if(face===3){
        // Fill the cheek below the malar pad. Blend into the jaw
        // behind it without widening the smile or moving the ear.
        const side=bell((x-60)/17,(y+66)/30)*rim*ease((69-z)/18)*ease((x-24)/20)
        const turn=bell((x-33)/19,(y+101)/17)*rim*ease(x/15)
        x-=.63*side
        y-=0.08*turn
        const hollow=bell((x-51)/19,(y+49)/26)*rim*ease((z-48)/35)*ease((x-24)/20)
        z+=1.94*hollow
      }
      x+=(face===3?.83:1.18)*angle+(face===3?.52:.87)*chin
      y-=(face===3?.72:.88)*angle+.38*chin
      z+=(face===3?1.96:.61)*pad
    }
    // Draw in the side of the cheek more than the jaw below it.
    // The mandible turns inward below the corner of the mouth.
    if(taper&&y< -14&&z>17){
      const rim=ease((z-17)/24)*ease((-y-14)/15)*(1-neck)
      const outer=ease((x-34)/24)*rim
      const pad=bell((x-50)/19,(y+46)/24)*ease((z-51)/29)
      const angle=bell((x-60)/23,(y+68)/25)
      const chin=ease((mid-y-10)/21)*ease((65-x)/26)*rim
      const turn=bell((x-42)/17,(y+88)/18)*ease((x-34)/12)*rim
      const corner=expressive?(soft?3.1:2.6):-taper*(soft?.56:.28)
      x+=outer*(angle*corner-.86*taper*bell((y+35)/28,0))
      y-=length*chin+(soft?.28:1.37)*turn
      z+=outer*(2.05*pad-.42*angle)-(soft?.38:2.07)*chin*ease((z-74)/28)
    }
    // Round the underside without moving the tip. In profile soften
    // the turn below the lower lip but leave its contact loops alone.
    if(y<mid-9&&z>40&&x<50){
      const tip=ease((mid-y-9)/21)*ease((z-40)/27)
      const flank=bell((x-23)/14,(y+107)/18)*ease(x/15)*ease((50-x)/10)
      const hollow=bell(x/20,(y-mid+18)/9)*ease((z-79)/19)
      y+=tip*(face===0?2.22:soft?1.36:.58)*flank
      z+=hollow*(soft?.58:1.35)*ease((mid-y-9)/6)
      if(face===0)z-=1.57*bell(x/16,(y+103)/7)*ease((z-86)/15)
    }
    // Blend only the lateral projection of the helix and lobe towards
    // the fuller ear. Its crown depth must still match the skin shader.
    if(ear&&x>63&&z<36&&y<24&&y> -54){
      const pinna=ease((x-63)/12)*ease((36-z)/11)*ease((z+6)/11)*ease((24-y)/13)*ease((y+54)/9)
      x+=ear*pinna*(head.getInt16(at,true)/32-x)
    }
    // Carry the jaw into the neck before it flares inside the collar.
    if(throat&&y< -66&&z<49){
      x*=1+throat*ease((-y-66)/44)*ease((49-z)/32)
    }
    // Round the exposed tragus and ease the lower ear into the cheek.
    // Use the same local millimetres on both levels of detail.
    if((face===0||face===3)&&x>61&&z>8&&z<43&&y< -8&&y> -60){
      const male=face===0
      const tragus=bell((x-(male?78.6:75.6))/4.1,(y+22.8)/3.9)*bell((z-(male?24:28))/4.8,0)
      const roll=bell((x-(male?81:78.7))/3.3,(y+44)/4.7)*bell((z-18.8)/8,0)
      const root=bell((x-(male?72.6:70.8))/4.1,(y+44)/3.6)*bell((z-26.5)/6.4,0)
      x-=(male?1.77:1.19)*tragus
      y+=1.61*roll-.51*root
    }
    // Sample the resting contour here so the cheek, jaw and chin
    // controls retain their original travel on both meshes.
    const restX=x,restY=y,restZ=z
    // Evaluate every falloff on the same posed surface. Scaling the
    // contact loops together keeps the lips, lining and teeth registered.
    if(edit&&z>16&&y<22){
      const faceWeight=ease((z-64)/28)
      const socket=faceWeight*socketMask(x,y)
      const cheekbone=ease((z-27)/32)*ease((x-34)/25)*ease((-y-7)/17)*ease((55+y)/20)
      const jaw=ease((z-16)/35)*ease((x-28)/24)*ease((-y-39)/21)*ease((108+y)/26)
      const chin=ease((z-34)/44)*ease((65-x)/38)*ease((mid-y-14)/21)
      // Blend the nose and upper lip relative to the mouth line. Their
      // separation changes with face length and an open smile.
      const wing=faceWeight*ease(x/13)*ease((35-x)/15)*ease((-y-15)/14)*ease((y-mid-9)/17)
      const ridge=faceWeight*ease((14-x)/12)*ease((12-y)/24)*ease((53+y)/29)
      const lipWidth=faceWeight*ease((58-x)/28)*ease((23-y+mid)/14)*ease((35+y-mid)/25)
      const u=x/(span+pull+(face===1&&style.head===6&&mouth===0?1.41:0))
      const lipScale=u<1?u:1+(u-1)/(1+5*(u-1))
      x+=edit.cheeks*cheekbone+edit.jaw*jaw+eyeShift*socket+edit.nose*wing+edit.mouth*lipScale*lipWidth
      y+=edit.aperture*lidMovement(y,edit.height)*socket-edit.chin*chin
      z+=edit.bridge*ridge
    }
    // Identity-specific contours in mm. Unlike the complexion map these
    // are also visible in profile and on the reduced street mesh.
    if(style.head===7||style.head===8){
      const seven=style.head===7
      const front=ease((z-18)/40)
      const jaw=front*ease((x-11)/23)*bell((y+81)/22,0)
      const chin=front*ease((-y-78)/21)*ease((66-x)/41)
      x-=(seven?2.98:2.08)*jaw
      y+=(seven?1.8:-1.32)*chin
      z+=(seven?1.24:-.51)*chin
      const temple=ease((x-34)/19)*ease((78-x)/12)*bell((y+26)/22,0)
      x+=front*(seven?2.27:-1.18)*temple
    }
    if(style.head===3||style.head===4||style.head===7){
      const hollow=bell((x-span-pull-3.9)/4.9,(y-mid-lift-1.2)/5.3)
      z-=ease((z-68)/20)*smile*1.23*hollow
    }
    // The round portrait has a soft lower cheek that rolls into the
    // chin. Support its side and front together for three-quarter views.
    if(style.head===4&&face===1&&restY< -21&&restZ>40&&neck<1){
      const front=ease((restZ-40)/17)*(1-neck)
      const side=front*ease((restX-34)/16)*ease((-restY-21)/20)
      const chin=front*ease((mid-restY-15.5)/19)*ease((57-restX)/23)
      x+=2.03*side*bell((restX-54)/21,(restY+68)/17)
      z+=1.62*side*bell((restX-48)/19,(restY+54)/22)*ease((restZ-46)/25)
      y+=chin*(.63+1.88*bell((restX-31)/15,(restY+98)/17))
    }
    if(fit&&restY< -21&&restZ>40&&neck<1){
      const [breadth,drop,pad]=fit
      const front=ease((restZ-40)/17)*(1-neck)
      const side=front*ease((restX-34)/16)*ease((-restY-21)/20)
      const chin=front*ease((mid-restY-15.5)/19)*ease((59-restX)/34)
      x+=breadth*side*bell((restX-52)/27,(restY+72)/(face===1?34:24))
      y-=drop*chin
      z+=pad*side*bell((restX-48)/19,(restY+54)/22)*ease((restZ-46)/25)
    }
    if(outline&&y< -16&&z>16&&neck<.32&&!lip){
      const [cheekWidth,jawWidth,chinWidth,drop,pad]=outline
      // Evaluate once on the sculpted head before posing or skinning.
      // Fade behind the jaw, under the ears and up to the lip seam.
      const front=ease((z-16)/18)*ease((.32-neck)/.32)*ease((-y-16)/21)
      const ear=ease((x-57)/9)*ease((y+62)/13)*ease((41-z)/10)
      const side=front*(1-ear)*ease((x-35)/18)
      const chin=front*ease((z-36)/26)*ease((mid-y-19)/19)*ease((61-x)/26)
      const width=side*(cheekWidth*bell((x-58)/27,(y+45)/23)+jawWidth*bell((x-56)/26,(y+73)/21))
      const flank=chinWidth*chin*ease(x/25)
      z+=pad*side*bell((x-47)/23,(y+51)/23)*ease((z-38)/24)
      x+=width+flank
      y-=drop*chin
    }
    // Bend the existing pinna about its attachment to the skull. The
    // upper rim fans away from the cheek while the piercing stays put.
    // A longer lobe instead carries the entire piercing down with it.
    let earWeight=0
    if(style.ears&&x>66&&z> -5&&z<40&&y<27&&y> -64){
      const pinna=ease((40-z)/11)*ease((z+5)/12)*ease((27-y)/11)*ease((y+64)/15)
      earWeight=pinna*(liftLobe?ease((x-66)/8)*ease((-y-20)/18):clamp((x-71)/24)*ease((y+38)/22))
      x+=earWeight*spreadEar
      y+=earWeight*liftLobe
    }
    const offset=i*3
    verts[offset]=x;verts[offset+1]=y;verts[offset+2]=z
    const faceMask=clamp((z-43)/38)
    const brow=bell((x-30)/26,(y-9)/12)*faceMask
    const beard=faceMask*clamp((mid+22-y)/14)*(1-lip)
    const noseRed=faceMask*bell(x/15,(y+39)/11)
    const lower=faceMask*bell((x-31)/17,(y+10)/6)
    const root=clamp((y-(fringe?34:46))/22)
    const warmth=cheek*(detail===2?.45:.17)+.145*orbit+.115*noseRed+.061*lower
    const value=(.28+.72*ao)*(1.-.205*brow-.17*lower-.22*root)*(1.-.19*neck)
    const blink=clamp(((expressive?17:14)-Math.abs(y+1))/9)*clamp(((expressive?24:20)-Math.abs(x-31-eyeShift))/7)*faceMask
    const lipTone=lip*(1-.21*clamp(x/21))*(face%2===0?.67:.79)
    for(let side=1;side>=-1;side-=2){
      if(!x&&side<0){back[i]=front[i];continue}
      const sx=(x*side+drift)*.001
      const quirk=style.head===7?side*smile*1.86*bell((x-span-pull)/11,(y-mid-lift)/12)*ease((z-65)/22):0
      const sy=1.601+(y+side*tilt+quirk)*.001
      const vz=-(z+side*depthBias+(detail===3?.21*beard:0))*.001
      const v=k.v(neck>0?[2,1,neck]:!close&&blink>.02?[2,3,blink]:2,skin,sx,sy,vz,value)
      // Stable anatomical indices survive face changes, LOD and animation.
      // The two halves share the centre seam, written once on side +1.
      onVertex?.(i,side,v)
      if(side===1)front[i]=v
      else back[i]=v
      const p=v*3
      k.rgb[p]*=1-.264*lipTone+.025*cheek-.078*lower
      k.rgb[p+1]*=(1-.638*lipTone)*(1-warmth)
      k.rgb[p+2]*=(1-.488*lipTone)*(1-.64*warmth)
      if(!close&&detail===3){
        for(let c=p;c<p+3;c++)k.rgb[c]*=1-.55*beard
      }
      if(close){
        k.faceData[p]=1
        // Ear and lip masks never overlap. A negative weight lets the
        // portrait shader recover the ear's original texture coordinates.
        k.faceData[p+1]=earWeight?-earWeight:lip
        k.faceData[p+2]=ao
      }
    }
  }
  const indices=close?fine:coarse
  const browFaces:number[]=[]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    // Z is reversed in this rig. Reverse the front half's winding.
    k.ix.push(front[a],front[c],front[b],back[a],back[b],back[c])
    if(verts[3*a+2]>50&&verts[3*a+1]>-22&&verts[3*a+1]<65)browFaces.push(a*3,b*3,c*3)
  }
  // Sweep out to the shoulders. Following each ridge of the upper neck
  // straight down would leave vertical flutes at the collar. Weld both
  // midline vertices so lighting stays continuous across the throat.
  const base:number[]=[]
  const width=[63,56,67,55,61,54][face]
  for(const [side,upper] of [[1,front],[-1,back]] as const){
    let last=0,edge=0
    for(let j=0;j<collar.length;j++){
      const centre=j===0||j===collar.length-1
      let r=base[j]
      if(!centre||side===1){
        const a=Math.PI*j/(collar.length-1)
        const x=centre?0:side*width*Math.sin(a)
        const z=(.5*width+20)*Math.cos(a)-4
        r=k.v(1,skin,.001*x,1.398,-.001*z,.49)
        if(centre)base[j]=r
        if(close){
          k.faceData[r*3]=1
          k.faceData[r*3+1]=0
          k.faceData[r*3+2]=.62
        }
      }
      const top=upper[collar[j]]
      if(j){
        if(side===1)k.ix.push(last,edge,r,edge,top,r)
        else k.ix.push(last,r,edge,edge,r,top)
      }
      last=r;edge=top
    }
  }
  const vertex=(index:number):V=>[verts[3*index],verts[3*index+1],verts[3*index+2]]
  function browZ(x:number,y:number){
    let best=0
    for(let i=0;i<browFaces.length;i+=3){
      const a=browFaces[i],b=browFaces[i+1],c=browFaces[i+2]
      const dx=x-verts[a],dy=y-verts[a+1],u=verts[b]-verts[a],v=verts[b+1]-verts[a+1]
      const s=verts[c]-verts[a],t=verts[c+1]-verts[a+1],det=u*t-v*s
      if(Math.abs(det)<.00001)continue
      const l=(dx*t-dy*s)/det,r=(u*dy-v*dx)/det
      if(l<0||r<0||l+r>1)continue
      best=Math.max(best,(1-l-r)*verts[a+2]+l*verts[b+2]+r*verts[c+2])
    }
    return best||100-.012*x*x
  }
  function browPosition(x:number,y:number):[number,number]{
    if(!edit)return [x,y]
    const socket=socketMask(x,y)
    return [x+eyeShift*socket,y+edit.aperture*lidMovement(y,edit.height)*socket]
  }
  return {vertex,mid,eyeShift,browPosition,browZ,...mouthLine(k,front,back)}
}
