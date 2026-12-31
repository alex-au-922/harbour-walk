import * as T from 'three'
import {kioskSite,kioskRim} from './harbourKioskSite.ts'
import type {Light} from './weather.ts'

// LAAB's Harbour Kiosk shares its enclosure with the machinery room.
// 49 linkages raise the waterfront gate, 3 tiers of tapered red balau
// surround the public fittings. Measurements are from B358341716301063A0.
// https://www.laab.pro/en/work/harbour-kiosk/
const count=49
const metal=1,wood=2,glass=3,lamp=4,letter=5,inside=6
const steel=0xb9babc,bronze=0x544338,graphite=0x332f2d,coal=0x251f1f
type Point=[number,number,number]
const timber=[0xbd6944,0xac5935,0xab5b39,0xbb6540,0xad603d,0xa85638,0xc4724c]
const colour=(i:number)=>timber[Math.abs(i)%timber.length]

// One indexed mesh for the casework and a second, instanced mesh for the
// two rigid members of each linkage. A flat colour and finish travel with
// each face so individual screws, louvers and counter fittings share a draw.
class Joinery {
  pos:number[]=[]
  tone:number[]=[]
  uv:number[]=[]
  ix:number[]=[]
  point([x,y,z]:Point,rgb:number,finish:number,u=0,v=0){
    this.pos.push(x,y,z)
    this.tone.push(rgb>>16,rgb>>8&255,rgb&255,finish)
    this.uv.push(u,v)
    return this.pos.length/3-1
  }
  quad(a:Point,b:Point,c:Point,d:Point,rgb:number,finish=0){
    const i=this.point(a,rgb,finish)
    this.point(b,rgb,finish);this.point(c,rgb,finish);this.point(d,rgb,finish)
    this.ix.push(i,i+1,i+2,i,i+2,i+3)
  }
  // Shift the upper end along local +Z to form the taper.
  box(x:number,y:number,z:number,w:number,h:number,d:number,rgb:number,finish=0,yaw=0,shift=0,tip=d){
    const a=this.pos.length/3,c=Math.cos(yaw),s=Math.sin(yaw)
    for(const j of [0,1])for(const k of [-1,1])for(const i of [-1,1]){
      const u=i*w/2,v=j*shift+k*(j?tip:d)/2
      this.point([x+c*u+s*v,y+(j-.5)*h,z-s*u+c*v],rgb,finish)
    }
    for(const i of [0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,1,3,7,1,7,5,3,2,6,3,6,7,2,0,4,2,4,6])this.ix.push(a+i)
  }
  round(x:number,y:number,z:number,r:number,h:number,rgb:number,finish=0,top=r,n=9){
    const a=this.pos.length/3
    for(let i=0;i<n;i++){
      const t=Math.PI*2*i/n,c=Math.cos(t),s=Math.sin(t)
      this.point([x+r*c,y-h/2,z+r*s],rgb,finish)
      this.point([x+top*c,y+h/2,z+top*s],rgb,finish)
      const u=a+2*i,v=a+2*((i+1)%n)
      this.ix.push(u,u+1,v,u+1,v+1,v)
      if(i>0&&i<n-1)this.ix.push(a+1,v+1,u+1)
    }
  }
  tier(y:number,h:number,inset:number,rgb:number,finish=0,cap=false){
    const rim=kioskRim(inset)
    const a=this.pos.length/3
    for(const [i,p] of rim.entries()){
      this.point([p.x,y,p.z],rgb,finish)
      this.point([p.x,y+h,p.z],rgb,finish)
      const u=a+i*2,v=a+2*((i+1)%rim.length)
      this.ix.push(u,u+1,v,u+1,v+1,v)
      if(cap&&i>0&&i<rim.length-1)this.ix.push(a+1,v+1,u+1)
    }
  }
  board(x:number,y:number,z:number,w:number,h:number,yaw:number,x0:number,y0:number,x1:number,y1:number){
    const a=this.pos.length/3,c=Math.cos(yaw),s=Math.sin(yaw)
    for(const j of [0,1])for(const i of [0,1]){
      const u=(i-.5)*w
      this.point([x+c*u,y+(j-.5)*h,z-s*u],0xffffff,letter,(i?x1:x0)/1024,1-(j?y0:y1)/1024)
    }
    this.ix.push(a,a+1,a+3,a,a+3,a+2)
  }
  build(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('tone',new T.Uint8BufferAttribute(this.tone,4))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.ix)
    g.computeBoundingSphere()
    return g
  }
}

