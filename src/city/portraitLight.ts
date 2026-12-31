import * as T from 'three'

// The promenade's much wider static shadow map cannot resolve a face.
// Fit a second depth pass tightly to the people being photographed. Use
// stand-ins sharing the animated skeleton, so the city, glass and water
// never enter this pass. No shadow resources are needed during a walk.
const walkingKey=new T.Vector3(-.68,.46,.59).normalize()
export function portraitUniforms(){
  return {
    portraitKey:{value:walkingKey.clone()},
    portraitSun:{value:.92},
    portraitSoft:{value:new T.Vector2()},
    portraitShift:{value:new T.Matrix4()},
    portraitDepth:{value:null as T.DepthTexture|null},
  }
}
export type PortraitUniforms=ReturnType<typeof portraitUniforms>
const size=1024
export class PortraitLight {
  readonly uniforms=portraitUniforms()
  private stage=new T.Scene()
  private camera=new T.OrthographicCamera(-1,1,1,-1,.1,8.1)
  private depth=new T.MeshDepthMaterial({colorWrite:false,side:T.DoubleSide})
  private subjects:T.SkinnedMesh[]=[]
  private proxies=new Map<T.SkinnedMesh,T.SkinnedMesh>()
  private heads=Array.from({length:8},()=>new T.Vector3())
  private centre=new T.Vector3()
  private light=new T.Vector3()
  private sceneKey=new T.Vector3()
  private viewToShadow=new T.Matrix4()
  private side=0
  private texture?:T.WebGLRenderTarget

  add(root:T.Object3D){
    if(!root.visible||this.subjects.length===this.heads.length)return
    const body=root.getObjectByName('Outfit')
    if(!(body instanceof T.SkinnedMesh)||!body.geometry.hasAttribute('faceData'))return
    this.subjects.push(body)
  }
  render(renderer:T.WebGLRenderer,view:T.Camera,sun?:T.Vector3,day=1){
    this.uniforms.portraitSun.value=day
    if(!this.subjects.length){
      if(this.texture)this.release()
      return
    }
    if(!this.texture){
      const depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
      depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
      depthTexture.compareFunction=T.LessEqualCompare
      depthTexture.name='Portrait light'
      this.texture=new T.WebGLRenderTarget(size,size,{
        depthTexture,format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
        depthBuffer:true,stencilBuffer:false,generateMipmaps:false,
      })
      this.uniforms.portraitDepth.value=depthTexture
    }
    for(const [body,proxy] of this.proxies){
      if(!this.subjects.includes(body)){
        proxy.removeFromParent()
        this.proxies.delete(body)
      }
    }
    view.updateMatrixWorld()
    this.centre.set(0,0,0)
    for(let i=0;i<this.subjects.length;i++){
      const body=this.subjects[i]
      body.updateWorldMatrix(true,true)
      let proxy=this.proxies.get(body)
      if(!proxy){
        proxy=new T.SkinnedMesh(body.geometry,this.depth)
        proxy.bind(body.skeleton,body.bindMatrix)
        proxy.matrixAutoUpdate=proxy.frustumCulled=false
        this.stage.add(proxy)
        this.proxies.set(body,proxy)
      }
      proxy.matrix.copy(body.matrixWorld)
      proxy.matrixWorldNeedsUpdate=true
      const at=this.heads[i].set(0,.102,-.063).applyMatrix4(body.skeleton.bones[2].matrixWorld)
      this.centre.add(at)
    }
    this.centre.multiplyScalar(1/this.subjects.length)
    const key=this.uniforms.portraitKey.value
    if(sun){
      // Pick the brighter side on entry and keep it stable while framing.
      const solar=this.sceneKey.copy(sun).transformDirection(view.matrixWorldInverse)
      if(!this.side)this.side=solar.x>.14?1:-1
      key.set(this.side*(.71+.31*day*Math.abs(solar.x)),.39+.23*day*Math.max(0,solar.y),.62+.12*day*solar.z).normalize()
    }else key.set(-.718,.54,.53).normalize()
    this.light.copy(key).transformDirection(view.matrixWorld)
    const lens=this.camera
    lens.position.copy(this.centre).addScaledVector(this.light,4.1)
    lens.lookAt(this.centre)
    lens.updateMatrixWorld()
    // A group need not be centred on its first member. Fit every head
    // within this one depth map, keeping the ordinary two-shot resolution.
    let w=.35,h=.43
    for(let i=0;i<this.subjects.length;i++){
      const at=this.heads[i].applyMatrix4(lens.matrixWorldInverse)
      w=Math.max(w,.35+Math.abs(at.x))
      h=Math.max(h,.43+Math.abs(at.y))
    }
    lens.left=-w;lens.right=w
    lens.top=h;lens.bottom=-h-.15
    lens.updateProjectionMatrix()
    this.uniforms.portraitSoft.value.set(2*w/size,(2*h+.15)/size)
    this.viewToShadow.multiplyMatrices(lens.matrixWorldInverse,view.matrixWorld)
    this.uniforms.portraitShift.value.multiplyMatrices(lens.projectionMatrix,this.viewToShadow)
    const prior=renderer.getRenderTarget()
    renderer.setRenderTarget(this.texture)
    renderer.render(this.stage,lens)
    renderer.setRenderTarget(prior)
    this.subjects.length=0
  }
  release(){
    this.stage.clear()
    this.subjects.length=0
    this.proxies.clear()
    this.texture?.dispose()
    this.texture=undefined
    this.uniforms.portraitDepth.value=null
    this.uniforms.portraitKey.value.copy(walkingKey)
    this.uniforms.portraitSoft.value.set(0,0)
    this.depth.dispose()
    this.side=0
  }
}


