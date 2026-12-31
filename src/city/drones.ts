import * as T from 'three'
import { burstLimit, burstVolumes } from '../fireworks.ts'
import { causewayDroneSite, droneSites } from '../sites.ts'
import { clamp, midnight, type activeShow } from '../world.ts'

type Display=ReturnType<typeof activeShow>
const count=5000,tau=2*Math.PI
const gold=0xffb83d,cream=0xffecd0,red=0xff3431,rose=0xff3094,ice=0x83efff
const teal=0x16dfa8,blue=0x2865ff,purple=0x964bff
type Point=[number,number,number]
const still=0,glass=1,snow=2,garland=3,star=4,frost=5
type Lamp=[number,number,number,number,number,number]
type Pose={xyz:Float32Array;rgb:Uint8Array;cue:Uint8Array}

// Original in-game choreography. The announced starts are Hong Kong time.
// Fifteen minutes is the game's running time, not a published end time.
const evenings=['2026-12-30','2027-01-01'].flatMap(day=>
  [20,21].map(hour=>({start:Date.parse(day+'T'+hour+':00:00+08:00'),length:15*60*1000})))
function programme(now:number,display:Display){
  // A room rehearsal borrows its own start and duration. The official
  // midnight event and its countdown never schedule an extra performance.
  if(display?.start===midnight)return null
  if(display&&now>=display.start&&now<display.start+display.length)return display
  for(const show of evenings)if(now>=show.start&&now<show.start+show.length)return show
  return null
}

// Sample actual surfaces, with coordinates in metres. Each drone carries
// one RGB light. Lines and ribbons are point distributions, not textures.
class Formation {
  lights:Lamp[]=[]
  dot(x:number,y:number,z:number,colour:number,power=1,cue=still){
    this.lights.push([x,y,z,colour,power,cue])
  }
  path(n:number,colour:number,points:Point[],power=1){
    const d=[0]
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j]
      d.push(d[j-1]+Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]))
    }
    for(let i=0,j=1;i<n;i++){
      const s=(i+.5)/n*d[d.length-1]
      while(s>d[j])j++
      const a=points[j-1],b=points[j],t=(s-d[j-1])/(d[j]-d[j-1])
      this.dot(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,colour,power)
    }
  }
  // Several receding, gently broken bands of harbour light.
  water(y:number){
    const n=count-this.lights.length,rows=Math.ceil(n/112)
    for(let i=0;i<n;i++){
      const j=i%rows,t=(i+.5)/n,x=(t*2-1)*(113-2*j)
      const crest=Math.sin(8*tau*t+j*.62)+1.5*Math.sin(2*tau*t-j*.48)
      this.dot(x,y-j*2.3+crest,20-j*6,j%3===0?ice:j%3===1?teal:blue,.36+.26*Math.cos(j+19*t))
    }
  }
  finish():Pose{
    if(this.lights.length!==count)throw Error('Unexpected drone count')
    // Match the two formations in equal-sized strips, then by height.
    // Neighbouring LEDs take short paths instead of crossing the whole bay.
    this.lights.sort((a,b)=>a[0]-b[0])
    const xyz=new Float32Array(count*3),rgb=new Uint8Array(count*3),cue=new Uint8Array(count)
    for(let i=0;i<count;i+=100){
      const strip=this.lights.slice(i,i+100).sort((a,b)=>a[1]-b[1])
      for(let j=0;j<strip.length;j++){
        const [x,y,z,c,power,effect]=strip[j],k=(i+j)*3
        xyz[k]=x;xyz[k+1]=y;xyz[k+2]=z
        rgb[k]=(c>>16)*power;rgb[k+1]=(c>>8&255)*power;rgb[k+2]=(c&255)*power
        cue[i+j]=effect
      }
    }
    return {xyz,rgb,cue}
  }
}

