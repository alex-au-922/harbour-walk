import * as T from 'three'
import type { Atlas } from './atlas'
import type { Light } from './weather'
import { showUniforms, updateProjection } from './christmasProjection.ts'
import { winterScenes } from './winterScenes.ts'
import { winterPools } from './winterPools.ts'
import { christmasHarbour } from './christmasHarbour.ts'
import { oceanChristmas } from './oceanChristmas.ts'
import { hkcecBeams, hkcecClock } from './hkcec.ts'

// A seasonal interpretation of HK WinterFest 2026's harbour-facing show.
const turn=2*Math.PI

function searchlights(light:Light){
  const material=new T.ShaderMaterial({
    uniforms:{winterPhase:showUniforms(light).winterPhase},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      uniform float winterPhase;
      varying vec2 st;
      varying float power;
      void main(){
        vec3 base=instanceMatrix[3].xyz;
        float i=float(gl_InstanceID)-3.;
        float side=i*.136+.123*sin(winterPhase*2.+i*.36);
        vec3 axis=normalize(vec3(side,1.,.43*side-.15+.097*cos(i+winterPhase*2.)));
        vec3 across=normalize(cross(cameraPosition-base,axis));
        vec3 p=base+axis*(uv.y*124.)+across*(uv.x-.5)*(.89+uv.y*12.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        st=uv;
        power=(1.-smoothstep(840.,1510.,length(cameraPosition-base)))*(.72+.23*cos(i*2.+winterPhase*5.));
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float power;
      void main(){
        float d=abs(2.*st.x-1.);
        float beam=(1.-smoothstep(.03,1.,d))*(.47+.53*exp(-d*d*17.));
        float a=beam*power*(1.-smoothstep(.035,.99,st.y))*smoothstep(0.,.045,st.y);
        gl_FragColor=vec4(vec3(.26,.61,1.),a*.68);
      }`
  })
  material.forceSinglePass=true
  // Emit from just below the two peaks and the curved saddle between them.
  const roof=[[-118,57,-33],[-91,57,-35],[-76,43,-14],[-61,27,14],
    [-46,25,25],[-23,30,34],[0,40,39]]
  const beams=new T.InstancedMesh(new T.PlaneGeometry(),material,roof.length)
  const transform=new T.Matrix4()
  roof.forEach(([x,y,z],i)=>beams.setMatrixAt(i,transform.makeTranslation(x,y,z)))
  beams.boundingSphere=new T.Sphere(new T.Vector3(-59,93,2),148)
  beams.layers.enable(1)
  beams.layers.enable(3)
  beams.renderOrder=2
  beams.name='Cultural Centre roof lights'
  return beams
}

// Fold the faces of each gilded star, ribbon loop and tail into one small
// mesh. Paired ornaments face the pool and the footpath on opposite sides.
function starAndBow(){
  const positions:number[]=[],colors:number[]=[]
  type Vertex=[number,number,number]
  function triangle(a:Vertex,b:Vertex,c:Vertex,tint:number){
    const rgb=new T.Color(tint)
    positions.push(...a,...b,...c)
    for(let i=0;i<3;i++)colors.push(rgb.r,rgb.g,rgb.b)
  }
  function point(i:number):Vertex{
    const r=i%2?.135:.331,a=i*turn/10
    return [r*Math.sin(a),r*Math.cos(a),.012]
  }
  for(let j=0;j<10;j++){
    const a=point(j),b=point(j+1)
    triangle(a,b,[0,0,.127],j%2?0xffef94:0xffa123)
    triangle(b,a,[0,0,-.042],0xd48423)
  }
  for(const d of [-1,1]){
    const knot:Vertex=[0,.321,.123]
    const loop:Vertex[]=[[0,.302,.064],[d*.236,.246,.06],[d*.236,.419,.073],[d*.18,.453,.067],[0,.336,.078]]
    for(let j=1;j<loop.length;j++)triangle(knot,loop[j-1],loop[j],j%2?0xc80d2c:0xff3347)
    triangle(loop[0],[d*.236,.246,.06],[d*.236,.419,.073],0x7b0521)
    triangle(knot,[d*.029,.307,.092],[d*.198,.046,.114],0xdb0f34)
    triangle(knot,[d*.198,.046,.114],[d*.207,.128,.091],0xb6081d)
    triangle(knot,[d*.207,.128,.091],[d*.279,.104,.091],0xf52436)
    triangle(knot,[d*.279,.104,.091],[d*.112,.31,.081],0xc90f35)
    triangle([0,.381,.123],[d*.064,.317,.14],[0,.267,.123],0xffae35)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function poolGarlands(scene:T.Scene,atlas:Atlas,light:Light){
  const group=new T.Group()
  group.name='Clock Tower palm lights'
  const wire:number[]=[],lamps:number[]=[],mounts:T.Matrix4[]=[]
  const instance=new T.Matrix4()
  // Read the trunk's authored bend, height and rotation from its instance.
  // A separate random sequence would shift the cable away from the bark.
  scene.traverse(part=>{
    if(!(part instanceof T.InstancedMesh)||!(part.geometry instanceof T.LatheGeometry))return
    const profile=part.geometry.parameters.points
    if(profile.length<40||profile.at(-1)?.y!==1)return
    const pos=part.geometry.getAttribute('position')
    part.updateWorldMatrix(true,false)
    for(let j=0;j<part.count;j++){
      part.getMatrixAt(j,instance)
      instance.premultiply(part.matrixWorld)
      const base=new T.Vector3().setFromMatrixPosition(instance)
      const height=new T.Vector3().setFromMatrixScale(instance).y
      if(height<7.2||height>9.1)continue
      // Two rows, 5.78 m either side of the reflecting pools.
      const along=.758*base.x+.652*base.z,across=-.652*base.x+.758*base.z
      if(along< -61||along>0||Math.abs(Math.abs(across+.55)-5.78)>.18)continue
      const ground=atlas.ground(base.x,base.z)
      function onStem(y:number,angle:number,extra:number){
        const h=(y+ground-base.y)/height
        let k=1
        while(k<profile.length-1&&profile[k].y<h)k++
        const a=profile[k-1],b=profile[k],t=(h-a.y)/(b.y-a.y)
        const x=T.MathUtils.lerp(pos.getX(k-1),pos.getX(k),t)
        const z=T.MathUtils.lerp(pos.getZ(k-1)-a.x,pos.getZ(k)-b.x,t)
        const r=T.MathUtils.lerp(a.x,b.x,t)+extra
        return new T.Vector3(x+Math.sin(angle)*r,h,z+Math.cos(angle)*r).applyMatrix4(instance)
      }
      for(const side of [-1,1]){
        const centre=onStem(3.17,0,0),opposite=onStem(3.17,Math.PI,0)
        centre.lerp(opposite,.5)
        centre.x-=side*.652*.254
        centre.z+=side*.758*.254
        mounts.push(new T.Matrix4().makeRotationY(-.71+(side===1?0:Math.PI)).setPosition(centre))
      }
      let prev:T.Vector3|undefined
      for(let i=0;i<=240;i++){
        const point=onStem(.86+i*.0194,i*turn/16,.026)
        if(prev)wire.push(prev.x,prev.y,prev.z,point.x,point.y,point.z)
        if(i%2===0)lamps.push(point.x,point.y,point.z)
        prev=point
      }
    }
  })
  if(!mounts.length)return {group,strings:null}
  const satin=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.25,
    roughness:.43,emissive:0x9b3107,emissiveIntensity:.24})
  const stars=new T.InstancedMesh(starAndBow(),satin,mounts.length)
  mounts.forEach((m,i)=>stars.setMatrixAt(i,m))
  const filament=new T.BufferGeometry()
  filament.setAttribute('position',new T.Float32BufferAttribute(wire,3))
  const strings=new T.LineSegments(filament,new T.LineBasicMaterial({color:0x78552e,transparent:true,opacity:.71}))
  const bulbs=new T.BufferGeometry()
  bulbs.setAttribute('position',new T.Float32BufferAttribute(lamps,3))
  const viewport=new T.Vector4()
  const material=new T.ShaderMaterial({
    uniforms:{winterPhase:showUniforms(light).winterPhase,viewport:{value:viewport},sun:light.sun},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec4 viewport;
      uniform float winterPhase,sun;
      varying float bright;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        float size=.151*viewport.w*projectionMatrix[1][1]/max(.3,-eye.z);
        gl_PointSize=clamp(size,1.6,57.);
        float pulse=.82+.18*sin(dot(position,vec3(2.1,3.2,5.6))+winterPhase*13.);
        bright=pulse*smoothstep(0.,2.,size)*(1.-.86*sun);
      }`,
    fragmentShader:`
      varying float bright;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float core=1.-smoothstep(.05,.24,d);
        vec3 glow=vec3(1.,.48,.085)*max(0.,1.-d)*max(0.,1.-d);
        gl_FragColor=vec4(glow+core*vec3(1.,.95,.69),bright);
      }`
  })
  const lights=new T.Points(bulbs,material)
  lights.onBeforeRender=r=>{r.getCurrentViewport(viewport)}
  lights.renderOrder=3
  group.add(stars,strings,lights)
  for(const child of group.children)child.layers.enable(3)
  return {group,strings}
}

export function christmas(scene:T.Scene,atlas:Atlas,light:Light,fir:T.Texture){
  const {group:garlands,strings}=poolGarlands(scene,atlas,light)
  const {winterPhase:cycle,hkcecCue}=showUniforms(light)
  const harbour=christmasHarbour(scene,atlas,light,cycle,fir)
  const pools=winterPools(scene,atlas,light,cycle)
  const musea=winterScenes(scene,atlas,light,cycle,fir)
  const ocean=oceanChristmas(scene,atlas,light,cycle,fir)
  const beams=searchlights(light)
  const expo=hkcecBeams(light.sun,cycle)
  scene.add(garlands,beams,expo)
  return (position:T.Vector3,now:number,reduced:boolean,small=false,scenicMs=now)=>{
    const d2=(position.x+23)**2+(position.z+21)**2
    const phase=reduced?0:turn*(now%48000)/48000
    updateProjection(light,phase)
    hkcecCue.value=hkcecClock(scenicMs)
    expo.visible=light.sun.value<1&&(position.x+340)**2+(position.z+1000)**2<2160**2
    harbour(position)
    pools(position,small)
    musea(position,small)
    ocean(position,scenicMs,reduced)
    beams.visible=light.sun.value<1&&d2<1550**2
    garlands.visible=d2<134**2
    if(strings)strings.visible=d2<49**2
  }
}
