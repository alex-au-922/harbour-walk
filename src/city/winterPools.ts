import * as T from 'three'
import { random } from '../world.ts'
import { Pond, type Atlas } from './atlas.ts'
import { frame } from './christmasLights.ts'
import type { Light } from './weather'

// The open crescent in front of the dome, inside both the survey's coping
// and the mapped pond. The eastern end stops short of the spiral ramp.
const crescent=new Pond('Space Museum',[
  -274.2,93.4,-274.2,95,-263.57,108.6,-232.4,108,-228.3,104.15,-228.3,98,
  -231,101.25,-234,103.5,-237,104.75,-240,105.6,-244,105.6,-248,104.8,
  -252,103.45,-256,101.6,-260,99.1,-264,95.85,-267,93,-271.5,93.3,-274.2,93.4
],3.55)

type Lamp=[x:number,y:number,z:number,foot:number,diameter:number]

// Interleave the rows so a shorter draw range thins both ends evenly.
function scatter(lamps:Lamp[],rand:()=>number){
  for(let i=lamps.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1)),lamp=lamps[i]
    lamps[i]=lamps[j];lamps[j]=lamp
  }
  return lamps
}

function museumLights(atlas:Atlas){
  const outline=atlas.shore.water.find(p=>p.some((x,j)=>!(j%2)&&Math.abs(x+278.9)<.24&&Math.abs(p[j+1]-56.3)<.24))
  const lamps:Lamp[]=[]
  if(!outline)return lamps
  const pool=new Pond('Space Museum',outline,crescent.level),rand=random(121826)
  // The staggered rows follow the height of both the surveyed water and
  // the simplified terrain that appears before the survey loads.
  for(let i=0;i<89;i++){
    const v=93+i*.179
    for(let u=-274.5+.103*(i%2);u< -228.3;u+=.206){
      const x=u+(rand()-.5)*.034,z=v+(rand()-.5)*.034
      if(!crescent.contains(x,z)||!pool.contains(x,z))continue
      const ground=atlas.ground(x,z)
      const wave=.093*Math.sin(x*.69+z*.57)+.036*Math.cos(z*1.057-x*.291)
      const y=Math.max(ground+.156,4.34+.022*(108-z)+wave+.077*rand())
      lamps.push([x,y,z,pool.level,.063+rand()*.035])
    }
  }
  return scatter(lamps,rand).slice(0,7000)
}

function piazzaLights(){
  const lamps:Lamp[]=[],rand=random(2312)
  for(const [x,z] of [[-9.95,-9.29],[-36.65,-32.31]]){
    const at=frame([x,4.3,z],-.71)
    // Leave the centre for the reflected clock, a berth for each red junk
    // and a separate outer row for the original gold and turquoise lamps.
    for(const side of [-1,1])for(let row=0;row<4;row++){
      for(let i=0;i<113;i++){
        const u=(i-56)*.237+.113*(row%2)
        if(Math.abs(u*side-7.3)<2.69)continue
        const wave=Math.sin(u*.82+side)
        if((row===0&&wave<-.19)||(row===3&&wave>.47))continue
        const v=side*(1.719+.24*row+.115*wave)
        const p=at(u,.114+.111*rand()+.044*wave,v)
        lamps.push([...p,4.3,.066+.032*rand()])
      }
    }
  }
  return scatter(lamps,rand)
}

// Shaded bead and soft corona in a single point, with a separate 3D stem
// for nearby views. Alpha compositing keeps overlapping rows dark blue.
export function winterPools(scene:T.Scene,atlas:Atlas,light:Light,phase:{value:number}){
  const viewport=new T.Vector4()
  const glass=new T.ShaderMaterial({
    uniforms:{sun:light.sun,winterPhase:phase,viewport:{value:viewport}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float sun,winterPhase;
      uniform vec4 viewport;
      attribute vec4 bead;
      varying vec4 tint;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        float pixelScale=.5*viewport.w*projectionMatrix[1][1]/max(.5,-eye.z);
        float size=pixelScale*.1*bead.x;
        gl_PointSize=clamp(size*3.3,3.,56.);
        float tide=cos(.281*position.x+.453*position.z+2.*winterPhase+.36*sin(position.x*.81));
        float white=smoothstep(.64,1.,tide*.44+bead.y*.78);
        float light=.45+.21*sin(6.2832*bead.z+5.*winterPhase)+.25*tide;
        vec3 blue=mix(vec3(.059,.058,.57),vec3(.092,.289,.98),bead.y);
        vec3 colour=mix(blue,vec3(.76,.86,1.),white);
        float far=1.-smoothstep(50.-18.*bead.w,84.-29.*bead.w,length(eye.xyz));
        tint=vec4(colour*(.51+.51*light),far*(1.-sun)*smoothstep(.17,1.35,size));
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float r=length(q);
        if(r>1.)discard;
        float sphere=sqrt(max(0.,1.-r*r*10.89));
        float glint=1.-smoothstep(.021,.114,length(q+vec2(.091,.12)));
        vec3 bead=tint.rgb*(.7+.38*sphere)+vec3(.37,.51,.667)*glint;
        float core=1.-smoothstep(.232,.388,r);
        float glow=.43*(1.-r)*(1.-r);
        gl_FragColor=vec4(bead,tint.a*(core+(1.-core)*glow));
      }`
  })
  const wire=new T.LineBasicMaterial({color:0x192638,transparent:true,depthWrite:false,opacity:.55})
  function bed(name:string,lamps:Lamp[],mirror:boolean){
    const body=new T.BufferGeometry(),supports=new T.BufferGeometry()
    const xyz=new Float32Array(lamps.length*3),bead=new Uint8Array(lamps.length*4)
    const lines=new Float32Array(xyz.length*2),rand=random(9870)
    for(const [i,[x,y,z,foot,d]] of lamps.entries()){
      xyz.set([x,y,z],3*i)
      // Diameter in decimetres, colour, phase offset and near-only flag.
      bead.set([d*2550,rand()*256,rand()*256,i<lamps.length*.5?0:255],4*i)
      lines.set([x,foot,z,x,y,z],6*i)
    }
    body.setAttribute('position',new T.BufferAttribute(xyz,3))
    body.setAttribute('bead',new T.BufferAttribute(bead,4,true))
    supports.setAttribute('position',new T.BufferAttribute(lines,3))
    body.computeBoundingSphere()
    const lights=new T.Points(body,glass),stems=new T.LineSegments(supports,wire)
    lights.name=name+' pearls';stems.name=name+' stems'
    lights.onBeforeRender=r=>r.getCurrentViewport(viewport)
    lights.renderOrder=3;stems.renderOrder=2
    lights.visible=stems.visible=false
    if(mirror)lights.layers.enable(3)
    scene.add(stems,lights)
    return {lights,stems,centre:body.boundingSphere!.center,count:lamps.length}
  }
  const beds=[bed('Clock Tower pools',piazzaLights(),true)]
  const dome=museumLights(atlas)
  if(dome.length)beds.push(bed('Space Museum pool',dome,false))
  return (camera:T.Vector3,small=false)=>{
    const night=1-light.sun.value
    wire.opacity=.55*night
    for(const {lights,stems,centre,count} of beds){
      const d2=camera.distanceToSquared(centre)
      lights.visible=night>0&&d2<116**2
      stems.visible=lights.visible&&d2<(small?25:39)**2
      if(!lights.visible)continue
      const n=small||d2>86**2?Math.ceil(count/2):count
      lights.geometry.setDrawRange(0,n)
      stems.geometry.setDrawRange(0,n*2)
    }
  }
}