export const portraitLightPars=`
uniform vec3 portraitKey;
uniform mat4 portraitShift;
uniform highp sampler2DShadow portraitDepth;
uniform vec2 portraitSoft;
uniform float portraitSun;

float subjectVisibility(vec3 viewSpace,vec3 surface,float cosine){
  if(portraitSoft.x<=0.||cosine<-.43)return 1.;
  vec3 p=(portraitShift*vec4(viewSpace,1.)).xyz*.5+.5;
  vec2 edge=abs(p.xy-.5);
  float inside=1.-smoothstep(.36,.498,max(edge.x,edge.y));
  if(inside<=0.)return 1.;
  float texel=max(portraitSoft.x,portraitSoft.y);
  // A tightly focused light still subtends a small disk. Use a symmetric
  // 13-tap filter with receiver-plane correction at grazing incidence.
  vec2 plane=(portraitShift*vec4(surface,0.)).xy*portraitSoft*512.;
  vec2 slope=plane/max(cosine,.36);
  float bias=.0011+.66*texel+(1.-smoothstep(.0,.64,cosine))*.00165;
  const vec2 taps[12]=vec2[12](
    vec2(.48,.01),vec2(-.48,-.01),vec2(-.01,.48),vec2(.01,-.48),
    vec2(.33,.34),vec2(-.33,-.34),vec2(-.36,.32),vec2(.36,-.32),
    vec2(.889,.347),vec2(-.889,-.347),vec2(.347,-.889),vec2(-.347,.889));
  float lit=2.*texture(portraitDepth,vec3(p.xy,p.z-bias/8.));
  float radius=clamp(max(.00415,texel*2.7),.0035,.0085);
  for(int j=0;j<12;j++){
    vec2 offset=taps[j]*radius;
    vec2 xy=p.xy+offset/(portraitSoft*1024.);
    float z=p.z+(clamp(dot(slope,offset),-.004,.004)-bias)/8.;
    lit+=texture(portraitDepth,vec3(xy,z));
  }
  // Wrap lighting still reaches grazing angles. Fade the shadow here
  // instead of leaving an abrupt lit contour across the far cheek.
  return mix(1.,lit/14.,inside*.93*smoothstep(-.43,.05,cosine));
}
`

export const portraitLightFragment=`
  float cosine=dot(normal,portraitKey);
  float visibility=subjectVisibility(-vViewPosition+vJawOffset,normal,cosine);
  float diffuseKey=smoothstep(-.15,.97,cosine)*visibility;
  vec3 viewRay=normalize(vViewPosition);
  float edge=pow(clamp(1.-dot(normal,viewRay),0.,1.),2.73);
  float back=max(0.,dot(normal,normalize(vec3(-portraitKey.x,.57,-.44))));
  vec3 softSky=mix(vec3(.156,.188,.257),vec3(.289,.331,.411),portraitSun);
  vec3 warm=mix(vec3(.974,.704,.477),vec3(1.234,1.044,.858),portraitSun);
  vec3 rim=vec3(.11,.15,.206)*edge*back*mix(.49,1.,visibility);
  vec3 soft=diffuseColor.rgb*((.88+.23*normal.y)*softSky+warm*diffuseKey);
  float mixKey=(vFeature.x>.5||vFabric>5.5)?.702:.509;
  outgoingLight=mix(outgoingLight*(.68+.32*visibility),soft,mixKey)+rim;
`

