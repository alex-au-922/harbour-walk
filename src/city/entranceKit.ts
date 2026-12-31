import * as T from 'three'
import {box,Kit} from '../model.ts'
import {liftLobbyFinish} from './eastDeckFinish.ts'
import {entrances,type Entrance} from './entranceSite.ts'
import type {Atlas} from './atlas.ts'
import type {Light} from './weather.ts'

// The metal and glass share the harbour sky and artificial lighting. Local
// dimensions on the actual pieces control the brushed grain and arrises.
// No survey images or UVs are used by either pass.
const vertex=`
varying vec3 P,N,tint;
varying vec2 panel,dimensions;
varying vec3 shaft;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec4 p=m*vec4(position,1.);
  P=p.xyz;
  N=normalize(mat3(m)*normal);
  tint=pow(instanceColor,vec3(.45455));
  vec3 e=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));
  dimensions=abs(normal.x)>.5?e.zy:abs(normal.y)>.5?e.xz:e.xy;
  panel=uv;
  shaft=(instanceMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`

const finish=`
${liftLobbyFinish}
uniform float sun,flash;
uniform vec3 solarRay;
varying vec3 P,N,tint;
varying vec2 panel,dimensions;
varying vec3 shaft;
void main(){
  vec3 dir=P-cameraPosition;
  float d=length(dir);
  dir/=max(.001,d);
  vec3 R=reflect(dir,N);
  float edge=pow(1.-clamp(dot(-dir,N),0.,1.),3.);
  float light=max(0.,dot(N,solarRay));
  float horizon=smoothstep(-.22,.36,R.y);
  vec3 sky=mix(vec3(.21,.31,.41),vec3(.62,.79,.91),sun);
  vec3 reflected=mix(vec3(.135,.15,.17),sky,horizon);
  reflected+=vec3(.51,.367,.195)*pow(1.-abs(R.y-.018)*.83,19.)*(.45+.55*sin(23.*R.x+9.*R.z));
  float aa=max(.001,length(fwidth(P)));
  vec2 rim=dimensions*min(panel,1.-panel);
  float trim=1.-smoothstep(.001,.005+aa,min(rim.x,rim.y));
  // Soft bands caught in the brushed door edges as the visitor moves.
  float heading=R.x+.64*R.z+.028*(P.x+P.z);
  float strip=pow(abs(cos(heading*8.1)),11.)*smoothstep(-.19,.045,R.y);
  float glint=.095*strip+.24*pow(max(0.,dot(R,solarRay)),36.)*sun;
  reflected+=vec3(1.,.84,.61)*glint;
  float alpha=1.;
  #ifdef GLAZING
    vec3 col=mix(tint,reflected,.39+.45*edge)+trim*.095;
    alpha=.216+.43*edge;
  #else
    float grain=.026*sin(403.*P.y+sin(6.*(P.x+P.z)))+.018*sin(1623.*P.y);
    grain*=1.-smoothstep(.001,.007,aa);
    float polish=smoothstep(.27,.72,tint.r);
    vec3 col=tint*(vec3(.35,.406,.46)+sun*.162+(.216*sun+.07)*light+.11*N.y);
    col+=tint*(.33+.37*polish)*(reflected-.093+grain+.19*edge);
    float ceiling=exp(-1.48*abs(shaft.y-6.07))*(1.-smoothstep(0.,.4,shaft.z));
    float wall=exp(-1.21*abs(shaft.z+1.31));
    col+=tint*vec3(1.,.75,.43)*(.32*wall+.42*ceiling)*(.92-.72*sun);
    col+=trim*(.038+.103*polish)*(1.-smoothstep(.004,.054,aa));
    // Slip-resistant paving on the flat transfer plates at bridge level.
    if(N.y>.98&&shaft.y>8.5&&shaft.y<11.&&shaft.z< -2.95&&dimensions.x>3.){
      vec2 joint=abs(fract(shaft.xz/.55+.5)-.5)*.55;
      float seam=1.-smoothstep(.001,.004+aa,min(joint.x,joint.y));
      float grit=fract(sin(dot(floor(shaft.xz*260.),vec2(19.51,73.17)))*16807.);
      vec3 stone;
      if(twinLanding(P,aa*.42,stone))col=stone*mix(vec3(.26,.35,.51),vec3(.73,.77,.81),sun);
      else col=mix(col,tint*(.47+.61*sun)+.072*(grit-.5),.72)*(1.-.25*seam);
    }
  #endif
  vec3 air=mix(vec3(.146,.219,.333),vec3(.691,.746,.793),sun);
  gl_FragColor=vec4(mix(col+.07*flash,air,1.-exp(-.00022*d)),alpha);
}`

