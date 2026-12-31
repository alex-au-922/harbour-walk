import {graphics} from './quality'
import * as T from 'three'
import { pondLamps } from './birdlake'
import { parkLane } from './trees'
import { bay } from './coverage'
import type { Atlas } from './atlas'

import {displaySpace} from './colours'
const flat=`
void main(){
  gl_Position=vec4(position.xy,0.,1.);
}`
const common=`
uniform sampler2D gDepth;
uniform vec2 pixel,proj;
uniform float zNear,zRatio;
uniform vec2 size;
vec3 pointAt(vec2 tex){
  float f=texture2D(gDepth,tex).r;
  float z=zNear/((1.-f)+zRatio*f);
  return vec3((tex*2.-1.)*proj*z,-z);
}
vec3 normalAt(vec2 uv,vec3 p) {
  vec3 r=pointAt(uv+vec2(pixel.x,0.))-p;
  vec3 l=p-pointAt(uv-vec2(pixel.x,0.));
  vec3 t=pointAt(uv+vec2(0.,pixel.y))-p;
  vec3 b=p-pointAt(uv-vec2(0.,pixel.y));
  vec3 n=cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b);
  return n*inversesqrt(max(1.e-20,dot(n,n)));
}`

// Half-resolution horizon sampling, with two scales. The short scale keeps
// feet, railings and columns grounded. The longer one shades sheltered spans.
const contact=common+`
void main(){
  vec2 uv=(floor(gl_FragCoord.xy/size/pixel)+.5)*pixel;
  vec3 p=pointAt(uv);
  float z=-p.z;
  if(z>196.){gl_FragColor=vec4(0.);return;}
  vec3 n=normalAt(uv,p);
  float angle=6.28319*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 axis=vec2(sin(angle),cos(angle));
  float occ=0.,sum=0.;
  float reach=clamp(.5+z*.036,.56,2.95);
  vec2 range=.5*reach/(z*proj);
  range*=min(1.,.146/max(range.y,range.x));
  for(int j=0;j<16;j++){
    float k=(float(j)+1.)*.0625;
    vec2 delta=axis*(pixel*1.56+range*k*k);
    vec3 diff=pointAt(uv+delta)-p;
    float d2=dot(diff,diff)+.000001;
    float w=1.-smoothstep(.03,1.47,d2/(reach*reach));
    float a=dot(n,diff)*inversesqrt(d2);
    occ+=max(a-.082,0.)*w;
    sum+=w;
    axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
  }
  float ao=occ/(sum*.59+6.56);
  gl_FragColor=vec4(0.,0.,0.,min(.66,1.39*ao)*(1.-smoothstep(78.,196.,z)));
}`

// Project one inexpensive light volume per fixture. The distance test is in
// metres, so backing away or walking under a lamp does not move the light.
const lampVertex=`
attribute vec4 bulb;
attribute vec3 watt;
flat varying vec3 lightAt;
flat varying vec3 lumens;
flat varying float radius;
void main(){
  radius=bulb.w;
  lumens=watt;
  lightAt=(viewMatrix*vec4(bulb.xyz,1.)).xyz;
  gl_Position=projectionMatrix*vec4(lightAt+position.xyz*radius,1.);
  if(lightAt.z< -156.||lightAt.z>radius)gl_Position=vec4(2.,2.,2.,1.);
}`
const lampFragment=common+`
flat varying vec3 lightAt;
flat varying vec3 lumens;
flat varying float radius;
uniform mat4 rot;
void main(){
  vec2 uv=(floor(gl_FragCoord.xy/size/pixel)+.5)*pixel;
  vec3 p=pointAt(uv);
  vec3 q=lightAt-p;
  float d2=dot(q,q),t=d2/(radius*radius);
  if(t>=1.)discard;
  vec3 dir=q*inversesqrt(max(d2,.0001));
  vec3 n=normalAt(uv,p);
  float facing=max(0.,dot(n,dir));
  float cone=smoothstep(-.28,.52,(rot*vec4(dir,0.)).y);
  float falloff=pow(1.-t,2.)/(1.+t*7.);
  float spec=pow(max(0.,dot(n,normalize(dir-normalize(p)))),24.);
  vec3 light=lumens*falloff*(.17+.83*cone)*(.138+facing*.94+.71*spec);
  gl_FragColor=vec4(light,0.);
}`

