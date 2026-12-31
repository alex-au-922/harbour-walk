import {heritageShader} from './heritageFinish.ts'
import {cultureShader} from './cultureFinish.ts'
import {artShader} from './artFinish.ts'
import {shadeShader} from './shade'
import {harbourGlass} from './buildings'
import {blockFacade} from './blockFacade.ts'
import {christmasProjection} from './christmasProjection'
import {symphonyFacade} from './symphony.ts'
import {regentShader} from './regent'
import {pierShader} from './pierFinish'
import {kerbFinish} from './kerbFinish.ts'
import {landingFinish} from './landingFinish.ts'
import {streetFinish} from './urbanFinish'

export const surveyVertex=`
varying vec3 P,surveyEye;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  surveyEye=P-cameraPosition;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const common=shadeShader+christmasProjection+harbourGlass+symphonyFacade+`
uniform sampler2D noiseTex;
uniform float sun,flash,mode,baseY,roofY,building,screening;
uniform vec2 faceOrigin;
varying vec3 P,surveyEye;
float pane(float x,float w){float f=min(.47,fwidth(x)*.5);return 1.-smoothstep(w-f,w+max(.002,f),abs(fract(x)-.5));}
float randomAt(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
`+streetFinish
const start=`
void main(){
  // At a kilometre from the world origin a quantised change in the
  // world-space derivative can jump across a whole pane. Interpolate the
  // eye offset before taking derivatives, then project about the parcel.
  vec3 N=normalize(cross(dFdx(surveyEye),dFdy(surveyEye)));
  vec3 V=cameraPosition-P;
  float distanceToEye=length(V);
  V/=max(.001,distanceToEye);
  vec3 R=reflect(-V,N);
  float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float shadow=coverAt(P+N*.11);
  float direct=max(0.,dot(N,solarDisc.xyz))*twilight.z*(1.-shadow);
  float side=1.-smoothstep(.45,.82,abs(N.y));
  float h=P.y-baseY;
  float height=roofY-baseY;
  vec2 axis=abs(N.y)>.8?vec2(1.,0.):normalize(vec2(N.z,-N.x));
  vec2 q=vec2(dot(P.xz-faceOrigin,axis),P.y);
  vec2 face=abs(N.y)>.8?P.xz:q;
  float footprint=length(fwidth(surveyEye));
  float px=max(.001,footprint*.42);
  float noise=texture2D(noiseTex,face*.42).r*.66+texture2D(noiseTex,face*2.53).r*.34;
  float glass=0.;
  vec3 day,night;
  // Old alpha quads included safety screens, soffits and railing webs.
  // Rebuild mesh and openings in metres, preserving sight through them.
  if(screening>.5){
    if(mode==35.){
      // Follow the surveyed coping along both sides of the piazza stair.
      // World-horizontal rails previously ended mid-panel on this slope.
      bool west=abs(P.x+139.99-.07855*(P.z+3.90))<.06&&P.z> -28.59&&P.z< -2.82;
      bool east=abs(P.x+163.56-.0838*(P.z-15.94))<.06&&P.z> -.86&&P.z<17.47;
      if(west||east){
        float z=P.z+(west?24.37:-1.62);
        float sill=west?4.86+min(z,0.)*.162+max(z,0.)*.11934:
                        4.82+min(z,0.)*.251+max(z,0.)*.17318;
        face=vec2(z*1.0033,P.y-min(sill,7.303));
      }
    }
    float line=seam(face.x,.144,.013,px);
    float horizontal=max(seam(face.y,1.07,.025,px),seam(face.y-.403,1.07,.012,px));
    float mesh=max(max(line,horizontal),seam(face.x,2.16,.032,px));
    if(mesh<.178)discard;
    day=vec3(.53,.573,.568)*(.86+.3*noise+.24*direct);
    night=vec3(.17,.185,.207)*(.7+.39*noise+.36*fresnel);
  }else {
`
// Specialise by type. A harbour rail need not compile every hotel or
// shopping-arcade detail, nor do those shaders need the same samplers.
const normal=`
  float style=randomAt(vec2(building,.714));
  vec3 cement=mix(vec3(.558,.537,.521),vec3(.83,.77,.664),style);
  vec3 stone=modules(face,vec2(1.26,.67),cement,px,noise);
  vec3 metal=mix(vec3(.283,.352,.398),vec3(.544,.583,.611),style);
  vec3 color=stone;
  float lamp=0.;
  if(mode==1.){
    color=railway(P,N,px,noise,lamp);
  }else if(mode==20.){
    // The rounded garden ends flank the pink apron. Use a continuous
    // course on the curved sides instead of restarting at every facet.
    vec2 r=P.xz-faceOrigin;
    vec3 brownGrey=vec3(.473,.444,.419);
    if(abs(N.y)>.59)color=modules(P.xz,vec2(.174),brownGrey*1.23,px,noise);
    else{
      float arc=atan(r.y,r.x)*1.718873;
      color=modules(vec2(arc,P.y),vec2(.15,.119),brownGrey,px,noise);
      color*=.88+.12*smoothstep(.08,.91,h);
      color+=.056*seam(P.y,.952,.009,px);
    }
  }else if(N.y>.62){
    float zone=landingZone(P);
    color=zone>.5?laidStone(P,zone,px,noise):height>15.?modules(face,vec2(1.12,1.12),vec3(.485,.523,.543),px,noise):
      awning(face,px,noise,metal);
  }else if(N.y<-.58){
    color=awning(face,px,noise,mix(cement,metal,.19));
    lamp=seam(face.x,.62,.023,px)*step(.52,sin(.88*face.y))*step(.4,cos(.63*face.x));
  }else if(mode==4.){
    // Pedestrian bridges: self-finished concrete, brushed caps and teal
    // tubular barriers. Unbroken fine joints follow each actual girder.
    color=modules(q,vec2(2.84,1.09),vec3(.676,.668,.605),px,noise);
    float bandY=seam(q.y-.164,1.09,.082,px);
    color=mix(color,vec3(.169,.325,.316),.23*bandY);
    color+=seam(q.y-.24,1.09,.01,px)*.137;
  }
  float wash=pow(.5+.5*cos(q.x*1.307+building),3.);
  float flood=(.21+.75*wash)*exp(-.176*abs(h-3.1));
  vec3 amber=vec3(1.,.72,.413);
  day=color*(vec3(.745,.785,.837)*(.843+.157*N.y)+
          mix(vec3(.435,.403,.319),vec3(.644,.367,.24),twilight.x)*direct);
  day*=1.-.12*shadow;
  night=color*(vec3(.261,.332,.457)*(.82+.3*N.y)+.044*dot(N,solarRay));
  night+=color*amber*(.117+.69*flood)*side;
  night+=vec3(1.,.792,.518)*lamp*.61;
  if(mode==1.){
    float beam=.5+.46*max(0.,dot(N.xz,normalize(vec2(-.725,-.684))));
    night=color*vec3(1.12,.846,.641)*(.57+beam*.39+.089*cos(P.y*.418))+.036+lamp*.29;
  }else if(mode==5.){
    // Two IFC. Angular spacing keeps mullions continuous on the curved front.
    vec3 albedo=vec3(.224,.364,.481);
    float l=.39;
    vec2 r=P.xz-vec2(1065.38,-912.2);
    float a=atan(r.x,r.y)*.15915494;
    float xx=a*144.,yy=(P.y-37.75)/4.19;
    float floorLight=randomAt(vec2(floor(yy),floor(xx/12.)));
    float lamp=randomAt(vec2(floor(xx),floor(yy)));
    float curtain=pane(xx,.448)*pane(yy,.336);
    float fin=1.-pane(a*32.,.442);
    float crown=smoothstep(357.,407.,P.y);
    vec3 panes=ifcGlass(R,P.y,fresnel)*(.77+.18*floorLight+.1*lamp+.09*curtain);
    panes+=vec3(.245,.237,.215)*(fin+.41*crown+.35*direct);
    day=mix(day,mix(panes,day,.14),side*smoothstep(16.,44.,P.y));
    glass=max(glass,side*smoothstep(16.,44.,P.y));
    vec3 color=mix(vec3(.99,.78,.51),vec3(.593,.789,.984),smoothstep(.37,.77,lamp*.4+.6*floorLight));
    float occupied=smoothstep(.403,.558,floorLight*.76+.24*lamp);
    float blinds=1.-.41*step(.68,lamp);
    float shine=.087+.105*pow(1.-abs(R.y),4.);
    vec3 lights=color*(occupied*blinds*curtain*(.165+.79*(1.-l))+.051);
    float opening=smoothstep(24.,42.,P.y);
    vec3 baseNight=night;
    night=vec3(.025,.057,.096)+albedo*vec3(.227,.32,.433)+
        side*(.76*lights+vec3(.19,.389,.571)*shine+vec3(.337,.806,1.)*fin*(.44+.47*crown));
    night+=vec3(.451,.85,1.)*crown*(.36+.54*fin);
    night+=vec3(.18,.39,.525)*pane((P.y-44.5)/68.,.025);
    night=mix(baseNight,night,opening);

  }else if(mode==0.&&side>.001){
    float ground=building==5035.?3.1:building==4768.?3.5:max(3.8,baseY+.014);
    float hall=P.y-ground;
    float street=height>7.?4.35:clamp(height,2.8,4.35);
    float high=step(street,hall)*step(8.,height);
    float vertical=side*step(-.14,hall)*step(.36,roofY-P.y);
    float useWall=high*vertical;
    float retail=vertical*(1.-high)*step(2.75,height)*step(baseY,12.);
    vec3 glazing=mix(vec3(.037,.073,.125),vec3(.283,.425,.511),sun);
    vec3 masonry=mix(night,day,sun);
    vec3 finish=masonry;
    if(useWall>.001){
      finish=officeFacade(building,building==5035.||building==4768.?ground:ground+street,N,V,R,footprint,noise,glazing,masonry);
      glass=.78*useWall;
    }else if(retail>.001){
      vec3 tangent=N-V/max(.145,dot(N,V));
      vec2 ray=vec2(dot(tangent.xz,axis),tangent.y);
      finish=shopBay(vec2(q.x,hall*(4.35/street)),ray,R,fresnel,px,noise,masonry);
      glass=retail*.49;
    }
    day=mix(day,finish,retail+useWall);
    night=mix(night,finish,retail+useWall);
  }
`
const end=`
  }
  if(mode==1.)night=projectChristmas(night,P,N,true,sun);
  night*=1.-.107*shadow;
  vec3 col=mix(night,day,sun)+flash*vec3(.143,.104,.069);
  col+=glassLight(R,fresnel)*glass*(1.-shadow*.73);
  col=symphonyLight(col,P,height,roofY-P.y,glass,1.-side);
  float fog=1.-exp(-mix(.000224,.000105,sun)*distanceToEye);
  vec3 air=skyMist(mix(vec3(.146,.219,.333),vec3(.691,.746,.793),sun),-V);
  gl_FragColor=vec4(mix(col,air,fog),1.);
}`
function custom(shader:string,name:string){
  return common+shader+start+`
    ${name}(mode,P,N,R,fresnel,sun,direct,shadow,noise,day,night);
  `+end
}
const heritage=custom(landingFinish+heritageShader,'dressHeritage')
const retaining=common+landingFinish+kerbFinish+start+`
    dressKerb(N,px,shadow,direct,day,night);
`+end
const venues=custom(cultureShader,'dressCulture')
const arts=custom(artShader,'dressArt')
const quay=custom(pierShader,'dressPier')
const hotel=custom(regentShader,'dressRegent')
const streets=common+landingFinish+blockFacade+start+normal+end
export function surveyFragment(mode:number){
  if(mode>=51&&mode<=56)return heritage
  if(mode>=21&&mode<=23)return retaining
  if(mode===3||mode===6||mode>=30&&mode<=35)return venues
  if(mode===36||mode===37)return arts
  if(mode===2||mode>=14&&mode<=19)return quay
  if(mode>=7&&mode<=13)return hotel
  return streets
}
