import * as T from 'three'
/**
 * The survey, water and sky shaders output display-referred colours. Keep
 * the same transfer function on standard materials in the offscreen pass.
 * No screen assets, baked-in shadows or camera-specific images are involved.
 */
function displayMaterial(material:T.Material) {
  if (material instanceof T.ShaderMaterial || material.userData.cityDisplay) return
  const prior = material.onBeforeCompile
  material.userData.cityDisplay=true
  material.onBeforeCompile=function(shader,renderer) {
    prior.call(this,shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',
       'gl_FragColor = sRGBTransferOETF(gl_FragColor);')
  }
  material.needsUpdate=true
}

export function displaySpace(scene:T.Object3D){
  if(new URLSearchParams(location.search).get('lens')==='off')return
  scene.traverse(o=>{
    if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){
      if(Array.isArray(o.material))o.material.forEach(displayMaterial)
      else displayMaterial(o.material)
    }
  })
}