// Text-only sign atlas. The operator and snacks are from the Avenue
// directory. The paired information panels show nearby destinations.
// https://www.avenueofstars.com.hk/kiosk-mobile-carts/
function lettering(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')!
  c.textAlign='center'
  c.textBaseline='middle'
  const line=(text:string,x:number,y:number,h:number,colour='#fff2d2',width=476)=>{
    c.font='bold '+h+'px sans-serif'
    c.fillStyle=colour
    c.fillText(text,x,y,width)
  }
  c.fillStyle='#532922';c.fillRect(0,0,1024,138)
  line('星 之 小 店',512,69,99,'#fff0cb',961)
  c.fillStyle='#f8eacb';c.fillRect(0,138,1024,128)
  line('魚蛋  •  燒賣  •  雪糕  •  飲品',512,205,57,'#692e23',987)
  for(let j=0;j<2;j++){
    const x=256+512*j,ink=j?'#164759':'#293956'
    c.fillStyle=ink;c.fillRect(x-256,266,512,758)
    line('星 光 大 道',x,330,50)
    line('AVENUE OF STARS',x,382,30)
    c.fillStyle=j?'#72bfc3':'#8aadcb';c.fillRect(x-256,438,512,304)
    // Original wayfinding silhouettes of the adjoining museum and tower.
    c.fillStyle=ink
    if(j){
      c.fillRect(x-179,550,358,113)
      c.fillRect(x-89,497,181,54)
      for(let i=0;i<5;i++)for(let row=0;row<4;row++){
        c.fillStyle=(i+row)%2?'#e1edec':'#abcace'
        c.fillRect(x-160+64*i,569+row*20,63,15)
      }
    }else{
      c.fillRect(x-40,561,80,146)
      c.fillRect(x-47,547,94,13)
      c.fillRect(x-28,504,56,43)
      c.fillRect(x-17,489,34,17)
      c.fillRect(x-3,465,6,32)
      c.fillStyle='#e1edec'
      c.beginPath();c.arc(x,599,24,0,Math.PI*2);c.fill()
      c.fillStyle=ink
      c.fillRect(x-2,580,4,21);c.fillRect(x,597,11,4)
    }
    c.fillStyle=ink
    c.fillRect(x-256,697,512,6)
    c.fillRect(x-256,713,512,3)
    line(j?'香港藝術館':'尖沙咀鐘樓',x,820,54)
    line(j?'Hong Kong Museum of Art':'Clock Tower',x,894,34)
    line('→',x,968,70)
  }
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  return map
}

