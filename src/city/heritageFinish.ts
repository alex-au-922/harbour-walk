import { mast, towerFaces } from './heritageTrim.ts'

// VHM1 parcels around the stepped piazza. Keep the adjacent bridge with
// its lift, and the sloping garden extension with the tower terrace.
const sites:Record<string,number>={
  B355381731601063A0:51,
  B355381731702063A0:52,I355251732803063A0:52,
  B355531738002063A0:53,
  B355951732301063A0:54,
  B355961733501063A0:55,
  B355541732701063A0:56,I355501732503063A0:56
}
export function heritageMode(key:string){
  return sites[key.slice(-18)]||0
}

// Project the same bearings as the mouldings. Find the nearest opening
// by depth along each compass bearing. This works across drum facets.
const faces=towerFaces.map((a,i)=>`
    n=vec2(${Math.sin(a).toFixed(7)},${Math.cos(a).toFixed(7)});
    if(dot(d,n)>depth){
      depth=dot(d,n);u=dot(d,vec2(n.y,-n.x));door=${i===0};
    }`).join('')

// Finishes based on FPF 01546d/g/j and measurements on the individual
// survey faces. All joints, bars, fanlights and night light are generated.
export const heritageShader=`
vec3 courtGlass(vec3 ray,float f){
  float sky=smoothstep(-.08,.62,ray.y+.06*ray.x);
  return mix(vec3(.137,.177,.196),vec3(.354,.479,.538),sky)+
    vec3(.151,.171,.175)*f+glassLight(ray,f);
}
vec3 signalTower(vec3 p,vec3 R,float f,float aa,float grain,out float glow){
  vec2 d=p.xz-vec2(${mast.x},${mast.z});
  float y=p.y,r=length(d);
  glow=0.;
  if(y>22.411){
    if(y>24.65||r<.115)return vec3(.32,.302,.283);
    // Mirror-finished time ball on the original mast.
    float sky=smoothstep(-.09,.09,R.y+.031*sin(11.*R.x));
    return mix(vec3(.432,.407,.362),vec3(.786,.844,.863),sky)
          +glassLight(R,f)+.16*pow(max(0.,R.y),3.);
  }
  if(y>21.68){
    if(y<21.785)return vec3(.471,.469,.375);
    return vec3(.797,.729,.631)*(.962+.086*grain);
  }
  vec3 lime=vec3(.977,.946,.887)*(.982+.039*grain);
  if(y>=20.74)return lime*(.85+.16*smoothstep(21.27,21.38,y)-.1*stoneJoin(y-21.43,.023,aa));
  float depth=-4.,u=0.;
  vec2 n;
  bool door=false;
  ${faces}
  bool eye=y>19.;
  float radius=eye?.46:(door?.662:.468);
  float v=y-(eye?20.04:17.302);
  float dist=length(vec2(u,eye?v:max(0.,v)));
  if(depth<=3.206&&dist<radius&&y>(door?14.875:16.11)){
    float lead=max(seam(u,door?.287:.21,.018,aa),seam(v,.294,.018,aa));
    if(!eye&&v>0.)lead=max(stoneJoin(v,.045,aa),stoneJoin(abs(u)-v,.014,aa));
    if(eye)lead=max(lead,stoneJoin(v,.034,aa));
    float rim=smoothstep(radius-.089,radius-.056,dist);
    float shade=1.-.47*smoothstep(radius-.151,radius-.02,dist);
    vec3 oak=door||eye?vec3(.308,.176,.118):vec3(.522,.274,.142);
    if(door&&v<0.){
      float bar=seam(u,.105,.012,aa);
      return mix(vec3(.124,.108,.102),vec3(.31,.238,.163),max(bar,rim))*shade;
    }
    glow=.39*(1.-max(rim,lead))*shade;
    return mix(courtGlass(R,f)*.85,oak,max(rim,lead))*shade;
  }
  if(r>3.207)return lime*(.958-.086*stoneJoin(y-15.285,.018,aa));
  return lime*(.95-.135*smoothstep(20.38,20.76,y)-.107*(1.-smoothstep(15.31,15.52,y)));
}

vec3 historicBrick(vec2 q,float aa,float grain){
  float row=floor(q.y/.079);
  q.x+=.112*mod(row,2.);
  float joint=max(seam(q.y,.079,.005,aa),seam(q.x,.224,.005,aa));
  float shade=(randomAt(vec2(floor(q.x/.224),row))-.5)*(1.-smoothstep(.02,.091,aa));
  vec3 brick=vec3(.574,.292,.202)*(.899+.286*shade+.167*grain);
  return mix(brick,vec3(.747,.637,.516),joint*.874);
}
vec3 fireStation(vec3 p,vec3 N,bool wing,vec3 R,float f,float aa,float grain,out float glow){
  vec2 d=p.xz-vec2(-68.652,154.002);
  vec2 a=vec2(dot(d,vec2(.9977,-.068)),dot(d,vec2(.068,.9977)));
  bool endWall=abs(N.x)>.8;
  float t=endWall?a.y:a.x,y=p.y;
  glow=0.;
  vec3 stone=modules(vec2(t,y),vec2(1.186,.626),vec3(.805,.753,.658),aa,grain);
  if(abs(N.y)>.94)return stone;
  // The low stone plinth under the glazing returns around the corner.
  if(!wing&&p.x> -67.77&&p.z<144.90&&y<4.168)return stone*.87;
  if(wing&&y>10.346&&a.x<.22&&a.y> -3.69){
    float ridge=seam(t,.172,.03,aa);
    return vec3(.664,.315,.216)*(.829+.144*grain+.208*ridge-.179*seam(y,.148,.009,aa));
  }
  if(wing?(a.x>.03||a.y< -3.49):(a.x>5.825)){
    // The chamfer of the newer extension is glazed. The adjoining stair
    // enclosure and the old end wall have no projecting shop fixtures.
    float s=abs(N.x)>.36&&abs(N.z)>.38?dot(d,vec2(.605,-.796)):t;
    float top=wing?7.35:10.;
    float jamb=seam(s,1.149,.042,aa);
    if(y<3.832||y>top||abs(a.x-.29)<.32)return stone;
    float frame=max(jamb,stoneJoin(y-6.338,.05,aa));
    glow=.173*(1.-frame);
    return mix(courtGlass(R,f),vec3(.227,.205,.175),frame);
  }
  if(y<4.03)return stone*.77;
  if(y>(wing?10.028:8.515)&&y<(wing?10.373:8.778))return stone;
  vec3 brick=historicBrick(vec2(t,y),aa,grain);
  bool upper=y>7.41;
  float u=endWall?mod(t+.29,2.53)-1.265:mod(t+.21,3.37)-1.685;
  if(wing&&!endWall){
    float q=mod(a.x+.04,6.728);
    u=upper?min(abs(q-1.206),abs(q-3.803)):min(abs(q-2.279),abs(q-5.526));
  }
  float v=y-(upper?8.261:4.786);
  if(wing&&endWall&&a.x> -1.)return brick;
  if(!wing&&upper&&abs(N.y)>.295)return vec3(.616,.377,.264);
  if(abs(u)<.808&&v>-.112&&v<.035)return stone;
  if(abs(u)>.64||v<0.||v>1.543)return brick;
  float border=max(step(.568,abs(u)),step(1.471,v));
  float wood=max(border,max(seam(u,.323,.024,aa),seam(v,.498,.025,aa)));
  float reveal=.72+.28*smoothstep(0.,.089,.64-abs(u));
  glow=.326*(1.-wood);
  return mix(courtGlass(R,f),vec3(.258,.177,.11),wood)*reveal;
}

// One continuous station along the five arches either side of the
// court's recessed centre. Survey vertices land inside the arches,
// so each triangle's tangent would produce a different column width.
vec3 courtArcade(float s,float y,float base,bool upper,vec3 stone,vec3 R,float f,float aa,out float glow){
  float x=abs(s),v=y-base;
  glow=0.;
  float head=upper?3.22:2.127+sqrt(max(0.,2.451*2.451-x*x))-1.535;
  float opening=max(x-1.786,v-head);
  if(v<0.)return stone*.77;
  if(opening>0.){
    float band=max(stoneJoin(opening-.03,.027,aa),stoneJoin(opening-.193,.029,aa));
    float key=(1.-smoothstep(.14,.162,x))*(1.-smoothstep(.31,.353,opening));
    float shadow=stoneJoin(v-2.2,.038,aa)*step(1.74,x);
    return stone*(.886+.174*band+.117*key-.18*shadow+.097*smoothstep(.238,.32,opening));
  }
  float frame=max(seam(s,.758,.036,aa),stoneJoin(v-2.19,.053,aa));
  float handle=stoneJoin(abs(s)-.125,.022,aa)*(1.-smoothstep(.267,.286,abs(v-1.047)));
  if(!upper&&v>2.19){
    float fan=atan(s,v-1.654)*2.865;
    frame=max(frame,seam(fan,1.,.044,aa*2.41));
  }
  frame=max(frame,1.-smoothstep(.011,.087,-opening));
  float sill=1.-smoothstep(.132,.147,v);
  glow=(.178+.342*smoothstep(1.982,2.39,v))*(1.-max(sill,frame));
  vec3 panel=mix(courtGlass(R,f),vec3(.154,.126,.102),max(sill,frame));
  return mix(panel,vec3(.873,.709,.42),handle);
}
vec3 courtLift(vec3 p,vec3 R,float f,float aa,float grain,out float glow){
  vec2 d=p.xz-vec2(-34.58,145.756);
  float t=dot(d,vec2(.99362,-.11280)),depth=dot(d,vec2(.11280,.99362));
  float y=p.y-3.3;
  glow=0.;
  if(abs(depth)<.054&&abs(t)<1.236&&y<2.689){
    if(abs(t)<.865&&y<2.213){
      float metal=.856+.136*grain+.167*sin(t*5.344+R.y*.7);
      float join=max(stoneJoin(t,.013,aa),stoneJoin(y-.023,.024,aa));
      return mix(vec3(.678,.624,.523)*metal,vec3(.143,.143,.145),join);
    }
    if(abs(t-.995)<.071&&abs(y-1.072)<.187){
      glow=stoneJoin(length(vec2(t-.995,y-1.072)),.036,aa);
      return vec3(.137,.142,.139)+glow*vec3(.633,.439,.195);
    }
    if(abs(t)<.245&&abs(y-2.395)<.079)return vec3(.103,.13,.122);
    return vec3(.464,.342,.198)*(.828+.216*grain+.398*f);
  }
  float jamb=max(seam(t,.947,.036,aa),seam(depth,1.134,.031,aa));
  float frame=max(jamb,seam(y-.174,1.747,.051,aa));
  return mix(mix(vec3(.294,.471,.425),courtGlass(R,f),.58),vec3(.268,.271,.258),frame);
}
void dressHeritage(float parcel,vec3 p,vec3 N,vec3 R,float f,float noon,float direct,float shadow,float grain,
                   out vec3 day,out vec3 night){
  float aa=max(.001,length(fwidth(surveyEye))*.42),y=p.y,glow=0.;
  float wall=abs(N.x)>abs(N.z)?p.z:p.x;
  vec2 d=p.xz-vec2(-45.35,134.475);
  float radial=length(d),s=atan(d.x,d.y)*41.905;
  if(parcel==53.&&p.z>159.&&p.z<183.)wall=s;
  vec2 q=vec2(wall+.52*mod(floor(y/.462),2.),y);
  vec3 stone=modules(q,vec2(1.042,.462),vec3(.861,.801,.702),aa,grain);
  vec3 color=stone;
  float zone=landingZone(p);
  if(parcel==51.)color=signalTower(p,R,f,aa,grain,glow);
  else if(N.y>.89&&zone>0.){
    color=laidStone(p,zone,aa,grain);
    day=color*(vec3(.745,.785,.837)*(.843+.157*N.y)+
             mix(vec3(.435,.403,.319),vec3(.644,.367,.24),twilight.x)*direct);
    day*=1.-.12*shadow;
    night=color*(vec3(.261,.332,.457)*(.82+.3*N.y)+.044*dot(N,solarRay));
    return;
  }else if(parcel==54.||parcel==55.)color=fireStation(p,N,parcel==55.,R,f,aa,grain,glow);
  else if(parcel==56.&&abs(N.y)<.65)color=courtLift(p,R,f,aa,grain,glow);
  else if(parcel==53.){
    bool arcade=abs(s-3.43)<27.19&&abs(s-3.43)>5.01;
    bool upper=abs(s-3.55)<26.49&&abs(s-3.55)>6.52;
    if(arcade&&abs(radial-41.9)<.49&&y<7.335&&radial<41.786){
      float phase=abs(mod(s+(s>3.43?.052:1.915),4.382)-2.191);
      float shaft=1.-smoothstep(0.,.162,abs(phase-1.925));
      color=vec3(.968,.911,.802)*(.902+.09*grain+.091*shaft);
    }else if(abs(N.y)<.31&&arcade&&abs(radial-41.9)<.49&&y<7.335){
      float bay=mod(s+(s>3.43?.052:1.915),4.382)-2.191;
      color=courtArcade(bay,y,3.354,false,stone,R,f,aa,glow);
    }else if(abs(N.y)<.31&&upper&&abs(radial-48.215)<1.103&&y>8.397&&y<11.993){
      float bay=mod(s+1.24,4.12)-2.06;
      color=courtArcade(bay,y,8.397,true,stone,R,f,aa,glow);
    }else{
      float trim=max(stoneJoin(y-7.173,.088,aa),stoneJoin(y-7.469,.042,aa));
      color=stone*(1.+.118*trim-.216*stoneJoin(y-7.098,.041,aa));
      if(y>7.512&&y<8.19&&abs(radial-41.9)<.77&&abs(N.y)<.66){
        float neck=.057+.048*pow(abs(sin((y-7.509)*5.93)),2.);
        color=mix(stone*.532,stone,seam(s,.287,neck,aa));
      }
    }
  }else if(parcel==52.){
    vec2 delta=p.xz-vec2(-17.357,135.726);
    float radius=length(delta);
    float tree=length(p.xz-vec2(-32.77,157.6));
    if(y>16.953){
      // Preserve the actual projecting sphere on each pediment.
      color=vec3(.931,.882,.788)*(.953+.083*grain);
    }else if(y>14.95&&y<16.89){
      float cap=stoneJoin(y-16.176,.084,aa);
      float toe=stoneJoin(y-15.253,.128,aa);
      color=vec3(.935,.871,.755)*(.93+.122*grain-.067*toe+.118*cap);
    }else if(tree<6.8&&y<14.85){
      float t=atan(p.x+32.77,p.z-157.6)*5.74;
      color=modules(vec2(t+.69*mod(floor(y/.553),2.),y),vec2(1.386,.553),vec3(.843,.798,.725),aa,grain);
      color*=1.-.141*stoneJoin(y-13.222,.109,aa);
    }else if(abs(p.x+46.58-.09976*(p.z-143.264))<.12&&p.z>126.88&&p.z<143.285&&y<7.65){
      float t=mod((p.z-126.964)*1.00496,5.461)-2.73;
      if(abs(t)<2.236&&y>3.771&&y<6.628){
        float frame=max(seam(t,.897,.035,aa),stoneJoin(y-5.966,.04,aa));
        color=mix(courtGlass(R,f),vec3(.184,.155,.126),frame);
        glow=.405*(1.-frame);
      }
    }else{
      float soffit=stoneJoin(y-8.018,.151,aa)+stoneJoin(y-14.518,.141,aa);
      color=stone*(1.-.177*soffit-.14*(1.-smoothstep(3.73,4.18,y)));
      if(radius<15.433&&y>8.56&&y<14.518)color*=1.-.184*stoneJoin(y-9.004,.139,aa);
    }
  }
  day=color*(vec3(.762,.79,.834)*(.854+.146*N.y)+
       mix(vec3(.439,.409,.335),vec3(.674,.381,.236),twilight.x)*direct);
  day*=1.-shadow*.12;
  night=color*(vec3(.266,.337,.444)*(.84+.168*N.y)+.044*dot(N,solarRay));
  float light=parcel==51.?.582:(parcel==54.||parcel==55.?.153:.265);
  float wash=light*(.661+.286*cos((y-4.6)*1.112));
  night+=vec3(1.,.673,.358)*(glow+wash*color);
}
`
