import * as T from 'three'
import { box,Kit,make,shade,metal,tau,type V } from '../model'
import { gridCanvas } from './surface'
import { shadeShader } from './shade'
import type { Light } from './weather'

const enamel=new T.MeshStandardMaterial()
const nickel=new T.MeshStandardMaterial()
const bright=new T.MeshBasicMaterial()
const tire=0x17191b,trim=0x151a21
const pos:V=[0,0,0]
const point=new T.Vector3(),normalMatrix=new T.Matrix3(),transform=new T.Matrix4()
const hue=new T.Color()

export type Studio={light:Light,sky:T.CubeTexture}
export function probe(scene:T.Scene,renderer:T.WebGLRenderer,light:Light){
  const tile=new T.WebGLCubeRenderTarget(innerWidth<=750?96:160,{
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
  })
  const camera=new T.CubeCamera(.3,4096,tile)
  camera.layers.set(3)
  const tint=new T.Color()
  let previous=-1,at=0,pending=true
  return {studio:{light,sky:tile.texture},refresh(p:T.Vector3,t:number,dirty:boolean){
    pending||=dirty
    // Each cube costs six scene renders. Accumulate small changes against
    // the last capture, and bound the cadence even during a rapid sunset.
    // Blue hour continues well after sun reaches zero. The atmospheric
    // tint still tracks that change, while the disc can drift at noon.
    const sun=light.sun.value,delta=Math.abs(sun-previous),fog=scene.fog?.color
    const drift=fog?Math.max(Math.abs(fog.r-tint.r),Math.abs(fog.g-tint.g),Math.abs(fog.b-tint.b)):0
    const settled=delta>0&&(sun===0||sun===1)
    const wait=delta>=.075||drift>=.018||settled?170:530
    if(previous>=0&&t-at<wait)return
    if(!pending&&!settled&&delta<.025&&drift<.006&&t-at<30000&&
      camera.position.distanceToSquared(p)<155)return
    camera.position.copy(p);camera.position.y+=1.04
    camera.update(renderer,scene)
    if(fog)tint.copy(fog)
    at=t;previous=sun;pending=false
  }}
}
const vertex=`
  attribute vec3 pigment;
  attribute float finish;
  varying vec3 P,N,base,object;
  flat varying float mode;
  void main(){
    base=pigment;mode=finish;
    object=position;
    P=(modelMatrix*vec4(position,1.)).xyz;
    N=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const fragment=shadeShader+`
  uniform samplerCube city;
  uniform float sun,brake;
  uniform vec3 respray;
  varying vec3 P,N,base,object;
  flat varying float mode;
  void main(){
    vec3 n=normalize(N);
    vec3 E=cameraPosition-P;
    float dist=length(E);
    vec3 v=E/dist;
    if(!gl_FrontFacing)n*=-1.;
    vec3 r=reflect(-v,n);
    float fres=pow(max(0.,1.-dot(v,n)),3.);
    float horizon=exp(-abs(r.y-.12)*10.);
    float grade=smoothstep(-.29,.53,r.y);
    vec3 hemi=mix(vec3(.122,.108,.104),mix(vec3(.183,.24,.35),vec3(.59,.69,.83),sun),grade);
    float detail=1.-smoothstep(36.,54.,dist);
    vec3 sky=hemi;
    if(detail>0.)sky=mix(hemi,textureCube(city,r,mode==2.?.2:1.34).rgb,detail);
    float facing=clamp(.6+.38*n.y+.11*n.z,.1,1.);
    float warm=pow(max(0.,dot(n,normalize(vec3(.54,.87,-.45)))),2.);
    vec3 ambience=mix(vec3(.41,.429,.5),vec3(.951,.994,1.06),sun)*(.38+.61*facing);
    float cover=detail>0.?coverAt(P+n*.065)*detail:0.;
    ambience+=vec3(1.,.842,.633)*(1.-cover)*warm*(.151+.2*sun);
    vec3 reflected=sky*.86+hemi*.217+horizon*vec3(.074,.057,.037);
    vec3 paint=mode==3.?respray:base;
    float varnish=mode==3.?1.:smoothstep(.15,.43,max(base.r,max(base.g,base.b)))*.27;
    vec3 outColour=paint*ambience;
    float below=smoothstep(-.06,.61,object.y);
    if(mode==1.){
      outColour=base*(1.081-.21*sun);
      if(base.r>.7&&base.g<.37)outColour*=.62+.52*brake;
      else outColour*=1.-.32*sun;
    }else if(mode==2.){
      // Tinted glazing. Preserve the seat and driver silhouettes behind it.
      outColour=vec3(.018,.032,.049)+reflected*vec3(.53,.65,.765)*(.55+.49*fres);
      outColour+=vec3(.04,.077,.116)*fres;
    }else if(mode==4.){
      outColour=.046+reflected*.846+.138*fres+.131*horizon;
      outColour+=vec3(.209,.202,.191)*pow(max(0.,n.y*.5+.5),3.);
    }else if(mode==3.){
      outColour+=reflected*(.173+.49*fres)+.036*fres;
      outColour+=paint*reflected*.229;
      outColour+=vec3(.53,.44,.36)*pow(max(0.,dot(r,normalize(vec3(.34,.867,-.567)))),142.)*(.14+sun);
      outColour+=.042*horizon*below;
      outColour*=.62+.38*below;
      outColour+=.067*pow(max(0.,dot(v,normalize(vec3(n.x,.2,n.z)))),12.)*paint;
    }else{
      outColour+=.042*fres+(.044+varnish*.252)*reflected;
    }
    outColour=mix(outColour,mix(vec3(.163,.214,.308),vec3(.544,.637,.792),sun),1.-exp(-dist*.0014));
    gl_FragColor=vec4(outColour,mode==2.?min(.952,.773+.21*fres):1.);
  }