function exterior(b:Joinery){
  // Sweep the three bands around the rounded corners. The front opening
  // continues to the first pair of side fins, between stations ±2.50 m.
  b.tier(-.09,.222,.085,graphite,metal,true)
  b.tier(.122,.913,.154,coal)
  b.tier(1.025,.086,.014,bronze,metal,true)
  b.tier(1.111,.03,0,steel,metal,true)
  b.tier(3.54,.077,.65,0x57575d,metal,true)
  const rim=kioskRim(.081,4)
  let serial=0
  for(const [i,p] of rim.entries()){
    const q=rim[(i+1)%rim.length],u=q.x-p.x,v=q.z-p.z
    const n=Math.max(1,Math.round(Math.hypot(u,v)/.109))
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=p.x+t*u,z=p.z+t*v
      const a=Math.atan2(p.nx+(q.nx-p.nx)*t,p.nz+(q.nz-p.nz)*t)
      const dx=Math.sin(a),dz=Math.cos(a)
      const bright=colour(++serial*3+Math.floor(serial/7))
      const access=x>2.91&&z< -1.59&&z> -3.13
      const machine=z>3.8&&Math.abs(x)<.81
      if(!access&&!machine)b.box(x,.58,z,.051,.888,.114,bright,wood,a,.01,.141)
      if(z< -3.81&&Math.abs(x)<2.48)continue
      const panels=x< -2.95&&Math.abs(z-.02)<1.03
      const ledge=z>3.8&&x< -1.03
      const seam=3.49+.095*Math.sin(.87*z+.54*x)
      const crest=4.962+.049*Math.sin(.83*x-.59*z)+.235*Math.max(0,(-z-1.3)/2.55)
      const lip=.23+.095*Math.sin(x*.66+z*.48)
      if(!panels){
        const sill=machine?2.31:ledge?1.48:1.156
        b.box(x-.013*dx,(seam+sill)/2,z-.013*dz,.048,seam-sill-.03,.158,bright,wood,a,-.073,.15)
      }
      b.box(x-.08*dx,(seam+crest)/2,z-.08*dz,.052,crest-seam-.041,.185,bright,wood,a,-lip,.139)
    }
  }
  // Recessed, ventilated equipment enclosure behind the open battens.
  b.box(0,2.366,1.057,5.34,2.49,5.026,coal)
  // The cabinet plinth and three mechanical units follow the measured
  // 7.617 m roof slab and equipment tops at 8.82 and 9.27 m.
  for(const [x,z,w,d,top] of [[.58,1.27,.64,.79,4.82],[.863,3.053,1.065,.575,4.82],[1.61,-.74,1.435,1.28,5.27]]){
    b.box(x,(top+3.61)/2,z,w,top-3.61,d,0x868580,metal)
    b.box(x,top,z,w+.035,.032,d+.027,steel,metal)
    b.box(x,top+.02,z,w*.86,.023,d*.84,graphite,metal)
    for(let j=-6;j<=6;j++)b.box(x+j*w*.061,top+.035,z,.015,.014,d*.84,0x9a9996,metal)
    for(let j=0;j<11;j++)b.box(x,top-.89+.073*j,z+d*.5,w*.84,.032,.041,0x514e49,metal)
  }
  b.box(-1.327,3.653,1.52,1.265,.081,1.777,0x65635f,metal)
  for(let i=-9;i<=9;i++)b.box(-1.327,3.69,1.52+.086*i,1.22,.052,.036,0x92908b,metal)
  for(const side of [-1,1]){
    b.box(2.738*side,2.376,-.151,.21,2.49,5.74,graphite,metal)
    b.box(2.523*side,4.075,-.151,.193,1.48,5.74,coal)
    b.box(2.58*side,2.385,-2.711,.68,2.474,1.235,graphite,metal)
    for(let j=0;j<24;j++){
      b.box(2.851*side,1.23+j*.094,.21,.055,.034,4.626,0x645c56,metal)
    }
  }
  // Guide rails and continuous head beam behind the moving wooden leaves.
  b.box(0,4.007,-2.423,4.92,2.148,2.172,0x3e342c,metal)
  b.box(0,5.109,-3.398,4.826,.202,.45,graphite,metal)
  b.box(0,5.198,-3.532,4.831,.062,.226,0x93806e,metal)
  for(let j=0;j<count;j++){
    const x=(j-24)*.1
    b.box(x,5.197,-3.569,.046,.234,.172,bronze,metal)
    b.box(x,5.282,-3.63,.047,.077,.107,steel,metal)
  }
  for(let j=0;j<9;j++)b.box(0,2.844+.096*j,-3.523,4.736,.038,.074,0x6e6053,metal)
  for(const side of [-1,1]){
    b.box(2.433*side,3.096,-3.405,.129,3.889,.355,bronze,metal)
    b.box(2.346*side,3.112,-3.628,.067,3.876,.098,0x998370,metal)
    for(let j=0;j<12;j++)b.box(2.194*side,1.864,-3.477+j*.139,.033,1.384,.054,0x73503b,wood)
  }
  for(const side of [-1,1])for(let j=0;j<20;j++)
    b.box(2.37*side,3.84+j*.039,1.07,.101,.023,4.876,0x595556,metal)
  b.box(0,4.316,3.51,4.72,1.023,.11,coal)
  for(let j=0;j<14;j++)b.box(0,3.88+j*.063,3.581,4.59,.031,.137,0x615958,metal)
}

