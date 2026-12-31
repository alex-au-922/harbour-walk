import * as T from 'three'
import type { Light } from './weather'
import { winterArtwork } from './christmasArt.ts'
import { winterClock } from './winterProjection.ts'

// One small projection atlas is shared by the permanent city and streamed
// models. No canvas or texture is allocated until a nighttime visit.
const shows=new WeakMap<Light,{winterMap:{value:T.Texture|null},winterPhase:{value:number},hkcecCue:{value:number}}>()
export function showUniforms(light:Light){
  let show=shows.get(light)
  if(!show){
    show={winterMap:{value:null},winterPhase:{value:0},hkcecCue:{value:2027}}
    shows.set(light,show)
  }
  return show
}
export function updateProjection(light:Light,phase:number){
  const show=showUniforms(light)
  show.winterPhase.value=phase
  if(light.sun.value<1&&!show.winterMap.value){
    const map=new T.CanvasTexture(winterArtwork())
    map.anisotropy=2
    show.winterMap.value=map
  }
}

export { winterProjection as christmasProjection } from './winterProjection.ts'

// The lightweight tower is still visible while the surveyed clock streams
// in. Keep its working dials, lit panes and the city's shared Kit materials
// unmodified. Only the local masonry batches need the projection.
export function winterClockProxy(tower:T.Group,light:Light){
  const materials=new Map<T.MeshStandardMaterial,T.MeshStandardMaterial>()
  tower.traverse(mesh=>{
    if(!(mesh instanceof T.InstancedMesh&&mesh.geometry instanceof T.BoxGeometry&&
      mesh.material instanceof T.MeshStandardMaterial))return
    let local=materials.get(mesh.material)
    if(!local){
      const mat=mesh.material.clone()
      mat.customProgramCacheKey=()=>mat.userData.cityDisplay?'winter-clock-city':'winter-clock'
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,showUniforms(light),{winterSun:light.sun})
        const point='varying vec3 clockPoint;\n'
        shader.vertexShader=point+shader.vertexShader.replace('#include <project_vertex>',`
          clockPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
          #include <project_vertex>`)
        // The fallback's dial centre is 16.385 local metres above its foot.
        shader.fragmentShader=point+'uniform float winterSun;\n#define WINTER_PROXY\n'+winterClock+
          shader.fragmentShader.replace('#include <colorspace_fragment>',`
          #include <colorspace_fragment>
          if(winterSun<1.){
            vec3 wallNormal=normalize(cross(dFdx(clockPoint),dFdy(clockPoint)));
            vec3 pt=clockPoint;
            pt.y=4.15+(pt.y-4.15)*.7816;
            gl_FragColor.rgb=mix(projectTower(gl_FragColor.rgb,pt,wallNormal),gl_FragColor.rgb,winterSun);
          }`)
      }
      materials.set(mesh.material,mat)
      local=mat
    }
    mesh.material=local
  })
}