`
// Keep the same paint, normals and panel seams when a car recedes. Coarser
// index buffers select existing vertices instead of duplicating the body.
export const distantGeometry=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
function coarseGrid(g:T.BufferGeometry){
  let rows=0,cols=0,keepBorder=false
  if(g instanceof T.TubeGeometry){
    rows=g.parameters.tubularSegments;cols=g.parameters.radialSegments
  }else if(g instanceof T.SphereGeometry){
    rows=g.parameters.heightSegments;cols=g.parameters.widthSegments
  }else if(g.userData.panel){
    rows=g.userData.panel[0]
    cols=g.userData.panel[1]
    keepBorder=true
  }
  if(!g.index||rows<3||cols<3)return
  const stride=cols+1,remap=new Uint32Array(g.attributes.position.count)
  // Lock the outer edge of each panel so that adjacent panels still meet.
  // Do not collapse the first interior sample onto a locked boundary.
  // Doing so can invert an otherwise valid corner triangle.
  const thin=(v:number,n:number)=>v===n||n<6||keepBorder&&v===1?v:v-v%2
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const k=i*stride+j
    remap[k]=keepBorder&&(!i||!j||i===rows||j===cols)?k:thin(i,rows)*stride+thin(j,cols)
  }
  const out:number[]=[]
  for(let i=0;i<g.index.count;i+=3){
    const a=remap[g.index.getX(i)],b=remap[g.index.getX(i+1)],c=remap[g.index.getX(i+2)]
    if(a!==b&&b!==c&&a!==c)out.push(a,b,c)
  }
  return out
}

/** Material batching keeps a whole vehicle down to one opaque mesh plus
 * glazing. The paint and brake lamps remain tunable per instance. */
export function coat(root:T.Group,k:Kit,studio:Studio,paint=0xb12e29){
  k.end()
  const bins=[0,1].map(()=>({positions:[] as number[],normals:[] as number[],colors:[] as number[],flags:[] as number[],indices:[] as number[],coarse:[] as number[]}))
  for(const child of [...root.children]){
    if(!(child instanceof T.InstancedMesh))continue
    const g=child.geometry,m=child.material
    const mode=m===metal?2:m===enamel?3:m===nickel?4:m instanceof T.MeshBasicMaterial?1:0
    const {positions,normals,colors,flags,indices,coarse}=bins[mode===2?1:0]
    const reduced=coarseGrid(g)
    const vertex=g.getAttribute('position'),normal=g.getAttribute('normal')
    for(let j=0;j<child.count;j++){
      child.getMatrixAt(j,transform);normalMatrix.getNormalMatrix(transform)
      child.getColorAt(j,hue);hue.convertLinearToSRGB()
      const start=positions.length/3
      for(let i=0;i<vertex.count;i++){
        point.fromBufferAttribute(vertex,i).applyMatrix4(transform)
        positions.push(point.x,point.y,point.z)
        point.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix)
        normals.push(point.x,point.y,point.z)
        colors.push(hue.r,hue.g,hue.b);flags.push(mode)
      }
      const from=indices.length
      if(g.index)for(let i=0;i<g.index.count;i++)indices.push(start+g.index.getX(i))
      else for(let i=0;i<vertex.count;i++)indices.push(start+i)
      if(reduced)for(const i of reduced)coarse.push(start+i)
      else for(let i=from;i<indices.length;i++)coarse.push(indices[i])
    }
    child.removeFromParent()
  }
  for(const [i,bin] of bins.entries()){
    if(!bin.positions.length)continue
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(bin.positions,3))
    mesh.setAttribute('normal',new T.Float32BufferAttribute(bin.normals,3))
    mesh.setAttribute('pigment',new T.Float32BufferAttribute(bin.colors,3))
    mesh.setAttribute('finish',new T.Float32BufferAttribute(bin.flags,1))
    mesh.setIndex(bin.indices)
    if(bin.coarse.length<bin.indices.length){
      const far=new T.BufferGeometry()
      for(const [name,value] of Object.entries(mesh.attributes))far.setAttribute(name,value)
      far.setIndex(bin.coarse)
      distantGeometry.set(mesh,far)
    }
    const mat=new T.ShaderMaterial({
      uniforms:{...studio.light,city:{value:studio.sky},brake:{value:0},respray:{value:new T.Color(paint).convertLinearToSRGB()}},
      vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:!!i,depthWrite:!i,
    })
    mat.forceSinglePass=true
    const m=make(root,mesh,mat)
    if(i)m.renderOrder=2
    m.name=i?'Glass':'Body'
  }
  return root
}
export function variation(root:T.Group,colour:number){
  const car=root.getObjectByName('Body') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  const prior=car.material
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
    uniforms:{...prior.uniforms,respray:{value:new T.Color(colour).convertLinearToSRGB()},brake:{value:0}}})
  car.material=mat
  return mat.uniforms.brake as {value:number}
}

export function cloth(rows:V[][]){
  const g=new T.BufferGeometry()
  const ix:number[]=[],span=rows[0].length
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<span-1;j++){
    const a=i*span+j
    ix.push(a,a+span,a+1,a+span,a+span+1,a+1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
  g.userData.panel=[rows.length-1,span-1]
  g.setIndex(ix);g.computeVertexNormals()
  return g
}
function through(points:V[],t:number):V{
  const f=Math.max(0,Math.min(.999999,t))*(points.length-1),i=Math.floor(f)
  return points[i].map((v,k)=>v+(points[i+1][k]-v)*(f-i)) as V
}
const link=new T.CylinderGeometry(1,1,1,6)
function curve(k:Kit,m:number|T.Material,points:V[],width:number){
  for(let i=1;i<points.length;i++)k.line(m,points[i-1],points[i],width,link)
}
export function face(root:T.Group,c:CanvasRenderingContext2D,size:[number,number],at:V,yaw:number){
  const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  const item=make(root,new T.PlaneGeometry(...size),new T.MeshBasicMaterial({map:t,transparent:true,alphaTest:.25}),...at)
  item.rotation.y=yaw
  return item
}
export function word(c:CanvasRenderingContext2D,text:string,x:number,y:number,max:number,font:string,color:string) {
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.font=font;c.fillText(text,x,y,max)
}

export function numberPlates(root:T.Group,a:number,b:number,front=.481,back=.615){
  const plates=[-1,1].map(s=>{
    const c=gridCanvas(256,64)
    c.scale(256/384,64/92)
    const item=face(root,c,[.483,.12],[s>0?a:b,s>0?front:back,0],s*Math.PI/2)
    item.name='Plate'
    return {c,item,s}
  })
  return (code:string)=>{
    for(const {s,c,item} of plates){
      c.fillStyle='#15191a';c.fillRect(0,0,384,92)
      c.fillStyle=s>0?'#f1eee5':'#f6ba13';c.fillRect(3,3,378,86)
      word(c,code,192,50,343,'bold 77px Arial, sans-serif','#171813')
      for(const x of [16,366]){c.fillStyle='#767470';c.fillRect(x,44,5,5)}
      const material=item.material as T.MeshBasicMaterial
      material.map!.needsUpdate=true
    }
  }
}

const roller=new T.CylinderGeometry(1,1,1,28).rotateX(Math.PI*.5)
const distantRoller=new T.CylinderGeometry(1,1,1,14).rotateX(Math.PI*.5)
const rim=new T.TorusGeometry(1,.043,7,36)
const rings=new T.TorusGeometry(.838,.153,8,40)
export function wheelSet(studio:Studio,width:number,r:number,style:number){
  const root=new T.Group(),k=new Kit(root)
  const simple=new T.Group(),far=new Kit(simple)
  root.name='Axle'
  for(const s of [-1,1]){
    const z=(width*.5-.037)*s
    far.form(distantRoller,tire,[0,0,z-.094*s],[r,r,.204])
    far.form(distantRoller,0x696b6d,[0,0,z+.024*s],[.637*r,.637*r,.046])
    far.form(distantRoller,0x393b3d,[0,0,z+.051*s],[.279*r,.279*r,.025])
    k.form(roller,tire,[0,0,z-.094*s],[r,r,.194])
    k.form(rings,0x252526,[0,0,z-.021*s],[r,r,r])
    k.form(roller,0x111316,[0,0,z-.026*s],[.679*r,.679*r,.071])
    k.form(roller,0x565758,[0,0,z+.015*s],[.485*r,.485*r,.016])
    k.form(rim,0x48474a,[0,0,z+.024*s],[r*.555,r*.555,r*.67])
    k.form(rim,0x302f31,[0,0,z+.024*s],[r*.326,r*.326,r*.53])
    k.form(roller,0x303133,[0,0,z+.032*s],[.224*r,.224*r,.032])
    if(style===1||style===2)k.form(box,style===1?0x84332d:0x282729,[-r*.352,.071*r,z+.027*s],[r*.128,r*.37,.018],[0,0,-.14])
    k.form(rim,nickel,[0,0,z+.037*s],[r*.657,r*.657,r])
    const holes=style===0?11:style===1?5:style===2?6:8
    for(let i=0;i<holes;i++){
      const a=i*tau/holes
      if(style===0||style===3){
        k.form(roller,0x121717,[r*.45*Math.cos(a),r*.45*Math.sin(a),z+.045*s],[r*.07,r*.119,.017],[0,0,a])
      }else for(const b of style===1?[-.049,.049]:[0]){
        k.form(box,nickel,[r*.394*Math.cos(a+b),r*.394*Math.sin(a+b),z+.046*s],[.525*r,r*(style===1?.071:.133),.027],new T.Quaternion().setFromEuler(new T.Euler(0,.147*s,a+b*2,'ZYX')))
      }
    }
    if(style===0||style===3)k.form(roller,style===0?0x888c8d:0x828586,[0,0,z+.026*s],[r*.607,r*.607,.036])
    k.form(roller,0x838489,[0,0,z+.049*s],[r*.189,r*.189,.042])
    k.form(roller,0x24252a,[0,0,z+.071*s],[r*.08,r*.08,.021])
    for(let i=0;i<5;i++){
      const a=i*tau/5
      k.form(roller,0x383836,[Math.cos(a)*r*.119,Math.sin(a)*r*.119,z+.076*s],[r*.03,r*.03,.019])
    }
  }
  coat(root,k,studio)
  coat(simple,far,studio)
  const nearWheel=root.getObjectByName('Body') as T.Mesh
  const farWheel=simple.getObjectByName('Body') as T.Mesh
  distantGeometry.set(nearWheel.geometry,farWheel.geometry)
  root.name='Axle'
  return root
}
export type Style='classic'|'hybrid'|'people'|'coupe'|'small'|'cargo'|'suv'
type Pattern={length:number;width:number;roof:number;deck:number;r:number;wheels:number[];glass:number[];belt:number;rim:number;tip:number;sweep:number}
export const patterns:Record<Style,Pattern>={
 classic:{length:4.695,width:1.695,roof:1.515,deck:.891,r:.306,wheels:[-1.33,1.35],glass:[-1.535,-1.047,.62,1.25],belt:.952,rim:0,tip:.762,sweep:.042},
 hybrid:{length:4.4,width:1.695,roof:1.88,deck:1.059,r:.311,wheels:[-1.508,1.232],glass:[-2.146,-1.76,.588,1.31],belt:1.003,rim:3,tip:.84,sweep:.059},
 people:{length:4.995,width:1.85,roof:1.945,deck:1.134,r:.351,wheels:[-1.573,1.427],glass:[-2.426,-2.058,.747,1.903],belt:1.086,rim:1,tip:.844,sweep:.121},
 coupe:{length:4.836,width:1.916,roof:1.446,deck:1.045,r:.349,wheels:[-1.378,1.507],glass:[-1.914,-.858,.188,1.317],belt:.973,rim:1,tip:.661,sweep:.169},
 small:{length:3.843,width:1.676,roof:1.523,deck:1.04,r:.296,wheels:[-1.252,1.283],glass:[-1.742,-1.402,.404,1.456],belt:.923,rim:0,tip:.705,sweep:.155},
 cargo:{length:4.88,width:1.855,roof:2.053,deck:.98,r:.334,wheels:[-1.443,1.31],glass:[-2.421,-2.144,1.407,2.281],belt:1.028,rim:3,tip:.886,sweep:.029},
 suv:{length:4.63,width:1.858,roof:1.681,deck:1.07,r:.347,wheels:[-1.417,1.279],glass:[-2.219,-1.733,.401,1.39],belt:1.057,rim:2,tip:.819,sweep:.097},
}

type Point=(t:number)=>V
type Mat=number|T.Material
const mix=T.MathUtils.lerp
const fade=T.MathUtils.smoothstep
const samples=(n:number)=>Array.from({length:n+1},(_,i)=>i/n)
const rr=(v:number)=>v*v
const bell=(t:number,p:number,w:number)=>Math.exp(-rr((t-p)/w))
const cubic=(a:number,b:number,c:number,d:number,s:number)=>a*(1-s)**3+3*b*s*(1-s)**2+3*c*s*s*(1-s)+d*s**3
const arcTube=(n:number,points:V[],r:number)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,r,6,false)

export function car(studio:Studio,style:Style){
  const root=new T.Group(),k=new Kit(root)
  const {length,width,roof,deck,r,wheels,glass,belt,rim,tip,sweep}=patterns[style]
  const [c0,c1,c2,c3]=glass
  const hybrid=style==='hybrid',classic=style==='classic',people=style==='people'
  const cab=hybrid||classic,high=people||style==='cargo'||hybrid
  const van=style==='cargo',estate=style==='suv'||style==='small',fast=style==='coupe'
  const shoulder=van?.884:high?.845:classic?.806:estate?.786:.731
  const inset=van?.095:high?.147:classic?.123:fast?.298:.224
  const h=length*.5,w=width*.5
  const chrome=cab?0xb0b1af:nickel
  const silver=0xcccecd
  const coach=cab?silver:enamel
  const sill=van?.233:style==='suv'?.253:people?.147:hybrid?.196:.169
  const faceRadius=Math.min(h-wheels[1]-r-.102,classic?.215:van?.272:fast?.569:.466)
  const tailRadius=Math.min(h+wheels[0]-r-.103,classic?.196:high?.229:.373)
  const west=-h+tailRadius,east=h-faceRadius
  const smooth=classic?.36:van?.76:1
  const pitch=(x:number)=>belt-(x/length)*sweep*.76
  const bonnet=(x:number)=>{
    if(x<c0)return mix(pitch(c0),deck,Math.pow((c0-x)/(h+c0),2.1))
    if(x<c3)return pitch(x)
    const t=Math.min(1,(x-c3)/(h-c3))
    return pitch(c3)+(tip-pitch(c3))*(1-Math.sqrt(Math.max(0,1-t*t*.994)))
  }
  const arch=(x:number)=>Math.min(...wheels.map(a=>Math.abs(a-x)))
  const wheelCut=r+.054
  const widthAt=(x:number)=>w-.014*rr(x/h)-.016*Math.pow(x/h,6)+.015*bell(arch(x),.048,.285)
  const base=(x:number)=>arch(x)<wheelCut?r+Math.sqrt(wheelCut*wheelCut-rr(arch(x))):sill+.032*rr(x/h)
  const top=(x:number)=>bonnet(x)-.056
  const lower=(x:number,t:number)=>mix(base(x),top(x),t)
  function line(m:Mat,func:Point,r:number,count=12){
    k.form(arcTube(count,samples(Math.max(5,Math.floor(count/2))).map(func),r),m,pos)
  }
  function panel(m:Mat,fn:(u:number,v:number)=>V,nu:number,nv:number){
    k.form(cloth(samples(nu).map(u=>samples(nv).map(v=>fn(u,v)))),m,pos)
  }
  const margin=(x:number,t:number)=>
    widthAt(x)-.097*Math.exp(-t*14)-.029*bell(t,.38,.27)+.008*bell(t,.765,.096)
    -.064*Math.pow(t,8)-.014*bell(t,.86,.041)
  const lift=(t:number)=>.039*(1-t)**3+.047*t**6
  const facePoint=(s:number,u:number,v:number,push=0):V=>{
    const front=s>0,rad=front?faceRadius:tailRadius,x=front?east:west
    const sin=Math.sin(u*Math.PI/2)
    const nose=.21*rr(sin)+.79*(1-Math.sqrt(Math.max(0,1-Math.abs(sin)**(classic?9:4.5))))
    const X=s*(h-rad*nose-(lift(v)-.019*bell(v,.365,.116))*(1-nose)+push)
    const Y=mix(lower(x,v),mix(sill+.051,front?tip:deck,v),1-nose)
    return [X,Y,sin*margin(x,v)]
  }
  const transverse=(s:number,z:number,t:number,push=.005)=>facePoint(s,Math.asin(Math.max(-.999,Math.min(.999,z)))*2/Math.PI,t,push)
  const sideAt=(x:number,t:number,s:number,d=0):V=>[x,lower(x,t),s*(margin(x,t)+d)]
  // Side loft clears the actual tyre. The two rounded ends have the same
  // section and share the shoulder, rocker and bumper heights with it.
  const knots=[0,.023,.061,.139,.265,.357,.463,.56,.682,.743,.787,.84,.875,.914,.954,.977,1]
  const xs=[...samples(29).map(t=>mix(west,east,t))]
  for(const wheel of wheels){
    for(let i=0;i<=22;i++)xs.push(wheel+Math.cos(i*Math.PI/22)*(wheelCut-.00002))
    xs.push(wheel-wheelCut-.001,wheel+wheelCut+.001)
  }
  xs.sort((a,b)=>a-b)
  k.block(0x111417,0,sill+.055,0,length-.53,.099,width-.382)
  const bumper=hybrid?0x303337:0x25272b
  for(const s of [-1,1]){
    const count=32
    const edge=hybrid?(s<0?.485:.49):classic?.318:van?.251:estate?.156:.076
    for(const [a,b,m] of [[0,edge,bumper],[edge,1,enamel]] as const){
      const ts=[a,...knots.filter(t=>t>a&&t<b),b]
      k.form(cloth(samples(count).map(u=>ts.map(v=>facePoint(s,2*u-1,v)))),m,pos)
    }
    // Lip and lower air intake follow the fender curvature.
    line(trim,u=>transverse(s,u*1.93-.965,edge,.012),classic?.027:.011,26)
    if(classic||hybrid)line(0x191b20,u=>transverse(s,u*1.944-.972,edge-.086,.011),.032,26)
    if(s>0){
      panel(trim,(u,v)=>transverse(1,(u-.5)*1.298,mix(.117,.241,v),.006),14,3)
      for(let j=0;j<3;j++)line(0x414347,u=>transverse(1,(u-.5)*1.213,.137+.047*j,.017),.007)
    }
    // Hood and trunk lids wrap into the outer fender. A more pronounced
    // ridge over the axle keeps the headlights below the leading edge.
    const lid=(v:number,u:number):V=>{
      const nose=facePoint(1,u,1),tail=facePoint(-1,u,1)
      const x=mix(tail[0],nose[0],v),z=Math.sin(u*Math.PI/2)
      const f=x>0?fade(x,east-.32,nose[0]):fade(-x,-west+.011,-tail[0])
      const rounding=1-z*z
      const h1=top(x)+.048*Math.sqrt(Math.max(0,rounding))+.021*rounding+
        (.017*smooth*bell(Math.abs(z),.768,.171)+.002)*bell(arch(x),0,.553)
      const y=mix(h1,x>0?nose[1]:tail[1],f)*(.982+.018*rounding)+top(x)*.018*rr(z)
      const Z=z*mix(margin(x,1),margin(x>0?east:west,1),f)
      return [x,y,Z]
    }
    if(s===1){
      // Terminate the bonnet at the cowl and the boot at the rear glass.
      // A continuous metal sheet here would cut through the seats.
      for(const side of [-1,1]){
        function endCap(u:number,v:number):V{
          const edge=pane(side,u,0),a=facePoint(-1,u,1),b=facePoint(1,u,1)
          const edgeT=(edge[0]-a[0])/(b[0]-a[0])
          const t=mix(edgeT,side>0?1:0,v)
          const pt=lid(t,u),f=fade(v,0,.14)
          return [pt[0],mix(edge[1],pt[1],f),mix(edge[2],pt[2],f)]
        }
        panel(enamel,(u,v)=>endCap(2*u-1,.5-.5*Math.cos(v*Math.PI)),36,22)
        panel(0x212227,(u,v)=>{
          const p=pane(side,2*u-1,0)
          return [p[0]-v*side*(side>0?.44:.31),p[1]-.016-.11*v*v,p[2]*(1-v*.033)]
        },24,6)
      }
      for(const d of [-1,1])panel(enamel,(t,v)=>{
        const a=pane(-1,d,0),b=pane(1,d,0),x=mix(a[0],b[0],t)
        const z=mix(a[2],b[2],t)+d*.013*Math.sin(t*Math.PI)
        return [x,mix(top(x),mix(a[1],b[1],t),v),mix(d*margin(x,1),z,v)]
      },26,3)
      for(const d of [-1,1]){
        line(0x282728,u=>{
          const p=lid(mix((c3+h+.022)/length,.992,u),d*(.501-.036*u))
          p[1]+=.004;return p
        },.0048,20)
      }
    }
    // Continuous wheel opening trim and recessed black liners.
    const flank=xs.map(x=>knots.map(t=>sideAt(x,t,s)))
    k.form(cloth(flank),enamel,pos)
    for(const wheel of wheels){
      const wheelPoint=(u:number,d:number):V=>{
        const a=Math.PI*u,rad=wheelCut+d,x=wheel+Math.cos(a)*rad
        return [x,r+Math.sin(a)*rad,(widthAt(x)+.017-.036*(d/.049)**2)*s]
      }
      panel(estate?trim:enamel,(t,v)=>wheelPoint(t,mix(-.011,.048,v)),26,4)
      panel(tire,(u,v)=>{
        const [x,y,z]=wheelPoint(u,-.005)
        return [x,y,mix(z,s*(w-.22),v)]
      },21,1)
      line(estate?0x444647:enamel,t=>wheelPoint(t,.018),.012,24)
      k.form(roller,0x111318,[wheel,r,(w-.186)*s],[r+.021,r+.021,.119])
    }
    for(const [a,b] of [[west,wheels[0]-wheelCut-.012],[wheels[0]+wheelCut+.016,wheels[1]-wheelCut-.014],[wheels[1]+wheelCut+.012,east]]){
      if(b<a+.007)continue
      if(hybrid&&(a===west||b===east)){
        panel(bumper,(u,v)=>sideAt(mix(a,b,u),v*(a===west?.485:.49),s,.007),8,9)
      }
      line(cab?trim:enamel,u=>sideAt(mix(a,b,u),.36,s,.009),classic?.037:.014)
      if(classic)line(0x8c908e,u=>sideAt(mix(a,b,u),.392,s,.031),.008)
      line(estate?trim:enamel,u=>sideAt(mix(a,b,u),.094,s,.002),.026)
      if(!van&&!cab)line(nickel,u=>sideAt(mix(a,b,u),.123,s,.014),.008)
    }
    const post=van?.228:hybrid?-.057:classic?-.127:-.223
    const seams=van?[post,c3-.36]:[hybrid?-1.153:Math.max(west+.074,c0+.237),post,Math.min(c3-.217,east-.086)]
    for(const x of seams)line(0x201f22,u=>sideAt(x-.038*Math.sin(u*Math.PI),mix(.103,1,u),s,.0025),.005,14)
    for(const x of [hybrid?-.932:Math.max(c0+.427,wheels[0]+.348),post+.206]){
      if(van&&x<0)continue
      const [X,Y,Z]=sideAt(x,.836,s,.004)
      k.orb(0x262529,X,Y,Z,.112,.039,.019)
      k.orb(high||cab?nickel:enamel,X,Y+.012,Z+.029*s,.103,.022,.022)
    }
  }


  // A family of longitudinal cubic sections wraps the glass onto the
  // shoulder. At t=1 their tangents continue along the curved roof panel.
  function pane(s:number,u:number,t:number):V{
    const z=Math.sin(u*Math.PI*.5),q=z*z
    const front=s>0
    const foot=front?c3:c0
    const anchor=front?c2:c1
    const drop=front?inset:Math.min(h+foot-.012+inset,.205)
    const baseX=foot-s*drop*q
    const bend=front?(van?.155:people?.279:.202):(classic?.106:fast?.278:high?.121:.157)
    const x=cubic(baseX,baseX-s*Math.abs(foot-anchor)*.264,anchor+s*bend,anchor,t)
    const height=roof-.015-(front?.045:.032)-.074*q*q
    const baseY=pitch(foot)+.009-.081*q*q
    const rise=height-baseY
    const y=cubic(baseY,baseY+rise*(fast?.419:.589),height-.023,height,t)
    const wide=mix(margin(baseX,1),w*shoulder,Math.pow(t,high?1.62:1.24))
    return [x,y,z*wide]
  }
  for(const s of [-1,1]){
    const front=s>0
    const cap=front?.722:high?.706:.693
    panel(metal,(u,v)=>pane(s,u*1.389-.6945,v*(cap+.01)),24,11)
    // Outer frame and roof radius span the curved top of the windscreen.
    panel(coach,(u,v)=>pane(s,u*2-1,mix(cap,1,v)),24,6)
    line(trim,u=>pane(s,1.393*(u-.5),cap),.018,32)
    line(trim,u=>pane(s,u*2-1,.021),.015,28)
    if(front){
      for(const t of [-1,1]){
        line(trim,u=>{
          const p=pane(1,.283*t+mix(-.19,.19,u),.047+.039*u);p[0]+=.014;return p
        },.008,14)
        k.line(trim,pane(1,t*.281,.015),pane(1,t*.34,.074),.009,link)
      }
    }else if(high||estate){
      line(bright,u=>pane(-1,(u-.5)*.525,.728),.012,7)
      line(0x232323,u=>{
        const p=pane(-1,(u-.5)*.626,.103);p[0]-=.023;return p
      },.015,11)
    }
    for(const d of [-1,1]){
      panel(coach,(u,v)=>pane(s,d*(.693+u*.307),v*cap),9,18)
      line(trim,u=>pane(s,d*.686,u*cap),.017,26)
      if(!front&&hybrid)panel(enamel,(u,v)=>{const p=pane(-1,d*(.698+u*.277),v*.947);p[0]-=.011;p[2]+=.009*d;return p},8,16)
    }
  }
  function roofLine(u:number,v:number):V{
    const a=pane(-1,u,1),b=pane(1,u,1)
    return [mix(a[0],b[0],v),mix(a[1],b[1],v)+.047*Math.sin(v*Math.PI),mix(a[2],b[2],v)+Math.sin(u*Math.PI*.5)*.027*Math.sin(v*Math.PI)]
  }
  panel(coach,(u,v)=>roofLine(2*u-1,v),23,14)
  for(const d of [-1,1]){
    function window(u:number,t:number):V{
      const a=pane(-1,d,t),b=pane(1,d,t)
      const curve=Math.sin(u*Math.PI)
      const shift=.013*(1-t)+.027*t
      const center=van?.228:hybrid?-.057:classic?-.127:-.223
      const ratio=(center-a[0]-.036*t)/(b[0]-a[0])
      const split=van?.565:high?.601:.48
      const W=u<split?u*ratio/split:ratio+(u-split)*(1-ratio)/(1-split)
      return [mix(a[0],b[0],W),mix(a[1],b[1],u)+curve*.047*t*t,mix(a[2],b[2],u)+d*shift*curve]
    }
    const posts=van?[.565]:high?[.265,.601]:[.48]
    // Window corners are radiused in their own curved surface. The outer
    // reveals take body colour around the tinted, gasketed inset.
    const partitions=[0,...posts,1]
    for(let j=0;j<partitions.length-1;j++){
      const lo=partitions[j],hi=partitions[j+1]
      const fill=van&&j===0
      const bottom=hybrid?.076:.059,head=high?.72:.69
      const from=(t:number)=>lo+(j===0?(classic?.045:hybrid?.069:high?.043:fast?.145:.089):hybrid?.024:.019)+(j===0?(fast?.121:classic?.049:estate?.087:.023):.003)*rr(t)
      const end=(t:number)=>hi-(hi===1?(classic?.011:hybrid?.031:.022):hybrid?.025:.015)-.008*rr(t)
      function edge(side:number,u:number){
        const adjust=u<.136?.136-u:u>.786?u-.786:0
        const rad=adjust/(u<.136?.136:.215)
        return (side<0?from(u):end(u))-side*(hybrid?.022:classic?.025:.041)*(1-Math.sqrt(Math.max(0,1-rad*rad)))
      }
      if(!fill){
        const layers=[0,.024,.066,.13,.206,.355,.493,.619,.771,.86,.918,.968,1]
        const rows=layers.map(u=>samples(8).map(v=>window(mix(edge(-1,u),edge(1,u),v),mix(bottom,head,u))))
        k.form(cloth(rows),metal,pos)
        for(const [m,ls] of [[trim,rows[0]],[trim,rows.at(-1)!]] as const)curve(k,m,ls,.022)
        for(const q of [-1,1]){
          const shell=layers.map(u=>[window(q<0?lo:hi,mix(bottom,head,u)),window(edge(q,u),mix(bottom,head,u))])
          k.form(cloth(shell),coach,pos)
          curve(k,trim,shell.map(r=>r[1]),.017)
        }
      }else panel(enamel,(u,v)=>window(mix(lo,hi,u),v),9,10)
    }
    panel(coach,(u,v)=>window(u,mix(high?.72:.69,1,v)),28,7)
    panel(cab?enamel:coach,(u,v)=>window(u,(hybrid?.076:.059)*v),22,2)
    line(nickel,u=>window(u,.058),.013,27)
    line(coach,u=>window(u,.995),.017,23)
    for(const u of posts)line(cab?silver:trim,v=>window(u,.065+.668*v),.012,16)
    if(hybrid||people){
      const x1=hybrid?-.951:-1.213,x2=hybrid?-1.827:-2.137
      for(const [h,c,r] of [[.842,0x22272b,.016],[.872,0x858487,.005]]){
        line(c,t=>{
          const x=mix(x2,x1,t),p=sideAt(x,h,d,.014)
          return [x,pitch(x)-.143+(h-.842)*.43+Math.pow(t,7)*.017,p[2]]
        },r,23)
      }
    }
    const stalk=classic?c3-.312:hybrid?h-.685:c3-.451
    const mirrorY=hybrid?bonnet(stalk)+.161:pitch(c3)+.134
    const mirrorW=hybrid?w+.019:w+.117
    k.line(trim,[stalk+.043,bonnet(stalk)-.059,(w-.136)*d],[stalk,mirrorY-.023,mirrorW*d],.029)
    k.orb(cab?trim:enamel,stalk,mirrorY,mirrorW*d,.089,.068,.121)
    k.orb(nickel,stalk-.055,mirrorY,mirrorW*d,.031,.052,.093)
    k.orb(0xededce,stalk+.061,mirrorY-.011,(mirrorW+.047)*d,.021,.012,.074)
    if(style==='suv'||people){
      line(0x4c4e4c,t=>{const p=roofLine(d*.591,mix(.079,.92,t));p[1]+=.044;return p},.024,14)
    }
  }
  // Dashboard, right-hand driver and individual seat shapes.
  k.block(trim,(c0+c3)*.5,belt-.367,0,c3-c0-.28,.095,width*.714)
  for(const side of [-1,1])k.block(0x222326,(c0+c3)*.5,belt-.223,(w-.159)*side,c3-c0-.26,.326,.068)
  k.line(trim,[c3-.352,roof-.145,0],[c3-.402,roof-.237,0],.012)
  k.block(trim,c3-.412,roof-.235,0,.049,.067,.271)
  k.orb(0x23262b,c3-.461,pitch(c3)-.039,0,.226,.084,w*.678)
  for(const d of [-1,1]){
    for(const x of [0,Math.max(-1.304,c0+.43)]){
      k.orb(0x27282a,x,belt+.058,d*w*.481,.131,.214,.222)
      k.orb(0x24272a,x-.04,belt+.244,d*w*.481,.091,.124,.126)
    }
  }
  const xd=fast?.12:classic?.183:.272
  k.orb(0x35343a,xd,belt+.09,w*.46,.154,.222,.229)
  k.orb(0x8f6754,xd+.057,belt+(high?.375:.273),w*.46,.104,.131,.099)
  k.orb(0x18191b,xd+.023,belt+(high?.437:.347),w*.46,.112,.093,.107)
  k.form(new T.TorusGeometry(.133,.016,7,26),trim,[c3-.548,belt+.063,w*.431],[1,1,1],[0,1.343,0])
  k.line(trim,[c3-.546,belt+.061,w*.431],[c3-.24,belt-.048,w*.431],.032)


  // The light clusters and grilles deform over the same surfaces as the body.
  // Flat panels would visibly float in front of the rounded quarter panels.
  const grille=people?.687:hybrid?.602:classic?.548:fast?.446:.529
  if(!fast){
    const t=people?.876:cab?.894:.792
    const q=people?.178:hybrid?.335:.469
    const mouth=(u:number,v:number,lift:number)=>transverse(1,(u*2-1)*grille*(.876+.124*Math.sin(v*2.18)),mix(q,t,v),lift)
    panel(trim,(u,v)=>mouth(u,v,.011),21,9)
    const count=classic?10:people?9:7
    for(let j=0;j<count;j++){
      line(classic||people?nickel:0x696d71,u=>mouth(u,.081+.851*j/(count-1),.024),classic?.006:people?.015:.009,14)
    }
    for(const a of [0,1]){
      line(chrome,u=>mouth(u,a,.03),.014,24)
      line(chrome,u=>mouth(a,u,.026),.013,15)
    }
    if(hybrid)for(let i=0;i<8;i++)line(chrome,u=>mouth((i+1)/9,u,.023),.008)
    const [x,y]=mouth(.5,.64,.04)
    k.orb(nickel,x,y,0,.015,.043,.057)
    k.orb(0x1f2d32,x+.014,y,0,.007,.03,.035)
  }
  for(const s of [-1,1]){
    const boxy=cab||van
    const y0=boxy?.598:people?.63:fast?.612:style==='small'?.554:.532
    const y1=boxy?.914:style==='small'?.896:fast?.774:.834
    function head(u:number,v:number,lift:number){
      const a=mix(grille,boxy?.987:.999,u)
      return transverse(1,s*a,mix(y0,y1,v)+(boxy?.038:fast?.172:people?.136:style==='small'?.078:.056)*u-(boxy?0:fast?.094:.041)*(1-u)*v,lift)
    }
    panel(0x25292f,(u,v)=>head(u,v,.011),16,5)
    for(const a of [0,1]){
      line(nickel,u=>head(u,a,.026),.009,15)
      line(trim,u=>head(a,u,.022),.012,12)
    }
    if(cab||van){
      panel(0xccc9ba,(u,v)=>head(.04+.816*u,.08+.84*v,.019),14,5)
      panel(0xeb9932,(u,v)=>head(.852+.138*u,.158+.69*v,.023),5,4)
      for(let i=0;i<7;i++)line(0xa5a6a2,u=>head(.143+i*.104,.1+u*.821,.027),.004)
      panel(bright,(u,v)=>head(.102+u*.603,.296+.487*v,.033),11,3)
    }else{
      if(people||fast)line(bright,u=>head(u,people?.92:.836,.022),.015,21)
      if(!fast)line(bright,u=>head(u,.097+(people?.37:.148)*rr(u),.029),.009,17)
      if(style==='suv')line(bright,u=>head(.88,u,.034),.011,13)
      if(style==='small')panel(0xf3a637,(u,v)=>head(.83+.134*u,.19+.646*v,.027),5,5)
      for(const t of (style==='small'?[.384]:people?[.153,.367,.64]:[.211,.531])){
        const p=head(t,.436,.029)
        const f=style==='small'?1.429:people?.711:fast?.818:1
        k.orb(nickel,...p,.026,.047*f,.058*f)
        k.form(new T.SphereGeometry(1,16,9),bright,[p[0]+.019,p[1],p[2]],[.017,.025*f,.036*f])
      }
    }
    const [fx,fy,fz]=head(.38,.52,.067)
    k.glow(fx,fy,fz,classic||van?0xffe6bd:0xe0f1ff,.712,.334)
    if(!cab&&!van){
      panel(trim,(u,v)=>transverse(1,s*(.654+.247*u),.148+v*.224,.018),8,5)
      line(bright,u=>transverse(1,s*(.687+.176*u),.227,.035),.01,7)
    }
    const tall=hybrid||van,compact=style==='small'
    // Each lens follows the rear quarter. The van has a vertical lamp, the
    // hatch a swept wedge, the saloon separate ruby/amber chambers.
    const lens=(u:number,v:number,lift=.016)=>{
      const a=tall?.717:classic?.378:compact?.482:fast?.259:people?.308:.434
      const lo=tall?.472:classic?.483:people?.577:fast?.721:compact?.581:.675
      const rise=tall?.431:classic?.31:compact?.277:people?.236:fast?.153:.21
      const x=mix(a+(compact?.068*rr(v):.03*(1-v)),.998,u)
      const y=lo+rise*v+(tall?-.021:classic?.007:compact?.059:fast?.048:.074)*u
        + (fast||compact?.096*(1-u)*(1-v):0)
      return transverse(-1,s*x,y,lift)
    }
    const shape=(color:number,a:number,b:number,c:number,d:number,lift:number,light=false)=>{
      const points=samples(16).map(t=>samples(5).map(v=>lens(mix(a,b,t),mix(c,d,v),lift)))
      k.form(cloth(points),color,pos,[1,1,1],[0,0,0],0xffffff,light)
    }
    shape(0x24171e,0,1,0,1,.014)
    shape(0x690909,.014,.988,.033,.977,.019)
    if(fast||compact||style==='suv'){
      // Thin light pipe that turns up into the corner.
      for(const z of [.18,.771]){
        line(0xb32019,u=>lens(.033+u*.929,z,.029),.012)
      }
      shape(0xdf1918,.041,.968,.653,.803,.037,true)
      if(compact)shape(0xfa281c,.857,.968,.236,.844,.037,true)
      if(fast)shape(0xde670d,.813,.966,.342,.435,.028)
      else shape(0xd1bfaa,.085,.536,.277,.423,.027)
    }else{
      const center=hybrid?.43:van?.57:classic?.572:.388
      shape(0xfa261a,.038,.952,.072,center-.139,.027,true)
      shape(0xdccdb3,.032,.95,center-.101,center+.105,.025)
      shape(0xf92018,.038,.95,center+.144,.929,.03,true)
      if(classic||van)shape(0xe59231,.671,.952,center-.101,center+.105,.028)
      for(let i=1;i<8;i++)line(0x9a2b29,u=>lens(i*.118,u*.228+center+.131,.032),.003,4)
      if(hybrid){
        // The vertical lamp sits on the red band up the D-pillar.
        function pillar(u:number,t:number){
          const p=pane(-1,s*(.644+.172*u),.015+.822*t)
          p[0]-=.027;p[2]+=.014*s;return p
        }
        panel(0x84161b,pillar,6,16)
        line(0xde221c,t=>pillar(.655,t),.014,14)
      }
    }
    const [x,y,z]=lens(.677,.798,.059)
    k.glow(x,y,z,0xff271a,.586,.223)
    const tail=(u:number,t:number,d=.011)=>transverse(-1,u*s,t,d)
    const from=hybrid?.64:van?.665:classic?.323:fast?.207:people?.253:.372
    line(0x392a28,v=>tail(from+.018*rr(1-v),mix(hybrid?.493:classic?.389:.431,1,v),.003),.004,18)
    if(high||estate){
      line(0x323034,t=>tail(.037+t*.317,.745,.031),.019,17)
      line(nickel,t=>tail(t*(hybrid?.493:.409),.784,.043),.017,17)
    }
    // The lower step and its two small red reflectors wrap around the bumper.
    const crease=hybrid?.485:classic?.327:van?.274:fast?.279:.357
    line(0x292b2e,t=>tail(.951*t,crease,.006),.009,22)
    if(!van){
      panel(0x212427,(a,b)=>tail(a*.891,.014+(.11+.09*(a**4))*b,.006),18,4)
      line(0x98291b,t=>tail(.621+.228*t,crease-.096+.017*t,.022),.014,11)
    }
    if(!classic){
      for(const u of [.401,.847]){
        const [x,y,z]=tail(u,crease-.047,.019)
        k.orb(0x303336,x,y,z,.007,.014,.014)
      }
    }
  }
  // Recessed plate wells, latch and a small unbranded metal medallion.
  const plateY=deck-(hybrid?.326:fast?.351:van?.297:.275)
  const insetHeight=(plateY-(sill+.051))/(deck-(sill+.051))
  panel(0x29292d,(u,v)=>transverse(-1,(u-.5)*(.734+.041*v),insetHeight+(.244/(deck-sill))*(v-.5),.009),20,7)
  k.block(0x151719,h+.019,.459,0,.071,.148,.514)
  k.block(0x18191b,-h-.001,plateY,0,.053,.146,.512)
  k.orb(nickel,-h-.016,deck-.091,0,.023,.032,.049)
  k.orb(0x2d3438,-h-.035,deck-.091,0,.009,.022,.034)
  if(high||estate){
    line(0x24282d,u=>{const p=pane(-1,(u-.5)*1.253,.073);p[0]-=.031;return p},.012,24)
    line(0xb0231f,u=>{const p=pane(-1,(u-.5)*.369,.71);p[0]-=.039;return p},.013,12)
  }
  if(hybrid)line(0xad2124,u=>{const p=pane(-1,(u-.5)*1.467,.871);p[0]-=.019;return p},.034,26)
  if(cab)taxiLivery(root,k,style,w,roof,belt)
  shade(root,0,0,length*1.26,width*1.586,.92,.035)
  shade(root,-.023,0,length*1.153,width*1.216,.64,.039)
  coat(root,k,studio)
  const axle=wheelSet(studio,width,r,rim)
  for(const a of wheels){
    const p=axle.clone()
    p.position.set(a,r,0);root.add(p)
    shade(root,a,w-.112,.627,.393,.87,.028)
    shade(root,a,-w+.112,.627,.393,.87,.028)
  }
  root.name=style
  return root
}
function taxiLivery(root:T.Group,k:Kit,style:Style,w:number,y:number,belt:number){
  const old=style==='classic'
  const cx=old?-.277:-.632
  k.block(0x313338,cx,y+.024,0,.326,.047,.648)
  const row:V[][]=[]
  for(const [dy,span,width] of [[.031,.146,.353],[.166,.099,.341],[.213,.076,.307]]){
    row.push([[cx-span,y+dy,-width],[cx-span,y+dy,width],[cx+span,y+dy,width],[cx+span,y+dy,-width],[cx-span,y+dy,-width]])
  }
  row.push([[cx,y+.219,0],[cx,y+.219,0],[cx,y+.219,0],[cx,y+.219,0],[cx,y+.219,0]])
  k.form(cloth(row),bright,pos)
  for(const s of [-1,1]){
    const sign=gridCanvas(512,144)
    sign.fillStyle='#fff9e8';sign.fillRect(0,0,512,144)
    word(sign,'TAXI',256,79,493,'900 147px Arial, sans-serif','#b41216')
    const panel=face(root,sign,[.606,.133],[cx+.125*s,y+.123,0],Math.PI*.5*s)
    panel.rotateX(-.345)
    const door=gridCanvas(512,224)
    word(door,'的 士',256,66,473,'bold 115px sans-serif','#fffdf3')
    word(door,'T A X I',256,174,432,'bold 106px Arial, sans-serif','#fffdf3')
    face(root,door,[.513,.267],[old?-.618:-.593,belt-.306,s*(w+.002)],s<0?Math.PI:0)
    const badge=gridCanvas(194,194)
    badge.strokeStyle='#effaff';badge.fillStyle='#26826c';badge.lineWidth=6
    badge.beginPath();badge.arc(97,97,87,0,tau);badge.fill();badge.stroke()
    word(badge,old?'5':'4',97,75,122,'bold 105px Arial','#ffffff')
    word(badge,'S E A T S',97,143,127,'bold 24px Arial','#ffffff')
    face(root,badge,[.146,.146],[-.313,belt-.163,s*(w+.009)],s<0?Math.PI:0)
    if(s<0)face(root,badge,[.167,.167],[old?2.337:2.18,.405,-.487],Math.PI*.538)
  }
  k.block(trim,old?.676:.881,belt+.121,-.471,.067,.119,.26)
  k.lit(0xff2d1e,old?.717:.928,belt+.131,-.471,.012,.079,.196)
}