function fittings(b:Joinery){
  // Fountain plinth measured at local x=3.49, sill Y=4.98.
  b.box(3.212,.443,-2.37,.514,1.052,1.407,bronze,metal)
  b.box(3.218,.974,-2.37,.554,.056,1.439,steel,metal)
  b.box(3.474,.516,-2.37,.014,.781,1.307,0x666568,metal)
  for(const z of [-2.698,-2.043]){
    b.box(3.484,.526,z,.012,.738,.618,0x97958e,metal)
    for(let i=0;i<8;i++)b.box(3.493,.223+.022*i,z,.006,.011,.404,graphite,metal)
    b.box(3.494,.789,z,.011,.059,.127,0x464441,metal)
    b.box(3.501,.803,z,.007,.042,.105,steel,metal)
  }
  for(const z of [-2.698,-2.043]){
    b.round(3.286,1.009,z,.177,.017,graphite,metal,.159,20)
    b.round(3.286,1.018,z,.128,.017,0x7c8486,metal,.108,20)
    b.round(3.373,1.062,z+.123,.024,.148,steel,metal)
    b.box(3.373,1.137,z+.087,.048,.043,.102,steel,metal)
    b.round(3.373,1.119,z+.042,.023,.035,steel,metal)
  }
  for(const z of [-.483,.509]){
    b.box(-3.057,2.267,z,.19,2.246,.961,graphite,metal)
    b.board(-3.154,2.266,z,.86,2.05,-Math.PI/2,z<0?5:517,270,z<0?507:1019,1018)
  }
  // Rear drinks bay and an inset planter. Keep all fittings behind
  // the outside face of the stone countertop.
  b.box(0,1.159,3.845,1.56,2.209,.328,graphite,metal)
  b.box(-.15,1.441,4.015,1.003,1.401,.015,0x253c4f,glass)
  const drinks=[0xd0a340,0x588b6a,0xc3cee0,0xdc5e45,0x587993]
  for(let i=0;i<5;i++){
    const y=.804+.274*i
    b.box(-.151,y,4.031,1.011,.029,.008,steel,metal)
    for(let j=0;j<8;j++){
      const x=-.58+.122*j
      b.box(x,y+.115,4.031,.07,.153,.024,drinks[(i+Math.floor(j/2))%5],lamp)
      b.box(x,y+.201,4.031,.03,.026,.021,steel,metal)
    }
  }
  b.box(.552,1.385,4.021,.247,.456,.017,0x80b9c6,lamp)
  b.box(-.1,.441,4.022,.953,.226,.022,0x171921,metal)
  b.box(-.15,2.171,4.023,1.005,.037,.031,0xffe9c6,lamp)
  for(let j=0;j<5;j++)b.box(.552,.733+j*.044,4.017,.227,.021,.015,steel,metal)
  b.box(-1.788,1.234,3.76,1.382,.178,.381,0x554337,metal)
  for(let i=0;i<63;i++){
    const x=-2.386+((i*17)%61)/50
    const a=i*2.39996,h=.125+.193*(.5+.5*Math.sin(5*i))
    const z=3.734+.102*Math.sin(3*i),dx=.124*Math.sin(a),dz=.124*Math.cos(a)
    b.quad([x,1.30,z],[x+.046,1.32+h*.5,z-.024],[x+dx,1.31+h,z+dz],[x-.03,1.31+h*.47,z+.035],i%2?0x527242:0x7a9d53)
  }
}