function ferry(f:Formation){
  // Double-ended green hull, open saloons and a broad curved upper roof.
  for(let i=0;i<98;i++)for(let j=0;j<10;j++){
    const u=2*i/97-1,v=j/9
    f.dot(u*(79+27*Math.sqrt(v)),-44+22*v+6*u**4,(10+6*v)*(1-u**6),
      j===9?cream:j===0?gold:teal,j===0||j===9?1:.62)
  }
  for(let deck=0;deck<2;deck++){
    const y=-21+deck*22,w=deck?94:100
    for(let i=0;i<105;i++){
      const u=i/52-1,bend=u**4
      f.dot(w*u,y+5*bend,15-12*bend,cream)
      f.dot(w*u,y+4+5*bend,15-12*bend,deck?cream:teal)
      f.dot(w*u,y+19+3*bend,15-12*bend,cream)
    }
    for(let i=0;i<23;i++){
      const u=i/11-1,bend=u**4
      for(let j=0;j<7;j++)f.dot(w*u,y+6+1.95*j+4*bend,15-12*bend,cream,.84)
      if(i<22)for(let j=0;j<3;j++)f.dot(w*(u+.026+.02*j),y+13+4*bend,8-10*bend,gold,.72)
    }
  }
  for(let i=0;i<98;i++)for(let j=0;j<6;j++){
    const u=2*i/97-1
    f.dot(96*u,22+2*u**4-1.5*((j-2.5)/2.5)**2,(j-2.5)*5*(1-.78*u**4),j===5?cream:teal,.86)
  }
  for(const side of [-1,1]){
    const x=side*68
    f.path(52,cream,[[x-17,23,8],[x-14,37,7],[x+14,37,7],[x+17,23,8]])
    for(let j=-2;j<=2;j++)f.path(6,gold,[[x+j*5,24,7],[x+j*5,36,7]])
    f.path(50,gold,[[x,38,0],[x,63,0],[x-side*45,26,0]],.68)
    for(const cx of [35,84])for(let j=0;j<26;j++){
      const a=tau*j/26
      f.dot(side*cx+5.7*Math.sin(a),-8+5.7*Math.cos(a),18,j%7<2?cream:red)
    }
  }
  for(let i=0;i<22;i++)for(let j=0;j<14;j++){
    const a=i*tau/22
    f.dot(9*Math.sin(a),24+2*j,9*Math.cos(a),j>10?red:j>8?cream:blue,i<6||i>16?1:.48)
  }
  for(let i=0;i<164;i++){
    const u=i/164,a=i*2.4
    f.dot(49*u+6*Math.sin(a),53+15*u+u*5*Math.cos(a),7*Math.cos(a),ice,.6-.43*u)
  }
  f.water(-52)
}

function bauhinia(f:Formation){
  for(let petal=0;petal<5;petal++){
    const a=petal*tau/5+.11,s=Math.sin(a),c=Math.cos(a)
    for(let row=0;row<35;row++)for(let col=0;col<24;col++){
      const t=(row+.5)/35,u=2*col/23-1
      const width=36*Math.sin(Math.PI*t)**.64*(.52+.7*t)
      const x=width*u+24*t*t,y=10+88*t-11*u*u*t
      const edge=col===0||col===23||row===34,vein=col===11||col===12
      const colour=edge?0xffb5eb:vein?cream:row<10?red:col<11?rose:0xf42bbb
      f.dot(x*c+y*s,y*c-x*s,23*t*t-15*t+9*u*u+7*Math.sin(a+3*t),
        colour,edge||vein?1:.42+.41*t)
    }
    for(let j=0;j<46;j++){
      const t=j/46
      f.dot(34*t*Math.sin(a+.46*t),34*t*Math.cos(a+.46*t),12+20*t,j>=40?cream:gold)
    }
  }
  const n=count-f.lights.length
  for(let i=0;i<n;i++){
    const y=2*(i+.5)/n-1,r=Math.sqrt(1-y*y),a=i*2.4
    f.dot(16*r*Math.sin(a),16*y,8+13*r*Math.cos(a),i%5?gold:cream)
  }
}

function butterfly(f:Formation){
  for(const side of [-1,1]){
    for(const lower of [false,true]){
      const w=lower?28:39,h=lower?25:35
      for(let i=0;i<w;i++)for(let j=0;j<h;j++){
        const u=(i+.5)/w,v=j*2/(h-1)-1
        const r=(7+(lower?24:32)*Math.sin(Math.PI*u*.94))*Math.sqrt(1-u**5)
        const y=(lower?-1:1)*(10+u*(lower?39:57)+v*r)
        const eye=Math.hypot((u-.73)*6.1,(v-.04)*2.15)
        const stripe=(i+Math.round(v*3))%8===0
        const tint=eye<.44?purple:eye<.74?gold:eye<.98?cream:stripe?blue:lower?purple:teal
        const rim=j===0||j===h-1||i===w-1
        f.dot(side*(6+(lower?73:100)*u),y,8*u+17*u*u-6*v*v,rim?ice:tint,
          rim||eye<.98?1:stripe?.81:.38+.49*u)
      }
    }
    f.path(34,gold,[[side*3,30,0],[side*13,51,4],[side*25,58,10],[side*31,53,12]])
    f.path(32,ice,[[side*66,-52,16],[side*75,-84,21],[side*54,-61,9]])
  }
  const n=count-f.lights.length
  for(let i=0;i<n;i++){
    const u=i/n,a=i*2.4,r=2.9+4.1*Math.sin(Math.PI*u)
    f.dot(r*Math.cos(a),-48+83*u,9+r*Math.sin(a),i%7?gold:cream,.85)
  }
}

function junk(f:Formation){
  for(let sail=0;sail<3;sail++){
    const mast=[-65,-11,47][sail],width=[42,54,48][sail],height=[84,126,102][sail]
    f.path(69,gold,[[mast,-37,0],[mast,height-29,0]])
    for(let i=0;i<26;i++)for(let j=0;j<38;j++){
      const u=i/25,v=j/37
      const edge=1-.44*v*v+.13*Math.sin(Math.PI*v)
      const x=mast+(u-.35)*width*edge+9*Math.sin(Math.PI*v)
      const y=-32+height*v-14*u*v+6*u*u
      const rib=j%6===1,cord=i===0||i===25||j===37
      f.dot(x,y,9+13*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)+sail*3,
        cord?gold:rib?0xff9922:red,cord?1:rib?.95:.54+.25*u)
    }
  }
  for(let i=0;i<98;i++)for(let j=0;j<9;j++){
    const u=i*2/97-1,v=j/8
    f.dot(u*(81+27*v),-62+20*v+12*u**4+5*u,17*(1-u**4),
      j===8?cream:j===0?red:i%8<3&&j>3?gold:purple,j===8||i%8<3||j===0?1:.38)
  }
  f.path(81,cream,[[-106,-30,0],[-65,54,0],[-11,97,0]],.63)
  f.path(76,cream,[[47,71,0],[108,-27,0],[116,-22,0]],.63)
  f.water(-67)
}

