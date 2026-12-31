import {drawRange} from './viewRange.ts'
import {matchRestaurant} from './cultureRestaurant.ts'
import {trimManKwongProxy} from './manKwongProxy.ts'
import { seatSalisburyApproach } from './salisburyApproach.ts'
import {symphonyFacade,symphonyUniforms} from './symphony.ts'
import {blockFacade} from './blockFacade.ts'
import {addCentralSpire,centralSpire} from './centralSpire.ts'
import {avenueWall} from './avenueWall.ts'
import { openAvenueShell } from './avenueMesh.ts'
import { openTerminalShell } from './terminalShell'
import { iccLamps, iccShow } from './icc.ts'
import { hkcecFacade } from './hkcec.ts'
import { centralFest, centralLamps } from './centralFest.ts'
import { christmasProjection, showUniforms } from './christmasProjection'
import * as T from 'three'
import { shadeShader } from './shade'
import { type Light } from './weather'
import { openPierProxy } from './pierMesh'

const vert=`
attribute vec4 meta;
uniform sampler2D replaced;
varying vec3 P;
flat varying vec4 info;
flat varying vec4 cover;
void main(){
  int id=int(meta.w);
  cover=texelFetch(replaced,ivec2(id%256,id/256),0);
  if(cover.y>cover.x){
    if(cover.x<meta.r*.1+4.)cover.x=-100.;
    if(cover.y>meta.g*.1-4.)cover.y=1100.;
  }
  if(cover.w>cover.z&&cover.w>meta.g*.1-4.)cover.w=1100.;
  if(cover.x< -99.&&cover.y>1099.){
    info=vec4(0.);P=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);return;
  }
  P=(modelMatrix*vec4(position,1.)).xyz;
  info=vec4(meta.rg*.1,meta.b,meta.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
// The far shells, streamed façades and hills share the same harbour air.
// Keep the warm part of the haze on the actual sunrise or sunset bearing.
export const harbourAir=`
uniform vec3 twilight;
uniform vec4 solarDisc;
vec3 skyMist(vec3 air,vec3 ray){
  float forward=max(0.,dot(ray,solarDisc.xyz));
  return air+twilight.y*vec3(.036,.042,.086)
    +twilight.x*(vec3(.067,.012,-.022)+vec3(.275,.096,.014)*forward*forward);
}
`
export const harbourGlass=harbourAir+`
// Reflected sunlight only reaches panes that face the corresponding
// patch of sky. A much broader amber reflection lasts into twilight.
vec3 glassLight(vec3 reflected,float grazing){
  float a=max(0.,dot(reflected,solarDisc.xyz));
  float glint=smoothstep(.975,.9998,a)*twilight.z;
  vec3 warm=vec3(.44,.183,.053)*twilight.x*(.11+.78*a*a+.23*grazing);
  return warm+glint*mix(vec3(.42,.41,.37),vec3(.64,.343,.109),twilight.x);
}
// Silver curtain wall around the curved front of Two IFC. The harbour
// and adjacent buildings break up the sky reflection on the lower floors.
vec3 ifcGlass(vec3 reflected,float height,float grazing){
  float clear=smoothstep(22.,278.,height);
  float sky=clamp(.44+.32*reflected.z-.15*reflected.x+.18*clear,0.,1.);
  return mix(vec3(.112,.172,.222),vec3(.462,.556,.615),sky)*(.79+.21*clear)
    +vec3(.18,.168,.147)*grazing;
}
`

const frag=shadeShader+christmasProjection+harbourGlass+symphonyFacade+`
varying vec3 P;
flat varying vec4 info;
flat varying vec4 cover;
uniform sampler2D noiseTex;
uniform float sun,flash,time;
${blockFacade}
${avenueWall}
${centralSpire}
${centralFest}
${iccShow}
${hkcecFacade}
vec3 fog(vec3 color,float d,vec3 ray){
  // Clearer high floors above a denser layer of harbour air.
  float depth=max(0.,d-920.);
  float mist=.000171*d+.000000080*depth*depth;
  mist*=1.18-.37*smoothstep(22.,295.,P.y);
  vec3 night=mix(vec3(.158,.208,.31),vec3(.253,.27,.368),smoothstep(1100.,3550.,d));
  float daylight=(.000105*d+.000000032*depth*depth)*(1.09-.28*smoothstep(18.,285.,P.y));
  vec3 air=skyMist(mix(night,vec3(.691,.746,.793),sun),ray);
  return mix(color,air,1.-exp(-mix(mist,daylight,sun)));
}
void main(){
  if((P.y>cover.x&&P.y<cover.y)||(P.y>cover.z&&P.y<cover.w))discard;
  vec3 V=cameraPosition-P;
  float d=length(V);V/=d;
  vec3 N=normalize(cross(dFdx(P),dFdy(P)));
  float k=mod(info.z,16.);
  float id=floor(info.z*.0625);
  vec3 seed=vec3(rnd(vec2(id,.5)),rnd(vec2(id,4.95)),rnd(vec2(id,16.8)));
  float h=info.y-info.x,level=P.y-info.x,top=info.y-P.y;
  vec3 R=reflect(-V,N);
  float roof=smoothstep(.53,.89,abs(N.y));
  vec2 axis=abs(N.x)>abs(N.z)?vec2(0.,1.):vec2(1.,0.);
  float u=dot(axis,P.xz);
  float f=max(.001,length(fwidth(P)));
  float edge=pow(1.-max(0.,dot(N,V)),3.);
  float sh=max(0.,dot(N,solarDisc.xyz))*twilight.z;
  float ao=1.-.65*exp(-max(level,0.)*.106);
  vec3 dayWall=mix(vec3(.585,.512,.454),vec3(.853,.844,.805),seed.y);
  dayWall*=vec3(.626,.651,.694)+.048*N.x-.037*N.z
    +sh*mix(vec3(.424,.396,.332),vec3(.546,.285,.125),twilight.x);
  vec3 wall=mix(vec3(.092,.106,.162),vec3(.23,.235,.26),seed.x)*(.74+.31*N.x-.14*N.z);
  bool office=k==1.||k==4.||k==5.||k==6.||k==7.;
  bool small=k==3.||k==12.;
  bool icon=k>=4.&&k<=7.;
  float floorH=office?3.76+seed.x*.6:2.9+.38*seed.x;
  float pitch=office?1.44+.41*seed.z:1.94+.58*seed.z;
  float ix=(u/pitch+seed.x*3.7),iy=level/floorH;
  vec2 pane=vec2(ix,iy);
  vec2 i=floor(pane),q=fract(pane)-.5;
  vec2 pixelX=dFdx(pane),pixelY=dFdy(pane);
  vec2 span=abs(pixelX)+abs(pixelY);
  vec2 aa=clamp(span*.5,.005,.42);
  float n=rnd(i+vec2(id,7.1)),zone=rnd(vec2(floor(i.x*.172)+id,i.y+id));
  float suite=rnd(vec2(id,floor(i.y*.99)));
  float noise=texture2D(noiseTex,vec2(u*.13,P.y*.19)).r;
  float bloom=.17*edge+.062*noise;
  float bands=band(iy,.021,aa.y);
  float borders=band(ix,office?.027:.034,aa.x);
  float blind=band(P.y*3.22,.033,f*2.);
  float light=office?smoothstep(.455,.57,.22*n+.38*zone+.4*suite+.035*seed.z):smoothstep(.63,.71,n);
  vec3 gold=mix(vec3(1.,.534,.206),vec3(1.,.855,.576),zone);
  vec3 blue=mix(vec3(.29,.613,.734),vec3(.857,.886,.92),n);
  vec3 warm=mix(gold,blue,step(office?.65:.74,zone*.4+n*.6+.096*seed.x));
  if(office&&suite>.88)warm=vec3(1.,.925,.732);
  float box=bar(q.x,office?.435:.301,aa.x)*bar(q.y,office?.325:.235,aa.y);
  float shimmer=pow(max(0.,1.-abs(R.y+.026)),14.);
  vec3 shimmerColor=mix(vec3(.185,.279,.45),vec3(.19,.37,.506),seed.x);
  vec3 glass=vec3(.027,.054,.105)+shimmerColor*(shimmer*(.36+noise*.5)+.33*max(0.,R.y))+bloom*.29;
  // Slate, silver, blue-green and bronze glazing. Whole towers share a
  // finish; individual suites differ only in blinds and reflected light.
  vec3 dayGlass=mix(vec3(.118,.163,.221),vec3(.337,.421,.468),seed.x);
  dayGlass+=vec3(-.058,.045,.009)*(1.-smoothstep(.08,.36,seed.z));
  dayGlass=mix(dayGlass,vec3(.39,.313,.245),smoothstep(.77,.98,seed.z));
  dayGlass*=.71+.34*smoothstep(-.05,.175,R.y)+.15*R.z+.19*sh;
  dayGlass+=edge*.162;
  if(k==4.)dayGlass=ifcGlass(R,P.y,edge);
  if(k==5.)dayGlass=vec3(.163,.278,.376)*(.79+.62*sh+.31*R.x)+.18*edge;
  if(k==6.)dayGlass=mix(vec3(.168,.309,.314),vec3(.558,.438,.294),smoothstep(176.,316.,P.y))*(.89+.38*sh+.19*R.x);
  if(office)dayWall=mix(dayGlass*.68,dayWall,.18+.37*seed.y);
  dayGlass*=.84+.13*suite+.12*zone;
  if(!office)dayGlass=mix(dayGlass,dayWall,.19*n);
  float off=1.-sun;
  if(office)wall=mix(glass*.77,wall,.48);
  vec3 base=mix(wall,dayWall,sun);
  vec3 panes=mix(glass,dayGlass,sun);
  panes+=warm*(.16+.66*n+.21*suite)*light*(1.-.16*blind)*off*.74;
  float lit=light*box;
  vec3 color=mix(base,panes,box);
  if(!office){
    float butts=band(ix*.333,.08,aa.x/3.);
    color*=1.-.14*butts;
    color+=vec3(.025,.019,.015)*bar(q.y+.32,.032,aa.y);
  }
  color*=1.-.19*borders-.16*bands;
  color+=warm*lit*.035*off;
  color+=.048*off*vec3(.74,.64,.55)*(1.-roof)*smoothstep(.72,.97,noise);
  float reflectSky=clamp(.4+R.y,0.,1.)*edge;
  color+=reflectSky*vec3(.014,.059,.135);
  color*=1.-.105*smoothstep(.6,1.,fract(ix*1.5));
  float surround=1.-smoothstep(16.,70.,d);
  color*=1.-surround*.20*box;
  color*=1.-.25*surround*band(P.y/.18,.032,.11);
  color+=off*surround*box*bar(q.y-.21,.008,aa.y)*vec3(.493,.456,.332)*light;
  // When a pixel spans several panes, light the occupied office suites as
  // a whole. Mip filtering averages suites and floors on the distant slopes.
  float farPane=smoothstep(.34,1.16,max(span.x*.73,span.y))*smoothstep(${drawRange.windowStart}.,${drawRange.windowEnd}.,d);
  if(farPane>0.){
    vec2 origin=vec2(id*7.,id*13.);
    vec2 scale=office?vec2(.42,1.28):vec2(.79,1.29);
    float suiteLight=textureGrad(noiseTex,(pane*scale+origin)/256.,
      pixelX*scale/256.,pixelY*scale/256.).r;
    float rowLight=textureGrad(noiseTex,(vec2(origin.x+.5,iy*1.17)+31.)/256.,
      vec2(.0,pixelX.y*1.17/256.),vec2(.0,pixelY.y*1.17/256.)).r;
    float occupied=office?mix(suiteLight,rowLight,.46):suiteLight;
    float threshold=office?.362+.14*seed.x:.507+.11*seed.x;
    float rooms=smoothstep(threshold-.14,threshold+.25,occupied);
    float lane=textureGrad(noiseTex,(vec2(ix*.28,origin.y+.5)+12.)/256.,
      vec2(pixelX.x*.28/256.,0.),vec2(pixelY.x*.28/256.,0.)).r;
    vec3 hue=mix(vec3(1.,.656,.335),vec3(.415,.745,1.),smoothstep(.24,.74,seed.z));
    if(icon)hue=k==6.?vec3(1.,.704,.412):vec3(.43,.735,1.);
    hue=mix(hue,vec3(1.,.948,.833),.44*rowLight+.22*suiteLight);
    float lamps=rooms*(.46+occupied*.56)*(.65+.4*lane);
    lamps*=(office?(.57+.41*seed.y):.61)*.77;
    vec3 facade=mix(wall,glass*.77,office?.7:.27)*(.69+.48*lane);
    vec3 dayFinish=mix(dayWall,dayGlass,office?.68:.27)*(.82+.16*lane+.195*rowLight);
    vec3 finish=mix(facade+hue*lamps,dayFinish,sun);
    // Preserve individual window highlights and the line of the slab
    // while a storey is still more than one pixel high.
    float slab=.5+.5*cos(iy*6.283185);
    finish*=1.-.21*slab*(1.-smoothstep(.39,.97,span.y));
    float fade=office?.31:.48;
    color=mix(color,finish,farPane*mix(fade,.80,smoothstep(1.04,2.15,span.y)));
  }
  // Fade physical bays into the filtered skyline only when a projected
  // opening is too small. Landmark cladding and illuminated projections
  // below keep their surveyed registration on every camera.
  float detail=(1.-smoothstep(${drawRange.stoneStart}.,${drawRange.stoneEnd}.,d))*(1.-smoothstep(.34,.86,max(span.x*.61,span.y)))*(1.-roof);
  if(k<3.&&detail>0.){
    // Subtract the normal component before projecting into the wall grid.
    // Looking square at a rotated facade must have zero lateral parallax.
    vec3 tangent=N-V/max(.075,dot(N,V));
    vec2 ray=vec2(dot(tangent.xz,axis),tangent.y);
    vec3 stone=base;
    float opening=box;
    // Keep the coarse sparkle in the far skyline, away from the clear
    // near panes where it would read as grit across the room behind.
    vec3 polished=glass-(noise-.5)*(.45*shimmer*shimmerColor+vec3(.016));
    vec3 closeWall=sectionWall(info.w,office,pane,vec2(pitch,floorH),ray,R,mix(polished,dayGlass,sun),
      edge,max(.006,.32*f),noise,suite,n,stone,opening);
    base=mix(base,stone,detail);
    color=mix(color,closeWall,detail);
    box=mix(box,opening,detail);
  }
  if(k==2.)color+=vec3(.022,.013,.003);
  if(k<8.&&!small)color+=glassLight(R,edge)*(office?.56+.44*box:.76*box);
  // At pavement level the shop geometry supplies the joinery and lighting.
  // Leave only masonry behind it, including when a street has no shop.
  if(level<5.6&&!icon&&!small&&h>8.){
    color=mix(color,base,1.-smoothstep(4.15,4.62,level));
  }
  if(k==8.){
    vec2 til=vec2(u,P.y)*1.56;
    float lining=band(til.x,.01,f)+band(til.y,.01,f);
    float arc=.6+.3*cos(u*.32);
    color=mix(vec3(.83,.56,.39)*(.49+.39*arc)*(.8+.27*N.x),vec3(.81,.688,.62)*(.75+.26*sh),sun);
    color*=1.-lining*.18;
    color+=vec3(.93,.647,.36)*(1.-smoothstep(.0,4.,abs(level-4.)))*arc*off;
    color=mix(color,glass,step(level,3.)*.57);
    color=projectChristmas(color,P,N,false,sun);
  }else if(k==9.){
    color=mix(vec3(.55,.6,.67)+.08*noise,vec3(.876,.891,.889),sun);
    color*=.65+.35*N.y;
    roof=0.;
    color=projectDome(color,P,N,sun,false);
  }else if(k==10.){
    float stripe=step(.54,fract(level*.215));
    color=mix(vec3(.071,.204,.176),vec3(.81,.83,.76),stripe)*(.57+.39*sun);
    color=mix(color,vec3(1.,.737,.357)*(.7+n*.28),off*bar(fract(level*.22)-.32,.166,f*.16)*box);
  }else if(k==11.){
    color=mix(color,vec3(.897,.626,.304),.4*off)+off*vec3(.33,.24,.08)*band(iy,.02,aa.y);
  }else if(small){
    color=mix(vec3(.224,.231,.26),dayWall,sun)*(.7+.18*noise+.15*N.z);
    if(k==12.)color+=off*vec3(.456,.298,.117)*(1.-smoothstep(.04,.3,top));
  }
  vec3 lid=mix(vec3(.136,.171,.204),vec3(.55,.575,.6),sun)*(.74+.4*noise);
  lid+=vec3(.041,.036,.024)*band(P.x/8.,.032,.1);
  color=mix(color,lid,roof);
  if(info.w==16523.&&P.z>34.&&P.y>4.4){
    color=avenueReturn(P,N,f,noise,sh);
  }
  color+=vec3(.064,.05,.04)*flash;
  color*=mix(.82,1.,ao);
  if(d<145.)color*=1.-coverAt(P+N*.13)*mix(.085,.32,sun);
  // Roof signatures are artwork on the surveyed shells, not live façade feeds.
  if(icon){
    float rim=bar(top,.95,f);
    float stripe=0.;
    vec3 accent=vec3(1.);
    if(k==4.){
      vec2 delta=P.xz-vec2(1065.4,-912.2);
      float turn=atan(delta.x,delta.y)*5.093;
      float ribs=band(turn,.039,f*.104);
      stripe=ribs*(.28+.65*smoothstep(310.,410.,P.y))+.53*smoothstep(389.,416.,P.y);
      stripe+=.47*band(P.y/71.,.018,.012);
      accent=vec3(.56,.875,1.);
      color+=vec3(.025,.077,.128)*off;
      float fins=band(turn,.085,.065*f);
      color+=vec3(.244,.238,.22)*sun*(fins+.37*smoothstep(366.,411.,P.y));
    }else if(k==5.){
      vec2 b=P.xz-vec2(829.25,-1579.75);
      float x=dot(b,normalize(vec2(.931,.365))),z=dot(b,normalize(vec2(-.365,.931)));
      float tangent=abs(x)>abs(z)?z:x;
      float v=(P.y-21.)/52.;
      float diag=min(abs(fract((tangent/52.+v)*.5+.25)-.5),abs(fract((tangent/52.-v)*.5+.25)-.5));
      stripe=bar(diag,.0125,f*.009)+bar(abs(tangent)-25.,.67,f);
      accent=vec3(.8,.946,1.);color*=.75;
      color+=sun*vec3(.372,.363,.331)*stripe;
    }else if(k==6.){
      stripe=.25*borders+.52*smoothstep(225.,273.,level)+bar(level-182.,2.,f);
      accent=mix(vec3(.36,.694,.946),vec3(1.,.736,.35),smoothstep(193.,245.,P.y));
    }else{
      stripe=.42*band(u/13.9,.089,.075)+.27*smoothstep(363.,437.,level);
      accent=vec3(.266,.62,.86);
    }
    color+=accent*(rim+.78*stripe)*(.1+.9*off)*(1.-roof*.75);
    if(k==7.&&sun<1.)color=lightICC(color,P,N,f);
    if(k==6.&&P.y>=332.8)color=spireLight(P,N,sun,f);
  }
  if(h>45.&&k==1.){
    vec3 led=seed.z>.59?vec3(.225,.562,.962):seed.z>.29?vec3(.98,.61,.25):vec3(.91,.19,.32);
    float trim=seed.x>.26?.38+.59*seed.y:.07;
    color+=off*led*(bar(top-1.,.74,f)+.36*bar(top-5.,.58,f))*trim*(1.-.89*roof);
    if(seed.y<.26)color+=off*led*band(ix/9.,.050,aa.x*.2)*.41*(1.-roof)*(1.-detail);
  }
  if(sun<1.&&info.w>=6195.&&info.w<=6634.)color=lightCentral(color,P,N,info.w,box,f,sun);
  if(sun<1.&&info.w==3300.)color=lightHKCEC(color,P,f);
  color=symphonyLight(color,P,h,top,box,roof);
  gl_FragColor=vec4(fog(color,d,-V),1.);
}`

export function buildings(scene:T.Scene, bytes:ArrayBuffer, light:Light, replaced:T.DataTexture) {
  const view=new DataView(bytes)
  const material=new T.ShaderMaterial({
    uniforms:{...light,...symphonyUniforms(light),...showUniforms(light),centralLamps:centralLamps(light),iccLamps:iccLamps(light),replaced:{value:replaced}},
    vertexShader:vert,fragmentShader:frag,side:T.DoubleSide
  })
  const chunks:T.Mesh<T.BufferGeometry>[]=[]
  let at=4
  for(let i=0;i<view.getUint32(0,true);i++){
    const count=view.getUint32(at,true),index=view.getUint32(at+4,true)
    at+=8
    const geo=new T.BufferGeometry()
    const p=new Int16Array(bytes,at,count*3), meta=new Int16Array(bytes,at+count*6,count*4)
    openPierProxy(p,meta)
    // Keep the packed decimetres as-is. The object transform restores
    // metres for the camera, reflection and shadow passes alike.
    geo.setAttribute('position',new T.BufferAttribute(p,3))
    geo.setAttribute('meta',new T.BufferAttribute(meta,4))
    at+=count*14
    const faces=seatSalisburyApproach(p,meta,new Uint16Array(bytes,at,index))
    geo.setIndex(new T.BufferAttribute(trimManKwongProxy(p,meta,faces),1))
    matchRestaurant(geo)
    openAvenueShell(geo)
    openTerminalShell(geo)
    addCentralSpire(geo)
    at=(at+index*2+3)&~3
    geo.computeBoundingSphere()
    const mesh=new T.Mesh(geo,material)
    mesh.scale.setScalar(.1)
    mesh.position.x=600
    mesh.layers.enable(1);mesh.layers.enable(3)
    scene.add(mesh);chunks.push(mesh)
  }
  if(at!==bytes.byteLength)throw new Error('Unexpected city mesh format')
  return chunks
}