function counter(b:Joinery){
  b.box(0,2.913,-2.646,4.719,.171,2.007,0xd5c8ac,metal)
  b.box(0,2.815,-3.471,4.334,.038,.118,0xffe9b4,lamp)
  b.box(0,2.474,-1.633,4.45,.699,.179,graphite,metal)
  b.board(0,2.638,-1.731,2.317,.327,Math.PI,6,4,1018,133)
  b.board(0,2.294,-1.731,2.317,.272,Math.PI,6,148,1018,260)
  b.box(0,1.629,-1.568,4.628,1.008,.118,0x796758,inside)
  for(let j=0;j<4;j++)b.box(0,1.26+j*.225,-1.63,2.784,.007,.007,bronze,metal)
  for(let j=-3;j<=3;j++)b.box(j*.38,1.63,-1.63,.007,.985,.007,bronze,metal)
  b.box(0,1.204,-2.07,2.876,.126,.742,steel,metal)
  for(let i=0;i<3;i++){
    const x=-.675+.675*i
    b.round(x,1.433,-2.013,.236,.332,0x8c8b84,metal,.234,24)
    b.round(x,1.609,-2.013,.242,.066,0xb0aba2,metal,.179,24)
    b.round(x,1.66,-2.013,.048,.043,graphite,metal)
  }
  for(const side of [-1,1]){
    b.box(side*2.28,1.984,-2.742,.143,1.691,1.946,0x846f5e,metal)
    b.box(side*2.267,1.984,-3.75,.14,1.691,.118,graphite,metal)
    b.box(side*1.751,1.628,-1.82,.819,.994,.359,0x393b3b,metal)
    for(let i=0;i<4;i++){
      const y=1.203+i*.221
      b.box(1.75*side,y,-2.053,.818,.043,.235,steel,metal)
      for(let j=0;j<6;j++){
        const x=side*(1.436+.122*j)
        b.round(x,y+.104,-2.051,.036,.155,[0xc45438,0xf7dda3,0x427d7e][(i+j)%3],inside)
        b.round(x,y+.193,-2.051,.023,.022,steel,metal)
      }
    }
  }
  // Bamboo steamers, cups and hot display case inside the sill.
  b.box(1.288,1.218,-3.547,1.519,.151,.568,steel,metal)
  for(const x of [.58,1.995])for(const z of [-3.283,-3.815])b.box(x,1.547,z,.028,.54,.028,steel,metal)
  b.box(1.29,1.821,-3.552,1.534,.069,.594,bronze,metal)
  b.box(1.29,1.788,-3.829,1.507,.04,.045,0xffd59d,lamp)
  for(const x of [.821,1.285,1.755]){
    for(let j=0;j<2;j++){
      const y=1.364+.135*j
      b.round(x,y,-3.547,.202,.126,0xb9804f,inside,.201,20)
      b.round(x,y+.061,-3.547,.212,.024,0xeac680,inside,.213,20)
    }
    for(let j=0;j<9;j++)b.round(x+.131*Math.sin(.698*j),1.588,-3.547+.131*Math.cos(.698*j),.049,.085,x>1?0xefb650:0xf9daa7,inside,.042,8)
  }
  for(let j=0;j<4;j++){
    const x=-1.949+j*.178
    b.round(x,1.307,-3.508,.049,.325,0xf3ebd6,inside,.065)
    for(let i=0;i<6;i++)b.round(x,1.347+.024*i,-3.508,.064,.007,0xb45634,inside)
  }
  b.box(-.734,1.189,-3.605,.431,.084,.243,steel,metal)
  b.box(-.734,1.316,-3.575,.065,.237,.06,steel,metal)
  b.box(-.734,1.452,-3.575,.474,.284,.054,graphite,metal)
  b.box(-.734,1.455,-3.605,.432,.232,.013,0x2e5161,glass)
  for(let i=0;i<3;i++)b.box(-.747,1.509-i*.056,-3.613,.293-i*.04,.017,.006,0xacc6cd,lamp)
}

