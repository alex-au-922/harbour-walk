import * as T from 'three'
import type { Atlas } from './atlas'
import type { Light } from './weather'

const materials=new WeakMap<Atlas,T.ShaderMaterial>()
export const pierMaterial=(atlas:Atlas)=>materials.get(atlas)

// The pier shares the existing granite and room illumination. The overhead
// lamps have fixed positions, so project their local light onto the panels
// and the floor without adding any per-lamp shadow or reflection passes.
export function pierFinishes(atlas:Atlas,stone:T.Texture,light:Light){
  materials.set(atlas,new T.ShaderMaterial({
    uniforms:{stone:{value:stone},sun:light.sun,flash:light.flash},
    vertexShader:`
      varying vec3 world;
      varying vec2 local;
      varying vec2 eye;
      void main(){
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        world=(modelMatrix*p).xyz;
        mat2 basis=mat2(.61,-.7924014,.7924014,.61);
        local=basis*(world.xz-vec2(121.8,58.3));
        eye=basis*(world.xz-cameraPosition.xz);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      varying vec2 local;
      varying vec2 eye;
      uniform float sun,flash;
      uniform sampler2D stone;
      float wrapDist(float x,float pitch){return abs(mod(x+.5*pitch,pitch)-.5*pitch);}
      float falloff(vec2 v){
        float q=1.+dot(v,v);
        return 1./(q*q);
      }
      // Approximate pixel coverage of a recessed joint. Its weight decays
      // below pixel size instead of breaking into dots down the corridor.
      float grout(vec2 st,vec2 pitch,float halfW){
        vec2 dist=abs(mod(st+pitch*.5,pitch)-pitch*.5);
        vec2 aa=max(vec2(.0006),fwidth(st)*.54);
        vec2 ink=(1.-smoothstep(abs(halfW-aa),halfW+aa,dist))*min(vec2(1.),halfW/aa);
        return max(ink.x,ink.y);
      }
      float lamp(vec2 q,bool outside,bool bridge,bool stairs){
        vec2 d;
        if(bridge){
          float center=q.x-.78-.2725*q.y;
          d=vec2(center,wrapDist(q.y+8.8+1.735+.254*center,3.47));
        }else if(outside){
          float a=q.x+53.88;
          d=vec2(wrapDist(a,3.05),q.y-8.373+.02413*q.x);
          if(abs(q.x)<10.57&&q.y<5.25)d=vec2(wrapDist(q.x,3.05),q.y-2.64);
        }else if(stairs){
          d=vec2(wrapDist(q.x+39.,4.68),wrapDist(q.y-.42,2.72));
        }else{
          float aisle=q.x-.18*q.y;
          d=vec2(abs(aisle)-1.112,wrapDist(q.y+.764,2.));
        }
        return falloff(vec2(max(0.,abs(d.x)-.65)*.88,d.y*.86));
      }
      void main(){
        vec2 q=local;
        bool stairs=q.x< -26.;
        bool outside=q.y>(stairs?1.23:0.);
        bool bridge=!stairs&&q.y< -8.8;
        float center=q.x-.78-.2725*q.y;
        vec2 hall=vec2(center*.9648,(q.y+8.8)*1.03646+.2629*center);
        vec2 axis=bridge?hall:q;
        vec2 p=world.xz;
        vec3 grain=texture2D(stone,p*.096).rgb;
        float grit=texture2D(stone,p*.68).g;
        float t=.82*grain.g+.18*grit;
        float light=lamp(q,outside,bridge,stairs);
        float wall;
        if(outside){
          float post=min(length(q-vec2(-3.77,6.61)),length(q-vec2(8.25,6.36)));
          wall=min(post-.22,(stairs?q.y-1.23:q.y)+max(0.,(stairs?1.5:3.05)-abs(q.x+(stairs?38.75:0.))));
        }else if(bridge)wall=min(2.53-abs(center),q.y+43.5);
        else if(stairs)wall=min(q.y+6.65,(q.y< -3.75?6.8:2.51)-abs(q.x+39.075));
        else{
          float west=max(q.x+3.05,-3.6-q.y);
          float east=max(2.1-q.x,max(q.y+2.2,-4.3-q.y));
          wall=min(min(q.x+5.57,3.04-q.x),min(west,east));
        }
        float ambient=1.-.32/(1.+max(wall,0.)*6.);
        vec3 col;
        if(world.y>6.48){
          // Painted soffit planks with a shallow bead beside each channel.
          vec2 pitch=outside?vec2(.305,1.22):vec2(.406,.815);
          float seam=grout(axis,pitch,.005);
          float edge=grout(axis+.009,pitch,.003);
          float rail=grout(axis,pitch*vec2(5.,2.),.012);
          col=mix(vec3(.517,.516,.495),vec3(.695,.709,.70),sun);
          col*=.93+.126*t+.022*cos(floor(axis.x/pitch.x)*4.73);
          col+=vec3(.328,.29,.207)*light;
          col*=ambient*(1.-.25*seam-.12*rail+.127*edge);
        }else{
          // Keep both the bond and the texture phase of the street paving
          // through the sloped apron. Inside, use square terrazzo tiles.
          vec2 st=outside?p:axis;
          vec2 size=outside?vec2(.76,.35):vec2(.612);
          vec2 cell=floor(st/size);
          if(outside)st.x+=.5*mod(cell.y,2.);
          float seam=grout(st,size,.0065);
          float bevel=grout(st+.009,size,.0035);
          float variety=cos(dot(floor(st/size),vec2(2.4,1.)));
          float fine=1.-smoothstep(.07,.49,max(fwidth(st.x),fwidth(st.y)));
          float shine=clamp(1.-abs(cameraPosition.y-world.y)/max(1.,length(cameraPosition-world)),0.,1.);
          if(outside){
            float spill=.315+.265*cos(.475*p.x+.24*p.y+.16*t)*cos(.18*p.y-.077*p.x);
            vec3 tint=mix(vec3(.57,.68,.86)+vec3(.83,.47,.21)*spill*spill,vec3(.756,.754,.721),sun);
            col=vec3(.29,.32,.38)*(.55+1.1*t)*tint*(.92+.16*grit);
            float door=falloff(vec2(q.x*.26,q.y*.53));
            float cabin=falloff(vec2((q.x+4.1)*.52,q.y*.54));
            col+=vec3(.176,.148,.103)*light+vec3(.15,.133,.096)*(door+cabin);
            col+=vec3(.064,.072,.097)*pow(shine,5.)*(.66+.62*grit);
          }else{
            col=mix(vec3(.446,.444,.428),vec3(.532,.546,.559),sun)*(.64+.695*t);
            col+=vec3(.175,.15,.112)*light;
            if(bridge){
              float shade=wrapDist(q.y+8.8+.34*(2.6-abs(center)),3.47);
              float open=smoothstep(.1,1.9,abs(center));
              col+=open*vec3(.048,.087,.138)*(.38+.65*sun)*smoothstep(.09,.56,shade);
              col*=1.-open*.25*(1.-smoothstep(.044,.39,shade));
              col*=1.-.23*smoothstep(2.24,2.32,abs(center));
            }else if(!stairs){
              float counter=falloff((q-vec2(1.75,-2.6))*vec2(.66,.59));
              float booth=falloff((q+vec2(2.72,1.7))*vec2(.78,.57));
              col+=vec3(.23,.154,.063)*counter+vec3(.063,.117,.088)*booth;
            }
          }
          // Soft view-dependent reflection of the overhead strip lights.
          vec2 projected=q+eye*(outside?3.36:2.91)/max(.55,cameraPosition.y-world.y);
          float sheen=lamp(projected,outside,bridge,stairs)*(.86+.28*grit);
          col+=vec3(.122,.108,.088)*sheen*(.44+.77*shine);
          col*=ambient*(1.+.088*variety*fine)*(1.-.37*seam+.129*bevel);
        }
        gl_FragColor=vec4(col+flash*vec3(.074,.058,.042),1.);
      }`
  }))
}

