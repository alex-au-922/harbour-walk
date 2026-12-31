import * as T from 'three'
import { skyCue } from '../score.ts'
import { midnight, liveLength } from '../world.ts'

// The room's scenic clock places rehearsals on either side of the same
// Hong Kong midnight. Keep the year illuminated between the sky cues.
export function hkcecClock(scenicMs:number){
  return skyCue((scenicMs-midnight)/1000,liveLength)||2027
}

// HKTB's 15 Dec 2026 design shows 2027 beneath blue searchlights (p. 5).
// https://www.discoverhongkong.com/content/dam/dhk/intl/corporate/newsroom/press-release/hktb/2026/12-NYCD-2026-27-Press-Conference-E.pdf#page=5
// Analytic strokes stay sharp on the folded glazing from across the harbour.
// Each mask runs clockwise from the top bar, then the middle bar.
export const hkcecFacade=`
uniform float hkcecCue;
float hkcecDigit(vec2 q,int digit){
  const int bars[10]=int[10](63,6,91,79,102,109,125,7,127,111);
  int mask=bars[digit];
  int side=q.x>0.?(q.y>0.?2:4):(q.y>0.?32:16);
  int row=q.y>5.?1:(q.y< -5.?8:64);
  vec2 a=abs(q);
  float upright=length(vec2(a.x-5.1,max(abs(a.y-5.)-4.36,0.)));
  float crossbar=length(vec2(max(a.x-4.53,0.),abs(a.y-(row==64?0.:10.))));
  return min((mask&side)!=0?upright:99.,(mask&row)!=0?crossbar:99.);
}
vec3 lightHKCEC(vec3 wall,vec3 p,float pixel){
  // Only the northern glass and the lip of the gull-wing roof of shell
  // 3300. The slight turn follows the two long flanks by Golden Bauhinia Sq.
  if(p.z< -1064.||p.y<7.)return wall;
  float u=p.x+340.-.09*(p.z+1000.);
  float face=smoothstep(-1064.,-1049.,p.z)*smoothstep(7.,15.,p.y);
  float wing=abs(p.x+337.3);
  float rim=bar(p.y-70.4+.0127*wing*wing,1.05,pixel*.55)*smoothstep(-1024.,-1004.,p.z);
  float beat=.5+.5*cos(.168*abs(u)-winterPhase*4.-p.y*.055);
  float edge=smoothstep(34.,60.,abs(u));
  float fins=.5+.5*cos(u*1.92);
  fins=mix(fins,.5,smoothstep(2.,5.,pixel));
  vec3 blue=vec3(.068,.39,1.);
  vec3 lit=wall*(.26+.33*edge)+blue*(.12+.08*fins+(.055+.43*edge)*beat*beat);
  lit+=vec3(.53,1.02,1.36)*rim*(.57+.48*beat);
  bool year=hkcecCue>10.;
  float size=year?1.:1.32;
  vec2 q=vec2(u,p.y-33.2)/size;
  int count=year?4:(hkcecCue==10.?2:1);
  float col=q.x/19.+.5*float(count);
  if(col>=0.&&col<float(count)){
    int i=int(col);
    int digit=year?(i==1?0:(i==3?7:2)):(count==1?int(hkcecCue):1-i);
    q.x=(fract(col)-.5)*19.+(digit==1?4.3:0.);
    float d=hkcecDigit(q,digit);
    float aa=clamp(pixel*.29/size,.26,1.4);
    float ink=1.-smoothstep(1.94-aa,1.94+aa,d);
    vec3 pearl=mix(vec3(1.52,1.02,.44),vec3(1.46,1.36,.92),.48+.34*beat);
    lit+=pearl*(ink+.19*exp(-.11*d*d));
  }
  return mix(wall,lit,face*(1.-sun));
}
`

// Each head sits on a measured vertex of the north eave. The ray sweeps
// in world space. Only the thin scattering profile turns towards the eye.
const eave=[
  [-384.5,45.2,-1017.4],[-373.7,52.5,-1004],[-365.2,60.3,-992.7],[-355.8,66.1,-984.8],
  [-317.4,65.8,-988.5],[-309.5,60,-998.2],[-303.5,52.5,-1009.9],[-295.9,45.3,-1022.6],
]
export function hkcecBeams(sun:{value:number},winterPhase:{value:number}){
  const material=new T.ShaderMaterial({
    uniforms:{sun,winterPhase},transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      uniform float sun,winterPhase;
      varying vec2 st;
      varying float power;
      void main(){
        vec3 base=instanceMatrix[3].xyz;
        float i=float(gl_InstanceID)-3.5;
        float phase=winterPhase*3.+abs(i)*.41;
        float aim=sign(i)*(.21+.167*abs(i)+.24*sin(phase));
        vec3 axis=normalize(vec3(aim,1.,.2+.18*cos(phase)));
        vec3 eye=cameraPosition-base;
        vec3 across=cross(eye,axis);
        across/=max(.01,length(across));
        vec3 p=base+axis*(uv.y*248.)+across*(uv.x-.5)*(2.8+uv.y*19.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        st=uv;
        power=(1.-sun)*(1.-smoothstep(1280.,2100.,length(eye)))*(.72+.20*cos(phase));
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float power;
      void main(){
        float x=2.*st.x-1.;
        float ray=(1.-smoothstep(.02,1.,abs(x)))*(.38+.62*exp(-14.*x*x));
        float a=power*ray*(1.-smoothstep(.02,1.,st.y));
        gl_FragColor=vec4(.25,.67,1.,a*.77);
      }`
  })
  material.forceSinglePass=true
  const beams=new T.InstancedMesh(new T.PlaneGeometry(),material,eave.length)
  const matrix=new T.Matrix4()
  eave.forEach(([x,y,z],i)=>beams.setMatrixAt(i,matrix.makeTranslation(x,y,z)))
  beams.boundingSphere=new T.Sphere(new T.Vector3(-340,158,-990),266)
  beams.layers.enable(1)
  beams.layers.enable(3)
  beams.renderOrder=2
  beams.name='HKCEC roof lights'
  return beams
}