// Glass and baubles are closed surfaces. Each bank sees its own rim
// through the shader, with clear space for the hanging ornaments inside.
function globe(f:Formation){
  for(let i=0;i<1800;i++){
    const h=1-1.73*(i+.5)/1800,r=86*Math.sqrt(1-h*h),a=i*2.399963
    f.dot(r*Math.cos(a),11+86*h,r*Math.sin(a),i%9?ice:cream,1,glass)
  }
  for(let j=0;j<8;j++)for(let i=0;i<100;i++){
    const a=tau*(i+.5*(j%2))/100,r=[58,60,58,55,55,61,63,64][j]
    const hue=j===3||j===4?red:j===1||j===6?cream:gold
    f.dot(r*Math.cos(a),[-53,-56,-59,-64,-72,-77,-80,-83][j],r*Math.sin(a),hue,.91)
  }
  // Three suspended baubles, each with a foil band, cap and thread.
  for(const side of [-1,0,1]){
    const x=side*48,y=side?31:-7,r=side?14:23,n=side?372:744
    const hue=side<0?teal:side?0xff8c21:red
    for(let i=0;i<n;i++){
      const h=1-2*(i+.5)/n,a=i*2.399963,q=r*Math.sqrt(1-h*h)
      const stripe=Math.abs(h-.19*Math.sin(a*5))<.105
      f.dot(x+q*Math.cos(a),y+h*r,q*Math.sin(a),stripe?cream:hue,stripe?1:.66+.23*h)
    }
    const ceiling=11+Math.sqrt(86*86-x*x)
    for(let i=0;i<52;i++){
      const a=i*tau/26
      f.dot(x+4*Math.cos(a),y+r+Math.floor(i/26)*2,4*Math.sin(a),gold)
      f.dot(x,y+r+2+(ceiling-y-r-2)*i/52,0,cream,.58)
    }
  }
  // The shader moves only these 600 lamps, each within a glass chord.
  for(let i=0;i<600;i++){
    const r=76*Math.sqrt((i+.5)/600),a=i*2.399963,h=Math.sqrt(77*77-r*r)
    const low=Math.max(-50,11-h),y=low+(11+h-low)*((i*.754877666)%1)
    f.dot(r*Math.cos(a),y,r*Math.sin(a),i%4?cream:ice,.75,snow)
  }
}

function fir(f:Formation){
  // Three scalloped skirts and three helices, each with its own string
  // of red, turquoise and amber lamps. Shadows separate the branches.
  for(let layer=0;layer<3;layer++){
    const apex=64-layer*33,height=53+7*layer,radius=39+22*layer
    const n=[630,840,980][layer],bulbs=[250,310,390][layer]
    for(let i=0;i<n;i++){
      const t=Math.sqrt((i+.5)/n),a=i*2.399963
      const tip=Math.cos(14*a+layer*1.4)*t*t
      const r=radius*(.07+.93*t)+2.6*tip
      f.dot(r*Math.sin(a),apex-height*t-2.9*tip,r*Math.cos(a),
        t>.952?ice:i%5?0x09e17e:teal,t>.952?.83:.38+.22*t)
    }
    for(let i=0;i<bulbs;i++){
      const u=i/bulbs,t=.31+.57*u,a=tau*1.27*u+layer*2.2
      const r=radius*(.07+.93*t)+4
      const hue=[red,gold,0x54beff,rose][Math.floor(u*8+layer)%4]
      f.dot(r*Math.sin(a),apex-height*t,r*Math.cos(a),i%13?hue:cream,.86,garland)
    }
    for(let j=0;j<5;j++)for(let i=0;i<20;i++){
      const a=tau*j/5+1.27*layer,b=i*2.399963,h=1-2*(i+.5)/20,r=3.8*Math.sqrt(1-h*h)
      const d=radius*.93+1
      f.dot(d*Math.sin(a)+r*Math.sin(b),apex-height*.9+h*3.8,d*Math.cos(a)+r*Math.cos(b),
        [gold,red,rose,cream,blue][(j+layer)%5])
    }
  }
  // A bevelled five-pointed star and two pairs of smaller glints.
  for(const side of [-1,1])for(let j=0;j<10;j++)for(let i=0;i<24;i++){
    const a=j*tau/10,b=a+tau/10,u=(i%8+.5)/8,v=.36+.32*Math.floor(i/8)
    const r=(j%2?10:23)*(1-u),s=(j%2?23:10)*u
    f.dot(v*(r*Math.sin(a)+s*Math.sin(b)),82+v*(r*Math.cos(a)+s*Math.cos(b)),
      side*(2+8*(1-v)),i>=16?gold:0xff8a0e,i>=16?.92:.46,star)
  }
  for(const side of [-1,1])for(const upper of [0,1])for(let i=0;i<80;i++){
    const a=tau*i/80,r=3+8*Math.cos(2*a)**8
    f.dot(side*(upper?53:86)+r*Math.cos(a),(upper?59:5)+r*Math.sin(a),side*8,
      upper?cream:gold,.8,star)
  }
  for(let i=0;i<200;i++){
    const a=i*2.399963
    f.dot(10*Math.cos(a),-90+24*i/200,10*Math.sin(a),0xfd8737,.74)
  }
  for(let i=0;i<300;i++){
    const a=i*tau/100
    f.dot(39*Math.cos(a),-91+Math.floor(i/100)*1.6,39*Math.sin(a),i%9?gold:cream,.82)
  }
}

