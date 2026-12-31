import * as T from 'three'
import { avenueKiosks } from './fixtures.ts'

// The stepped tower, shopping podium, walkway and Harbour Kiosk
// are separate survey entries. IDs survive resorting and repacking the bay.
const finishes=new Map([
  ['B359621716601063A1',7],['B359761718602063A1',8], // Regent
  ['B358161715701063A0',9],['B358341716301063A0',10], // MTR ventilator, kinetic snack kiosk
  ['I358461710903063A0',11], // full Avenue deck, furniture, canopies and both booths
  ['B360521726202063A0',12],['B360561723301063A0',13], // K11 MUSEA
])
export function regentMode(key:string){
  return finishes.get(key.slice(key.lastIndexOf('/')+1))??0
}

// A single transparent lettering mask shared by every view and LOD. Each
// inscription has its own padding, so the mip levels stay clean at distance.
let signs:T.CanvasTexture|undefined
export function regentSigns(){
  if(signs)return signs
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')!
  c.fillStyle=c.strokeStyle='white'
  c.textAlign='center'
  c.textBaseline='middle'
  function label(word:string,x:number,y:number,font:string,width:number){
    c.font=font
    c.fillText(word,x,y,width)
  }
  label('REGENT',512,135,'218px "Times New Roman",serif',945)
  label('K11',256,354,'bold 174px Georgia,serif',448)
  label('M U S E A',256,458,'bold 69px Arial,sans-serif',450)
  label('i',590,395,'italic bold 183px Georgia,serif',126)
  label('旅遊資訊',829,354,'bold 76px sans-serif',326)
  label('INFORMATION',829,434,'bold 43px Arial,sans-serif',326)
  c.beginPath()
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=i%2?39:94
    c.lineTo(138+Math.sin(a)*r,643-Math.cos(a)*r)
  }
  c.fill()
  label('星 光 大 道',603,605,'bold 119px sans-serif',729)
  label('AVENUE OF STARS',603,707,'bold 67px Arial,sans-serif',731)
  // West-to-east diagram, used on the rear information board.
  const stops=[['鐘樓','Clock Tower'],['藝術館','Museum of Art'],['星光大道','Avenue of Stars'],['尖東海旁','East Promenade']]
  c.lineWidth=8
  c.beginPath()
  c.moveTo(140,890)
  c.lineTo(884,890)
  c.stroke()
  for(const [i,[zh,en]] of stops.entries()){
    const x=140+i*248
    c.beginPath()
    c.arc(x,890,17,0,Math.PI*2)
    c.fill()
    label(zh,x,829,'bold 49px sans-serif',222)
    label(en,x,953,'bold 30px Arial,sans-serif',224)
  }
  signs=new T.CanvasTexture(canvas)
  signs.anisotropy=4
  return signs
}

// Coordinates in the kiosk shader and the rotated collision boxes use
// exactly the same survey centres, extents and yaw.
const boothFrames=avenueKiosks.map(({x,z,yaw,width,depth,bottom,top})=>`{
    vec2 r=P.xz-vec2(${x},${z});
    vec2 axis=vec2(${Math.cos(yaw).toFixed(7)},${(-Math.sin(yaw)).toFixed(7)});
    q=vec2(dot(r,axis),dot(r,vec2(-axis.y,axis.x)));
    halfSize=vec2(${width*.5},${depth*.5});
    floorY=${bottom};cap=${top};
  }`).join('else ')

