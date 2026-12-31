import * as T from 'three'
import { Kit, joint, make, metal, tau, type V } from '../model'
import { gridCanvas } from './surface'
import { random } from '../world'
import type { Light } from './weather'
import { cast } from './shade'
import { mapResidency } from './residency'

// The measured frontage of iSquare, west side of Nathan Road. Fit the joinery
// to the lower two storeys, leaving the upper floors to the surveyed mesh.
// Interiors are an interpretation. They do not advertise the current tenants.
const angle=-Math.PI/2+.059
const ox=-251.377,oz=383
// Only the 66 m shop window is solid. Extending it as an infinite plane
// used to snap other streets at this latitude onto Nathan Road.
export function arcadeWall(walls:import('./atlas').Walls){
  const x=(z:number)=>ox+.059*(z-oz)-.947
  walls.add(x(355.8),355.8,x(421.5),421.5)
}
function shopSign(name:string,caption:string,color:string,bg:string) {
  const c=gridCanvas(1200,204)
  c.fillStyle=bg;c.fillRect(0,0,1200,204)
  c.fillStyle=color;c.textBaseline='middle';c.textAlign='center'
  c.shadowBlur=9;c.shadowColor=color+'4f'
  c.font='600 107px "Songti TC", serif'
  c.fillText(name,600,caption?77:108,1133)
  if(caption){
    c.font='500 36px Georgia, serif'
    c.fillText(caption,600,161,1120)
  }
  const t=new T.CanvasTexture(c.canvas)
  t.anisotropy=8;t.colorSpace=T.SRGBColorSpace
  return new T.MeshBasicMaterial({map:t})
}

const vglass=`
uniform mat4 projector;
varying vec4 pt;
varying vec3 P;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;
 pt=projector*vec4(P,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fglass=`