function crystal(f:Formation){
  // Concentric hexagonal facets catch the light at different depths.
  for(let j=0;j<8;j++)for(let i=0;i<100;i++){
    const a=i*tau/100,q=(a+tau/12)%(tau/6)-tau/12
    const r=(7+(j%4)*5)/Math.cos(q)
    f.dot(r*Math.sin(a),r*Math.cos(a),(j<4?1:-1)*(13-3*(j%4)),
      j%4===3?cream:j%2?ice:blue,.87,frost)
  }
  for(let arm=0;arm<6;arm++){
    const a=tau*arm/6,c=Math.cos(a),s=Math.sin(a)
    const beam=(u:number,v:number,z:number,hue:number,power=1)=>
      f.dot(s*u+c*v,c*u-s*v,z,hue,power,frost)
    for(let i=0;i<50;i++)for(let j=0;j<8;j++){
      const u=20+1.39*i,b=tau*j/8,r=3.6+1.3*Math.cos(i*.32)
      beam(u,r*Math.sin(b),r*1.75*Math.cos(b),j%4?0x31acff:cream,j%4?.67:1)
    }
    for(const side of [-1,1])for(const level of [0,1])for(let i=0;i<25;i++){
      const u=i/24,t=35+level*22+u*(21-level*5),v=side*u*(30-level*9)
      beam(t,v,7*Math.sin(Math.PI*u),ice)
      beam(t+2.2,v,-7*Math.sin(Math.PI*u),level?0xb28bff:0x438bff)
    }
    for(let i=0;i<100;i++){
      const q=i/25,t=q%1
      beam(92+10*(q<2?q-1:3-q),(q<2?1:-1)*7*(Math.floor(q)%2?1-t:t),
        4*Math.sin(q*Math.PI),i%7?ice:cream,.94)
    }
  }
}

function year(f:Formation){
  // Short round tubes of light give the lettering a readable edge and depth.
  const two:Point[]=[[-20,21,0],[-16,29,0],[-9,33,0],[11,33,0],[19,26,0],[20,16,0],
    [15,7,0],[-19,-27,0],[-19,-33,0],[21,-33,0]]
  const seven:Point[]=[[-21,33,0],[21,33,0],[21,29,0],[-10,-33,0]]
  for(let digit=0;digit<4;digit++){
    const x=(digit-1.5)*55,c=[0xff609f,ice,gold,0xd387ff][digit]
    const line=new Formation()
    if(digit===1)for(let i=0;i<86;i++){
      const a=i*tau/86
      line.dot(20*Math.sin(a),33*Math.cos(a),0,c)
    }else line.path(86,c,digit===3?seven:two)
    for(let i=0;i<86;i++){
      const [u,v]=line.lights[i],a=line.lights[i?i-1:digit===1?85:0],b=line.lights[i<85?i+1:digit===1?0:85]
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
      for(let j=0;j<8;j++){
        const t=j*tau/8,r=3.5*Math.cos(t)
        f.dot(x+u-r*Math.sin(angle),42+v+r*Math.cos(angle),3.5*Math.sin(t),c,j<5?.91:.47)
      }
    }
  }
  // The bank tower's diagonals, the harbour wheel and the lit spire.
  f.path(144,ice,[[-63,-57,4],[-63,-17,4],[-53,-6,4],[-42,-21,4],[-42,-57,4],
    [-63,-38,4],[-42,-21,4],[-63,-17,4],[-42,-40,4],[-63,-57,4]])
  f.path(106,cream,[[40,-57,-6],[40,-19,-6],[44,-9,-6],[54,-9,-6],[58,-19,-6],[58,-57,-6]])
  for(let j=0;j<9;j++)f.path(21,ice,[[41+j*2,-56,-6],[41+j*2,-20,-6]],.46)
  for(let i=0;i<176;i++){
    const a=i*tau/176
    f.dot(-8+16*Math.sin(a),-39+16*Math.cos(a),12,i%11?red:cream)
  }
  for(let j=0;j<12;j++){
    const a=j*tau/12
    f.path(8,rose,[[-8,-39,12],[-8+16*Math.sin(a),-39+16*Math.cos(a),12]],.62)
  }
  for(let i=0;i<24;i++){
    const x=i*9.1-106
    if(x>-67&&x<-39||x>-29&&x<13||x>36&&x<62)continue
    const h=12+14*Math.sin(i*4.21)**2
    f.path(32,i%2?ice:gold,[[x,-57,0],[x,-57+h,0],[x+6,-57+h,0],[x+6,-57,0]],.7)
  }
  f.water(-61)
}

