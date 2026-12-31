import * as T from 'three'

// Each entry is [shell ID, X, Y, Z] from a top vertex of blocks.bin.
// Keep the actual survey points, including each building's offset crown.
export const roofSites=[
  // Island, from Causeway Bay through Wan Chai to Sheung Wan.
  [807,-1522.8,246.4,-1689.3],[1450,-1319.1,192.8,-1341.3],
  [1817,-1100.5,163.9,-1472.3],[2183,-916.2,219.3,-1577.4],
  [2372,-774.7,199.3,-1444],[2703,-577,183,-1483],
  [3335,-416.7,354.5,-1501.7],[4134,-242,185.7,-1532.5],
  [4307,-176.3,144,-1673.8],[5239,156.9,209.5,-1642.3],
  [5694,337.5,171.5,-1782.5],[5753,544,234.7,-1765.8],
  [6263,839.5,374.7,-1588.6],[6395,965.1,290.1,-1548.7],
  [6551,1055.6,420.7,-913.3],[7082,1356.6,186.8,-1333.3],
  [7276,1534,353.3,-989.2],[7760,1721.8,232.1,-872.6],
  // East Tsim Sha Tsui to the West Kowloon skyline.
  [2629,-605.5,265.1,167.8],[3154,-453.4,261.9,420.6],
  [4148,-232.8,143.2,400.4],[4768,-4.4,166,275.3],
  [4883,134.4,126.8,417.5],[5665,341.9,98.2,1333.6],
  [5844,517.7,148.1,1307.7],[6036,662.1,231.6,1070],
  [6285,834.5,251.2,1463.7],[6383,972.8,498.4,1051.8],
  [6519,1082.6,102.9,817.1],
] as const

// Colours are display-referred, as in the city and reflection shaders.
const acts=[
  // Indigo lights begin on alternate banks. A jade fan follows them.
  [[.12,.33,1.],[.23,.93,1.],[.66,.33,.27,.14]],
  [[.08,1.,.43],[.12,.55,1.],[1.,.61,.48,.32]],
  // Sweeping amber and rose, then the crossing violet laser lattice.
  [[1.,.41,.13],[1.,.13,.52],[.74,.72,.92,.47]],
  [[.92,.14,1.],[.13,.76,1.],[.69,1.,.63,.84]],
  // Converge into twin golden crowns.
  [[1.,.67,.17],[.59,.91,1.],[1.,.92,1.,1.]],
] as const

function controls(){
  return {
    symClock:{value:new T.Vector4()},
    symFirst:{value:new T.Vector3()},
    symSecond:{value:new T.Vector3()},
    symMix:{value:new T.Vector4()},
  }
}
const state=new WeakMap<object,ReturnType<typeof controls>>()
export function symphonyUniforms(light:object){
  let u=state.get(light)
  if(!u){u=controls();state.set(light,u)}
  return u
}

const shared=`
uniform vec4 symClock,symMix;
uniform vec3 symFirst,symSecond;
float symWave(vec3 p){
  return p.x*.0042+sign(p.z)*1.28-symClock.y*.74;
}
vec3 symInk(float phase){
  return mix(symFirst,symSecond,.5+.46*sin(phase));
}
`

// The existing city shader supplies a window mask, height above the
// foundation and distance below the parapet in metres. The striping
// stays registered to the surveyed walls in the water pass as well.
export const symphonyFacade=shared+`
vec3 symphonyLight(vec3 base,vec3 p,float h,float top,float pane,float roof){
  if(symClock.x<=0.||h<69.||p.y<35.)return base;
  float bank=p.z<0.?1.-smoothstep(1680.,1920.,-p.z):1.-smoothstep(1020.,1480.,p.z);
  float region=bank*(1.-smoothstep(1610.,2010.,abs(p.x)));
  float strength=symClock.x*region*smoothstep(69.,128.,h)*smoothstep(35.,70.,p.y);
  if(strength<.001)return base;
  float phase=symWave(p);
  float sweep=.5+.5*sin(phase);
  float level=clamp(1.-top/max(1.,h),0.,1.);
  float crown=1.-smoothstep(2.4,10.,top);
  float chase=floor(p.y/4.)*.37+phase*1.7;
  float ribbon=pow(.5+.5*cos(chase),5.);
  float stepper=.55+.36*sin(phase*1.3+floor((p.x+p.z*.44)*.092)*.68);
  float columns=(1.-smoothstep(stepper,stepper+.063,level))*symMix.z;
  float brightness=.14+.86*sweep*sweep;
  float walls=(.21+.79*pane)*(.18+.43*columns+.44*ribbon)*(.35+.65*brightness);
  float lip=crown*(.46+.39*brightness+.19*symMix.w);
  vec3 hue=symInk(phase+.81*level);
  vec3 effect=hue*(walls+lip)+symSecond*.23*ribbon*pane*symMix.z;
  return base*(1.-.12*strength)+effect*strength*(1.-.63*roof);
}
`

