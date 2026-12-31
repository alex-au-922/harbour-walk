import * as T from 'three'
import {clockSite,clockHeight} from './clockSite.ts'
import {showUniforms} from './christmasProjection'
import {symphonyUniforms} from './symphony.ts'
import {surveyFragment,surveyVertex} from './streetShader'
import type {Light} from './weather'

// A single low-poly shell while the full measured tower streams. Register
// the shaft, octagonal belfry, drum, dome and finial in the same coordinates
// as the four live dials. All four walls use the real projection mask.
export function clockShell(light:Light){
  const vertices:number[]=[],faces:number[]=[]
  function tier(sides:number,profile:number[][]){
    const begin=vertices.length/3
    for(const [j,[y,r]] of profile.entries()){
      for(let i=0;i<sides;i++){
        const angle=(i+.5)*Math.PI*2/sides
        const x=Math.sin(angle)*r,z=Math.cos(angle)*r
        vertices.push(sides===4?x-.134:x,clockHeight(y),sides===4?z+.05:z)
        if(!j)continue
        const a=begin+j*sides+i,b=begin+j*sides+(i+1)%sides
        faces.push(a-sides,b-sides,b,a-sides,b,a)
      }
    }
    const cap=vertices.length/3-sides
    for(let i=1;i<sides-1;i++)faces.push(cap,cap+i,cap+i+1)
  }
  tier(4,[[4.25,5.06],[5.45,5.06],[5.54,4.59],[30.04,4.59],
    [30.16,5.18],[30.4,5.48],[30.67,5.48],[30.84,4.64],[33.42,4.64],
    [33.64,4.89],[33.91,4.89],[34.03,4.32]])
  tier(8,[[33.92,3.10],[35.61,3.10],[35.79,3.39],[36.04,3.39],
    [36.18,3.02],[37.09,3.02],[37.21,2.32],[39.32,2.32],[39.65,3.16],
    [39.92,3.16],[40.07,2.62],[40.42,2.63],[40.58,3.06],[40.76,3.06],[41,2.3]])
  tier(24,[[40.8,2.33],[42.29,2.33],[42.59,2.15],[43.5,2.01],[44.5,1.81],
    [44.78,1.54],[45.16,1.24],[45.48,.87],[45.62,.42]])
  tier(8,[[45.47,.4],[46.21,.4],[46.36,.24],[51.1,.24],[51.5,.065],[53.534,.065]])
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(faces)
  const material=new T.ShaderMaterial({
    uniforms:{...light,...showUniforms(light),...symphonyUniforms(light),
      faceOrigin:{value:new T.Vector2()},mode:{value:1},baseY:{value:clockSite.paving},roofY:{value:clockSite.tip},
      building:{value:0},screening:{value:0}},
    vertexShader:surveyVertex,fragmentShader:surveyFragment(1),side:T.DoubleSide
  })
  const shell=new T.Mesh(g,material)
  shell.name='Tsim Sha Tsui Clock Tower'
  shell.position.set(clockSite.x,0,clockSite.z)
  shell.rotation.y=clockSite.yaw
  for(const layer of [1,2,3])shell.layers.enable(layer)
  return shell
}