const poses=[ferry,bauhinia,butterfly,junk,globe,fir,crystal,year]
const vertexShader=`
  attribute vec3 nextPosition,sourceRGB,targetRGB;
  attribute float sourceCue,targetCue;
  uniform vec2 textPose;
  uniform float progress,seconds,level,pixels,fold,motion,spread,flight;
  uniform int burstCount;
  uniform vec4 burstBounds[${burstLimit}];
  uniform float burstGlow[${burstLimit}];
  varying vec3 light;
  void main(){
    float id=float(gl_VertexID);
    float lag=.12*fract(id*.618034);
    float t=smoothstep(lag,lag+.88,progress);
    float arc=4.*t*(1.-t);
    vec3 p=mix(position,nextPosition,t);
    // Both waterfronts see the same figure at the same bearing. Reflect
    // only the typography when reading it from behind the formation.
    if(dot(modelMatrix[2].xyz,cameraPosition-modelMatrix[3].xyz)<0.)
      p.x-=2.*mix(textPose.x*position.x,textPose.y*nextPosition.x,t);
    p.y+=arc*(5.+6.*sin(id*.024));
    p.z+=arc*8.*sin(id*2.4);
    // Ease each effect to zero in transit. The two poses share just
    // one travelling dot, including the flakes inside the glass.
    float cue=t<.5?sourceCue:targetCue;
    float weight=1.-arc;
    float shine=1.;
    if(cue==${snow}. && motion>0.){
      vec3 home=t<.5?position:nextPosition;
      float h=sqrt(max(1.,77.*77.-dot(home.xz,home.xz)));
      float low=max(-50.,11.-h),lengthY=11.+h-low;
      float u=fract((home.y-low)/lengthY-seconds*(.063+.032*fract(id*.381966)));
      p.y+=(low+u*lengthY-home.y)*weight;
      shine=smoothstep(0.,.12,min(u,1.-u));
    }else if(cue==${garland}.){
      float run=atan(p.z,p.x)*2.+p.y*.063+seconds*2.;
      shine=1.+motion*(.84*pow(.5+.5*sin(run),4.)-.18);
    }else if(cue==${star}.){
      shine=1.+motion*.22*sin(seconds*1.8+p.x*.026);
    }else if(cue==${frost}.){
      float run=length(p.xy)*.115-seconds*2.16;
      shine=1.+motion*(.78*pow(.5+.5*cos(run),5.)-.19);
    }
    // Fold each wing around the body. The rig stays fixed over the water.
    float angle=fold*sign(p.x)*smoothstep(4.,17.,abs(p.x));
    p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
    vec4 world=modelMatrix*vec4(p,1.);
    float returning=0.;
    vec3 lightColour=mix(sourceRGB,targetRGB,t);
    if(flight>0.){
      // Five groups of a thousand peel away in staggered arcs. Each has
      // its own 25 x 40 landing grid. Heights are in the harbour frame so
      // even the tilted Hung Hom and Causeway Bay rigs finish level.
      float band=floor(id*.001)-2.;
      float lane=mod(id,1000.);
      float row=mod(lane,40.),col=floor(lane/40.);
      float wait=.073*abs(band)+.108*row/39.+.026*col/24.;
      float u=clamp((flight-wait)/.72,0.,1.);
      returning=smoothstep(0.,1.,u);
      float bow=4.*returning*(1.-returning);
      float turn=band*1.256637+u*2.45;
      vec2 berth=vec2(band*38.+(col-12.)*1.23,(row-19.5)*1.35);
      vec2 offset=vec2(13.*sin(turn)+band*4.,32.*cos(turn));
      vec2 path=mix(p.xz,berth,returning)+bow*offset;
      world.xz=(modelMatrix*vec4(path.x,0.,path.y,1.)).xz;
      world.xz+=modelMatrix[1].xz*p.y*(1.-returning);
      world.y=mix(world.y,6.,smoothstep(.13,1.,u))+bow*(18.-row*.26);
      // Dim each row as it reaches the water. Keep the leading edge of
      // the ribbon bright while the formation compresses in projection.
      vec3 beacon=mix(vec3(.12,.79,1.),vec3(1.,.57,.12),mod(band,2.));
      lightColour=mix(lightColour,beacon,smoothstep(.12,.76,returning));
      float ribbon=.38+.62*pow(.5+.5*cos(row*.48-u*8.),4.);
      shine=mix(shine,ribbon,returning);
    }
    vec4 view=viewMatrix*world;
    if(cue==${glass}.){
      vec3 n=normalize(normalMatrix*(p-vec3(0.,11.,0.)));
      float rim=1.-smoothstep(.04,.46,abs(dot(n,normalize(view.xyz))));
      shine=.11+rim*(1.1+motion*.18*sin(atan(p.y-11.,p.x)*3.-seconds*1.8));
    }
    gl_Position=projectionMatrix*view;
    float density=.5*pixels*projectionMatrix[1][1]*spread/max(1.,-view.z);
    // On the far bank a whole bauble can cover just six pixels. Narrow
    // the glow there to keep its colour separate from the white thread.
    float minimum=2.+1.3*smoothstep(.15,.65,density);
    gl_PointSize=clamp(3.85*density,minimum,13.);
    float gain=level*(1.-.68*arc)*(.92+motion*.08*sin(id*.24+seconds*1.17));
    // Only dim LEDs that overlap a live burst along this spectator's ray.
    // Use the strongest overlap, never multiply several masks together.
    if(burstCount>0){
      vec3 sight=normalize(world.xyz-cameraPosition);
      float cover=0.;
      for(int i=0;i<${burstLimit};i++){
        if(i>=burstCount)break;
        vec4 shell=burstBounds[i];
        vec3 d=shell.xyz-cameraPosition;
        float along=dot(sight,d);
        if(along<=0.)continue;
        vec3 miss=d-sight*along;
        float r=dot(miss,miss)/(shell.w*shell.w);
        cover=max(cover,burstGlow[i]*(1.-smoothstep(.48,1.55,r)));
      }
      gain*=1.-.58*cover;
    }
    gain*=(1.-.59*returning)*(1.-smoothstep(.83,1.,returning));
    light=lightColour*gain*mix(1.,shine,weight)*min(1.,density*1.62);
  }`
