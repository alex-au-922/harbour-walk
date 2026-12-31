import * as T from 'three'
import type { Light } from './weather'

// Kit.glow draws an additive disc with a custom shader. Bind the same
// daylight uniform as the surrounding surfaces, including on pooled copies.
export function lampGlows(light:Pick<Light,'sun'>,...roots:T.Object3D[]){
  const dots:T.Points[]=[]
  for(const root of roots)root.traverse(o=>{
    if(!(o instanceof T.Points&&o.material instanceof T.ShaderMaterial&&
      o.material.uniforms.viewport&&o.geometry.attributes.rgb&&o.geometry.attributes.size))return
    o.material.uniforms.sun=light.sun
    o.material.fragmentShader=`varying vec3 col;
      uniform float sun;
      void main(){
        float a=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(col,a*a*a*(1.-sun));
      }`
    dots.push(o)
  })
  return dots
}