const steel=0xa3aeb2,lip=0xd8dcd5,teal=0x247d80,dark=0x203338,seal=0x101c22
const button=new T.CylinderGeometry(1,1,1,20)
const plate=new T.PlaneGeometry()

function lift(site:Entrance,atlas:Pick<Atlas,'ground'|'paths'>,metal:T.Material,glass:T.Material){
  const {x,z,yaw,width:w,depth:d,top,hood,bays}=site
  // The bridge survey and the deck used for foot contact differ by up
  // to 1.5 m. Sample the nearest elevated approach to the back of the lift.
  const deck=atlas.paths?.nearest(x-d*Math.sin(yaw),z-d*Math.cos(yaw),undefined,e=>e.kind===2,2)?.p.y??site.deck
  // The promenade slab at 2320 is rebuilt separately from the 5 m terrain.
  const grade=(u:number)=>site.id===2320?3.88:atlas.ground(x+u*Math.cos(yaw),z-u*Math.sin(yaw))
  const ground=grade(0)
  const soffit=Math.max(site.soffit,ground+2.85)
  const lod=new T.LOD()
  lod.name=site.key
  lod.position.set(x,0,z)
  lod.rotation.y=yaw
  const group=new T.Group(),k=new Kit(group)
  function block(color:number,u:number,y:number,v:number,a:number,h:number,b:number,turn=0){
    k.form(box,metal,[u,y,v],[a,h,b],[0,0,turn],color)
  }
  function pane(u:number,y:number,v:number,a:number,h:number,turn=0){
    k.form(plate,glass,[u,y,v],[a,h,1],[0,turn,0],0x368589)
  }
  function round(color:number,u:number,y:number,v:number,r:number,b:number){
    k.form(button,metal,[u,y,v],[r,b,r],[Math.PI/2,0,0],color)
  }
  const half=w/2,pitch=w/bays
  const centres=bays===2?[-pitch/2,pitch/2]:[0]
  // A continuous recessed skirt follows the site down below the sloping
  // terrain. The sill under each door is set separately on its pavement.
  const low=ground-1.32
  for(const sign of [-1,1]){
    const u=sign*(half-.068)
    for(const v of [-d+.068,-.068])block(steel,u,(top+low)/2,v,.136,top-low,.136)
    block(dark,u,(top+low)/2,-d/2,.094,top-low,.11)
    for(const v of [-d*.75,-d*.25]){
      pane(u, (top+ground)/2,v,d/2-.05,top-ground,sign*Math.PI/2)
      block(0x4a575c,u,ground-.48,v,.103,1.58,d/2-.02)
    }
    for(const y of [ground+.346,ground+1.1,soffit,deck,deck+1.04,deck+2.8,top-.33]){
      block(y===ground+1.1?teal:steel,u,y,-d/2,.105,.081,d-.23)
    }
  }
  function canopy(y:number,length:number,side:number){
    const mid=side===1?length/2:-d-length/2,edge=mid+side*length/2
    block(dark,0,y+.12,mid,w,.19,length)
    block(steel,0,y+.248,mid,w+.04,.113,length+.035)
    block(teal,0,y+.104,edge,w,.135,.044)
    block(lip,0,y+.029,edge,w,.032,.055)
    const n=Math.round(w/.44)
    for(let i=0;i<n;i++)block(0x53656c,(i+.5)*w/n-half,y+.009,mid,w/n-.011,.027,length-.04)
    for(const u of centres){
      block(seal,u,y-.014,mid,1.26,.037,.209)
      k.lit(0xffedc6,u,y-.034,mid,1.14,.018,.136)
      for(const sign of [-1,1])block(steel,u+sign*.67,y-.011,mid,.052,.041,length-.012)
    }
  }
  canopy(soffit,hood,1)
  if(site.id===2320){
    canopy(12.754,3.84,-1)
    // The deck extension on 2320 is part of the tower survey. Its outer
    // edge abuts the existing covered walkway. Leave the rail opening clear.
    block(0x697578,0,deck-.246,-d-1.637,w,.269,3.274)
    block(0x697578,0,deck-.046,-d-1.637,w-.016,.12,3.274)
  }else if(site.id===2037){
    // One continuous floor between the two survey side walls. The
    // intersecting spurs alone leave the outer corners unsupported.
    block(0x697578,-.09,deck-.092,-d-1.8,5.38,.212,3.6)
  }else{
    // Close the half-metre gap to the ends of the pedestrian spurs.
    block(0x697578,0,deck-.092,-d-.37,w-.018,.212,.74)
  }
  // Both shafts have their own guides, rear landing, floor and machinery.
  for(const u of centres){
    for(const side of [-1,1]){
      block(dark,u+side*1.013,(top+ground)/2,-d/2,.072,top-ground,.149)
      block(steel,u+side*.956,(top+ground)/2,-d/2,.046,top-ground,.057)
    }
    const car=grade(u)+2.35
    for(const dx of [-.18,-.078,.078,.18])block(dark,u+dx,(top+car)/2,-d*.43,.022,top-car,.022)
    block(0x46565e,u,top-.66,-d/2,1.69,.52,1.13)
  }
  block(dark,0,top-.18,-d/2,w,.36,d)
  block(steel,0,top-.034,-d/2,w+.047,.067,d+.062)
  for(const side of [-1,1]){
    const back=side<0
    const front=(v:number)=>back?-d-v:v
    const high=back?deck+2.79:soffit
    const face=(color:number,u:number,y:number,v:number,a:number,h:number,b:number,turn=0)=>
      block(color,u,y,front(v),a,h,b,turn)
    const window=(u:number,y:number,v:number,a:number,h:number)=>
      pane(u,y,front(v),a,h,back?Math.PI:0)
    for(let j=0;j<bays*2;j++){
      const u=(j+.5)*pitch/2-half
      window(u,(high+top)/2,-.088,pitch/2-.035,top-high-.41)
      if(back)window(u,(deck+ground)/2,-.088,pitch/2-.035,deck-ground-.085)
    }
    for(let i=1;i<bays*2;i++){
      const u=-half+i*pitch/2
      face(steel,u,(top+high)/2,-.037,.062,top-high,.067)
      if(back)face(steel,u,(deck+ground)/2,-.037,.062,deck-ground,.067)
    }
    if(back)face(0x637175,0,ground-.41,-.063,w-.2,1.82,.096)
    for(const y of [high,top-.42,deck])face(teal,0,y,-.067,w-.1,.194,.114)
    for(const [j,u] of centres.entries()){
      const base=back?deck:grade(u)
      const h=high-base
      const panel=(color:number,dx:number,y:number,v:number,a:number,h:number,b:number)=>
        face(color,u+dx,base+y,v,a,h,b)
      // One glazed pair of landing doors. Behind the vision panels a
      // traveller sees the rails and back of the car or the tall shaft.
      if(!back){
        panel(0xbec4ba,0,1.16,-2.065,1.843,2.34,.085)
        for(let i=-2;i<=2;i++)panel(0x667976,i*.358,1.16,-2.017,.014,2.32,.017)
        panel(0x4d5655,0,.04,-1.13,1.845,.089,1.92)
        panel(lip,0,2.31,-1.13,1.846,.089,1.92)
        for(const a of [-1,1]){
          panel(0x839594,a*.932,1.16,-1.122,.06,2.32,1.94)
          panel(lip,a*.815,.932,-1.147,.039,.046,1.63)
          k.lit(0xffeec8,u+a*.428,base+2.25,-1.133,.181,.021,1.65)
        }
        panel(dark,0,.901,-1.917,1.66,.065,.048)
        panel(lip,0,.916,-1.891,1.66,.022,.025)
      }
      for(const a of [-1,1]){
        const leaf=a*.336
        panel(dark,a*.749,1.18,-.081,.185,2.36,.242)
        panel(steel,a*.748,1.18,.049,.15,2.36,.034)
        panel(lip,a*.679,1.145,.056,.018,2.29,.049)
        panel(steel,leaf,.237,-.122,.654,.452,.043)
        panel(steel,leaf,2.106,-.122,.654,.314,.043)
        for(const edge of [-1,1])panel(steel,leaf+edge*.282,1.205,-.122,.092,1.499,.041)
        panel(seal,leaf-a*.326,1.151,-.12,.014,2.26,.041)
        window(u+leaf,base+1.206,-.134,.474,1.51)
        for(const y of [.868,.912])panel(teal,leaf,y,-.118,.47,.019,.015)
        const span=pitch*.5-.842,offset=a*(.842+span*.5)
        window(u+offset,base+1.414,-.112,span-.01,1.956)
        panel(0x465b61,offset,-.305,-.092,span,1.528,.116)
        for(const y of [.544,1.098])panel(teal,offset,y,-.068,span,.092,.068)
      }
      panel(dark,0,-.24,-.063,1.638,.485,.322)
      panel(steel,0,.029,-.063,1.638,.056,.336)
      for(let i=0;i<4;i++)panel(seal,0,.059,.01-i*.033,1.35,.007,.014)
      panel(steel,0,2.335,-.017,1.68,.161,.133)
      panel(0x20474b,0,2.513,-.113,pitch-.02,.207,.16)
      window(u,base+(h+2.61)/2,-.11,pitch-.08,Math.max(.08,h-2.61))
      panel(steel,0,2.63,-.055,pitch-.01,.058,.105)
      // Recessed indicator, chevron and individual LED segments.
      panel(seal,0,2.513,-.01,.54,.184,.054)
      const led=back?0xffb652:0x78f7ce
      const glow=(dx:number,y:number,a:number,h:number,turn=0)=>
        k.lit(led,u+dx*side,base+2.513+y,front(.022),a,h,.012,[0,0,turn*side])
      for(const a of [-1,1])glow(-.087+a*.029,.005,.077,.018,-a*side*.825)
      if(back)glow(.09,0,.017,.127)
      else{
        for(const y of [-.055,.055])glow(.091,y,.076,.015)
        glow(.052,0,.015,.112);glow(.128,-.028,.015,.061);glow(.111,.001,.046,.014)
      }
      const call=(j===1?-1:1)*.964
      panel(steel,call,1.137,.015,.19,.58,.103)
      panel(seal,call,1.165,.072,.144,.467,.023)
      round(lip,u+call,base+1.104,front(.09),.052,.024)
      round(dark,u+call,base+1.104,front(.106),.038,.01)
      for(const a of [-1,1])k.lit(led,u+call+a*.011,base+1.109,front(.114),.031,.006,.006,[0,0,-a*side*.87])
      for(let i=0;i<3;i++)for(const a of [-1,1])round(steel,u+call+a*.011,base+1.276+i*.018,front(.087),.0045,.008)
    }
  }
  k.end()
  for(const child of group.children){
    child.layers.enable(1);child.layers.enable(3)
    if(child instanceof T.InstancedMesh&&!child.material.transparent)child.layers.enable(2)
  }
  // Keep a permanent silhouette when fine buildings leave the streaming set.
  const far=new T.Group(),simple=new Kit(far)
  simple.form(box,metal,[0,(top+low)/2,-d/2],[w,top-low,d],[0,0,0],0x3b686f)
  simple.form(box,metal,[0,soffit+.139,hood/2],[w,.28,hood],[0,0,0],steel)
  simple.end()
  for(const child of far.children){child.layers.enable(1);child.layers.enable(3)}
  far.visible=false
  lod.layers.enable(1);lod.layers.enable(3)
  lod.addLevel(group,0);lod.addLevel(far,140,.1)
  return lod
}

export function entranceMaterials(light:Light){
  const params={vertexShader:vertex,fragmentShader:finish,
    uniforms:{sun:light.sun,flash:light.flash,solarRay:light.solarRay}}
  const metal=new T.ShaderMaterial(params)
  const glass=new T.ShaderMaterial({...params,defines:{GLAZING:1},transparent:true,depthWrite:false,side:T.DoubleSide})
  return {metal,glass}
}

export function addEntrances(scene:T.Object3D,light:Light,atlas:Pick<Atlas,'ground'|'paths'>){
  const {metal,glass}=entranceMaterials(light)
  for(const site of entrances)scene.add(lift(site,atlas,metal,glass))
}