const fragmentShader=`
  varying vec3 light;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=dot(p,p);
    gl_FragColor=vec4(light*(1.54*exp2(-16.*r)+.21*exp2(-4.4*r)),1.);
  }`

// The second formation shares the same clock and CPU pose data. Leave it
// unallocated for an ordinary walk or a scheduled Hung Hom performance.
// Fold a gold shooting star along the centre of a curved rainbow tail.
function comet(f:Formation){
  for(let band=0;band<5;band++)for(let i=0;i<500;i++){
    const t=(i+.5)/500,a=i*2.399963
    f.dot(-113+157*t,-57+88*t+19*Math.sin(3*t)+(band-2)*(21-16*t)+2.2*Math.sin(a),
      22*Math.sin(Math.PI*t)+5*Math.cos(a),[purple,blue,ice,gold,rose][band],.35+.63*t,star)
  }
  for(let j=0;j<10;j++)for(let i=0;i<250;i++){
    const a=j*tau/10+.15,b=a+tau/10,t=(i%25+.5)/25,u=.19+.09*Math.floor(i/25)
    const r=(j%2?28:64)*(1-t),q=(j%2?64:28)*t
    f.dot(49+u*(r*Math.sin(a)+q*Math.sin(b)),27+u*(r*Math.cos(a)+q*Math.cos(b)),
      (j%2?-1:1)*16*(1-u),i>224?cream:i<125?0xff6010:gold,i>224?1:.68,star)
  }
}

function present(f:Formation){
  // Four side panels, a lid band and woven scarlet loops.
  for(let side=0;side<4;side++)for(let i=0;i<40;i++)for(let j=0;j<25;j++){
    const u=i/39-.5,h=j/24,w=h>.77?65:60,a=side*tau/4+.31
    const trim=j===0||j===19||j===24||i===0||i===39
    const ribbon=Math.abs(u)<.081
    f.dot(w*(Math.sin(a)+2*u*Math.cos(a)),h*107-72,w*(Math.cos(a)-2*u*Math.sin(a)),
      trim?cream:ribbon?gold:h>.77?red:side%2?blue:teal,trim||ribbon?.94:.58)
  }
  for(const side of [-1,1])for(let i=0;i<500;i++){
    const a=i*tau/500,b=i*2.399963
    f.dot(side*(31+29*Math.cos(a)+4*Math.sin(b)),59+17*Math.sin(a)+15*Math.cos(a)+3*Math.cos(b),
      14*Math.sin(a)+4*Math.sin(b),i%7?rose:cream,.98,star)
  }
}

function valentines(f:Formation){
  for(let i=0;i<count;i++){
    const a=(i+.5)*tau/count,b=i*2.399963,t=.5+.5*Math.cos(b)
    const r=i%3===0?.78+.055*t:.96+.058*t
    f.dot(r*95*Math.sin(a)**3,12+r*5.85*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)),
      14*Math.sin(b)+9*Math.cos(2*a),i%3===0?gold:t>.9?cream:t<.3?red:rose,.76,star)
  }
}

