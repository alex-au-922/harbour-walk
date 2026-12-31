import * as T from 'three'
import {clockFaces,clockHeight,clockSite} from './clockSite.ts'

// The Central pier clock still has its own illuminated face.
const lit=new T.Color(0xfff4cf),unlit=new T.Color(0xcac9bc)
export function dialTint(face:T.MeshBasicMaterial,sun:number){
  face.color.lerpColors(lit,unlit,sun)
}

const tau=Math.PI*2
const brass=0,porcelain=1,ink=2,hour=3,minute=4,bezel=5,wire=6
function plate(){
  const xyz:number[]=[],part:number[]=[],index:number[]=[]
  function point(x:number,y:number,z:number,key:number){
    part.push(key);xyz.push(x,y,z)
  }
  function ring(r0:number,z0:number,r1:number,z1:number,key:number){
    const first=part.length,n=120
    for(let i=0;i<n;i++){
      const a=i*tau/n,x=Math.sin(a),y=Math.cos(a)
      point(x*r0,y*r0,z0,key)
      point(x*r1,y*r1,z1,key)
      const u=first+i*2,v=first+((i+1)%n)*2
      if(r0>0)index.push(u,v,v+1)
      index.push(u,v+1,u+1)
    }
  }
  // A shallow turned housing, brass bevels, raised indices and two
  // separate hands. All symbols stay sharp at the close camera lens.
  ring(1.558,-.185,1.558,-.01,bezel)
  ring(1.558,-.01,1.518,.054,brass)
  ring(1.518,.054,1.476,.063,bezel)
  ring(1.476,.063,1.425,.043,brass)
  ring(1.425,.043,1.407,.024,ink)
  ring(0,.022,1.407,.022,porcelain)
  for(const r of [1.351,1.248,.882,.827]){
    ring(r-.012,.026,r+.012,.026,ink)
  }
  function line(x0:number,y0:number,x1:number,y1:number,w:number,z:number,key:number,a=0){
    const dx=x1-x0,dy=y1-y0,length=Math.hypot(dx,dy),s=Math.sin(a),c=Math.cos(a)
    const first=part.length
    const corner=(x:number,y:number,k:number)=>{
      const u=x+k*dy/length,v=y-k*dx/length
      point(u*c+v*s,v*c-u*s,z,key)
    }
    corner(x0,y0,w);corner(x1,y1,w);corner(x1,y1,-w);corner(x0,y0,-w)
    index.push(first,first+1,first+2,first+2,first+3,first)
  }
  const labels=['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI']
  for(let j=0;j<60;j++){
    const a=tau*j/60
    line(0,j%5?1.288:1.253,0,1.349,j%5?.008:.022,.029,ink,a)
    if(j%5)continue
    const word=labels[j/5]
    const width=(glyph:string)=>glyph==='I'?.084:.174
    let left=-Array.from(word).reduce((sum,g)=>sum+width(g),0)/2
    const lo=.938,hi=1.178
    for(const glyph of word){
      const w=width(glyph),x=left+w/2
      if(glyph==='I'){
        line(x,lo,x,hi,.018,.03,ink,a)
        for(const y of [lo,hi])line(x-.034,y,x+.034,y,.011,.03,ink,a)
      }else{
        const end=glyph==='V'?0:.065
        line(x-end,lo,x+.072,hi,.012,.03,ink,a)
        line(x+end,lo,x-.072,hi,.021,.03,ink,a)
      }
      left+=w
    }
  }
  for(let j=0;j<8;j++){
    const a=tau*j/8
    line(0,.808,.127,.302,.010,.029,wire,a)
    line(0,.808,-.127,.302,.010,.029,wire,a)
    line(0,.085,0,.79,.009,.029,wire,a)
  }
  for(const [key,length,width,z] of [[hour,.76,.046,.052],[minute,1.226,.027,.076]]){
    line(0,-.22,0,length-.10,width,z,key)
    const i=part.length
    point(-width*1.66,length-.135,z,key);point(width*1.66,length-.135,z,key)
    point(0,length,z,key);index.push(i,i+1,i+2)
  }
  ring(0,.081,.099,.081,ink)
  ring(0,.086,.041,.086,brass)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('piece',new T.Uint8BufferAttribute(part,1))
  g.setIndex(index)
  return g
}

const vertex=`
attribute float piece;
uniform vec4 hands;
varying float part;
varying vec2 local;
void main(){
  vec3 q=position;
  if(piece==3.||piece==4.){
    vec2 r=piece==3.?hands.xy:hands.zw;
    q.xy=mat2(r.y,-r.x,r.x,r.y)*q.xy;
  }
  part=piece;local=q.xy;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q,1.);
}`
const fragment=`
uniform float sun;
varying float part;
varying vec2 local;
void main(){
  vec3 c=vec3(.108,.079,.071);
  if(part<.5)c=vec3(.694,.496,.275)*(.86+.175*local.y);
  else if(part<1.5){
    c=mix(vec3(1.,.94,.759),vec3(.888,.868,.786),sun);
    c*=1.-.31*smoothstep(1.18,1.42,length(local));
  }else if(part>5.5)c=vec3(.435,.36,.276);
  else if(part>4.5)c=vec3(.366,.299,.23)*(.918+.12*local.y);
  gl_FragColor=vec4(c,1.);
}`

// The close survey and lightweight silhouette use the same four clocks.
// One instanced draw, no dial textures and no allocations when time changes.
export function harbourClock(parent:T.Object3D){
  const hands=new T.Vector4(0,1,0,1)
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
    uniforms:{hands:{value:hands},sun:{value:0}},side:T.DoubleSide})
  const mesh=new T.InstancedMesh(plate(),mat,clockFaces.length)
  mesh.name='Clock Tower · four dials'
  const world=new T.Matrix4().makeTranslation(clockSite.x,0,clockSite.z)
  for(const [face,[x,y,z]] of clockFaces.entries()){
    const rotation=new T.Matrix4().makeRotationY(clockSite.yaw+face*tau/4)
    const local=new T.Matrix4().makeTranslation(x,clockHeight(y),z)
    mesh.setMatrixAt(face,world.clone().multiply(rotation).multiply(local))
  }
  mesh.layers.enable(1);mesh.layers.enable(3)
  parent.add(mesh)
  let previous=-1
  return (ms:number,sun:number)=>{
    mat.uniforms.sun.value=sun
    const tick=Math.floor(ms/60000)+480
    if(tick===previous)return
    previous=tick
    const h=(tick%720)*tau/720,m=(tick%60)*tau/60
    hands.set(Math.sin(h),Math.cos(h),Math.sin(m),Math.cos(m))
  }
}
