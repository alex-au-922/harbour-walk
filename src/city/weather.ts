import * as T from 'three'
import type { Atlas } from './atlas.ts'
import { harbourPlane } from './harbourPlane.ts'
import { harbourMirror } from './harbourMirror.ts'
import { hongKongMoon } from './lunar.ts'
import { hongKongSun } from './solar.ts'
import { skyClock } from './skyClock.ts'
import { lightime } from './centralSpire.ts'
import { shadows } from './shade'
import { waterLevel } from './city'
import { random } from '../world'

export type Light = ReturnType<typeof shadows>['uniforms'] & { sun:{value:number}; twilight:{value:T.Vector3}; solarDisc:{value:T.Vector4}; plazaClock:{value:T.Vector4}; time:{value:number}; flash:{value:number}; noiseTex:{value:T.DataTexture} }
function noise(){
  const bytes=new Uint8Array(256*256)
  const rng=random(23)
  for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(rng()*256)
  const t=new T.DataTexture(bytes,256,256,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}
const weatherNoise=`
uniform sampler2D noiseTex;
uniform float sun,time,flash;
uniform vec4 solarDisc;
uniform vec3 twilight;
float wave(vec2 p){return texture2D(noiseTex,p/256.).r;}
`
const atmosphere=weatherNoise+`
uniform vec4 moonDisc,moonLight;
float hash(vec2 p){
  vec3 r=fract(p.xyx*vec3(.1031,.103,.0973));
  r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);
}
vec3 skyColor(vec3 ray) {
  float v=clamp(ray.y,0.,1.);
  float glow=exp(-v*7.2);
  vec3 c=mix(vec3(.020,.043,.107),vec3(.158,.262,.430),exp(-v*2.45));
  c+=vec3(.34,.16,.08)*glow*(.41+.58*max(0.,ray.x));
  vec3 day=mix(vec3(.13,.38,.68),vec3(.82,.9,.958),exp(-v*2.35));
  vec2 q=ray.xz/(v+.145)*vec2(1.6,3.8);
  q.x+=time*.009;
  float cloud=.53*wave(q)+.26*wave(q*2.2)+.136*wave(q*5.51)+.078*wave(q*10.1)+.034*wave(q*21.);
  float haze=smoothstep(.47,.78,cloud)*smoothstep(.02,.21,v);
  c+=mix(vec3(.055,.062,.098),vec3(.32,.23,.233),glow)*haze;
  float f=clamp(dot(ray,solarDisc.xyz),0.,1.);
  float stars=hash(floor(ray.xz/(v+.3)*380.));
  float star=smoothstep(.9975,.99997,stars)*smoothstep(.098,.56,v);
  c+=vec3(.49,.5,.71)*star*(1.-haze)*.55;
  // Use the actual sun bearing for the bright part of the horizon,
  // including the pink afterglow after the upper limb has disappeared.
  float amber=twilight.x;
  float blue=twilight.y;
  float forwardGlow=.22+.54*f*f+.24*pow(f,10.);
  day=mix(day,vec3(.94,.93,.9),haze*.82);
  c=mix(c,day,sun);
  c+=blue*mix(vec3(.010,.032,.089),vec3(.18,.132,.125),exp(-v*5.4));
  vec3 warm=mix(vec3(.163,.217,.432),vec3(1.,.537,.26),exp(-v*4.3));
  warm=mix(warm,vec3(.92,.557,.501),haze*.48);
  c=mix(c,warm,amber*forwardGlow);
  c+=amber*vec3(.31,.148,.038)*pow(f,7.);
  if(twilight.z>0.&&ray.y>0.){
    float r=length((ray-solarDisc.xyz)*solarDisc.w);
    float aa=clamp(.51*fwidth(r),.012,.75);
    float disc=1.-smoothstep(1.-aa,1.+aa,r);
    float light=twilight.z*(1.-.92*haze);
    vec3 gold=mix(vec3(1.,.91,.69),vec3(1.,.49,.155),amber);
    c+=gold*light*(.114*pow(f,18.)+.25*pow(f,530.)+.21*exp(-.062*r*r));
    c=mix(c,mix(vec3(1.,.966,.875),vec3(1.,.87,.501),amber),disc*light);
  }
  if(moonLight.w>0.){
    // Angular separation in lunar radii. Resolve the curved terminator
    // against the actual solar direction, including the local sky rotation.
    vec3 offset=(ray-moonDisc.xyz)*moonDisc.w;
    float r2=dot(offset,offset);
    float aa=clamp(.33*length(fwidth(offset)),.008,.68);
    if(r2<36.&&ray.y>0.){
      vec3 normal=offset-moonDisc.xyz*sqrt(max(0.,1.-r2));
      float incidence=dot(normal,moonLight.xyz);
      float lit=smoothstep(-aa,aa,incidence);
      float rim=1.-smoothstep(1.-aa,1.+aa,sqrt(r2));
      float gain=moonLight.w*(1.-haze*.96);
      float phase=.5-.5*dot(moonDisc.xyz,moonLight.xyz);
      vec3 ivory=mix(vec3(.71,.53,.38),vec3(.75,.75,.72),smoothstep(0.,.38,v));
      vec3 face=mix(c*mix(.86,1.,sun),mix(ivory*(.84+.16*max(0.,incidence)),vec3(.94,.96,.99),sun),lit);
      c=mix(c,face,rim*gain);
      c+=ivory*(.044*exp(-.28*r2)*phase*gain);
    }
  }
  return c+vec3(.10,.06,.033)*flash;
}
`
const skyVertex=`varying vec3 ray;
void main(){ray=position;vec4 pos=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=pos.xyww;}`
const waterVertex=`
  varying vec3 w;
  void main(){
    w=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`
const waterFragment=`
varying vec3 w;
uniform mat4 reflected;
uniform vec4 mirrorShift;
uniform vec2 inverseDepth;
uniform sampler2D mirror,mirrorDepth;
uniform vec4 ship;
uniform vec4 twin;
uniform vec2 ferryWake;
uniform vec4 junk;
`+weatherNoise+`
// Reflect the brightest crowns beyond the exposure of the 8-bit mirror.
// Compare the view and source bearings in world space so a light stays
// below its building when viewed from either bank or from a moving boat.
float streak(vec2 src,vec2 dir,float slope,float dist,float width,float height,float rough){
  vec2 to=src-cameraPosition.xz;
  float along=dot(dir,to);
  float spread=width+.009*abs(along);
  float dx=dot(to,vec2(-dir.y,dir.x))/spread+rough;
  float fall=1.-smoothstep(.34*height,1.59*height,slope*along);
  return exp(-1.8*dx*dx)*fall*smoothstep(0.,100.,along-dist)*(1.-smoothstep(2400.,4000.,along));
}
void main(){
  vec3 ray=normalize(w-cameraPosition);
  float dist=distance(w,cameraPosition);
  vec2 p=w.xz;
  float t=time;
  vec2 dir=normalize(ray.xz+vec2(.000001));
  float A=wave(p*vec2(.23,.52)+vec2(.12,-.35)*t);
  float B=wave(p*vec2(.38,.76)+vec2(-.22,.68)*t);
  float C=wave(p*.093+vec2(.07,.156)*t);
  float D=wave(p*vec2(1.45,2.45)+vec2(.3,-1.14)*t);
  float F=wave(p*vec2(4.35,7.5)+vec2(-1.5,2.6)*t);
  // A shorter, oblique train of ripples breaks up the broad swells.
  // The noise mip chain filters this to a flat average near the horizon.
  float capillary=wave(vec2(.94*p.x+.31*p.y,-1.27*p.x+5.24*p.y)+vec2(.17,-1.45)*t)-.5;
  float wave1=.56*(A-.5)+.34*(B-.5)+.43*(D-.5)+.24*(F-.5)+.34*(C-.5)+.24*capillary;
  float wave2=wave(p*vec2(.93,.18)+vec2(.08,.1)*t)-.5;
  float chop=wave(p*vec2(.035,.087)+.05*t);
  float ridgePhase=p.y*.095+p.x*.13-time*.8+chop*3.;
  float ridge=.5+.5*sin(ridgePhase)*(1.-smoothstep(.7,3.,fwidth(ridgePhase)));

  // Perturb the reflected direction in world space. Moving the camera should
  // reveal new ripples without dragging the skyline along the surface.
  vec3 r=vec3(ray.x,-ray.y,ray.z);
  float ripple=.68+.29*smoothstep(80.,410.,dist);
  r.y+=ripple*(.175*wave1+.040*(ridge-.5));
  r.xz+=vec2(-dir.y,dir.x)*(.021+.026*abs(ray.y))*(.73*wave2+.33*wave1);
  vec4 clip=reflected*vec4(r,0.);
  float invW=1./max(.18,clip.w);
  vec2 bearing=clip.xy*invW;
  // At infinity a rotation is sufficient. For nearby boats and piers restore
  // the parallax of the current eye with the depth of the previous capture.
  float depth=texture2D(mirrorDepth,bearing*.5+.5).r;
  float invZ=mix(inverseDepth.x,inverseDepth.y,depth);
  invZ=min(invZ,invW/max(1.,dist));
  vec2 coord=.5+.5*(bearing+(mirrorShift.xy-bearing*mirrorShift.w)*invZ);
  // Follow the world vertical in the captured camera, including when banking
  // around a corner. A compact roughness kernel avoids repeated light trails.
  vec2 vertical=(reflected[1].xy-bearing*reflected[1].w)*invW*.5;
  vec2 blur=vertical*(.024+.028*ripple);
  vec3 detail=textureLod(mirror,coord,1.14).rgb;
  vec3 soft=textureLod(mirror,coord,2.46).rgb;
  vec3 up=textureLod(mirror,coord+blur*(.66+.64*A),1.73).rgb;
  vec3 down=textureLod(mirror,coord-blur*(.64+.67*B),1.73).rgb;
  vec3 reflection=detail*.22+soft*.42+(up+down)*.18;
  float light=max(max(reflection.r,reflection.g),reflection.b);
  float edge=smoothstep(.005,.063,.5-max(abs(coord.x-.5),abs(coord.y-.5)));
  edge*=smoothstep(-.062,-.002,r.y);
  float fresnel=pow(1.-abs(ray.y),3.);
  vec3 water=mix(vec3(.012,.045,.086),vec3(.061,.243,.31),sun);
  water+=mix(vec3(.018,.051,.094),vec3(.135,.267,.31),sun)*(.3+wave1+.38*ridge);
  vec3 col=mix(water,reflection*vec3(.79,.91,1.08),edge*(.27+.26*fresnel));
  float glimmer=smoothstep(.32,.82,.405+.78*wave1+.21*ridge+.24*wave2+.26*capillary);
  float facet=smoothstep(.56,.94,.47*D+.31*F+.22*(capillary+.5));
  col+=reflection*edge*smoothstep(.23,.56,light)*(.18+.71*glimmer)*(1.-sun*.9);
  float slope=abs(ray.y)/max(.01,length(ray.xz));
  float rough=1.42*wave2+.91*wave1+.56*(ridge-.5);
  vec3 lights=vec3(.39,.71,1.)*streak(vec2(1065.,-912.),dir,slope,dist,34.,422.,rough);
  lights+=vec3(.31,.43,.51)*streak(vec2(829.,-1580.),dir,slope,dist,26.,370.,rough);
  lights+=vec3(.81,.49,.18)*streak(vec2(-404.,-1486.),dir,slope,dist,43.,354.,rough);
  lights+=vec3(.49,.062,.052)*streak(vec2(745.,-939.),dir,slope,dist,27.,78.,rough);
  lights+=vec3(.11,.29,.53)*streak(vec2(955.,1106.),dir,slope,dist,46.,481.,rough);
  // Match the broad glow to the actual reflected light. A hard depth cutoff
  // would flicker at the silhouettes of nearby ferries and piers.
  float unobstructed=.12+.88*smoothstep(.098,.252,dot(soft,vec3(.26,.52,.22)));
  col+=lights*(.078+.62*glimmer*glimmer+.24*facet)*unobstructed*(1.-sun)*(1.-smoothstep(58.,230.,cameraPosition.y));
  col+=vec3(.064,.105,.137)*facet*(.32+.68*glimmer);
  vec3 bounce=normalize(vec3(ray.x,-ray.y+.19*wave1,ray.z));
  float glint=clamp(dot(bounce,solarDisc.xyz),0.,1.);
  float spec=pow(glint,170.)*(.08+.54*glimmer+.34*facet);
  vec3 gold=mix(vec3(1.,.84,.52),vec3(1.,.51,.16),twilight.x);
  col+=gold*spec*twilight.z*unobstructed;
  col+=vec3(.15,.044,.019)*pow(glint,7.)*twilight.x*(.26+glimmer);
  for(int i=0;i<2;i++){
    vec4 hull=i==0?ship:twin;
    vec2 offset=p-hull.xy;
    float along=-dot(offset,hull.zw), across=abs(dot(offset,vec2(-hull.w,hull.z)));
    float foam=exp(-.65*abs(across-3.8-max(0.,along)*.15))*smoothstep(-16.,-1.,along)*(1.-smoothstep(16.,102.,along));
    col+=vec3(.46,.64,.66)*foam*(.54+wave1)*(i==0?ferryWake.x:ferryWake.y);
  }
  vec2 local=p-junk.xy;
  float aft=-dot(local,junk.zw),beam=abs(dot(local,vec2(-junk.w,junk.z)));
  float trail=smoothstep(-13.5,2.,aft)*(1.-smoothstep(9.,61.,aft));
  float bow=abs(beam-2.55-.155*aft-.42*wave1);
  col+=vec3(.36,.49,.52)*trail*(.54+wave1)*exp(-1.68*bow);
  float red=streak(junk.xy,dir,slope,dist,9.4,25.,rough*.58);
  col+=vec3(.35,.058,.026)*red*(.21+.81*glimmer)*(1.-sun*.74);
  col=mix(col,mix(vec3(.165,.24,.36),vec3(.59,.74,.83),sun),1.-exp(-dist*.000143));
  gl_FragColor=vec4(col,1.);
}`

export function weather(scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,atlas?:Atlas) {
  const shadow=shadows(scene,renderer)
  const moonDisc=new T.Vector4(),moonLight=new T.Vector4()
  const solarDisc=new T.Vector4(),twilight=new T.Vector3()
  const light:Light={...shadow.uniforms,sun:{value:0},flash:{value:0},time:{value:0},noiseTex:{value:noise()},
    solarDisc:{value:solarDisc},twilight:{value:twilight},plazaClock:{value:new T.Vector4(-1,-1,-1,-1)}}
  const nightDirection=light.solarRay.value.clone(),localDirection=nightDirection.clone()
  let shadowDirection=nightDirection
  const clock=skyClock()
  let sample=-Infinity,previousNight=-1,exposure=0,moonFill=0,moonGain=0,elevation=0
  const dome=new T.Mesh(new T.SphereGeometry(1000,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:skyVertex,
    uniforms:{...light,moonDisc:{value:moonDisc},moonLight:{value:moonLight}},
    fragmentShader:atmosphere+`varying vec3 ray;void main(){gl_FragColor=vec4(skyColor(normalize(ray)),1.);}`
  }))
  dome.frustumCulled=false;dome.layers.enable(1);dome.layers.enable(3);dome.renderOrder=1000
  scene.add(dome)
  const mirrorWidth=960
  const mirrorHeight=900
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const mirror=harbourMirror(waterLevel)
  // Only dim the Moon in the existing harbour reflection. Street lights,
  // buildings and boat trails retain their own exposure.
  dome.onBeforeRender=(_renderer,_scene,view)=>{
    moonLight.w=exposure*(view===mirror.camera ? .35 : 1)
  }
  const ship={ferry:new T.Vector4(),second:new T.Vector4(),wake:new T.Vector2(),junk:new T.Vector4()}
  const sea=new T.Mesh(harbourPlane(atlas),
      new T.ShaderMaterial({uniforms:{...light,reflected:{value:mirror.projection},
        mirrorDepth:{value:target.depthTexture},inverseDepth:{value:mirror.inverseDepth},
        mirrorShift:{value:mirror.shift},ship:{value:ship.ferry},twin:{value:ship.second},ferryWake:{value:ship.wake},
        junk:{value:ship.junk},mirror:{value:target.texture}},
        vertexShader:waterVertex,fragmentShader:waterFragment}))
  sea.position.y=waterLevel;sea.renderOrder=120
  scene.add(sea)
  const fill=new T.HemisphereLight(0xd4e0ff,0xc7a897,1.03)
  const sun=new T.DirectionalLight(0xffcd98,1.35)
  sun.position.set(7,9,-4)
  const edge=new T.DirectionalLight(0x80baff,1.4)
  edge.position.set(-5,4,-5)
  const halo=new T.PointLight(0xffbc72,14,18)
  scene.add(fill,sun,edge,halo)
  for(const l of [fill,sun,edge]){l.layers.enable(1);l.layers.enable(3)}
  const fog=new T.FogExp2(0x28405b,.00046)
  scene.fog=fog
  const nightFog=new T.Color(0x28405b),dayFog=new T.Color(0x99bad1)
  const amberFog=new T.Color(0xbb8884),blueFog=new T.Color(0x475676)
  const sunset=new T.Color(0xffad73),noon=new T.Color(0xfff3df),street=new T.Color(0xffcd98)
  const {smoothstep,lerp}=T.MathUtils
  function setTime(now:number,display:Parameters<typeof clock>[1],video?:string){
    const {ms,night}=clock(now,display,video)
    lightime(ms,light.plazaClock.value)
    // During a fade, hold the real sky in place. Both discs are below
    // Hong Kong's horizon for the entire 00:00–00:30 New Year programme.
    const second=Math.floor((night===1?ms:now)/1000)
    if(second===sample&&night===previousNight)return ms
    previousNight=night
    if(second!==sample){
      sample=second
      const real=hongKongSun(second*1000)
      const d=real.direction
      elevation=real.geometricAltitude*180/Math.PI
      solarDisc.set(d.x,d.y,d.z,1/Math.sin(real.radius))
      // Turn the soft night light towards the horizon through civil
      // twilight. By sunrise the key follows the actual visible Sun.
      localDirection.set(d.x,Math.max(0,d.y),d.z)
        .lerp(nightDirection,1-smoothstep(elevation,-6,-1)).normalize()
      const {direction,sunlight:source,radius,fraction}=hongKongMoon(second*1000)
      moonDisc.set(direction.x,direction.y,direction.z,1/Math.sin(radius))
      moonLight.set(source.x,source.y,source.z,0)
      const above=Math.max(0,direction.y+Math.sin(radius))
      moonGain=Math.min(1,Math.sqrt(6*above))*Math.min(1,75*fraction)
      moonFill=Math.sqrt(above)*fraction**3
    }
    const live=1-night
    const s=light.sun.value=live*smoothstep(elevation,-6,6)
    const amber=live*smoothstep(elevation,-10,-1)*(1-smoothstep(elevation,0,11))
    const blue=live*smoothstep(elevation,-15,-6)*(1-smoothstep(elevation,-6,1))
    const direct=live*smoothstep(solarDisc.y+1/solarDisc.w,0,.012)
    twilight.set(amber,blue,direct)
    exposure=moonGain*live*(1-.52*s)
    const ray=light.solarRay.value.copy(localDirection).lerp(nightDirection,night).normalize()
    // A preview can move the key by over 100 degrees in two seconds.
    // Keep the projection change hidden for a frame even at 12 fps.
    shadowDirection=night<.5?localDirection:nightDirection
    light.shadowStrength.value=localDirection.distanceToSquared(nightDirection)<.00001
      ?1:smoothstep(Math.abs(2*night-1),.12,1)
    const cold=moonFill*live
    fill.intensity=lerp(.89+.065*cold,1.96,s)+blue*.16
    sun.position.copy(ray)
    sun.color.copy(street).lerp(noon,s).lerp(sunset,amber)
    sun.intensity=1.18*(1-s)+direct*(.38+1.88*s)
    edge.intensity=lerp(.87+.22*cold,.66,s)
    halo.intensity=14*(1-s)
    fog.color.copy(nightFog).lerp(dayFog,s).lerp(blueFog,blue).lerp(amberFog,.48*amber)
    return ms
  }
  function update(ms:number,reduced:boolean,force=false) {
    light.time.value=((ms%3600000)/1000)*(reduced?.08:1)
    const s=light.sun.value
    halo.position.copy(camera.position);halo.position.y+=1.8
    shadow.update(camera.position,force,shadowDirection)
    if(!mirror.update(camera,performance.now(),s,light.flash.value,force))return
    const w=Math.min(mirrorWidth,Math.max(1,Math.round(mirrorHeight*camera.aspect)))
    const h=Math.min(mirrorHeight,Math.max(1,Math.round(w/camera.aspect)))
    if(target.width!==w||target.height!==h)target.setSize(w,h)
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror.camera)
    renderer.setRenderTarget(null)
  }
  return { light,ship,setTime,update }
}
