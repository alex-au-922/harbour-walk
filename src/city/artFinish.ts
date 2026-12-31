import * as T from 'three'
import {openArtPassages,passageFrames} from './artPassages.ts'
import type {Light} from './weather.ts'

// HKMoA. The two survey records overlap at the viewing galleries. Do not
// substitute a tower facade for the blank galleries or the wing below.
const hall='B357631717201063A1',wing='B357691717702063A1'
export function artMode(key:string){
  const id=key.slice(key.lastIndexOf('/')+1)
  return id===hall?36:id===wing?37:0
}

export const artShader=`
float moaJoint(float x,float pitch,float width,float aa){
  float d=abs(mod(x+.5*pitch,pitch)-.5*pitch);
  float edge=1.-smoothstep(max(0.,width-aa),width+aa,d);
  return mix(edge*min(1.,width/aa),2.*width/pitch,smoothstep(.1,.43,aa/pitch));
}
bool dressArt(float mode,vec3 P,vec3 N,vec3 R,float fresnel,float sun,float direct,float shadow,float noise,
              out vec3 day,out vec3 night){
  if(mode!=36.&&mode!=37.)return false;
  float aa=clamp(.44*length(fwidth(P)),.002,.75);
  // Keep mullions aligned across the non-coplanar survey triangles.
  vec2 axis=vec2(.9974,-.0724);
  if(P.x< -275.&&P.z<4.)axis=vec2(.86,-.5105);
  if(abs(dot(N.xz,axis))>.65)axis=vec2(.2457,-.9694);
  if(P.z>11.&&P.x< -255.)axis=P.x> -280.?vec2(.861,-.508):vec2(.792,.610);
  float u=dot(P.xz-vec2(-242.56,-24.56),axis);
  float y=P.y;
  float masonry=.7+.07*noise;
  bool upper=mode==36.;
  bool roof=y>31.64;
  bool hallWindow=P.x< -241.9&&P.x> -265.3&&P.z< -21.8&&y>13.&&y<30.15;
  bool returnWindow=P.z>11.&&P.x< -293.7&&P.x> -303.2&&y>14.4&&y<28.25;
  bool stairWall=mode==37.&&P.x> -275.&&P.x< -251.8&&P.z< -23.2&&P.z> -28.9&&y<10.6;
  bool glazing=upper?(hallWindow||returnWindow||roof):
    (y<7.65||y>9.11&&y<13.56||P.x> -199.);
  vec3 raw=vec3(.95,.958,.978)*masonry;
  vec3 warm=vec3(1.,.72,.445),cold=vec3(.486,.612,.813);
  if(abs(N.y)>.72){
    float seam=max(moaJoint(P.x,.76,.013,aa),moaJoint(P.z,1.52,.013,aa));
    raw*=N.y>0.?.83-.23*seam:.54-.13*moaJoint(u,.31,.008,aa);
    day=raw*(.82+.27*direct);
    night=raw*mix(vec3(.32,.399,.543),warm*.93,step(N.y,0.));
  }else if(stairWall){
    float joint=moaJoint(u,1.02,.007,aa);
    raw=vec3(.826,.818,.791)*(.794+.075*noise-.19*joint);
    day=raw*(.81+.25*direct);
    night=raw*vec3(.45,.477,.572);
  }else if(glazing){
    float pitch=hallWindow?1.109:roof?.755:1.476;
    float h=y-(hallWindow?13.26:roof?31.64:4.);
    float spandrel=max(moaJoint(h,5.54,.157,aa),moaJoint(h,2.77,.018,aa));
    float divider=moaJoint(u,pitch,.034,aa);
    float metal=max(spandrel,divider);
    float edge=moaJoint(u-.052,pitch,.01,aa);
    vec3 eye=normalize(cameraPosition-P);
    float inset=u+clamp(dot(eye.xz,axis)/max(.23,dot(eye,N)),-2.,2.)*1.65;
    float rib=moaJoint(inset,4.436,.128,aa);
    float soffit=moaJoint(h-4.8+eye.y,5.54,.07,aa)*(1.-rib);
    float baffle=.5+.5*cos((inset-2.)*.46);
    vec3 gallery=mix(vec3(.089,.15,.18),vec3(.59,.438,.298),baffle*baffle);
    gallery*=1.-.74*rib;
    gallery+=warm*soffit*.81;
    float reflection=.23+fresnel*.53;
    vec3 reflected=mix(vec3(.08,.139,.171),vec3(.48,.625,.737),smoothstep(-.2,.42,R.y));
    day=mix(mix(gallery*.78,reflected,.49+.42*fresnel),vec3(.312,.352,.366),metal)+.17*edge;
    night=mix(gallery*(roof?.79:1.),cold*.258,reflection)*(1.-.73*metal)+.19*edge;
  }else{
    // The north returns keep the same staggered profile at a distance.
    float row=floor((y-8.49)/1.052);
    float offset=u+mod(row,2.)*1.76;
    float panel=moaJoint(offset,3.52,.016,aa);
    float shadowGap=moaJoint(y-8.49,1.052,.027,aa);
    float crease=moaJoint(y-8.392,1.052,.093,aa);
    if(upper)raw*=1.-.19*panel-.57*shadowGap-.171*crease;
    else raw*=.445-.042*moaJoint(u,1.33,.01,aa)-.032*moaJoint(y,1.,.01,aa);
    day=raw*(.79+.29*direct);
    night=raw*(cold*.498+warm*(.101+.286*exp(-.091*abs(y-6.))));
  }
  day*=1.-.105*shadow;
  return true;
}
`

