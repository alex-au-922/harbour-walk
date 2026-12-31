import {laneCoords,laneWallStone} from './eastLane.ts'
import {quayStones} from './quayStones.ts'

// These are parts of the building survey rather than of the street mesh.
// One station record includes both retaining walls, the interchange and
// its garden. Its full height says nothing about the height of a kerb.
const stonePlinths=new Set(quayStones.map(([key])=>key))
export function kerbMode(key:string){
  if(key==='11-sw-5a/B361601749602063A0')return 21
  if(key==='11-sw-5a/B361841756201063A0'||key==='11-sw-5a/B361811755501063A0'||
     key==='11-sw-5a/B362421743601063A0')return 22 // P1 canopy and shaft, KF124 landing
  return stonePlinths.has(key)?23:0
}

// Use positions on the measured alignments, never a separate texture
// axis per triangle. On the curved side a normal error of a few degrees
// moves a joint several metres when projected from the station centre.
// The wall tops follow podiumBarriers. Course sizes and finishes are estimates.
export const kerbFinish=`
uniform float time;
${laneCoords}
vec3 kerbStone(vec2 st,float y,float up,float px,float grit){
  float s=st.x;
  float cap=4.78+.144*smoothstep(-12.,-4.,s)+.068*smoothstep(1.,15.,s)
                 +.166*smoothstep(14.,21.,s);
  if(st.y< -1.11)cap=5.32+.044*(1.-smoothstep(8.,14.,s))+.18*smoothstep(27.,38.,s);
  float depth=cap-y;
  float joint=stoneJoin(depth-.125,.006,px);
  float strip=1.-smoothstep(.115-px,.135+px,depth);
  float top=max(strip,up);
  vec2 side=vec2(s+.43*mod(floor((depth-.125)/.265),2.),depth-.125);
  vec3 bevel=modules(vec2(s,st.y+.37),vec2(.86,1.8),vec3(.755,.75,.711),px,grit);
  vec3 ashlar=modules(side,vec2(.86,.265),vec3(.632,.612,.579),px,grit);
  float shade=.80+.2*smoothstep(.012,.37,y-4.31);
  // A shallow drip beneath the coping, with a pale arris just above it.
  float arris=stoneJoin(depth-.099,.008,px);
  vec3 sideStone=ashlar*shade*(1.-.13*exp(-19.*abs(side.y)));
  vec3 crown=bevel*(.976+.024*up);
  return mix(sideStone,crown,top)*(1.+(.113*arris-.285*joint)*(1.-up));
}
vec3 stationWall(vec2 q,float px,float grain,bool mody){
  // Dark green-grey metal panels above the base in the Mody Road bays.
  // Chatham Road South has stone returns and recessed ventilation grilles.
  float h=q.y-4.32;
  vec3 panel=mody?vec3(.339,.409,.395):vec3(.68,.677,.64);
  vec3 base=modules(vec2(q.x,h),vec2(.75,.28),vec3(.395,.416,.402),px,grain);
  vec3 finish=modules(vec2(q.x,h-.56),vec2(1.5,.76),panel,px,grain);
  float rack=mod(q.x+.75,4.5);
  float ventY=mod(h,4.56);
  float reveal=min(min(rack-.21,4.29-rack),min(ventY-2.84,4.04-ventY));
  float recess=smoothstep(-px,px,reveal);
  float blade=seam(ventY,.105,.022,px);
  float upright=seam(q.x-.75,1.5,.022,px);
  vec3 grille=vec3(.151,.184,.182)*(.89+.19*grain+.93*blade+.56*upright);
  finish=mix(finish,grille,recess)*(1.-.21*stoneJoin(reveal,.016,px));
  finish=mix(base,finish,smoothstep(.56-px,.56+px,h));
  return finish*(1.-.27*stoneJoin(h-.56,.015,px))*(.83+.17*smoothstep(.04,.45,h));
}
float bedMargin(vec2 point,vec2 a,vec2 b){
  vec2 l=b-a;
  return length(point-a-l*clamp(dot(point-a,l)/dot(l,l),0.,1.));
}
void dressKerb(vec3 normal,float px,float shadow,float direct,out vec3 day,out vec3 night){
  vec2 rel=P.xz-vec2(-650.,261.5);
  vec2 st=vec2(dot(rel,vec2(.847,-.533)),dot(rel,vec2(.533,.847)));
  vec2 uv=P.xz-faceOrigin;
  bool mody=mode==21.&&P.z>305.;
  float run=mody?dot(uv,vec2(.742,.670)):st.x;
  if(mode==22.)run=dot(uv,P.z>330.?vec2(.99,.144):vec2(.76654,.64220));
  vec2 surface=P.xz+P.y*vec2(.714,.483);
  float grain=.66*texture2D(noiseTex,surface*.38).r+.34*texture2D(noiseTex,surface*2.39).r;
  float up=smoothstep(.42,.79,normal.y);
  vec3 color;
  float lamp=0.;
  if(mode==23.){
    // Detached stone bases between Central piers. One piece of granite
    // wraps around the curved sides; keep seams and metal roof ribs off it.
    color=mix(vec3(.579,.542,.51),vec3(.724,.703,.68),up)*(.863+.255*grain);
  }else if(mode==21.&&st.x> -15.&&st.x<39.&&st.y<4.12&&P.y<5.63){
    color=kerbStone(st,P.y,up,px,grain);
  }else if(mode==21.&&normal.y>.97&&P.y>14.81&&P.y<14.945&&
           P.x> -653.2&&P.x< -631.&&P.z>278.&&P.z<341.){
    // The sunken polygon beside 353179 is the water garden. Keep
    // the pale tesserae on the smaller dry channels beside the seats.
    vec2 q=P.xz-vec2(-643.,291.);
    bool pool=P.y>14.933&&P.z<303.1&&q.x>0.;
    color=modules(q,vec2(.105),pool?vec3(.217,.34,.355):vec3(.63,.67,.65),px,grain);
    if(pool){
      float wave=texture2D(noiseTex,q*vec2(.028,.015)+.003*time).r;
      float crossWave=texture2D(noiseTex,q.yx*.035-.004*time).r;
      float ripple=(wave-.5)*.058+(crossWave-.5)*.047;
      vec3 eye=normalize(cameraPosition-P);
      float rim=1.-clamp(eye.y+ripple,0.,1.);
      float shine=smoothstep(.023,.046,ripple);
      color=mix(color,vec3(.53,.669,.714),.64*rim*rim)+.136*shine+ripple;
      lamp=.079*(.6+.4*shine);
    }
  }else if(mode==21.&&normal.y>.976&&(
    (abs(P.y-15.336)<.003&&P.z>272.&&P.x> -630.)||
    (abs(P.y-15.438)<.004&&P.z>303.&&P.z<324.&&P.x< -631.&&P.x> -647.)||
    (abs(P.y-15.787)<.003&&P.z>302.&&P.z<313.&&P.x< -661.))){
    color=vec3(.285,.39,.22)*(.56+.82*grain);
  }else if(normal.y>.62){
    float zone=landingZone(P);
    color=zone>.5?laidStone(P,zone,px,grain):
      modules(uv,vec2(.9,.6),vec3(.599,.612,.6),px,grain);
    // Two trees sit on the flat high terrace. Keep their planted
    // strips off the through path, edged with flush metal restraint.
    if(mode==21.&&P.y>15.29&&P.y<15.40&&P.x< -658.&&P.z>327.){
      float bed=bedMargin(P.xz,vec2(-671.37,329.74),vec2(-668.17,332.73))-.94;
      bed=min(bed,bedMargin(P.xz,vec2(-667.58,333.35),vec2(-662.81,339.37))-.54);
      bed=min(bed,bedMargin(P.xz,vec2(-663.19,341.23),vec2(-660.87,347.97))-.68);
      bed=min(bed,min(length(P.xz-vec2(-671.,331.)),length(P.xz-vec2(-661.,348.)))-1.03);
      color=mix(vec3(.306,.327,.204)*(.6+.76*grain),color,smoothstep(-px,px,bed));
      color=mix(color,vec3(.258,.291,.282),stoneJoin(bed,.047,px));
    }
  }else if(normal.y< -.58){
    color=modules(uv,vec2(1.8,.9),vec3(.64,.66,.655),px,grain);
    lamp=seam(uv.y,3.6,.055,px)*(1.-smoothstep(.5,.55,abs(mod(uv.x+2.7,5.4)-2.7)));
  }else if(mode==21.&&P.y>14.52){
    // A ventilation bank belongs on the station, not repeated on
    // every round canopy post and on the low sides of the channels.
    vec3 panel=vec3(.732,.765,.748);
    if(P.z>296.&&P.y<15.81)panel=vec3(.347,.414,.39);
    float ring=stoneJoin(P.y-15.28,.022,px)+stoneJoin(P.y-17.52,.025,px);
    // Offset the horizontal joints from the dark metal shoe. The
    // joints stay in one frame at the mitres and canopy columns.
    float joint=stoneJoin(mod(P.y-15.225,.61)-.305,.005,px);
    float faceJoint=stoneJoin(mod(run+.76,1.52)-.76,.006,px);
    color=panel*(.928+.12*grain-.24*ring-.25*max(joint,faceJoint));
  }else{
    color=stationWall(vec2(run,P.y),px,grain,mody);
${laneWallStone}
  }
  day=color*(vec3(.745,.785,.837)*(.843+.157*normal.y)+
    mix(vec3(.435,.403,.319),vec3(.644,.367,.24),twilight.x)*direct)*(1.-.12*shadow);
  night=color*(vec3(.275,.336,.448)+.045*normal.y+
    vec3(.26,.185,.111)*exp(-.159*abs(P.y-5.4)));
  night+=vec3(.98,.856,.693)*lamp*.73;
}
`