// A green double-decker with a bowed roof, two open saloons, a trolley
// pole and four wheels. Keep separate depth planes for the far windows.
function tram(f:Formation){
  for(let deck=0;deck<2;deck++){
    const base=-48+deck*50
    for(let j=0;j<8;j++)for(let i=0;i<104;i++){
      const x=(i/103-.5)*178
      f.dot(x,base+j*2.1,18-.00044*x*x,j===0||j===7?cream:j===3?gold:teal,.73)
    }
    for(let i=0;i<13;i++){
      const x=-87+14.5*i
      f.path(29,cream,[[x,base+15,17],[x,base+49,17]],.87)
      if(i<12)for(let j=0;j<5;j++)for(let k=0;k<8;k++)
        f.dot(x+2+2.5*j,base+22+3*k,-17,i%3===1?gold:0xff7933,.45)
    }
    f.path(142,gold,[[-89,base+45,17],[89,base+45,17]],.84)
    for(const sign of [-1,1]){
      f.path(68,teal,[[sign*89,base,18],[sign*91,base+49,15],[sign*91,base+49,-18]])
      f.path(35,cream,[[sign*82,base+15,18],[sign*82,base+48,18]])
    }
  }
  f.path(192,cream,[[-94,52,17],[-82,59,17],[80,59,17],[94,52,17]])
  f.path(96,ice,[[-6,59,0],[49,92,0],[59,92,0]])
  f.path(124,gold,[[-106,94,0],[106,94,0]],.56)
  for(const x of [-63,-43,43,63])for(let i=0;i<78;i++){
    const a=i*tau/78
    f.dot(x+8*Math.sin(a),-58+8*Math.cos(a),13+3*Math.sin(3*a),i%6?blue:cream,.83)
  }
  const n=count-f.lights.length
  for(let i=0;i<n;i++){
    const x=218*i/n-109
    f.dot(x,-68-(i%2)*6,i%2?-22:19,i%2?blue:ice,.75,star)
  }
}

function lantern(f:Formation){
  for(let rib=0;rib<50;rib++)for(let i=0;i<74;i++){
    const a=tau*rib/50,b=(i/73-.5)*2.55,r=76*Math.cos(b)*(1-.04*Math.cos(10*a))
    const trim=i===5||i===68||rib%5===0
    f.dot(r*Math.sin(a),12+53*Math.sin(b),r*Math.cos(a),
      trim?gold:i<9||i>64?rose:red,trim?.86:.57,trim?star:still)
  }
  for(const y of [-44,68])for(let i=0;i<260;i++){
    const a=i*tau/130
    f.dot(24*Math.sin(a),y+(i<130?3:-3),24*Math.cos(a),cream,.68)
  }
  f.path(100,gold,[[0,71,0],[0,92,0]],.7)
  for(let i=0;i<680;i++){
    const a=tau*(i%20)/20,t=Math.floor(i/20)/33
    f.dot(Math.sin(a)*(7+8*t)+8*t*t,-47-50*t,9*Math.cos(a),i%4?red:gold,.5,star)
  }
}

const partner=[bauhinia,comet,junk,crystal,present,valentines,fir,butterfly]
const causeway=[tram,junk,ferry,butterfly,comet,crystal,globe,lantern]
type Pattern=typeof ferry
function lightRig(scene:T.Object3D,shape:(pattern:Pattern)=>Pose,volumes:ReturnType<typeof burstVolumes>){
  // Only two keyframes live on the GPU. No per-frame particle uploads.
  const geometry=new T.BufferGeometry()
  const attr=(key:string,colour=false)=>{
    const data=colour?new Uint8Array(count*3):new Float32Array(count*3)
    const a=new T.BufferAttribute(data,3,colour)
    geometry.setAttribute(key,a)
    return a
  }
  const from=attr('position'),to=attr('nextPosition'),a=attr('sourceRGB',true),b=attr('targetRGB',true)
  const sourceCue=new T.Uint8BufferAttribute(new Uint8Array(count),1)
  const targetCue=new T.Uint8BufferAttribute(new Uint8Array(count),1)
  geometry.setAttribute('sourceCue',sourceCue)
  geometry.setAttribute('targetCue',targetCue)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),170)
  const uniforms={...volumes,progress:{value:0},seconds:{value:0},level:{value:0},pixels:{value:0},fold:{value:0},motion:{value:0},spread:{value:1},flight:{value:0},textPose:{value:new T.Vector2()}}
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    depthWrite:false,transparent:true,blending:T.AdditiveBlending})
  const fleet=new T.Points(geometry,material)

  fleet.renderOrder=4
  fleet.visible=false
  scene.add(fleet)
  let current:Pattern|undefined
  function frame(patterns:Pattern[],index:number){
    const pattern=patterns[index],next=patterns[(index+1)%patterns.length]
    if(pattern===current)return
    const start=shape(pattern),end=shape(next)
    from.set(start.xyz);to.set(end.xyz);a.set(start.rgb);b.set(end.rgb)
    sourceCue.set(start.cue);targetCue.set(end.cue)
    from.needsUpdate=to.needsUpdate=a.needsUpdate=b.needsUpdate=true
    sourceCue.needsUpdate=targetCue.needsUpdate=true
    uniforms.textPose.value.set(+(pattern===year),+(next===year))
    current=pattern
  }
  return {fleet,uniforms,frame,dispose(){
    fleet.removeFromParent()
    geometry.dispose()
    material.dispose()
  }}
}

