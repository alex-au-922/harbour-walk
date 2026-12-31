import {graphics} from './quality'
import * as T from 'three'

// A quarter degree is roughly one minute of solar motion. Compare against
// the last rendered map so successive sub-threshold changes accumulate.
const shadowAlignment=Math.cos(T.MathUtils.degToRad(.25))

// Cache a small orthographic shadow map around the visitor. It contains
// fixed buildings, lamps, handrails, benches, stairs and pavement furniture.
export function shadows(scene:T.Scene,renderer:T.WebGLRenderer) {
  const side=Math.min(renderer.capabilities.maxTextureSize,graphics.shadow)
  const target=new T.WebGLRenderTarget(side,side,{
    format:T.RedFormat,depthTexture:new T.DepthTexture(side,side,T.UnsignedIntType),
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,
  })
  const matrix=new T.Matrix4()
  const solarRay={value:new T.Vector3(.76,1,-.44).normalize()}
  const uniforms={shadowUV:{value:matrix},shelter:{value:target.depthTexture},texel:{value:1/side},solarRay,
    shadowStrength:{value:1}}
  const light=new T.OrthographicCamera(-89,89,89,-89,.1,1400)
  light.layers.set(2)
  const opaque=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
  const last=new T.Vector3(),lastRay=new T.Vector3()
  const center=new T.Vector3()
  const update=(p:T.Vector3,force=false,ray=solarRay.value)=>{
    if(!force&&last.distanceToSquared(p)<25*25&&lastRay.dot(ray)>shadowAlignment)return
    // Snap the centre so stationary receivers keep a stable filtering phase.
    center.set(Math.round(p.x/6)*6,Math.round(p.y/8)*8,Math.round(p.z/6)*6)
    light.position.copy(center).addScaledVector(ray,780)
    // In Hong Kong the Sun can pass directly overhead. Keep a well-defined
    // projection axis even when the light ray and world up coincide.
    if(ray.y>.98)light.up.set(0,0,1)
    else light.up.set(0,1,0)
    light.lookAt(center)
    light.updateMatrixWorld()
    const mat=scene.overrideMaterial
    const prev=renderer.getRenderTarget()
    try{
      scene.overrideMaterial=opaque
      renderer.setRenderTarget(target)
      renderer.render(scene,light)
    }finally{
      renderer.setRenderTarget(prev)
      scene.overrideMaterial=mat
    }
    matrix.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
    last.copy(p)
    lastRay.copy(ray)
  }
  return {uniforms,update}
}
export function cast(obj:T.Object3D){
  obj.traverse(part=>{
    if(part instanceof T.Mesh&&!part.material.transparent){
      part.layers.enable(2)
      if(part.material.alphaTest>.1&&part.material.map)part.material.allowOverride=false
    }
  })
}
export const shadeShader=`
uniform mat4 shadowUV;
uniform sampler2D shelter;
uniform float texel,shadowStrength;
uniform vec3 solarRay;
float coverAt(vec3 p){
  vec3 q=(shadowUV*vec4(p,1.)).xyz*.5+.5;
  float r=max(abs(q.x-.5),abs(q.y-.5));
  if(r>.497)return 0.;
  float z=q.z-.00008;
  float c=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float depth=texture2D(shelter,q.xy+texel*vec2(float(i),float(j))).x;
    c+=smoothstep(.0,.00012,z-depth);
  }
  return shadowStrength*(1.-smoothstep(.346,.494,r))*c/9.;
}
`