const lens=common+`
uniform sampler2D image,effects;
uniform float edgeAA,focus;
uniform float day;
uniform vec2 small;
vec3 pixelAt(vec2 uv,float size){
  vec3 p=textureLod(image,uv,size).rgb;
  return p*max(0.,dot(p,vec3(.342,.51,.148))-.27);
}
void main(){
  vec2 uv=gl_FragCoord.xy*pixel;
  vec3 raw=textureLod(image,uv,0.).rgb;
  // A small direction-aware reconstruction pass replaces the offscreen
  // multisample renderbuffers on memory-constrained devices.
  if(edgeAA>.5){
    vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
    vec3 a=textureLod(image,uv-dx,0.).rgb;
    vec3 b=textureLod(image,uv+dx,0.).rgb;
    vec3 c=textureLod(image,uv-dy,0.).rgb;
    vec3 d=textureLod(image,uv+dy,0.).rgb;
    vec3 y=vec3(.24,.64,.12);
    vec2 g=vec2(dot(a-b,y),dot(c-d,y));
    float edge=max(abs(g.x),abs(g.y));
    if(edge>.084){
      vec2 tangent=vec2(-g.y,g.x)/(edge+.001)*.72*pixel;
      vec3 along=(textureLod(image,uv+tangent,0.).rgb+textureLod(image,uv-tangent,0.).rgb)*.5;
      raw=mix(raw,along,smoothstep(.07,.306,edge)*.57);
    }
    // Restore local fabric and face contrast on the already sampled
    // neighbours. Taper off at bright lights, never extend their range.
    vec3 lo=min(min(a,b),min(c,d)),hi=max(max(a,b),max(c,d));
    float contrast=dot(hi-lo,y);
    float local=.275*smoothstep(.012,.08,contrast)*(1.-smoothstep(.14,.43,contrast));
    raw=clamp(raw+(raw-.25*(a+b+c+d))*local,min(lo,raw),max(hi,raw));
  }
  // Restrict soft focus to scenery behind both subjects. Reuse the
  // existing colour pyramid so this adds no extra render targets.
  if(focus>0.){
    float depth=-pointAt(uv).z;
    float amount=smoothstep(focus+.92,focus+5.8,depth);
    if(amount>0.){
      float radius=mix(.00085,.00635,amount);
      float level=clamp(log2(radius/pixel.y),.6,3.4);
      vec2 spread=radius*vec2(pixel.x/pixel.y,1.);
      vec3 back=textureLod(image,uv,level).rgb*2.;
      back+=textureLod(image,uv+spread*vec2(.71,.48),level).rgb;
      back+=textureLod(image,uv-spread*vec2(.71,.48),level).rgb;
      back+=textureLod(image,uv+spread*vec2(.48,-.71),level).rgb;
      back+=textureLod(image,uv-spread*vec2(.48,-.71),level).rgb;
      raw=mix(raw,back/6.,amount*.98);
    }
  }
  vec4 glow=texture2D(effects,uv);
  vec2 d=small*.89;
  vec4 mix1=texture2D(effects,uv+d)+texture2D(effects,uv-d)+
    texture2D(effects,uv+vec2(d.x,-d.y))+texture2D(effects,uv-vec2(d.x,-d.y));
  glow=glow*.34+mix1*.165;
  vec3 c=raw*(1.-glow.a*(1.-.55*smoothstep(.35,.89,raw.g)));
  vec3 light=glow.rgb*(.116+raw*1.46);
  c+=light*(1.-day)*max(vec3(.0),1.-raw*.861);
  vec3 air=pixelAt(uv,1.6)*.18+pixelAt(uv,2.7)*.26+pixelAt(uv,4.2)*.29+pixelAt(uv,5.1)*.17;
  // Avoid a plastic blur on foreground lettering and retain colour in the highlights.
  c+=air*(1.-c)*mix(focus>0.?.46:.81,.103,day);
  float luma=dot(c,vec3(.224,.675,.101));
  c=mix(vec3(luma),c,1.069);
  c=(c-.3)*1.076+.302;
  c-=.03*exp(-luma*11.);
  c+=vec3(.015,.025,.042)*exp(-luma*7.91);
  vec2 a=(uv-.5)*1.33;
  c*=1.-dot(a,a)*.142;
  gl_FragColor=vec4(c,1.);
}`