export function drones(scene:T.Object3D,volumes=burstVolumes()){
  const cache=new Map<Pattern,Pose>()
  const shape=(pattern:Pattern)=>{
    let pose=cache.get(pattern)
    if(!pose){
      const f=new Formation()
      pattern(f)
      pose=f.finish()
      cache.set(pattern,pose)
    }
    return pose
  }
  const main=lightRig(scene,shape,volumes)
  let second:ReturnType<typeof lightRig>|undefined
  let east:ReturnType<typeof lightRig>|undefined
  function hungHom(){
    const fleet=main.fleet
    // Near the centroid of the four HK1980 projected MDN 252/2026 points.
    fleet.position.set(-1150,202,278)
    fleet.rotation.set(.18,1.39,0,'YXZ')
    fleet.scale.setScalar(.875)
    fleet.name='Hung Hom • 5,000 lights'
  }
  hungHom()
  let paired=false
  let end=0,lastFrame=0
  let recall:{start:number;duration:number;flight:number;level:number}|undefined
  function setFlight(rig:typeof main,flight:number,level:number,pixels:number){
    rig.fleet.visible=true
    rig.uniforms.flight.value=flight
    rig.uniforms.level.value=level
    rig.uniforms.pixels.value=pixels
    // The LEDs can leave the formation sphere all the way down to the
    // water, including when the viewer is aboard a nearby ferry.
    rig.fleet.geometry.boundingSphere!.radius=flight?
      Math.hypot(rig.fleet.position.y/rig.fleet.scale.y+18,154):170
  }
  function update(now:number,display:Display,reduced:boolean,pixels:number){
    const show=programme(now,display)
    main.fleet.visible=!!show
    if(second)second.fleet.visible=false
    if(east)east.fleet.visible=false
    if(!show){
      // A host can end a rehearsal mid-figure. Close that frame locally,
      // without extending the room clock or replaying it for a late join.
      if(paired&&second&&east&&!display&&!reduced&&now>=lastFrame&&now<end){
        if(!recall&&now-lastFrame<1000){
          const u=main.uniforms,flight=u.flight.value
          recall={start:now,duration:Math.min(end-now,4000*(1-flight)),flight,level:u.level.value}
        }
        if(recall&&now>=recall.start&&now<recall.start+recall.duration){
          const t=(now-recall.start)/recall.duration
          const flight=recall.flight+(1-recall.flight)*t
          const level=recall.level*clamp((1-t)*4,0,1)
          setFlight(main,flight,level,pixels)
          setFlight(second,flight,level,pixels)
          setFlight(east,flight,level,pixels)
          return
        }
      }
      end=0
      recall=undefined
      return
    }
    recall=undefined
    end=show.start+show.length
    lastFrame=now
    const harbour=show===display
    if(harbour!==paired){
      paired=harbour
      if(harbour){
        second??=lightRig(scene,shape,volumes)
        for(const [i,rig] of [main,second].entries()){
          const p=droneSites[i],fleet=rig.fleet
          fleet.position.set(p.x,p.y,p.z)
          fleet.rotation.set(0,-.69,0,'YXZ')
          fleet.scale.setScalar(.82)
          fleet.name=i?'Victoria Harbour • West':'Victoria Harbour • East'
        }
        // Farther back, a larger formation and proportional point size
        // keep the tram windows visible from both the promenade and ferry.
        east??=lightRig(scene,shape,volumes)
        const site=causewayDroneSite
        east.fleet.position.set(site.x,site.y,site.z)
        east.fleet.rotation.set(.065,1.04,0,'YXZ')
        east.fleet.scale.setScalar(1.86)
        east.uniforms.spread.value=1.86/.82
        east.fleet.name='Causeway Bay • 5,000 lights'
      }else hungHom()
    }
    const ms=now-show.start,cycles=Math.max(1,Math.round(show.length/150000))
    const step=show.length/(cycles*poses.length),slot=Math.floor(ms/step)
    const index=slot%poses.length,phase=ms/step-slot
    const last=slot===cycles*poses.length-1
    const transition=last||reduced?0:clamp((phase-.6)/.4,0,1)
    const fade=reduced?Math.min(phase,1-phase)*step:Math.min(ms,show.length-ms)
    const level=clamp(fade/950,0,1)*(reduced?.79:1)
    // Keep the first and final pictures readable even on a short preview.
    // One shared clock drives the ascent and the longer, rippling descent.
    const climb=Math.min(2750,step*.36),land=Math.min(9600,step*.49)
    const flight=reduced?0:Math.max(0,1-ms/climb,1-(show.length-ms)/land)
    function fly(rig:typeof main,patterns:Pattern[]){
      setFlight(rig,flight,level,pixels)
      rig.frame(patterns,index)
      const u=rig.uniforms
      u.progress.value=transition
      u.seconds.value=reduced?0:ms*.001
      u.motion.value=reduced?0:1
      u.fold.value=patterns[index]===butterfly&&!reduced?.21*Math.sin(phase*tau*2)*Math.sin(phase*Math.PI)**2*(1-transition):0
    }
    fly(main,poses)
    if(harbour&&second)fly(second,partner)
    if(harbour&&east)fly(east,causeway)
  }
  return Object.assign(update,{dispose(){
    main.dispose()
    second?.dispose()
    east?.dispose()
    cache.clear()
  }})
}