export const regentShader=`
uniform sampler2D regentSigns;
float rgSeed(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  return fract((h.x+h.y)*h.z);
}
float rgBand(float q,float width,float aa){
  return 1.-smoothstep(width-aa,width+aa,abs(q));
}
float rgSeam(float t,float pitch,float width,float aa){
  float s=rgBand(mod(t+.5*pitch,pitch)-.5*pitch,width,aa);
  return mix(s,2.*width/pitch,smoothstep(.17,.52,aa/pitch));
}
float rgInk(vec2 q,vec2 size,vec3 area){
  vec2 uv=q/size+.5;
  vec2 at=area.xy+clamp(uv,.004,.996)*vec2(area.z,.25);
  return texture2D(regentSigns,at).a*step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
}

// Project along fixed measured directions. Deriving the coordinate from a
// triangle normal would reset a row of windows at every survey triangle.
float rgAlong(vec2 p,vec2 n,bool musea){
  vec2 a=vec2(.99686,-.0791);
  if(musea&&abs(n.x)>.22&&abs(n.y)>.22){
    a=n.x*n.y>0.?vec2(.9,-.43589):vec2(.43589,.9);
  }else if(!musea&&abs(n.x)>.47&&abs(n.y)>.47){
    a=n.x*n.y<0.?vec2(.759,.651):vec2(.651,-.759);
  }else if(abs(n.x)>abs(n.y))a=vec2(.0791,.99686);
  return dot(p,a);
}

void rgRooms(float u,float h,float pitch,float width,float aa,bool musea,vec3 R,float fresnel,out vec3 paint,out vec3 glow){
  vec2 room=floor(vec2(u/width,h/pitch));
  float state=rgSeed(room),curtain=rgSeed(room+vec2(9.,53.));
  float x=mod(u,width)-.5*width,y=mod(h,pitch)-.5*pitch;
  float aperture=musea?.375*pitch:.87;
  float opening=rgBand(y,aperture,aa);
  float border=rgSeam(u,width,.086,aa);
  float frame=max(border,rgSeam(u,width/(musea?3.:2.),.024,aa));
  float textiles=1.-rgBand(x+.13*width*(curtain-.5),width*(.44-.25*curtain*curtain),aa);
  float folds=.82+.18*rgSeam(u,.129,.04,aa);
  float reflectance=clamp(.48+.28*R.y+.14*R.x+.25*fresnel+.17*state,0.,1.);
  vec3 glass=mix(vec3(.084,.144,.197),vec3(.46,.573,.657),reflectance);
  glass*=.79+.21*smoothstep(-aperture,aperture,-y);
  glass=mix(glass,vec3(.57,.519,.464)*folds,.44*textiles);
  float shade=.65+.35*smoothstep(-aperture,-aperture+.19,-y);
  vec3 stone=musea?vec3(.625,.556,.475):vec3(.794,.781,.742);
  stone*=1.-.12*rgSeam(u,width*.5,.017,aa)-.1*rgSeam(h,pitch,.019,aa);
  stone*=.84+.16*smoothstep(-pitch*.5,0.,-y);
  paint=mix(stone,mix(glass*shade,vec3(.132,.137,.145),frame),opening);
  float strip=rgBand(y+aperture+.086,.042,aa);
  paint+=vec3(.12,.108,.092)*strip;
  vec3 lamp=mix(vec3(.99,.717,.447),vec3(.588,.827,1.),smoothstep(.74,.97,curtain));
  float occupied=smoothstep(.46,.61,state);
  float interior=occupied*(.39+.45*curtain)*(.63+.37*smoothstep(-aperture,aperture,y));
  interior*=mix(1.,.42*folds,textiles);
  glow=lamp*(interior*shade*opening*(1.-frame));
  glow+=vec3(.089,.135,.197)*reflectance*opening*(1.-frame);
  glow+=vec3(.162,.13,.083)*(strip+.18*(1.-opening));
}
// Display glass with a recessed lintel, bronze transoms, independent
// shop bays and a strip of reflected sky above the counter.
void rgArcade(float u,float h,float height,float aa,float fresnel,out vec3 paint,out vec3 glow){
  float x=mod(u,8.)-4.;
  float column=rgSeam(u,8.,.38,aa);
  float frame=max(rgSeam(u,1.6,.052,aa),rgSeam(h,3.17,.049,aa));
  float light=rgSeed(vec2(floor(u/8.),floor(h/3.17)));
  float openBay=rgBand(h-height*.5,height*.5-.28,aa);
  float shop=openBay*(1.-max(column,frame));
  float stripe=smoothstep(.1,1.,.47+.51*cos(2.5*u+.13*h));
  float reflection=rgBand(h-.74*height,.19*height,aa)*(.23+.36*fresnel);
  paint=mix(vec3(.187,.155,.131),vec3(.12,.204,.262)+reflection*vec3(.35,.483,.53),shop);
  float spot=pow(max(0.,-cos(3.927*u)),6.)*rgBand(mod(h,3.17)-2.82,.12,aa);
  vec3 amber=vec3(1.,.729,.443);
  glow=shop*(amber*((.145+.34*light)*(.52+.46*stripe)+.395*spot)+vec3(.095,.161,.215)*reflection);
  glow+=amber*(.19*rgBand(h-height+.29,.041,aa)+.033*rgBand(abs(x)-3.59,.048,aa));
}

void rgLobby(vec3 P,vec3 N,float u,float aa,float fresnel,out vec3 paint,out vec3 glow){
  if(P.y<8.52){
    rgArcade(u,P.y-4.11,4.41,aa,fresnel,paint,glow);
    return;
  }
  float h=P.y-8.52;
  vec3 gold=vec3(.999,.782,.462);
  float trim=rgBand(h-.32,.056,aa)+rgBand(h-7.82,.042,aa);
  if(N.x>.92&&P.z<12.17&&P.z> -26.){
    // The illuminated lettering faces Salisbury Garden, on the return
    // wall between the two right-angle corners of the hotel podium.
    float x=-(P.z+3.05)*1.0027;
    float joint=max(rgSeam(x,1.51,.012,aa),rgSeam(h,1.32,.012,aa));
    float ink=rgInk(vec2(x,h-4.42),vec2(10.8,2.7),vec3(0.,.75,1.));
    float vent=rgBand(x+9.23,2.46,aa)*rgBand(abs(h-4.22)-1.91,1.05,aa);
    paint=vec3(.363,.301,.249)*(1.-.33*joint);
    paint=mix(paint,vec3(.154,.122,.103)*(.58+.67*rgSeam(h,.126,.025,aa)),vent);
    glow=gold*(.132*exp(-.034*x*x-.12*(h-4.42)*(h-4.42))+.147*trim+.05*rgBand(h-.57,.43,aa));
    if(x>7.45)rgArcade(x+.55,h,8.11,aa,fresnel,paint,glow);
    paint=mix(paint,gold,ink);
    glow+=gold*.737*ink;
  }else{
    rgArcade(u,h,8.95,aa,fresnel,paint,glow);
    float fins=rgSeam(u,1.6,.057,aa);
    float stone=max(fins,max(rgBand(h-.43,.43,aa),smoothstep(7.61,7.67,h)));
    paint=mix(paint,vec3(.573,.526,.472),stone);
    glow=glow*(1.-stone)+gold*(.112*trim+.049*fins);
  }
}

void rgMall(vec3 P,vec3 N,float u,float aa,float fresnel,float grain,out vec3 paint,out vec3 glow){
  if(P.y<19.47){
    rgArcade(u,P.y-5.15,14.32,aa,fresnel,paint,glow);
    float rib=rgSeam(u,2.,.092,aa),pier=rgSeam(u,18.,.45,aa);
    paint=mix(paint,vec3(.443,.308,.211),max(rib,pier));
    glow=glow*(1.-max(rib,pier))+vec3(.25,.148,.078)*pier*exp(-.26*(P.y-5.));
    return;
  }
  // Sandstone bands over the stepped terraces, with planting and copper
  // coping. The two frosted signs sit on different planes 64 metres apart.
  vec2 delta=P.xz-vec2(-600.62,56.83);
  float largeSign=dot(delta,vec2(-.857,.517));
  float smallSign=-(P.x+536.55);
  bool panel=P.x< -589.?abs(dot(delta,vec2(.517,.857)))<.31&&abs(largeSign)<9.85:
    abs(smallSign)<2.68&&abs(P.z-39.03+.076*(P.x+536.55))<.15;
  if(panel&&P.y>=20.52&&P.y<32.26&&N.z< -.72){
    float wide=P.x< -589.?1.:0.;
    float x=mix(smallSign,largeSign,wide);
    float joint=max(rgSeam(x+.79,1.58,.024,aa),rgSeam(P.y-20.52,2.94,.024,aa));
    float ink=rgInk(vec2(x,P.y-26.38),mix(vec2(5.15,4.),vec2(10.63,7.11),wide),vec3(0.,.5,.5));
    paint=mix(vec3(.603,.723,.724)*(1.-.28*joint),vec3(.246,.162,.085),ink);
    glow=mix(vec3(.168,.265,.301),vec3(.898,.653,.309),ink);
    return;
  }
  float level=mod(P.y-19.47,8.26);
  float ledge=rgSeam(level,2.065,.102,aa);
  float joint=rgSeam(u+.74*floor(level/2.065),3.38,.023,aa);
  float garden=rgBand(level-6.64,.56+.19*sin(1.45*u)+.19*grain,aa);
  float inner=rgBand(level-5.22,1.17,aa)*(1.-rgSeam(u,22.,1.77,aa));
  vec3 stone=vec3(.699,.62,.551)*(.97+.057*grain-.35*ledge-.113*joint);
  paint=mix(stone,vec3(.093,.154,.169)+vec3(.093)*rgSeam(u,1.314,.054,aa),inner);
  paint=mix(paint,vec3(.095,.18,.075)+vec3(.222,.255,.074)*grain,garden);
  glow=vec3(1.,.657,.348)*(.043*ledge+.068*inner+.13*rgBand(level-6.02,.059,aa)+.082*garden*grain);
}

bool rgBooth(vec3 P,vec3 N,float aa,float fresnel,out vec3 paint,out vec3 glow){
  vec2 q,halfSize;
  float floorY,cap;
  if(P.x> -440.)${boothFrames}
  // The east booth's two short sides lean 12 cm along the frontage
  // between the rear and the counter. Keep the collision box unchanged.
  if(P.x< -440.){
    q=vec2(q.x+.075*q.y+.008,q.y-.005*q.x);
    halfSize.y=.795;
  }
  vec2 gap=halfSize-abs(q);
  if(min(gap.x,gap.y)<-.04||P.y<floorY-.025||P.y>cap+.023)return false;
  if(abs(N.y)>.58){
    if(P.y<cap-.03)return false;
    paint=vec3(.54,.526,.49)*(1.-.35*rgSeam(q.x,.37,.013,aa));
    glow=vec3(0.);
    return true;
  }
  bool endFace=gap.x<gap.y;
  float x=endFace?-sign(q.x)*q.y:sign(q.y)*q.x;
  float w=endFace?halfSize.y:halfSize.x;
  float h=cap-P.y;
  vec3 bronze=vec3(.563,.381,.252),red=vec3(.672,.15,.105),gold=vec3(1.,.816,.543);
  float edge=rgBand(w-abs(x),.069,aa);
  float trim=max(rgBand(h-.077,.018,aa),rgBand(h-.529,.018,aa));
  float header=rgBand(h-.306,.216,aa);
  float pane=rgBand(h-1.073,.473,aa);
  float divider=rgSeam(x,2.*w/3.,.027,aa);
  float bottom=rgSeam(x,.067,.009,aa);
  float bevel=rgSeam(x+.014,.067,.005,aa);
  float sill=rgBand(h-1.558,.025,aa);
  float foot=1.-smoothstep(.08,.11,P.y-floorY);
  float ink=rgInk(vec2(x,.3-h),vec2(1.79*w,.447),vec3(0.,.25,1.));
  paint=mix(bronze*(1.-.56*bottom+.21*bevel),vec3(.273,.256,.239),foot);
  glow=gold*(.039+.071*exp(-3.9*abs(h-1.6)))*(1.-.62*bottom);
  if(endFace||q.y>0.){
    vec2 boardSize=endFace?vec2(1.58*w,.605):vec2(1.77*w,.654);
    float board=rgInk(vec2(x,1.078-h),boardSize,endFace?vec3(.5,.5,.5):vec3(0.,0.,1.));
    float frame=max(rgBand(abs(x)-w+.091,.016,aa),rgBand(abs(h-1.073)-.451,.012,aa));
    float light=.67+.33*cos(4.5*(h-1.073));
    paint=mix(paint,mix(vec3(.092,.245,.269),bronze,frame),pane);
    glow+=pane*(1.-frame)*vec3(.033,.112,.128)*light;
    ink+=board*pane;
  }else{
    float bay=pane*(1.-divider);
    float counter=rgBand(h-1.423,.093,aa);
    paint=mix(paint,vec3(.101,.194,.214)+vec3(.077,.155,.179)*fresnel,bay);
    paint=mix(paint,vec3(.625,.465,.312),counter);
    glow+=bay*(vec3(.086,.161,.185)+gold*(.14*counter+.153*exp(-5.*abs(h-.661))));
    // Etched information panel suspended behind the central service glass.
    vec2 signAt=vec2(x-.333*w,1.02-h);
    float panel=rgBand(signAt.x,.302*w,aa)*rgBand(signAt.y,.191,aa);
    paint=mix(paint,vec3(.082,.133,.142),panel);
    glow*=1.-.72*panel;
    ink+=rgInk(signAt,vec2(.556*w,.323),vec3(.5,.5,.5));
  }
  paint=mix(mix(paint,red,header),bronze,max(edge,sill));
  paint=mix(paint,gold,max(trim,ink));
  glow+=red*.235*header+gold*(.246*trim+.764*ink+.132*rgBand(h-.586,.019,aa)+.121*sill);
  return true;
}

// The same opaque survey item includes all the fabric between the kiosks.
// The separate walking surface and rails in shoreRails sit just above it.
void rgAvenue(vec3 P,vec3 N,float aa,float grain,float fresnel,out vec3 paint,out vec3 glow){
  bool west=P.x> -365.,east=P.x< -536.;
  vec2 axis=west?vec2(.759,.651):east?vec2(.653,-.757):vec2(.997,-.078);
  float u=dot(P.xz,axis),v=dot(P.xz,vec2(-axis.y,axis.x));
  float y=P.y;
  vec3 gold=vec3(1.,.734,.464);
  glow=vec3(0.);
  if(y>6.12){
    // Pale canopy, folded ribs and collars on the supporting shafts.
    float rib=abs(N.y)>.42?rgSeam(u,.361,.024,aa):rgSeam(y,1.06,.014,aa);
    paint=vec3(.755,.714,.65)*(.94+.106*grain-.34*rib);
    glow=gold*(.026+.095*rib*max(-N.y,0.));
    return;
  }
  bool isTop=abs(N.y)>.86;
  // Seat tops on the western incline, central waterfront and eastern curve.
  float seat=west?4.432:east?5.332:5.257;
  float cap=west?4.882:east&&v> -433.?5.932:5.782;
  if((isTop&&abs(y-seat)<.015)||abs(y-cap)<.061){
    float groove=rgSeam(isTop?v:y,.109,.007,aa);
    float joint=rgSeam(u,1.52,.009,aa);
    float streak=.027*sin(30.*v+1.24*u)+.067*grain;
    paint=vec3(.614,.376,.222)*(.941+streak-.44*max(groove,joint));
    glow=gold*(.03+.045*fresnel);
    return;
  }
  if(isTop){
    // Staggered light paving, with cool recycled-glass speckles.
    vec2 tile=vec2(u+.24*mod(floor(v/.32),2.),v);
    float seam=max(rgSeam(tile.x,.48,.005,aa),rgSeam(tile.y,.32,.005,aa));
    float tone=rgSeed(floor(tile/vec2(.48,.32)));
    paint=mix(vec3(.657,.602,.542),vec3(.835,.807,.752),smoothstep(.36,.86,tone));
    paint*=.93+.14*grain-.245*seam;
    return;
  }
  float along=abs(dot(N.xz,axis))>.71?v:u;
  float joint=max(rgSeam(along,1.22,.012,aa),rgSeam(y,.46,.009,aa));
  paint=vec3(.569,.541,.509)*(.887+.216*grain-.246*joint);
  if(y>cap-.816&&y<cap-.061){
    float fin=rgSeam(along,.13,.016,aa);
    float post=rgSeam(along,1.04,.029,aa);
    vec3 metal=vec3(.522,.588,.605)*(.785+.314*fin+.22*fresnel);
    paint=mix(metal,vec3(.735,.711,.652),post);
    glow=gold*(.14*rgBand(y-cap+.094,.015,aa)+.057*exp(-6.*(cap-y)));
  }
}
// The paired sculpted shafts retain the staggered wave of ceramic pieces
// and the two round louvres facing the water.
void rgCeramic(vec3 P,float aa,float grain,out vec3 paint,out vec3 glow){
  vec2 q=P.xz-vec2(-297.,-21.24);
  float h=P.y-3.96;
  float u=dot(q,vec2(.999,-.046))+.887*dot(q,vec2(.046,.999));
  float row=floor(h/.53);
  float phase=u+.62*mod(row,2.);
  float tileValue=rgSeed(vec2(floor(phase/1.24),row));
  float joint=max(rgSeam(phase,1.24,.012,aa),rgSeam(h,.53,.012,aa));
  float wave=rgBand(h-6.23-1.24*sin(.312*u+.56),2.05,aa)*smoothstep(.26,.77,tileValue);
  paint=mix(vec3(.778,.746,.694),vec3(.544,.53,.513),wave);
  paint*=.98+.03*grain+.047*tileValue-.229*joint;
  if(h<.46)paint=vec3(.26,.242,.22);
  float louvre=rgBand(q.y+2.72,1.12,aa)*rgBand(h-1.39,.92,aa)*step(q.x,-5.2);
  if(q.y< -6.7)louvre=max(louvre,rgBand(length(vec2(q.x-2.9,abs(h-11.92)-1.33)),1.244,aa));
  paint=mix(paint,vec3(.215,.183,.158)*(.72+.49*rgSeam(h,.092,.016,aa)),louvre);
  float wash=exp(-.25*max(0.,h))*(.39+.61*pow(.5+.5*cos(1.223*u),4.));
  glow=vec3(.352,.207,.109)*wash*(1.-louvre);
}

bool dressRegent(float mode,vec3 P,vec3 N,vec3 R,float fresnel,float sun,float direct,float shadow,float noise,out vec3 day,out vec3 night){
  if(mode<7.||mode>13.)return false;
  float aa=max(.002,.42*length(fwidth(P)));
  vec3 paint,glow;
  if(mode==11.){
    if(!rgBooth(P,N,aa,fresnel,paint,glow))rgAvenue(P,N,aa,noise,fresnel,paint,glow);
  }else if(abs(N.y)>.72){
    float joints=max(rgSeam(P.x,1.24,.018,aa),rgSeam(P.z,1.24,.018,aa));
    paint=vec3(.382,.374,.361)*(.943+.095*noise-.224*joints);
    glow=vec3(0.);
  }else if(mode==9.){
    rgCeramic(P,aa,noise,paint,glow);
  }else{
    float u=rgAlong(P.xz+vec2(451.,13.),N.xz,mode>=12.);
    if(mode==7.){
      if(P.y<20.35)rgArcade(u,P.y-17.45,2.9,aa,fresnel,paint,glow);
      else rgRooms(u,P.y-20.35,3.103,3.624,aa,false,R,fresnel,paint,glow);
    }else if(mode==8.)rgLobby(P,N,u,aa,fresnel,paint,glow);
    else if(mode==12.)rgMall(P,N,u,aa,fresnel,noise,paint,glow);
    else{
      // Bands at 52.43, 56.02, 59.80, 63.17, 66.37..79.90, 83.70..94.85.
      // Use the profile of the actual projecting balcony slabs, with one
      // coordinate across the bridge between the buildings.
      float y=P.y-63.17;
      float h=y<0.?y*(3.346/3.604):y<16.73?y:16.73+(y-16.73)*(3.346/3.744);
      rgRooms(u,h,3.346,3.223,aa,true,R,fresnel,paint,glow);
    }
  }
  float sky=.87+.13*N.y;
  day=paint*(sky*vec3(.731,.764,.818)+vec3(.428,.382,.282)*direct)*(1.-.15*shadow)+glow*.092;
  night=paint*(sky*vec3(.312,.359,.454)*(1.-.131*shadow))+glow;
  return true;
}
`