uniform sampler2D shopMirror;
uniform float sun,fade;
varying vec4 pt;
varying vec3 P;
void main(){
 vec3 n=vec3(-.99826,0.,.05897);
 vec3 v=normalize(cameraPosition-P);
 float f=1.-abs(dot(n,v));
 vec2 uv=pt.xy/max(.001,pt.w)*.5+.5;
 float edge=smoothstep(.001,.082,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
 float section=fract((P.z-383.)*.7);
 vec2 arc=vec2(.0021*cos(6.283*section),.0019*sin(P.y*3.127));
 vec3 outside=texture2D(shopMirror,clamp(uv+arc,.001,.999)).rgb;
 vec3 cool=mix(vec3(.08,.172,.218),vec3(.27,.435,.554),sun);
 float amount=fade*edge*step(.0,pt.w);
 vec3 tint=mix(cool,vec3(.041,.068,.078)+outside*vec3(.85,.969,1.076),amount);
 gl_FragColor=vec4(tint,.186+.432*pow(f,1.83)+.087*sun);
}`
function glassView(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,front:T.Group,light:Light) {
  const normal=new T.Vector3(Math.sin(angle),0,Math.cos(angle))
  const origin=front.position.clone().addScaledVector(normal,.951)
  const mirror=new T.PerspectiveCamera(),axis=new T.Vector3()
  const projector=new T.Matrix4()
  const target=new T.WebGLRenderTarget(4,4)
  const clip=new T.Plane(),equation=new T.Vector4(),corner=new T.Vector4()
  const last=new T.Vector3(999,0,0),dir=new T.Vector3()
  let prev=-1e6
  const fade={value:0}
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,vertexShader:vglass,fragmentShader:fglass,
    uniforms:{sun:light.sun,shopMirror:{value:target.texture},projector:{value:projector},fade}
  })
  const update=(ms:number,force:boolean)=>{
    const pos=camera.position
    const offset=normal.dot(axis.subVectors(pos,origin))
    const dist=Math.hypot(pos.x-ox, pos.y-6, Math.max(0,Math.abs(pos.z-388)-34))
    front.visible=dist<163
    const isPhone=innerWidth<750
    fade.value=T.MathUtils.clamp((67-dist)/22,0,1)
    if(fade.value<=0||offset<.11)return
    camera.getWorldDirection(axis)
    if(axis.dot(normal)>.78)return
    if(!force&&ms-prev<(isPhone?133:64))return
    if(!force&&pos.distanceToSquared(last)<.001&&axis.dot(dir)>.99992&&ms-prev<130)return
    prev=ms;last.copy(pos);dir.copy(axis)
    mirror.position.copy(pos).addScaledVector(normal,-2*offset)
    mirror.lookAt(axis.reflect(normal).add(mirror.position))
    mirror.aspect=camera.aspect;mirror.fov=Math.min(139,camera.fov*1.083+2.)
    mirror.near=.06;mirror.far=6500
    mirror.updateMatrixWorld();mirror.updateProjectionMatrix()
    // Oblique near plane at the glass stops interior faces obscuring the street.
    clip.setFromNormalAndCoplanarPoint(normal,origin).applyMatrix4(mirror.matrixWorldInverse)
    equation.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant)
    const m=mirror.projectionMatrix.elements
    corner.set(Math.sign(equation.x)/m[0],Math.sign(equation.y)/m[5],-1,(1+m[10])/m[14])
    const dot=equation.dot(corner)
    if(dot<.0001)return
    equation.multiplyScalar(2/dot)
    m[2]=equation.x;m[6]=equation.y;m[10]=equation.z+1;m[14]=equation.w
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    projector.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const w=isPhone?336:692
    target.setSize(w,Math.min(694,Math.round(w/camera.aspect)))
    front.visible=false
    const previous=renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene,mirror)
    }finally{
      renderer.setRenderTarget(previous)
      front.visible=true
    }
  }
  return {material,update}
}

export function arcade(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,light:Light) {
  const group=joint(scene,ox,5,oz)
  group.rotation.y=angle
  const mirror=glassView(renderer,scene,camera,group,light)
  const k=new Kit(group),rng=random(20)
  const maps:T.Texture[]=[]
  const dark=0x242626,brass=0xb99456,granite=0x6c6864
  const strip=0xffeab2,aluminium=0x74787a
  const geometry=new T.PlaneGeometry(1,1)
  function pane(x:number,y:number,z:number,w:number,h:number,material:T.Material){
    const p=make(group,geometry,material,x,y,z)
    p.scale.set(w,h,1)
  }
  function label(x:number,w:number,y:number,h:number,name:string,caption:string,color:string,bg:string,z=1.036) {
    const sign=shopSign(name,caption,color,bg)
    maps.push(sign.map!)
    pane(x,y,z,w,h,sign)
  }
  // Curtain wall: rolled aluminium mullions, recessed glass and a lit
  // entrance band. The upper shop floors follow the actual podium plane.
  for(let floor=0;floor<6;floor++){
    const cy=12.38+floor*5.72
    for(let j=0;j<29;j++){
      const xx=-43.285+(j+.5)*3.061
      k.block([0x28404d,0x233b4a,0x314658,0x243647][Math.floor(rng()*4)],xx,cy,.154,3.059,5.71,.155)
      if(rng()<.46)k.lit(floor===0?0x647275:rng()>.6?0x495b64:0x555552,xx,cy+.209,.278,2.969,3.327,.066)
      if(rng()>.37){
        k.lit(rng()>.75?0xb09e88:0x8c99ab,xx,cy+1.276,.321,2.718,.063,.034)
        for(let l=0;l<3;l++)k.block(0x354655,xx+(l-1)*.7,cy+.24,.321,.052,2.067,.029)
      }
      for(const yy of [cy-2.8,cy-1.497,cy+1.737]){
        k.block(0x6b7178,xx,yy,.368,3.08,.067,.246)
      }
      k.block(0x4c555d,xx-1.531,cy,.419,.092,5.729,.367)
      k.block(0x899199,xx-1.531,cy,.607,.019,5.722,.046)
    }
    pane(1.11,cy,.636,88.8,5.689,mirror.material)
  }
  k.block(0x131c29,1.134,9.944,.744,88.77,.424,.42)
  for(let j=0;j<38;j++)k.lit(0x7399cc,-42.11+j*2.31,9.839,.957,1.773,.037,.049)
  const stone=0xb7aaa0
  const min=-27,max=38,count=34
  // Upper storey, recessed horizontal mullions, cap flashings and tie rods.
  for(let j=0;j<count;j++){
    const w=(max-min)/count,x=min+(j+.5)*w
    k.block(j%6?0x24414c:0x36474c,x,7.16,.159,w-.016,4.78,.145)
    k.block(0x777778,x-w*.5,7.16,.39,.049,4.82,.349)
    for(const y of [5,6.25,8.88,9.58])
      k.block(0x494c4d,x,y,.402,w,.073,.123)
    if(j%4!==1){
      k.lit(j%3===1?0xa7987d:0x647982,x,8.48,.266,w-.25,.049,.04)
      k.block(j%3===1?0x645951:0x333944,x,8.65,.264,w-.16,.525,.038)
    }
    k.block(0x414345,x,4.549,1.011,w-.006,.115,1.706)
    k.block(aluminium,x-w*.5,4.62,1.011,.06,.18,1.846)
    k.block(metal,x,4.54,1.859,w,.097,.05)
    k.line(aluminium,[x,5.43,.43],[x,4.57,1.68],.017)
    k.line(metal,[x,4.9,1.152],[x,4.658,1.55],.035)
    k.lit(0xffecc8,x,4.479,1.57,w-.192,.032,.052)
    if(j%2===0)k.glow(x,4.338,1.54,0xffc778,1.9,.245)
  }
  pane(5.5,7.16,.51,65,4.78,mirror.material)
  for(const y of [4.81,9.6])k.block(aluminium,5.5,y,.519,65,.131,.263)
  for(const x of [-16.76,15.55]){
    const lit=x>0
    k.block(0x171e29,x,7.093,.725,13.821,3.293,.372)
    k.block(lit?0xb8c8d5:0x42697d,x,7.116,.941,13.604,3.044,.076)
    k.lit(lit?0xc52923:0xea4123,x-4.126,7.134,1.041,1.889,2.007,.204)
    label(x-4.126,1.834,7.168,1.828,'i','','#fffcf7','#d93728',1.151)
    label(x+1.625,8.171,7.131,1.949,'i S Q U A R E','國   際   廣   場','#f3ffff',lit?'#788889':'#1f414b',1.086)
    for(const u of [-1,1])for(const v of [-1,1])k.orb(metal,x+6.538*u,7.13+v*1.344,1.036,.068)
    k.lit(0xdbe7ed,x,8.611,1.024,13.61,.047,.059)
  }
  for(let j=0;j<2;j++){
    const x=j?33.5:-24.4
    k.block(dark,x,2.02,.227,5.41,4.61,.247)
    for(let i=0;i<6;i++){
      const u=x+(i-2.5)*.82
      k.block(0x303838,u,1.56,.391,.79,3.25,.04)
      k.line(metal,[u-.41,.16,.431],[u-.41,3.22,.431],.041)
      k.lit(0xb5c7af,u,2.914,.421,.777,.085,.047)
      k.block(metal,u,1.44,.53,.025,.355,.044)
    }
    k.block(0x384850,x,3.741,.78,5.27,.958,.47)
    label(x,4.992,3.711,.831,j?'尖沙咀站   R':'尖沙咀站   H','TSIM SHA TSUI STATION','#f4f7f3','#18354b')
    pane(x,1.647,.548,4.86,3.13,mirror.material)
    for(const side of [-1,1])k.block(stone,x+2.63*side,1.915,.536,.34,5.04,1.023)
    for(let i=0;i<3;i++)k.block(granite,x,.064+i*.062,1.017-i*.257,5.09,.15,1.175)
  }

  // Fascias, doors, glass cases, angled display cards and small pieces.
  const necklace=new T.TorusGeometry(.078,.007,4,20,Math.PI*1.516)
  const bust=new T.CylinderGeometry(.098,.157,.243,20)
  const band=new T.TorusGeometry(.079,.011,7,28)
  const dial=new T.CylinderGeometry(.058,.063,1,24).rotateX(Math.PI/2)
  const bays:[number,number,number,string,string][]=[
    [-21.6,-10.8,0,'時 計','T I M E P I E C E S'],
    [-10.8,12.5,1,'周  生  生','C H O W    S A N G    S A N G'],
    [12.5,20.8,2,'國 際 廣 場','i S Q U A R E'],
    [20.8,30.77,0,'鐘 錶 珠 寶','W A T C H E S    &    J E W E L L E R Y']
  ]
  for(const [a,b,mode,name,caption] of bays){
    const length=b-a,mid=(a+b)*.5,n=2*Math.floor(length/4)+1
    const width=length/n
    const door=Math.floor(n/2)
    const tint=mode===1?0x49342c:mode===2?0x3e4244:0x153137
    k.block(tint,mid,1.968,.192,length,5.12,.204)
    k.block(tint,mid,3.954,.587,length,1.034,.76)
    label(mid,Math.min(6,length*.812),3.901,.943,name,caption,'#fff1c8',mode===1?'#49342c':mode===2?'#3e4244':'#153137',.975)
    k.block(metal,mid,3.485,.967,length,.059,.064)
    k.block(metal,mid,4.417,.967,length,.059,.064)
    k.lit(strip,mid,3.43,.986,length-.12,.03,.063)
    for(const x of [a,b])k.block(stone,x,1.965,.684,.224,5.103,.934)
    for(let j=0;j<n;j++){
      const x=a+(j+.5)*width,isDoor=j===door||mode===2&&j===door+1
      const sep=[x-width*.5,x+width*.5]
      for(const s of sep){
        k.block(isDoor?metal:tint,s,1.62,.622,.084,3.645,.71)
        k.block(metal,s,1.62,.988,.02,3.65,.031)
      }
      if(isDoor){
        k.block(granite,x,.068,.728,width,.453,1.119)
        k.block(dark,x,1.72,.397,width-.083,3.415,.168)
        k.lit(0x788980,x,2.63,.492,width-.103,.083,.012)
        k.block(metal,x,1.747,.554,.035,3.415,.061)
        for(const side of [-1,1])k.line(metal,[x+side*.138,.87,.676],[x+side*.138,1.84,.676],.026)
        pane(x,1.829,.596,width-.065,3.22,mirror.material)
        k.block(aluminium,x,3.178,.638,width,.415,.547)
        k.lit(0xfffae7,x,2.948,.659,width-.337,.044,.102)
        continue
      }
      const darkCase=mode===0&&j%4===0
      const warm=mode===1||mode===0&&!darkCase
      k.block(dark,x,.115,.609,width,.858,.739)
      k.block(metal,x,.464,.981,width,.077,.024)
      k.block(darkCase?0x112528:mode===2?0x48555a:0x8b6b51,x,1.919,.34,width-.119,2.94,.094)
      k.lit(darkCase?0x91987f:warm?0xffdfb1:0xa0c6d9,x,2.167,.402,width-.3,1.764,.04)
      for(let i=0;i<5;i++){
        k.block(darkCase?brass:0xefd7b7,x+(i-2)*width*.165,2.089,.448,.025,1.951,.023)
      }
      k.block(darkCase?0x203739:0xb8a18c,x,.862,.626,width-.072,.633,.582)
      k.block(warm?0xd8b698:dark,x,1.227,.655,width-.197,.113,.554)
      k.lit(strip,x,1.092,.921,width-.274,.023,.036)
      k.block(brass,x,1.715,.921,width-.181,.036,.036)
      for(let m=-1;m<=1;m++){
        const xx=x+m*width*.256
        const scale=.7+rng()*.41
        k.block(m===0?0xd0b494:0x514b40,xx,1.321,.659,width*.231,.089,.358)
        const item=mode===0?(m?0:1):mode===2?1:(j+7+m)%3
        const gold=rng()<.45?0xe0e6eb:0xe0b262
        if(item===0){
          const band=m?0x322d2b:0xb59d82
          k.block(band,xx,1.512,.675,.091,.267,.064,[.117,0,0])
          k.form(dial,gold,[xx,1.527,.721],[1,1,.034])
          k.form(dial,j%2?0xeee9d6:0x171f26,[xx,1.526,.742],[.864,.863,.019])
          for(const a of [.742,-.936])k.block(0xa2814b,xx+Math.sin(a)*.019,1.527+Math.cos(a)*.019,.754,.005,.042,.011,[0,0,-a])
        }else if(item===1){
          k.block(0x46454a,xx,1.426,.669,.211,.127,.18)
          for(let s=0;s<3;s++)k.form(band,gold,[xx,1.544+s*.024,.691+s*.008],[scale,scale,scale],[1.136,0,0])
        }else{
          k.form(bust,m===0?0x432822:0xe3d6bd,[xx,1.372+.115*scale,.622],[scale,scale,.58],[.33,0,0])
          k.form(necklace,gold,[xx,1.378+.167*scale,.713],[scale,1.135*scale,.6],[-.19,0,2.354],0xffffff,true)
          k.orb([0x43ab93,0xec6c54,0xe9bb77][j%3],xx,1.38+.068*scale,.724,.02,.022,.013)
        }
        k.lit(0xfff9e8,xx,3.129,.828,.085,.027,.079)
      }
      pane(x,1.968,.964,width-.075,2.927,mirror.material)
      k.block(brass,x,3.151,.676,width-.14,.042,.61)
      k.glow(x,3.095,.884,strip,.85,.286)
    }
  }
  k.block(granite,37,1.753,.526,2.021,5.26,.785)
  k.end()
  cast(group)
  const resident=mapResidency(maps)
  return (t:number,dirty:boolean)=>{
    mirror.update(t,dirty)
    resident(group.visible,t)
  }
}