// Exterior sections in survey metres. The north wing has a separate
// cantilever, so only the continuous harbour elevations receive relief.
// See HKMoA's architecture booklet, pp. 14–19, for the staggered fold.
type Span=[number,number,number,number,number,number,number,number]
const walls:Span[]=[
  [-278.675,-20.668,-316.871,2.007,8.49,31.64,12,22],
  [-206.122,-27.153,-233.628,-25.176,12.80,31.64,8,18],
  [-209.56,9.251,-200.232,-27.558,14.07,31.64,11,17],
]
function foldedWalls(){
  const pos:number[]=[],tint:number[]=[],ix:number[]=[]
  type Point=[number,number,number]
  function face(a:Point,b:Point,c:Point,d:Point,value:number){
    const j=pos.length/3
    pos.push(...a,...b,...c,...d)
    tint.push(value,value,value,value)
    ix.push(j,j+1,j+2,j,j+2,j+3)
  }
  function triangle(a:Point,b:Point,c:Point,value:number){
    const j=pos.length/3
    pos.push(...a,...b,...c)
    tint.push(value,value,value)
    ix.push(j,j+1,j+2)
  }
  function span(ax:number,az:number,bx:number,bz:number){
    const len=Math.hypot(bx-ax,bz-az),u=(bx-ax)/len,v=(bz-az)/len
    const at=(s:number,y:number,h:number):Point=>[ax+u*s-v*h,y,az+v*s+u*h]
    return {at,len}
  }
  for(const [ax,az,bx,bz,low,high,n,rows] of walls){
    const {at,len}=span(ax,az,bx,bz)
    const w=len/n,h=(high-low)/rows
    for(let row=0;row<rows;row++){
      const y=low+row*h,t=y+h
      const shift=(row%2)*.5
      // A narrow shadow joint separates each real row and turns into
      // the sides. The back of each panel is the underlying survey wall.
      face(at(0,y,.316),at(len,y,.316),at(len,y+.041,.316),at(0,y+.041,.316),.16)
      face(at(0,y,-.065),at(len,y,-.065),at(len,y,.316),at(0,y,.316),.36)
      for(let part=0;part<n+shift;part++){
        const s=Math.max(0,(part-shift)*w)+.008,e=Math.min(len,(part+1-shift)*w)-.008
        const left=at(s,y+.041,.302),right=at(e,y+.041,.302)
        const topL=at(s,t,.302),topR=at(e,t,.302)
        const a=at(s,y+.041,.102),b=at(e,y+.041,.102)
        const c=at(e,t-.184,.102),d=at(s+Math.min(1.,(e-s)*.39),t-.184,.102)
        const m=at(s,t-.53,.102)
        const brightness=.911+.047*Math.cos(part+row*5)
        face(a,b,c,d,brightness)
        triangle(a,d,m,brightness)
        face(m,d,topL,at(s,t-.37,.302),.65)
        face(m,at(s,t-.37,.302),left,a,.83)
        face(d,c,topR,topL,.56)
        face(b,right,topR,c,.788)
        face(left,right,b,a,1.11)
      }
    }
    face(at(0,high,-.06),at(len,high,-.06),at(len,high,.302),at(0,high,.302),.73)
  }
  const {at,len}=span(-242.56,-24.56,-264.69,-22.94)
  for(let j=0;j<=20;j++){
    const u=j*len/20,w=j===0||j===20?.138:.038
    const bottom=13.26,top=29.9
    face(at(u-w,bottom,.156),at(u+w,bottom,.156),at(u+w,top,.156),at(u-w,top,.156),.615)
    for(const k of [-w,w])
      face(at(u+k,bottom,-.086),at(u+k,top,-.086),at(u+k,top,.156),at(u+k,bottom,.156),.251)
  }
  for(let i=0;i<=3;i++){
    const y=13.26+i*(29.9-13.26)/3,w=i===0||i===3?.21:.122
    face(at(0,y-w,.172),at(len,y-w,.172),at(len,y+w,.172),at(0,y+w,.172),.403)
    face(at(0,y-w,-.064),at(len,y-w,-.064),at(len,y-w,.172),at(0,y-w,.172),.208)
    face(at(0,y+w,-.064),at(len,y+w,-.064),at(len,y+w,.172),at(0,y+w,.172),.748)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('tone',new T.Float32BufferAttribute(tint,1))
  g.setIndex(ix)
  g.computeBoundingSphere()
  return g
}

export function addArtWalk(root:T.Group,key:string,light:Light):()=>void{
  const mode=artMode(key)
  if(!mode)return ()=>{}
  if(mode===37)for(const part of root.children){
    if(part instanceof T.Mesh&&part.geometry.index)openArtPassages(part.geometry)
  }
  const g=mode===36?foldedWalls():passageFrames()
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{sun:light.sun,flash:light.flash,noiseTex:light.noiseTex},
    vertexShader:`
      attribute float tone;
      varying float value;
      varying vec3 pt;
      void main(){
        pt=position;value=tone;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float sun,flash;
      uniform sampler2D noiseTex;
      varying float value;
      varying vec3 pt;
      void main(){
        float grain=texture2D(noiseTex,vec2(pt.x+pt.z,pt.y)*.61).r;
        float wash=.08+.23*exp(-abs(pt.y-9.)*.084);
        vec3 day=vec3(.738,.748,.756);
        vec3 night=vec3(.178,.234,.337)+vec3(.97,.745,.53)*wash;
        float occlusion=1.-.075*smoothstep(.52,.96,fract((pt.y-8.49)/1.052));
        vec3 colour=mix(night,day,sun)*value*(.96+.08*grain)*occlusion;
        if(value>1.6)colour=mix(vec3(1.,.888,.707),vec3(.88,.87,.84),sun);
        float fog=1.-exp(-mix(.000224,.000105,sun)*distance(pt,cameraPosition));
        gl_FragColor=vec4(mix(colour,mix(vec3(.146,.219,.333),vec3(.691,.746,.793),sun),fog)+.09*flash,1.);
      }`
  })
  const mesh=new T.Mesh(g,m)
  mesh.name=mode===37?'HKMoA · covered passages':'HKMoA · folded cement relief and harbour window'
  mesh.layers.enable(1);mesh.layers.enable(3)
  root.add(mesh)
  return ()=>{mesh.removeFromParent();g.dispose();m.dispose()}
}