type Lamp = [number,number,number,number,number,number,number]
function fixtures(atlas:Atlas) {
  const data:Lamp[]=[]
  function add(x:number,y:number,z:number,r:number,f:number,g=.811,b=.567){
    data.push([x,y,z,r,f,f*g,f*b])
  }
  // Tsim Sha Tsui. Warm glass light boxes, cool shelter tubes, sodium streetlights.
  for(let i=0;i<9;i++){
    const x=39+i*3.36
    add(x,5.84,7.94+.018*(x-54)**2,5.5,.705,.88,.68)
  }
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const w=i*2.27
    add(58.67+3.58*j-.439*w,8.36,16.24+1.83*j+.898*w,9.48,.467,.872,.72)
  }
  for(const [x,z,a] of [[32.29,29.91,-.61],[44.44,43.65,2.262],[51.93,25.84,2.87],[76.92,32.2,1.14],[24.42,67.33,0],[27.21,8.42,-.09]])
    add(x+Math.cos(a)*1.67,atlas.ground(x,z)+7.54,z-Math.sin(a)*1.67,16.25,.879,.79,.614)
  for(const [x,z] of [[66,4.35],[68,9.21],[75.62,15.32],[81.54,20.28],[85.7,24.13],[53.7,2.77],[49.16,2.29]])
    add(x,7.06,z,8.33,.693,.743,.418)
  // Pool and promenade.
  for(let i=-3;i<=3;i++)for(const sign of [-1,1]){
    const a=i*5.22,b=sign*5.78
    add(-9.95+.758*a-.652*b,5.2,-9.29+.652*a+.758*b,4.55,.816,.64,.282)
  }
  for(let i=0;i<10;i++)add(-8.21-i*11.01,10.83,-65.85+.879*i,6.91,.45,.682,.37)
  if(!bay){
    for(const [x,z] of parkLane(atlas)){
      const y=atlas.ground(x,z)
      add(x-.69,y+.63,z,5.1,.49,.83,.51)
      add(x+.62,y+2.92,z,6.1,.28,.97,.54)
      add(x+7.41,y+3.17,z,6.5,.461,.84,.58)
    }
    for(const [x,z] of pondLamps)add(x,atlas.ground(x,z)+3.47,z,12.53,.767,.847,.563)
    // Nathan Road
    for(let i=0;i<22;i++){
      const z=217.4+i*26.41
      for(const side of [0,1]){
        const x=side?-257.22+.063*(z-383)-1.67:-276.86+.068*(z-383)+1.67
        add(x,atlas.ground(x,z)+9.33,z,19,.836,.858,.751)
      }
    }
    for(let i=0;i<12;i++){
      const z=365.94+i*4.82
      add(-252.687+.059*(z-380),8.48,z,6.8,.82,.79,.545)
    }
  }
  for(let i=0;i<9;i++)add(924.2-i*5.27,9.27,-755.6-i*2.1,9.33,.943,.851,.64)
  return data
}