const vertex=`
attribute vec4 tone;
varying vec4 paint;
varying vec3 P;
varying vec2 st;
void main(){
  vec4 v=vec4(position,1.);
  paint=vec4(tone.rgb/255.,tone.a);
  #ifdef USE_INSTANCING
    v=instanceMatrix*v;
    paint.rgb*=.927+.069*sin(float(gl_InstanceID)*7.4464);
  #endif
  P=(modelMatrix*v).xyz;
  st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragment=`
uniform float sun,flash,raised;
uniform vec3 twilight;
uniform vec4 solarDisc;
uniform sampler2D noiseTex,kioskText;
varying vec4 paint;
varying vec3 P;
varying vec2 st;
void main(){
  vec3 N=normalize(cross(dFdx(P),dFdy(P)));
  vec3 eye=normalize(cameraPosition-P);
  vec3 R=reflect(-eye,N);
  float rim=pow(1.-clamp(dot(N,eye),.0,1.),3.);
  vec2 q=P.xz-vec2(-314.15,-17.95);
  float z=dot(q,vec2(.257081,.96639));
  float x=dot(q,vec2(.96639,-.257081));
  float h=P.y-4.;
  float grain=texture2D(noiseTex,vec2(q.x+.78*q.y,h*.061)*.93).r;
  float light=smoothstep(-3.93,-3.61,z)*(1.-smoothstep(-2.,-1.01,z))*(1.-smoothstep(2.76,3.12,h));
  vec3 colour=paint.rgb;
  float finish=paint.a;
  float lightBox=0.;
  if(finish>4.5&&finish<5.5){
    colour=texture2D(kioskText,st).rgb;
    lightBox=.83;
  }else if(finish>3.5&&finish<4.5){
    lightBox=.97;
  }else if(finish>2.5&&finish<3.5){
    colour+=vec3(.158,.221,.319)*smoothstep(-.07,.63,R.y);
  }else if(finish>1.5&&finish<2.5){
    float pores=texture2D(noiseTex,vec2(dot(q,vec2(2.42,-1.19)),h*.071)).r;
    float axial=abs(z)>3.5?abs(dot(N.xz,vec2(.257081,.96639))):abs(dot(N.xz,vec2(.96639,-.257081)));
    colour*=(.71+.21*grain+.25*pores)*(.42+.58*smoothstep(.05,.68,axial+abs(N.y)));
  }
  float direct=max(.0,dot(N,solarDisc.xyz))*twilight.z;
  float shine=pow(max(.0,dot(R,solarDisc.xyz)),23.)*direct;
  vec3 day=colour*(vec3(.73,.771,.807)*(.84+.16*N.y)+vec3(.50,.453,.38)*direct);
  vec3 night=colour*vec3(.40,.413,.49)*(.86+.14*N.y);
  float wash=.5+.5*cos(dot(q,vec2(1.79,2.57)));
  night+=colour*vec3(.72,.45,.27)*(.18+.72*exp(-1.12*abs(h-.39))+.184*wash);
  vec3 c=mix(night,day,sun);
  if(finish>.5&&finish<3.5){
    if(finish>1.5&&finish<2.5)c+=vec3(.043,.03,.023)*(rim+.4*shine);
    else c+=vec3(.191,.204,.238)*(.077+rim+.39*shine+.15*max(.0,R.y));
  }
  c=mix(c,colour*(.98+.103*(1.-sun)),lightBox);
  float stall=light*(1.-smoothstep(2.23,2.475,abs(x)));
  c=mix(c,mix(c*.12,max(c,colour*vec3(.947,.853,.71)),raised),stall);
  c+=vec3(.117,.08,.041)*raised*exp(-3.1*abs(h-1.12))*smoothstep(3.,4.2,-z);
  c*=.74+.26*smoothstep(.02,.41,h);
  gl_FragColor=vec4(c+flash*vec3(.143,.104,.069),1.);
}`

// The single 100 sq ft kiosk's published trading period is 10:00–21:00.
// The two newer mobile stalls have separate hours. Allow a gradual lift
// before opening and close slowly after the last counter service.
// https://www.avenueofstars.com.hk/wp-content/uploads/2020/11/AOSML-TK-01-2020_Kiosk_20201116.pdf#page=72
export function serviceAt(ms:number){
  const t=((ms/1000+28800)%86400+86400)%86400
  return T.MathUtils.smoothstep(t,35910,36000)*(1-T.MathUtils.smoothstep(t,75600,75690))
}

function canopy(material:T.ShaderMaterial){
  const arm=new Joinery()
  arm.box(0,0,0,.053,.993,.148,0xc57146,wood,0,0,.121)
  arm.box(0,0,.068,.036,.989,.062,0x4a3830,metal)
  arm.box(0,-.476,.043,.065,.036,.171,bronze,metal)
  arm.box(0,-.476,-.014,.073,.018,.041,steel,metal)
  const fins=new T.InstancedMesh(arm.build(),material,2*count)
  fins.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fins.name='Harbour Kiosk · 49 hinged fins'
  const transform=new T.Matrix4()
  const segment=(index:number,x:number,y:number,z:number,Y:number,Z:number)=>{
    const a=Y-y,b=Z-z,d=Math.hypot(a,b)
    transform.set(1,0,0,x,0,a,-b/d,.5*(y+Y),0,b,a/d,.5*(z+Z),0,0,0,1)
    fins.setMatrixAt(index,transform)
  }
  let last=-1,previous=-1
  function move(ms:number,reduced:boolean,near:boolean){
    const raised=serviceAt(ms)
    const time=near&&!reduced&&raised>0?Math.floor(ms/50):-1
    if(raised===previous&&time===last)return
    previous=raised;last=time
    material.uniforms.raised.value=raised
    // Both rods have fixed lengths. The top pivot is fixed and the foot
    // slides on its guide, so the hinge is shared even halfway through a lift.
    for(let i=0;i<count;i++){
      const x=(i-24)*.1
      const r=Math.max(0,Math.abs(x)-(x<0?1.84:1.91))
      const z=-2.85-Math.sqrt(1.26**2-r*r)+.122
      const high=5.343-.096*(x/2.4)**2
      const upper=Math.hypot(high-3.503,.326),lower=2.324
      const wave=time<0?0:.053*Math.sin((time%360)*Math.PI/180+.237*i)
      const offset=raised*(1.358+wave-.375*(x/2.4)**6)
      const knee=high-Math.sqrt(upper**2-(offset+.326)**2)
      const foot=knee-Math.sqrt(lower**2-offset**2)
      segment(2*i,x,knee,z-offset,high,z+.326)
      segment(2*i+1,x,foot,z,knee,z-offset)
    }
    fins.instanceMatrix.needsUpdate=true
  }
  move(0,true,false)
  fins.boundingSphere=new T.Sphere(new T.Vector3(0,3.3,-4.38),3.72)
  return {fins,move}
}

const drives=new WeakMap<Light,ReturnType<typeof canopy>['move']>()
export function moveKiosk(light:Light,ms:number,reduced:boolean,p:{x:number,z:number}){
  drives.get(light)?.(ms,reduced,(p.x-kioskSite.x)**2+(p.z-kioskSite.z)**2<120**2)
}

export function addHarbourKiosk(root:T.Group,light:Light){
  const block=new Joinery()
  exterior(block);counter(block);fittings(block)
  const map=lettering()
  const material=new T.ShaderMaterial({
    uniforms:{...light,kioskText:{value:map},raised:{value:0}},side:T.DoubleSide,
    vertexShader:vertex,fragmentShader:fragment
  })
  const shell=new T.Mesh(block.build(),material)
  shell.name='Harbour Kiosk · counter and machinery'
  const {fins,move}=canopy(material)
  for(const object of [shell,fins]){
    object.position.set(kioskSite.x,kioskSite.y,kioskSite.z)
    object.rotation.y=kioskSite.yaw
    for(const layer of [1,2,3])object.layers.enable(layer)
    root.add(object)
  }
  drives.set(light,move)
  return ()=>{
    if(drives.get(light)===move)drives.delete(light)
    fins.dispose()
    map.dispose()
  }
}
