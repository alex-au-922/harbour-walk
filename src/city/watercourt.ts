import * as T from 'three'
import { type Light } from './weather'
import type { Atlas } from './atlas'
import { basin,poolRim } from './gardens'
import { make } from '../model'
import type { Plants } from './flora'
import { birdLake } from './birdlake'

// Only the pool, the real tower, trees and nearby façades need this second
// reflection. Neither the sea nor the pavement can appear in its render pass.
export function reflectingPools(scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,light:Light,atlas:Atlas,plants:Plants) {
  const mirror=new T.PerspectiveCamera()
  mirror.layers.set(3)
  const target=new T.WebGLRenderTarget(640,400)
  const projected=new T.Matrix4()
  const direction=new T.Vector3()
  let height=4.3
  const planeY={value:height}
  const water=new T.ShaderMaterial({
    uniforms:{...light,planeY,projected:{value:projected},reflection:{value:target.texture}},
    vertexShader:`uniform mat4 projected;
      varying vec3 p;
      varying vec4 q;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        q=projected*vec4(p,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 p;varying vec4 q;
      uniform sampler2D noiseTex,reflection;
      uniform float time,sun,planeY;
      float swell(vec2 p){return texture2D(noiseTex,p/256.).r-.5;}
      void main(){
        vec3 ray=normalize(p-cameraPosition);
        vec2 uv=q.xy/q.w*.5+.5;
        vec2 dir=normalize(ray.xz+vec2(.00001));
        vec2 a=vec2(dot(dir,p.xz),dot(dir.yx*vec2(1.,-1.),p.xz));
        float movement=.52*swell(a*vec2(6.7,2.)+time*.65)+.34*swell(a*vec2(1.8,1.1)-time*.4)+.14*swell(a*13.+time);
        vec2 wave=vec2(.008*swell(a*4.-time*.3),.044*movement);
        float rim=smoothstep(.0,.07,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        vec3 reflected=texture2D(reflection,uv+wave).rgb;
        reflected+=.21*texture2D(reflection,uv+.62*wave).rgb;
        float fresnel=pow(max(0.,1.-abs(ray.y)),3.);
        vec3 base=mix(vec3(.038,.121,.155),vec3(.058,.363,.436),sun)*(.87+.39*movement);
        vec3 col=mix(base,reflected*vec3(.86,.896,.941),rim*(.26+.54*fresnel));
        col+=vec3(.086,.093,.088)*smoothstep(.22,.41,movement);
        if(p.z>600.){
          vec3 bed=mix(vec3(.049,.094,.087),vec3(.143,.213,.152),sun)*(.9+.29*movement);
          float nearSurface=1.-step(1.99,abs(planeY-p.y));
          float mirror=.388+.39*fresnel;
          vec3 softReflection=reflected*vec3(.87,.848,.693);
          col=mix(bed,softReflection,rim*nearSurface*mirror);
          col+=vec3(.117,.114,.087)*smoothstep(.32,.41,movement);
        }
        gl_FragColor=vec4(col,1.);
      }`
  })
  const bounds:T.Box3[]=[]
  const remember=(mesh:T.Mesh)=>bounds.push(new T.Box3().setFromObject(mesh).expandByScalar(.32))
  for(const [x,z] of [[-9.95,-9.29],[-36.65,-32.31]]){
    const plane=make(scene,new T.PlaneGeometry(27.8,6.76).rotateX(-Math.PI/2),water,x,height,z)
    plane.rotation.y=-.71
    remember(plane)
  }
  const edge=poolRim(atlas)
  if(edge.length>2)remember(make(scene,basin(edge),water,0,height,0))
  const garden=birdLake(scene,atlas,light,plants,water)
  let last=-1000,sun=-1
  const eye=new T.Vector3(),forward=new T.Vector3()
  let previousFov=0,previousAspect=0
  return(t:number,change:boolean,view:T.Frustum)=>{
    const local=garden(camera.position)
    if(!local&&Math.hypot(camera.position.x+22,camera.position.z+21,camera.position.y-4.3)>115)return
    // Do not render the second skyline when looking away from all pools.
    if(!local&&!bounds.some(box=>view.intersectsBox(box)))return
    const level=local||4.3
    camera.getWorldDirection(direction)
    if(level===height&&camera.fov===previousFov&&previousAspect===camera.aspect){
      // A gradual change in daylight can use the stationary cadence. Use
      // the moving cadence for a fast fade or newly streamed scenery.
      const fixed=!change&&Math.abs(light.sun.value-sun)<.025&&
        forward.dot(direction)>.99993&&camera.position.distanceToSquared(eye)<.016
      if(t-last<(fixed?132:60))return
    }
    planeY.value=height=level
    eye.copy(camera.position);forward.copy(direction)
    previousFov=camera.fov;previousAspect=camera.aspect
    sun=light.sun.value;last=t
    direction.y=-direction.y
    mirror.position.copy(camera.position)
    mirror.position.y=height*2-camera.position.y
    mirror.aspect=camera.aspect;mirror.fov=camera.fov+7;mirror.far=3500
    mirror.updateProjectionMatrix()
    mirror.lookAt(direction.add(mirror.position))
    mirror.updateMatrixWorld()
    projected.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const w=innerWidth>830?840:576,h=Math.min(844,Math.round(w/camera.aspect))
    if(target.width!==w||target.height!==h)target.setSize(w,h)
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(null)
  }
}
