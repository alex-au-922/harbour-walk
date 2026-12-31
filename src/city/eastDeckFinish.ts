import {entrances} from './entranceSite.ts'

// Local rectangles on the two walking surfaces in LandsD sheet 11-SW-5A.
// Distances run from the packed route start, with +cross on the left.
// Joint sizes and tones are estimates, not material identifications.
export const eastDecks=[
  // I363451768603063A0, 353494. The inner span stops at the two kerbs.
  {x:-826.918,z:524.989,dx:-.66554754,dz:-.74635546,y:10.57,half:1.18,start:0,end:23.28},
  // I364481767703063A0, 353007. Stop at the pale threshold strip before
  // the twin lift lobby, whose joints follow the shafts.
  {x:-1000.8,z:565,dx:-.74098695,dz:.67151942,y:10.135,half:2.01,start:.03,end:2.856}
] as const

function strip(i:number,paint:string){
  const {x,z,dx,dz,y,half,start,end}=eastDecks[i]
  return `
  if(abs(p.y-${y})<.035){
    vec2 r=p.xz-vec2(${x.toFixed(3)},${z.toFixed(3)});
    vec2 along=vec2(${dx},${dz});
    vec2 q=vec2(dot(r,vec2(along.y,-along.x)),dot(r,along));
    if(abs(q.x)<=${half}&&q.y>=${start.toFixed(3)}&&q.y<=${end}){
      ${paint}
      return true;
    }
  }`
}

// Both the construction slabs and the survey faces use this world projection.
// Keep the same grout width and derivative filtering on either side of a seam.
// Streetscape 360, E836523 N817749 and E836524 N817748 (2022-12-02).
// Each lift has its own dark studded pad, two square courses deep. Derive
// the projection from the doors so it crosses the two spur seams intact.
const {x,z,yaw,depth,width,bays}=entrances.find(site=>site.id===2037)!
export const stanfordLobby={
  x,z,depth,yaw,centre:width/(2*bays),pitch:.30,outer:3.294,base:10.135
}
const {centre,pitch,outer,base}=stanfordLobby
export const liftLobbyFinish=`
bool twinLanding(vec3 p,float aa,out vec3 finish){
  if(abs(p.y-${base})>.05)return false;
  vec2 axis=vec2(${Math.cos(yaw).toFixed(8)},${(-Math.sin(yaw)).toFixed(8)});
  vec2 r=p.xz-vec2(${x},${z});
  vec2 q=vec2(dot(r,axis),dot(r,vec2(axis.y,-axis.x))-${depth});
  if(q.y<-.04||q.y>${outer}||abs(q.x)>${(width/2).toFixed(3)})return false;
  vec2 uv=vec2(abs(q.x)-${centre},q.y);
  const float size=${pitch};
  vec2 tile=uv/size;
  vec2 gap=abs(fract(tile+.5)-.5)*size;
  float edge=min(gap.x,gap.y);
  float seam=(1.-smoothstep(.001,.003+aa,edge))*min(1.,.004/aa);
  vec2 key=floor(tile);
  float grit=fract(sin(dot(key,vec2(19.63,71.3)))*19301.);
  vec3 grey=vec3(.603,.618,.625)+.044*(grit-.5);
  float pad=1.-smoothstep(size-aa,size+aa,max(abs(uv.x)-size,abs(uv.y-2.*size)));
  vec2 stud=(fract(5.*tile)-.5)*.06;
  float soft=min(.06,aa);
  float dotTop=(1.-smoothstep(max(0.,.013-soft),.014+soft,length(stud)))*min(1.,.015/aa);
  vec3 dots=vec3(.363,.387,.402)+(.135+clamp(11.*(stud.x-stud.y),-.15,.15))*dotTop;
  finish=mix(grey,dots,pad)*(1.-.34*seam);
  return true;
}
`

export const eastDeckFinish=`
${liftLobbyFinish}
vec3 bridgeCourse(vec2 q,vec2 pitch,vec3 tone,float aa,float grain){
  vec2 grid=q/pitch;
  vec2 d=(fract(grid+.5)-.5)*pitch;
  float join=max(stoneJoin(d.x,.003,aa),stoneJoin(d.y,.003,aa));
  float edge=max(stoneJoin(d.x+.005,.0017,aa),stoneJoin(d.y-.005,.0017,aa));
  float fade=1.-smoothstep(.032,.14,aa);
  float variation=(slabTone(floor(grid))-.5)*.092*fade;
  return tone*(.961+.078*grain+variation+.051*edge-.308*join);
}
bool eastDeckSurface(vec3 p,float aa,float grain,out vec3 finish){
  if(twinLanding(p,aa,finish))return true;
  ${strip(0,`
      // Mody Road. Diagonal half-lap rectangles between two brown margins.
      float side=abs(q.x);
      float border=smoothstep(.902-aa,.902+aa,side);
      vec2 raking=vec2(q.x-q.y,q.x+q.y)*.70710678;
      float row=floor(raking.y/.36);
      raking.x+=.36*mod(row,2.);
      float flow=raking.y*12.+raking.x*2.3+8.*grain+row;
      float vein=.024*sin(flow)+.013*sin(flow*2.65+raking.x);
      vec3 cream=vec3(.879,.813,.674)+vein*(1.-smoothstep(.018,.075,aa));
      vec3 brown=vec3(.504,.372,.23)*(1.-.21*smoothstep(.95,1.18,side));
      vec3 field=bridgeCourse(raking,vec2(.72,.36),cream,aa,grain);
      vec3 trim=bridgeCourse(vec2(side-.902,q.y),vec2(.28,.72),brown,aa,grain);
      finish=mix(field,trim,border);`)}
  ${strip(1,`
      // Grand Stanford. Longitudinal courses stop at a pale cross-strip.
      vec3 field=bridgeCourse(q+vec2(.176,0.),vec2(.352,.559),vec3(.591,.522,.419),aa,grain);
      vec3 trim=bridgeCourse(q+vec2(.351,-2.236),vec2(1.05,.62),vec3(.682,.695,.709),aa,grain);
      finish=mix(field,trim,smoothstep(2.236-aa,2.236+aa,q.y));`)}
  return false;
}
`