// The same survey batch can contain both a concrete pile and a whole
// departure hall. Assign the building once, then use metres and face
// orientation for the actual finish. No dependency on image or UV data.
const pierIds=new Map<string,number>([
  ['B354191720501063A0',2],     // Tsim Sha Tsui concourse and both berths
  ['B354571717001063A0',18],['B354641717801063A0',18], // ticket offices
  ['B346531646401063A0',14],['B347431642801063A1',15], // Central 7 and 8
  ['B346721638201063A1',16],   // clock tower and pedestrian link
  ['I346241641203063A1',17],['I347141637503063A2',17],
  ['I346361636003063A0',17],['I344611610703063A0',17],
  ['B345561649901063A0',19],['B344641652501063A0',19], // outlying islands
  ['B343671655701063A0',19],['B342731658301063A0',19],
])
export function pierMode(key:string){
  return pierIds.get(key.slice(key.lastIndexOf('/')+1))??0
}

export const pierShader=`
float pfRepeat(float x,float spacing){
  return abs(mod(x+spacing*.5,spacing)-spacing*.5);
}
float pfLine(float distanceToCentre,float halfWidth,float aa){
  return (1.-smoothstep(halfWidth-aa,halfWidth+aa,distanceToCentre))*min(1.,1.35*halfWidth/aa);
}
float pfSeed(vec2 id){
  vec3 key=fract(id.xyx*vec3(.1031,.103,.0973));
  key+=dot(key,key.yzx+33.33);
  return fract((key.x+key.y)*key.z);
}
vec2 pfProject(vec2 p,vec2 axis){
  return vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
}

// Deep reveals around groups of panes. The transom separates a bank of
// top-hung lights. Opposite walls do not share the same occupied rooms.
void pfSash(float u,float y,float base,float height,float bay,float inset,
            float aa,float face,vec3 R,float fresnel,vec3 frame,
            inout vec3 paint,inout vec3 glow){
  float x=mod(u,bay),s=min(x,bay-x),h=y-base;
  float seed=pfSeed(vec2(floor(u/bay),floor(base)*7.+face));
  float e=min(s-inset,min(h,height-h));
  float trim=pfLine(abs(e-.055),.06,aa);
  float pane=smoothstep(.095-aa,.11+aa,e);
  float bar=pfRepeat(u,bay*.3333333),rail=abs(h-height*.731);
  float mullion=max(pfLine(bar,.035,aa),pfLine(rail,.037,aa));
  float reveal=smoothstep(.105,.41,min(h,1.3*(height-h)));
  float strip=pfLine(abs(h+.044),.058,aa)*smoothstep(inset-.1-aa,inset+aa,s);
  paint*=1.-.225*pfLine(abs(e+.032),.06,aa);
  paint=mix(paint,vec3(.68,.707,.655),strip);
  paint=mix(paint,frame,trim);
  vec3 reflection=mix(vec3(.092,.158,.173),vec3(.258,.401,.466),smoothstep(-.14,.38,R.y));
  reflection+=vec3(.128,.148,.151)*(1.-smoothstep(.04,.31,abs(R.y-.09)));
  reflection*=.79+.31*seed+.34*fresnel;
  float upper=smoothstep(.73-aa/height,.733+aa/height,h/height);
  float blinds=step(.65,seed)*smoothstep(height*(seed-.2)-aa,height*(seed-.2)+aa,h);
  float slats=pfLine(pfRepeat(h,.085),.011,aa);
  vec3 glass=mix(reflection,vec3(.36,.4,.388)*(.89-.28*slats),blinds*.67);
  glass*=mix(.78,1.,reveal)*(1.-.23*upper);
  glass*=1.-.31*pfLine(abs(bar-.063),.047,aa);
  glass=mix(glass,frame+vec3(.025,.033,.026),mullion);
  paint=mix(paint,glass,pane);
  float light=(.047+.207*step(.33,seed)+.162*seed)*(.31+.69*reveal);
  vec3 lamp=mix(vec3(1.,.745,.425),vec3(.79,.872,.91),step(.75,seed));
  float tube=pfLine(abs(h-height*.852),.028,aa)*pfLine(abs(x-bay*.5),bay*.264,aa);
  glow+=lamp*light*(.83+.28*upper+.81*tube)*(1.-.54*blinds)*pane*(1.-mullion);
}

// Bespoke enamel number on the Man Kwong Street screens. Right is -u
// when looking north from the promenade. Distances are in metres.
float pfBar(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
float pfDigit(vec2 p,float pier,float aa){
  float d;
  if(pier==4.){
    d=min(pfBar(p,vec2(.115,.375),vec2(-.232,-.104)),
          pfBar(p,vec2(-.232,-.104),vec2(.234,-.104)));
    d=min(d,pfBar(p,vec2(.124,.375),vec2(.124,-.375)));
  }else{
    d=abs(length(p-vec2(0.,-.155))-.215);
    if(pier==5.){
      if(p.x<0.)d=length(vec2(p.x,abs(p.y+.155)-.215));
      d=min(d,pfBar(p,vec2(-.15,-.309),vec2(0.,-.37)));
      d=min(d,pfBar(p,vec2(-.206,.06),vec2(0.,.06)));
      d=min(d,pfBar(p,vec2(-.206,.06),vec2(-.171,.347)));
      d=min(d,pfBar(p,vec2(-.171,.347),vec2(.182,.347)));
    }else d=min(d,pfBar(p,vec2(-.177,-.033),vec2(.114,.361)));
  }
  return pfLine(d,.064,aa);
}

// Original ferry pictogram, wake and coloured island profile.
vec3 pfFerrySign(vec2 p,float aa,vec3 accent,vec3 panel){
  float ridge=-.275+.066*sin(p.x*3.27)+.047*sin(p.x*6.59);
  panel=mix(panel,accent,.84*(1.-smoothstep(ridge-aa,ridge+aa,p.y)));
  float wake=pfLine(abs(p.y+.39+.033*sin(p.x*5.4)),.035,aa);
  vec2 a=abs(p);
  float hull=max(a.x-.718-.51*min(p.y,0.),abs(p.y+.136)-.118);
  float cabin=max(a.x-.507,abs(p.y-.116)-.146);
  float stack=max(abs(p.x+.137)-.088,abs(p.y-.31)-.092);
  float port=pfLine(pfRepeat(p.x,.199),.063,aa)*pfLine(abs(p.y-.135),.067,aa);
  float signInk=1.-smoothstep(-aa,aa,min(hull,min(cabin,stack)));
  return mix(panel,vec3(.066,.339,.484),max(wake,signInk*(1.-port)));
}

void pfIslandFront(vec2 q,float pier,float aa,vec3 R,float fresnel,inout vec3 paint,inout vec3 glow){
  float x=q.x,y=q.y;
  vec3 teal=vec3(.085,.381,.448),cyan=vec3(.163,.645,.78);
  vec3 accent=pier==4.?vec3(.27,.73,.91):(pier==5.?vec3(.95,.482,.402):vec3(.654,.827,.451));
  // Galvanised mesh over a subframe. Fade the fine lattice below pixel size.
  float holes=pfLine(pfRepeat(x+y,.041),.004,aa)+pfLine(pfRepeat(x-y,.041),.004,aa);
  float rim=max(pfLine(pfRepeat(x,1.6),.024,aa),pfLine(pfRepeat(y-4.18,1.56),.025,aa));
  paint=vec3(.422,.474,.486)*(.925+.18*fresnel+.31*rim+.21*holes);
  if(abs(x)>5.03&&abs(x)<7.88&&abs(y-5.69)<.717){
    // Pair of framed departure lists on the side return.
    vec2 t=vec2(pfRepeat(abs(x)-5.73,1.425),y-5.69);
    float border=pfLine(t.x,.618,aa)*pfLine(abs(t.y),.668,aa);
    float row=pfLine(pfRepeat(t.y,.102),.013,aa)*pfLine(t.x,.508,aa);
    vec3 sheet=t.y>.428?cyan:mix(vec3(.871,.87,.806),teal,row);
    paint=mix(teal,sheet,border);
    glow=paint*.161;
  }
  if(abs(x)<4.73&&y<8.97){
    // Two ticket bays, transoms, backlit tubes and a brushed kick plate.
    pfSash(x,y,4.32,2.72,4.73,.124,aa,1.,R,fresnel,teal,paint,glow);
    float post=pfLine(pfRepeat(x,4.73),.112,aa);
    if(y<7.03){
      paint=mix(paint,teal,post);
      glow*=1.-post;
    }else{
      float band=pfLine(abs(y-7.354),.174,aa);
      float number=pfLine(abs(x+4.02),.704,aa)*pfLine(abs(y-8.24),.67,aa);
      float ink=pfDigit(vec2(-x-4.02,y-8.24),pier,aa)*number;
      vec3 panel=pfFerrySign(vec2(-x+.694,y-8.24),aa,accent,vec3(.824,.851,.837));
      paint=mix(panel,cyan,max(number,band));
      paint=mix(paint,accent,pfLine(abs(y-7.112),.046,aa));
      paint=mix(paint,vec3(.995),ink);
      glow=paint*(.21+.548*ink);
    }
  }
}

bool dressPier(float mode,vec3 P,vec3 N,vec3 R,float fresnel,float sun,
               float direct,float shadow,float noise,out vec3 day,out vec3 night){
  if(mode!=2.&&(mode<14.||mode>19.))return false;
  bool tst=mode==2.||mode==18.;
  bool link=mode==16.||mode==17.;
  bool outer=mode==19.;
  vec2 axis=tst?vec2(.62874,.77761):(outer?vec2(.94,.341):vec2(.92388,.38268));
  vec2 origin=tst?vec2(84.48,11.48):(mode==15.?vec2(762.48,-720.02):vec2(851.61,-680.27));
  // The three disjoint VHM hulls fan out along the quay. Align to each
  // street screen, not the long diagonal across its bounding rectangle.
  // The full-city Pier 3, also mode 19, starts west of x=1222.
  float island=0.;
  if(outer&&P.x<1200.){
    if(P.x>1103.){island=4.;axis=vec2(.968148,.25038);origin=vec2(1160.881,-659.769);}
    else if(P.x>1007.){island=5.;axis=vec2(.955793,.29404);origin=vec2(1066.603,-686.57);}
    else{island=6.;axis=vec2(.939693,.34202);origin=vec2(973.742,-717.816);}
  }
  vec2 q=pfProject(P.xz-origin,axis);
  float y=P.y;
  // The two passenger galleries turn towards the harbour. Continue the
  // glazing in their own frame instead of stretching the office grid.
  bool berth=mode==2.&&q.y< -8.66&&(q.x>36.||q.x<15.);
  bool west=q.x<15.;
  bool shelter=mode==2.&&q.y>8.64&&y>8.4&&y<9.77;
  if(berth){
    axis=vec2(.78397,.620797);
    origin=west?vec2(100.39,-47.16):vec2(152.28094,5.08077);
  }
  else if(shelter&&P.x<75.)axis=vec2(.9,.4359);
  else if(tst&&q.x<-.28)axis=vec2(.7925,.6099);
  vec2 uv=pfProject(P.xz-origin,axis);
  bool side=abs(dot(N.xz,axis))>.708;
  float u=side?uv.y:uv.x;
  float face=side?sign(uv.x)*2.:sign(uv.y)*3.;
  vec3 deriv=fwidth(P);
  float aa=clamp(.47*max(deriv.y,max(deriv.x,deriv.z)),.001,.275);
  vec3 enamel=vec3(.115,.319,.271);
  vec3 ivory=vec3(.854,.845,.759);
  vec3 slate=vec3(.231,.321,.343);
  vec3 frame=link?vec3(.502,.583,.589):(tst?vec3(.287,.394,.373):vec3(.153,.303,.277));
  vec3 paint=ivory,glow=vec3(0.);
  float shade=1.;
  if(N.y>.48){
    if(y<(tst?6.2:6.5)){
      float joint=max(pfLine(pfRepeat(uv.x,1.2),.009,aa),pfLine(pfRepeat(uv.y,.6),.009,aa));
      paint=vec3(.588,.588,.542)*(1.-.18*joint);
    }else{
      // Pre-weathered standing seam roofs on the two harbour halls.
      // At the bus interchange the panels run across each short span.
      float rib=pfLine(pfRepeat(uv.x,.725),.021,aa);
      float fold=pfLine(pfRepeat(uv.x-.035,.725),.015,aa);
      float join=pfLine(pfRepeat(uv.y,4.35),.015,aa);
      float sheet=pfSeed(vec2(floor(uv.x/.725),floor(uv.y/4.35)));
      paint=tst?(shelter?vec3(.361,.462,.478):(y>11.?vec3(.603,.655,.647):vec3(.317,.498,.438))):
          (link?vec3(.49,.578,.591):(outer?vec3(.423,.54,.565):vec3(.225,.425,.353)));
      paint*=.957+.077*sheet-.227*rib+.158*fold-.143*join;
      paint+=vec3(.069,.076,.079)*max(0.,R.y)*fresnel;
    }
  }else if(N.y<-.48){
    float batten=pfLine(pfRepeat(uv.x,1.19),.031,aa);
    float joint=pfLine(pfRepeat(uv.y,.298),.01,aa);
    paint=mix(ivory,slate,.42*batten+.135*joint);
    shade=.72;
  }else if(y<(tst?3.19:3.98)){
    // Concrete piers, tide line and rubber rubbing strips.
    float seam=pfLine(pfRepeat(u,2.41),.019,aa);
    paint=mix(vec3(.174,.22,.204),vec3(.468,.487,.442),smoothstep(1.64,3.05,y));
    paint*=1.-.143*seam-.22*pfLine(abs(y-(tst?3.05:3.82)),.11,aa);
  }else if(shelter){
    paint=mix(slate,ivory,pfLine(abs(y-9.05),.329,aa));
    paint=mix(paint,enamel,pfLine(abs(y-8.902),.061,aa));
    paint*=1.-.16*pfLine(pfRepeat(u,2.41),.014,aa);
  }else if(tst){
    bool office=mode==2.&&!berth&&y>7.46&&y<11.55&&q.y<.76;
    bool annex=mode==18.||(!berth&&q.y< -7.9);
    // At both finger piers the actual enclosing walls are behind
    // separate concrete stanchions. Never paint glazing on those posts.
    float centre=west?6.18+.0196*uv.y:8.68+.0315*uv.y;
    bool gallery=side&&abs(abs(uv.x-centre)-3.47)<.518;
    bool cabin=y>10.56&&y<14.48&&uv.y> -8.36&&uv.y<12.41;
    bool backWall=!side&&uv.y< -6.63&&uv.x>2.17&&uv.x<17.23;
    if(berth?gallery||cabin||backWall:office||annex){
      float base=office?7.95:(y<6.8?4.37:7.21);
      float height=office?3.096:(y<6.8?1.91:2.564);
      float pitch=office?3.8719:(berth?3.532:3.172);
      if(y>10.56&&!office){base=11.112;height=2.062;}
      pfSash(u,y,base,height,pitch,office?.043:.173,aa,face,R,fresnel,frame,paint,glow);
      float sill=pfLine(abs(y-(base-.237)),.162,aa);
      paint=mix(paint,enamel,sill);
    }else{
      paint=mix(vec3(.206,.354,.342),ivory,smoothstep(3.94,4.02,y));
      paint=mix(paint,enamel,pfLine(abs(y-4.734),.062,aa));
      if(berth){
        float seam=max(pfLine(pfRepeat(u,1.47),.014,aa),pfLine(pfRepeat(y,.654),.012,aa));
        paint*=1.-.163*seam;
        paint=mix(paint,enamel,pfLine(abs(y-3.968),.382,aa));
        paint=mix(paint,slate,pfLine(abs(y-4.381),.051,aa));
      }
    }
    float band=max(pfLine(abs(y-7.292),.237,aa),pfLine(abs(y-11.29),.134,aa));
    if(berth||annex)band=max(pfLine(abs(y-6.777),.212,aa),pfLine(abs(y-10.268),.112,aa));
    paint=mix(paint,enamel,band);
    shade=.79+.21*smoothstep(6.9,7.65,y);
  }else if(link){
    // Steel bridge girders below the glazed chambers and clock tower.
    float base=y<10.85?6.13:10.85+floor((y-10.85)/4.407)*4.407;
    paint=mix(slate,vec3(.727,.749,.703),smoothstep(-.1,.146,y-base));
    if(mode==16.||y>10.8)
      pfSash(u,y,base+.295,3.587,4.48,.115,aa,face,R,fresnel,frame,paint,glow);
    paint*=1.-.175*pfLine(pfRepeat(u,1.4933),.019,aa);
  }else if(island>0.){
    // The harbour galleries have two open decks, a solid parapet and
    // an opaque panelled fascia. Keep the green glazing at the outer end.
    float seam=max(pfLine(pfRepeat(u,2.12),.012,aa),pfLine(abs(y-12.28),.017,aa));
    paint=vec3(.774,.791,.786)*(1.-.19*seam);
    if(!side&&uv.y<2.55&&abs(uv.x)<8.08&&y<14.85){
      pfIslandFront(vec2(uv.x,y),island,aa,R,fresnel,paint,glow);
    }else if(uv.y>69.2&&y<13.51){
      float mullion=max(pfLine(pfRepeat(u,1.412),.047,aa),pfLine(pfRepeat(y-4.2,1.56),.048,aa));
      paint=mix(vec3(.181,.423,.404)*(.93+.21*R.y+.26*fresnel),slate,mullion);
      glow=vec3(.064,.117,.123)*(1.-mullion);
    }else if(side&&uv.y>6.45&&uv.y<69.2&&y<10.93&&abs(uv.x)<13.97){
      float post=pfLine(pfRepeat(uv.y-6.45,7.844),.217,aa);
      float deck=pfLine(abs(y-7.25),.497,aa);
      float rail=pfLine(abs(y-8.04),.039,aa);
      float tube=pfLine(abs(y-10.645),.026,aa)*pfLine(pfRepeat(uv.y-10.37,7.844),1.09,aa);
      float openBay=1.-max(max(post,deck),rail);
      paint=mix(paint,vec3(.094,.122,.131)*(.89+.24*pfSeed(floor(uv*.247))),openBay);
      glow=vec3(.891,.824,.672)*(.044+.498*tube)*openBay;
    }
  }else{
    // Central's piers have two passenger decks and an upper clerestory
    // below the pitched roof. Group warm light by bay, never by pixel.
    float base=y<7.31?4.511:(y<11.18?7.928:11.654);
    float height=y<7.31?2.152:(y<11.18?2.731:2.312);
    // Reset the grid on the first waterside support of each pier.
    // Side walls have a different pitch from the harbour gable.
    float pitch=side?5.85:(mode==15.?4.4:3.935);
    if(side&&!outer)u+=mode==15.?6.25:6.47;
    bool wall=side||(uv.y> -1.6||uv.y< -70.32);
    if(side&&mode==14.)wall=abs(uv.x)<(y>7.35?12.81:12.59);
    if(side&&mode==15.)wall=abs(uv.x)<13.64;
    if(outer){paint=vec3(.731,.776,.769);enamel=vec3(.162,.351,.425);}
    if(y<14.38){
      if(outer||wall)pfSash(u,y,base,height,pitch,side?.492:.271,aa,face,R,fresnel,frame,paint,glow);
      else paint*=.902+.064*pfLine(pfRepeat(y,.357),.016,aa);
      float cornice=max(pfLine(abs(y-7.223),.222,aa),pfLine(abs(y-11.102),.163,aa));
      paint=mix(paint,enamel,cornice);
      paint*=1.-.203*pfLine(abs(y-(base+height+.209)),.077,aa);
    }else{
      float louvre=pfLine(pfRepeat(y,.193),.054,aa);
      paint=mix(ivory,slate,.313*louvre*smoothstep(15.61,16.08,y));
      paint=mix(paint,enamel,pfLine(abs(y-15.003),.184,aa));
    }
  }
  paint*=shade*(.957+.086*noise);
  float sky=.747+.241*N.y;
  day=paint*(sky*vec3(.784,.821,.871)+vec3(.441,.407,.351)*direct)*(1.-.16*shadow)+glow*.091;
  night=paint*(sky*vec3(.341,.404,.518))*(1.-.14*shadow)+glow;
  return true;
}
`