const rays=7
const vertex=shared+`
varying vec2 strip;
varying vec3 tint;
varying float laser,head;
void main(){
  vec3 base=instanceMatrix[3].xyz;
  float k=float(gl_InstanceID%${rays});
  laser=step(4.5,k);
  head=1.-step(.5,abs(k-2.));
  float blade=mix((k-2.)*.5,2.*k-11.,laser);
  float t=symClock.y,phase=symWave(base),bank=-sign(base.z);
  float parade=.5+.5*cos(phase);
  float opposite=.5+.5*sin(.48*t+bank*1.57);
  float fan=.24+.48*symMix.x+.19*cos(.71*t+base.x*.0031);
  float pan=.32*sin(.69*t+bank*.77)+.24*sin(phase);
  float sweep=blade*fan+pan;
  float crossing=blade*(.46+.31*cos(.88*t))+.62*sin(.55*t+phase*.33);
  float dx=mix(sweep,crossing,laser);
  float lift=mix(.98+.12*sin(phase+blade),.26+.17*parade,laser);
  float reach=mix(.17+.17*opposite,.86+.13*cos(phase),laser);
  vec3 axis=normalize(vec3(dx,lift,bank*reach));
  vec3 eye=cameraPosition-base;
  float dist=length(eye);
  vec3 side=cross(eye,axis);
  side/=max(.001,length(side));
  float span=mix(480.+126.*cos(phase*.83),990.+137.*sin(phase*.63),laser);
  // Keep the scattering core wider than a subpixel at a distant roof.
  // Its world axis never changes between the mirror and player cameras.
  float width=mix(7.+uv.y*(38.+21.*symMix.x),max(6.,dist*.011)+uv.y*5.,laser);
  vec3 world=base+vec3(0.,.42,0.)+axis*(uv.y*span)+side*((uv.x-.5)*width);
  strip=uv;
  float envelope=.32+.68*pow(.5+.5*cos(phase+.52*blade),2.);
  float bankLevel=mix(.64+.36*opposite,1.,symMix.w);
  float power=mix(.49*symMix.x,.76*symMix.y,laser);
  float fade=smoothstep(92.,320.,dist)*(1.-smoothstep(3000.,4580.,dist));
  vec3 hue=mix(symInk(phase+.91*blade),mix(symFirst,symSecond,smoothstep(-.35,.35,blade)),laser);
  tint=hue*power*symClock.x*fade*bankLevel*envelope;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`

const fragment=`
varying vec2 strip;
varying vec3 tint;
varying float laser,head;
void main(){
  float x=abs(2.*strip.x-1.),u=strip.y;
  float broad=(1.-smoothstep(.03,1.,x))*(.46+.54*exp(-9.*x*x));
  float core=exp(-x*x*14.)+.12*(1.-smoothstep(.1,1.,x));
  float profile=mix(broad,core,laser);
  float path=1.-smoothstep(.12,1.,u);
  float glow=head*exp2(-u*146.)*1.58;
  gl_FragColor=vec4(tint*(profile*path+glow*broad),1.);
}
`

type Display={start:number;length:number}|null
export function symphony(scene:T.Object3D,light:object){
  const uniforms=symphonyUniforms(light)
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  })
  material.forceSinglePass=true
  const beams=new T.InstancedMesh(new T.PlaneGeometry(),material,roofSites.length*rays)
  const m=new T.Matrix4()
  roofSites.forEach(([,x,y,z],index)=>{
    m.makeTranslation(x,y,z)
    for(let j=0;j<rays;j++)beams.setMatrixAt(index*rays+j,m)
  })
  beams.name='Victoria Harbour • rooftop lights'
  beams.frustumCulled=false
  beams.layers.enable(1)
  beams.layers.enable(3)
  beams.visible=false
  beams.renderOrder=2
  scene.add(beams)

  function update(now:number,display:Display,reduced:boolean){
    const clock=uniforms.symClock.value
    if(!display||now<display.start||now>=display.start+display.length||display.length<=0){
      beams.visible=false
      clock.set(0,0,0,0)
      return false
    }
    const elapsed=now-display.start
    const cycles=Math.max(1,Math.round(display.length/180000))
    const step=(elapsed/display.length*cycles%1)*acts.length
    const index=Math.floor(step),part=step-index
    const last=elapsed>=display.length*(1-1/cycles/acts.length)
    const blend=last?0:T.MathUtils.smoothstep(part,.68,1)
    const a=acts[index],b=acts[(index+1)%acts.length]
    const warm=T.MathUtils.smoothstep(Math.min(elapsed,display.length-elapsed),0,2400)
    clock.set(warm*(reduced?.56:1),reduced?0:elapsed*.001,index,part)
    const front=uniforms.symFirst.value,back=uniforms.symSecond.value,weights=uniforms.symMix.value
    for(let k=0;k<3;k++){
      front.setComponent(k,T.MathUtils.lerp(a[0][k],b[0][k],blend))
      back.setComponent(k,T.MathUtils.lerp(a[1][k],b[1][k],blend))
    }
    for(let k=0;k<4;k++)weights.setComponent(k,T.MathUtils.lerp(a[2][k],b[2][k],blend))
    beams.visible=true
    return true
  }
  return Object.assign(update,{dispose(){
    uniforms.symClock.value.set(0,0,0,0)
    beams.removeFromParent()
    beams.dispose()
    beams.geometry.dispose()
    material.dispose()
  }})
}