export function optics(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,atlas:Atlas,beams:number[][],vehicles:T.Group){
  const params=new URLSearchParams(location.search)
  const simple=()=>renderer.render(scene,camera)
  if(params.get('lens')==='off'||renderer.capabilities.maxSamples<2)return simple
  const phone=matchMedia('(pointer: coarse)').matches||innerWidth<720
  const buffer=new T.WebGLRenderTarget(2,2,{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
    depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType),
    samples:Math.min(graphics.msaa,renderer.capabilities.maxSamples),stencilBuffer:false
  })
  const effects=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const screen=new T.Scene(),auxiliary=new T.Scene()
  const lights=new T.Scene()
  const uniforms={
    gDepth:{value:buffer.depthTexture},proj:{value:new T.Vector2()},
    zNear:{value:camera.near},zRatio:{value:camera.near/camera.far},
    pixel:{value:new T.Vector2()},image:{value:buffer.texture},effects:{value:effects.texture},
    size:{value:new T.Vector2()},small:{value:new T.Vector2()},day:{value:0},
    rot:{value:camera.matrixWorld},focus:{value:0},edgeAA:{value:graphics.msaa?0:1}
  }
  for(const [s,source] of [[screen,lens],[auxiliary,contact]] as const){
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms,vertexShader:flat,fragmentShader:source,depthWrite:false,depthTest:false,
    }))
    quad.frustumCulled=false;s.add(quad)
  }
  const spheres=new T.InstancedBufferGeometry()
  const sphere=new T.SphereGeometry(1,12,9)
  spheres.setIndex(sphere.getIndex())
  spheres.setAttribute('position',sphere.attributes.position)
  const bulbs=fixtures(atlas)
  const limit=phone?48:88
  const bulb=new T.InstancedBufferAttribute(new Float32Array((bulbs.length+limit)*4),4).setUsage(T.DynamicDrawUsage)
  const watt=new T.InstancedBufferAttribute(new Float32Array((bulbs.length+limit)*3),3).setUsage(T.DynamicDrawUsage)
  function put(i:number,b:number[]){
    bulb.setXYZW(i,b[0],b[1],b[2],b[3]);watt.setXYZ(i,b[4],b[5],b[6])
  }
  const lampView=new T.Frustum(),clip=new T.Matrix4(),lightRange=new T.Sphere()
  function localLights(){
    lampView.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const v=camera.matrixWorldInverse.elements
    let n=0
    for(const b of bulbs){
      if(v[2]*b[0]+v[6]*b[1]+v[10]*b[2]+v[14]<-156)continue
      lightRange.center.set(b[0],b[1],b[2]);lightRange.radius=b[3]
      if(lampView.intersectsSphere(lightRange))put(n++,b)
    }
    const available=Math.min(limit,beams.length)
    for(let i=0;i<available;i++)put(n++,beams[i])
    spheres.instanceCount=n
    if(n){
      bulb.clearUpdateRanges();bulb.addUpdateRange(0,4*n);bulb.needsUpdate=true
      watt.clearUpdateRanges();watt.addUpdateRange(0,3*n);watt.needsUpdate=true
    }
    return n>0
  }
  spheres.setAttribute('bulb',bulb);spheres.setAttribute('watt',watt)
  spheres.instanceCount=bulbs.length
  const volumes=new T.Mesh(spheres,new T.ShaderMaterial({
    uniforms,vertexShader:lampVertex,fragmentShader:lampFragment,
    depthWrite:false,depthTest:false,transparent:true,side:T.BackSide,
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor
  }))
  volumes.frustumCulled=false;lights.add(volumes)
  displaySpace(scene)
  const size=new T.Vector2()
  let first=true
  return (day:number,focus=0)=>{
    uniforms.focus.value=focus
    renderer.getDrawingBufferSize(size)
    if(size.x<2||size.y<2)return
    const scale=phone?.376:.5
    const w=Math.max(1,Math.floor(size.x*scale)),h=Math.max(1,Math.floor(size.y*scale))
    buffer.setSize(size.x,size.y);effects.setSize(w,h)
    uniforms.pixel.value.set(1/size.x,1/size.y)
    uniforms.proj.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    uniforms.size.value.set(w,h);uniforms.small.value.set(1/w,1/h)
    uniforms.day.value=day
    renderer.setRenderTarget(buffer)
    if(first){
      first=false
      // Compile the normal and reflected variants without drawing hidden
      // geometry or uploading every material’s textures.
      const reflected=camera.clone()
      reflected.layers.set(3)
      for(const lens of [camera,reflected]){
        void renderer.compileAsync(scene,lens)
        void renderer.compileAsync(vehicles,lens,scene)
      }
    }
    renderer.render(scene,camera)
    renderer.setRenderTarget(effects)
    renderer.render(auxiliary,camera)
    if(day<1&&localLights()){
      renderer.autoClear=false
      renderer.render(lights,camera)
      renderer.autoClear=true
    }
    renderer.setRenderTarget(null)
    renderer.render(screen,camera)
  }
}
