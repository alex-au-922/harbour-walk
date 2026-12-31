import { planetarium } from './winterProjection.ts'

// Geometry is streamed in separate survey objects, including the two wings
// of the Space Museum. Only the hall and the dome receive a winter show.
const finishes = new Map<string, number>([
  ['B356061722201063A0', 3], [planetarium.id, 6],
  ['B357271725101063A1', 30], // west wing and entrance canopy
  ['B356441726001063A0', 31], // administration building
  ['B356651719501063A0', 32], // restaurant over the terrace
  ['B356751722601063A0', 33], // Exhibition Gallery and link
  ['B356011726701063A0', 34], // Salisbury Road block
  ['B356701722402063A0', 35], // forecourt, parapets and ramps
])
export function cultureMode(key:string):number {
  return finishes.get(key.slice(key.lastIndexOf('/')+1)) ?? 0
}

export const cultureShader = `
float culSeed(vec2 k){
  vec3 p=fract(k.xyx*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yxz+19.19);
  return fract((p.x+p.y)*p.z);
}
// Integrate thin grout lines across a pixel. At a distance each course
// contributes its average coverage, avoiding flicker along oblique walls.
float culLine(float x,float w,float aa){
  return clamp((w+aa-abs(x))/(2.*aa),0.,min(1.,w/aa));
}
float culJoint(float x,float pitch,float w,float aa){
  float d=mod(x+.5*pitch,pitch)-.5*pitch;
  return mix(culLine(d,w,aa),2.*w/pitch,smoothstep(.21,.5,aa/pitch));
}
vec2 culAxes(vec2 p){
  return vec2(dot(p,vec2(.99681,-.0798)),dot(p,vec2(.0798,.99681)));
}

// s follows the two tangents and central arc on the harbour elevation.
// Positive depth is outside the vertical wall, into the sloping supports.
// Use position throughout so two triangles sharing the same face agree.
vec2 culFront(vec2 q){
  vec2 a=vec2(.37139,.92848),b=vec2(.94868,.31623);
  vec2 r=q-vec2(69.35,15.49);
  float start=dot(r,a),end=dot(r,b);
  if(start<0.)return vec2(40.14+start,dot(q,vec2(a.y,-a.x)));
  if(end>0.)return vec2(91.08+end,50.79+dot(q,vec2(b.y,-b.x)));
  return vec2(40.14+58.65*(atan(r.y,-r.x)-.380506),58.65-length(r));
}

// The pale vertical slip tiles have fluted faces and a single row of
// darker clay below the sill. Dimensions here are visual estimates in m.
vec3 culCeramic(vec2 uv,float rose,float aa,float grain,float sheen){
  vec2 cell=floor(uv/vec2(.1,.3));
  float closeUp=1.-smoothstep(.012,.046,aa);
  float tone=(culSeed(cell)-.5)*closeUp;
  float ribs=culJoint(uv.x-.05,.1,.014,aa)-.28;
  float side=culJoint(uv.x,.1,.0036,aa);
  float bed=culJoint(uv.y,.3,.0045,aa);
  float reveal=culJoint(uv.x,3.,.013,aa);
  float lip=culJoint(uv.y+.008,.3,.004,aa);
  vec3 clay=mix(vec3(.892,.814,.739),vec3(.715,.499,.421),rose);
  clay*=.997+.064*tone+.038*(grain-.5)-.089*ribs;
  clay+=vec3(.069,.055,.048)*(lip+.8*sheen*(1.-ribs));
  return clay*(1.-.37*max(side,bed)-.187*reveal);
}

// Bronze door leaves and glazing behind the colonnade. Keep the bronze
// kickplate, stainless pulls and overhead transom in real-world units.
void culGlass(vec2 p,float height,float width,bool door,float aa,vec3 R,float fresnel,
              out vec3 paint,out vec3 glow){
  float x=mod(p.x+width*.5,width)-width*.5;
  float h=p.y;
  float frame=max(culLine(x,.039,aa),door?culLine(h-2.34,.068,aa):0.);
  float rail=door?culLine(h-.911,.039,aa):0.;
  float foot=1.-smoothstep(.104-aa,.118+aa,h);
  float handle=door?culLine(abs(x)-.137,.017,aa)*culLine(h-1.055,.302,aa):0.;
  float border=culLine(h-height+.084,.084,aa);
  float pane=culSeed(vec2(floor(p.x/width),7.));
  float light=.5+.5*sin(8.3*p.x+2.*R.x);
  float glint=clamp(.23+R.y*.46+.51*fresnel+.096*pane,0.,1.);
  float depth=.56+.44*smoothstep(0.,.46,min(height-h,abs(x)*2.));
  float metal=max(max(frame,foot),max(rail,border));
  vec3 glass=mix(vec3(.078,.115,.128),vec3(.468,.606,.677),glint);
  float ceiling=h+.48*R.y;
  float slat=culJoint(ceiling,.131,.027,aa)*smoothstep(.67,.85,h/height);
  float beam=culLine(ceiling-height+.42,.052,aa);
  float reflected=culJoint(p.x-.704*h+1.24*R.x,4.33,.55,aa);
  glass+=vec3(.101,.114,.138)*reflected*(.48+fresnel);
  glass+=vec3(.118,.091,.062)*(.52*slat+beam);
  glass+=vec3(.089,.102,.092)*culLine(h-1.49,.024,aa);
  vec3 bronze=vec3(.275,.209,.148)*(.88+.51*rail+.33*fresnel);
  bronze+=vec3(.206,.169,.127)*culLine(x-.028,.006,aa);
  float highlight=culLine(abs(x)-.128,.005,aa);
  paint=mix(glass,bronze,metal)*depth+vec3(.45,.44,.392)*handle*(.87+.63*highlight);
  float lamp=culLine(h-height+.382,.039,aa)*culLine(abs(x)-.379,.204,aa);
  glow=vec3(.985,.664,.374)*(.095+.073*pane+.053*light+.58*lamp);
  glow=(glow+vec3(.075,.142,.203)*glint)*(1.-.93*metal)*depth;
  glow+=vec3(.341,.271,.197)*handle;
}

void culHall(vec3 P,vec3 N,vec3 R,float fresnel,float aa,float grain,
             out vec3 paint,out vec3 glow){
  vec2 q=culAxes(P.xz+vec2(86.38,36.95));
  // The long east and west porticoes, shorter returns, then harbour arc.
  vec2 sd;
  if(q.x< -32.&&q.y>.1)sd=vec2(q.y,-41.63-q.x);
  else if(q.y>105.&&q.x<82.42)sd=vec2(q.x,q.y-114.4);
  else if(q.x>78.&&q.y>81.62)sd=vec2(q.y-81.83,q.x-82.3);
  else if(q.y<.3&&q.x<.04)sd=vec2(q.x,-q.y);
  else if(q.x< -19.&&q.y>85.)sd=vec2(dot(q,vec2(.59,.8074)),0.);
  else sd=culFront(q);
  float u=sd.x;
  float h=P.y-4.28;
  bool slope=abs(N.y)>.37&&abs(N.y)<.64;
  float jamb=(!slope&&P.y<13.7&&sd.y>.68)?1.:0.;
  // Measure along the 30–32 degree lean. The two faces of the knees
  // change angle at 7.85 m, where the open slots terminate.
  float v=slope?(P.y-7.85)*(q.x< -32.||q.y<0.?1.148:1.171):h;
  if(jamb>.5)u=sd.y;
  float apron=1.-smoothstep(13.8,14.35,P.y);
  float face=smoothstep(.19,.44,N.y);
  float lining=smoothstep(.18,.61,-N.y);
  float inner=apron*(1.-smoothstep(.47,.9,sd.y))*(1.-face);
  float skirting=1.-smoothstep(4.54,4.58,P.y);
  float rose=.28+.27*inner+.11*jamb+.28*skirting-.175*face;
  float ribbon=culLine(P.y-18.86,4.56,aa);
  rose+=.17*ribbon;
  paint=culCeramic(vec2(u,v),clamp(rose,0.,1.),aa,grain,fresnel);
  float drip=culLine(P.y-14.13,.034,aa);
  float recess=culLine(P.y-7.85,.019,aa);
  float shelter=clamp(.42*inner+.25*lining+.105*jamb,0.,.67);
  paint*=1.-shelter-.122*drip-.073*recess;
  paint*=.72+.28*smoothstep(4.19,4.71,P.y);
  float wash=pow(.5+.5*cos(1.0472*sd.x),3.);
  float amber=(.228+.337*wash)*exp(-.135*abs(h-2.1));
  glow=paint*vec3(1.,.637,.359)*(.104+amber+.154*face+.066*inner);
  if(abs(N.y)>.13)return;
  // Two separate entrances on the arc, one on the pier return, the
  // narrow service doors on the east side and the main recessed foyer.
  float dx=1e3,w=0.,base=4.39,high=2.91,bay=1.17;
  if(q.x< -40.9&&q.x> -42.3){
    dx=sd.x-(q.y<33.?23.22:q.y<51.?42.02:q.y<68.?60.54:76.55);
    w=2.28;
    base=4.33+.0027*q.y;
    if(P.y>13.6&&P.y<42.3&&abs(q.y-15.24)<.56){
      culGlass(vec2(q.y-15.24,mod(P.y-13.6,3.48)),3.48,1.1,false,aa,R,fresnel,paint,glow);
      glow*=.32;
      return;
    }
  }else if(q.x>81.96&&q.x<82.55){
    dx=P.z-47.35;
    w=1.2;
    base=4.33;
  }else if(abs(sd.y)<.57&&q.x>12.&&q.x<68.){
    if(P.x< -49.){
      dx=dot(P.xz-vec2(-66.15,2.9),vec2(.506,.863));
      w=2.34;
    }else{
      dx=dot(P.xz-vec2(-30.57,29.57),vec2(.955,.296));
      w=2.24;
    }
  }else if(abs(P.x+78.5)<1.24&&abs(P.z-77.19+.08*(P.x+78.5))<.08){
    // Short landing facing the north wall. Keep the exterior sealed and
    // use the other portico's bronze-framed treatment at this threshold.
    dx=dot(P.xz-vec2(-78.5,77.19),vec2(.99681,-.0798));
    w=1.05;
    base=4.37;
    high=2.64;
    bay=1.05;
  }else if(P.x< -106.9&&P.x> -114.7&&P.z>59.8&&P.z<67.87&&N.x<-.69){
    dx=dot(P.xz-vec2(-110.58,63.47),vec2(.647,.762));
    w=4.18;
    base=4.56;
    high=6.14;
    bay=1.39;
  }
  float rim=max(abs(dx)-w,P.y-base-high);
  if(rim<.14&&P.y>base-.05){
    if(rim>0.){
      paint=vec3(.433,.328,.263)*(.78+.24*culJoint(P.y,.15,.058,aa));
      glow=paint*.14;
    }else culGlass(vec2(dx,P.y-base),high,bay,true,aa,R,fresnel,paint,glow);
  }
}

// The grey joints on the white shell cross diagonally. Stereographic
// coordinates keep both families continuous at the crown and on the back.
bool culDome(vec3 P,vec3 N,float aa,float grain,out vec3 curved,
             out vec3 paint,out vec3 glow){
  vec3 r=P-vec3(${planetarium.centre.join(',')});
  float radius=length(r);
  // The lower western shoulder reaches 28.87 m, slightly past the show's
  // full-strength radius. Bare white material continues to the sill.
  if(radius<${planetarium.innerRadius.toFixed(1)}||radius>29.1||P.y<4.2)return false;
  if(r.x< -14.&&r.z>3.&&P.y<10.8&&(radius>22.08||N.y<.058))return false;
  vec3 d=r/radius;
  if(dot(N,d)<.73)return false;
  vec2 p=34.*d.xz/(1.+d.y);
  vec2 q=vec2(p.x+p.y,p.x-p.y)*.707107;
  float line=max(culJoint(q.x,2.72,.021,aa),culJoint(q.y,2.72,.021,aa));
  float lips=max(culJoint(q.x-.032,2.72,.011,aa),culJoint(q.y-.032,2.72,.011,aa));
  float mosaic=max(culJoint(q.x,.068,.002,aa),culJoint(q.y,.068,.002,aa));
  float glaze=culSeed(floor(q/.068))-.5;
  float tile=culSeed(floor(q/2.72))-.5;
  // The survey has a coarse crown. Evaluate the sun and subtle reflection
  // on a continuous normal, keeping the real triangles for occlusion.
  curved=normalize(vec3(r.x-.19*r.z,r.y*1.08+.61,r.z-.19*r.x));
  vec3 view=normalize(cameraPosition-P);
  float sheen=pow(1.-clamp(dot(view,curved),0.,1.),3.);
  float spec=pow(max(0.,dot(reflect(-view,curved),solarDisc.xyz)),48.)*twilight.z;
  float skirt=1.-smoothstep(4.34,11.4,P.y);
  float wash=pow(.5+.5*cos(1.34*r.x+.4*r.z),4.);
  float weather=skirt*(.116+.083*grain+.044*wash);
  float tone=.98+.033*tile+.069*glaze*(1.-smoothstep(.01,.035,aa))+.037*grain;
  paint=vec3(.927,.923,.903)*(tone-.235*line+.081*lips-.197*mosaic-weather);
  paint+=vec3(.064,.075,.09)*(spec+sheen);
  glow=vec3(.079,.087,.107)*(.33+skirt*wash);
  return true;
}

// Distinguish returned walls from the long plane of a block even on
// survey triangles that drift a few degrees off the measured bearing.
float culAlong(vec2 p,vec2 n){
  vec2 a=vec2(.99681,-.0798);
  if(min(abs(n.x),abs(n.y))>.39)a=vec2(.758,-.652);
  return abs(dot(n,a))>.71?dot(p,vec2(-a.y,a.x)):dot(p,a);
}

void culAnnex(float mode,vec3 P,vec3 N,vec3 R,float fresnel,float aa,float grain,
              out vec3 paint,out vec3 glow){
  float u=culAlong(P.xz+vec2(142.,19.),N.xz);
  float h=P.y-4.24;
  float rose=.28;
  float band=0.;
  float glass=0.,pitch=1.38,level=0.,height=3.16;
  bool door=false;
  if(mode==30.){
    // Space Museum west wing. The pair of sweeping fascias are opaque.
    // Glazing is set back behind them and below the first floor.
    if(P.z>83.)u=dot(P.xz,vec2(-.334,.943));
    float offset=dot(P.xz-vec2(-207.63,79.06),vec2(.071,.9975));
    if(abs(offset)<.17&&P.x> -207.7&&P.x< -189.1){
      u=dot(P.xz-vec2(-207.63,79.06),vec2(.9975,-.071));
      pitch=2.304;
      level=.615;
      height=2.31;
      glass=1.-culJoint(u,pitch,.57,aa);
    }
    if(P.x< -208.&&P.x> -225.&&P.z<82.1){
      if(P.z>79.7||P.z<58.6){glass=1.;door=true;}
      if(P.z>79.7)height=7.36;
    }
    rose=.106;
    band=culJoint(P.y-7.47,2.4,.026,aa);
  }else if(mode==31.){
    // Five ribbon windows face the auditoria. A single vertical slot
    // faces Salisbury Road on the perpendicular return.
    vec2 r=P.xz-vec2(-115.23,72.26);
    u=dot(r,vec2(.652,.758));
    float depth=dot(r,vec2(.758,-.652));
    if(abs(depth)<.2&&abs(u)<7.82&&P.y>15.&&P.y<33.){
      pitch=.948;
      height=1.39;
      level=h-mod(P.y-16.01,3.65);
      glass=1.;
    }else if(distance(P.xz,vec2(-122.24,90.3))<.76&&P.y>13.8&&P.y<34.8){
      u=dot(P.xz-vec2(-122.24,90.3),vec2(.758,-.652));
      height=3.5;
      level=h-mod(P.y-13.8,height);
      glass=1.;
    }else if(abs(depth)>8.)u=depth;
  }else if(mode==32.){
    // Restaurant bands align with the projecting slab edges at the
    // podium and two upper dining floors. Leave the rooftop core solid.
    float top=P.y<13.57?13.57:P.y<16.78?16.78:19.99;
    float bottom=top<14.?10.77:top-3.21;
    level=bottom-4.24+.28;
    height=top-bottom-.69;
    glass=step(10.77,P.y)*(1.-step(20.,P.y));
    band=culLine(P.y-top+.219,.031,aa);
    pitch=1.844;
    if(P.y<10.77){glass=1.;height=2.76;level=3.72;door=true;}
  }else if(mode==33.){
    rose=.42;
    band=culLine(P.y-13.67,.044,aa);
    if(P.y<10.77&&P.y>8.&&P.x> -158.&&P.z<55.){
      level=3.76;
      height=2.72;
      glass=1.;
      door=true;
    }
  }else if(mode==34.){
    rose=.364;
    band=culLine(P.y-11.04,.038,aa);
    if(P.z>92.&&P.x> -95.&&P.x< -65.&&N.z>.91){
      glass=1.;
      height=6.72;
      pitch=1.49;
      door=true;
    }
  }else{
    // The stairs, low planters, ramps and pool edges share these
    // terracotta returns. Never repeat window bays around a handrail.
    rose=.49;
    band=culLine(h-.29,.025,aa);
  }
  float base=1.-smoothstep(4.42,4.49,P.y);
  paint=culCeramic(vec2(u,h),rose+.245*base,aa,grain,fresnel);
  paint*=1.-.33*band-.086*base;
  float wash=pow(.5+.5*cos(1.134*u),4.)*exp(-.24*abs(h-1.9));
  glow=paint*vec3(.931,.679,.441)*(.142+.348*wash);
  if(glass>0.&&h>level&&h<level+height&&abs(N.y)<.15){
    vec3 pane,light;
    culGlass(vec2(u,h-level),height,pitch,door,aa,R,fresnel,pane,light);
    paint=mix(paint,pane,glass);
    glow=mix(glow,light,glass);
  }
}

// The two rectangular rooflights and central spine sit on different
// planes. Anchor them in plan, where their dimensions were measured.
void culHallRoof(vec2 p,float aa,float grain,out vec3 paint,out vec3 glow){
  bool broad=p.x< -71.;
  vec2 uv=culAxes(p-(broad?vec2(-106.5,-11.25):vec2(-25.,57.5)));
  vec2 halfSize=broad?vec2(11.66,2.32):vec2(2.1,4.27);
  float standing=culJoint(uv.x,.62,.009,aa);
  paint=vec3(.594,.53,.492)*(.963+.064*grain-.085*standing);
  glow=vec3(0.);
  vec2 s=p-vec2(-82.1,43.37);
  vec2 spine=vec2(dot(s,vec2(.758,-.652)),dot(s,vec2(.652,.758)));
  bool ridge=abs(spine.x)<38.4&&abs(spine.y)<1.63;
  if(ridge){
    uv=spine;
    halfSize=vec2(38.2,1.41);
  }
  vec2 edge=halfSize-abs(uv);
  float margin=min(edge.x,edge.y);
  if(margin<-.18)return;
  vec2 stepSize=2.*halfSize/(ridge?vec2(46.,1.):broad?vec2(8.,2.):vec2(1.,3.));
  float frame=max(culJoint(uv.x+halfSize.x,stepSize.x,.076,aa),
                  culJoint(uv.y+halfSize.y,stepSize.y,.076,aa));
  frame=max(frame,1.-smoothstep(.11-aa,.12+aa,margin));
  paint=mix(vec3(.201,.266,.294),vec3(.676,.651,.612),frame);
  glow=vec3(.163,.137,.088)*(1.-frame);
}

void culDeck(float mode,vec3 P,vec3 N,float aa,float grain,out vec3 paint,out vec3 glow){
  vec2 q=culAxes(P.xz);
  if(N.y<0.){
    float joints=max(culJoint(q.x,.3,.009,aa),culJoint(q.y,1.2,.011,aa));
    float lamp=culJoint(q.x,3.6,.103,aa)*culJoint(q.y,3.6,.103,aa);
    paint=vec3(.451,.373,.302)*(1.-.38*joints);
    glow=vec3(.991,.771,.512)*(.066+.87*lamp);
  }else if(mode==3.&&P.y>21.){
    culHallRoof(P.xz,aa,grain,paint,glow);
  }else if(P.y>10.){
    float rib=culJoint(q.x,.72,.012,aa);
    float joint=culJoint(q.y,2.88,.012,aa);
    paint=vec3(.65,.636,.605)*(.954+.074*grain-.136*rib-.084*joint);
    glow=vec3(0.);
  }else if(mode==35.&&P.y>7.24&&P.y<8.01&&N.y>.97){
    // The gallery follows the forecourt axes, not the waterfront paving.
    // Align the continuous stone bands in world space across mesh cuts.
    // The survey shows roughly 3.2 m bays with three finer joints inside.
    vec2 t=q+vec2(165.70,-35.2);
    float band=max(culJoint(t.x,3.2,.084,aa),culJoint(t.y,3.2,.052,aa));
    float joinery=max(culJoint(t.x,.8,.0035,aa),culJoint(t.y,.8,.0035,aa));
    float panel=culSeed(floor(t/.8))-.5;
    float pores=(culSeed(floor(t*168.))-.5)*(1.-smoothstep(.001,.009,aa));
    float stone=.991+.059*panel+.089*grain+.073*pores;
    paint=mix(vec3(.678,.585,.495),vec3(.574,.464,.398),band)
      *stone*(1.-.192*joinery);
    glow=paint*vec3(.123,.099,.078);
  }else{
    float block=culSeed(floor(q/.48));
    float joint=max(culJoint(q.x,.48,.006,aa),culJoint(q.y,.48,.006,aa));
    paint=vec3(.634,.529,.445)*(.926+.093*block+.071*grain-.258*joint);
    glow=paint*vec3(.145,.094,.056);
  }
}

bool dressCulture(float mode,vec3 P,vec3 N,vec3 R,float fresnel,float sun,float direct,float shadow,float noise,out vec3 day,out vec3 night){
  if(mode!=3.&&mode!=6.&&(mode<30.||mode>35.))return false;
  float aa=max(.0009,.39*length(fwidth(P)));
  vec3 paint,glow,curved;
  bool dome=false;
  if(mode==6.)dome=culDome(P,N,aa,noise,curved,paint,glow);
  if(dome){
    direct=max(0.,dot(curved,solarDisc.xyz))*twilight.z*(1.-shadow);
  }else{
    if(abs(N.y)>.77)culDeck(mode,P,N,aa,noise,paint,glow);
    else if(mode==3.)culHall(P,N,R,fresnel,aa,noise,paint,glow);
    else culAnnex(mode,P,N,R,fresnel,aa,noise,paint,glow);
  }
  float sky=.881+.119*(dome?curved.y:N.y);
  vec3 warm=vec3(.371,.327,.258)*direct;
  day=paint*(sky*vec3(.78,.796,.833)+warm)*(1.-.157*shadow)+glow*.074;
  night=paint*(sky*vec3(.315,.358,.472)*(1.-.12*shadow))+glow;
  if(mode==3.)night=projectChristmas(night,P,N,false,sun);
  if(mode==6.)night=projectDome(night,P,N,sun,true);
  return true;
}
`
