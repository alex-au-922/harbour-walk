import {drawRange} from './viewRange.ts'
import { addEastFronts } from './eastFronts.ts'
import { watchArcade } from './watchArcade.ts'
import { sceneFile } from './cache.ts'
import {assetURL} from './coverage.ts'
import * as T from 'three'
import type { Atlas } from './atlas'
import { gridCanvas } from './surface'
import { shadeShader } from './shade'
import type { Light } from './weather'
import { shopGeometry, stockType, type ShopModel } from './shopGeometry.ts'
import { frontageIndex, bucket, type Row } from './frontageIndex.ts'
import { mapResidency } from './residency'

// Signs use generic business descriptions so synthetic shutters, shop bays and
// merchandise can never be mistaken for a current business directory.
const names=[
 ['茶餐廳','CAFE'],['藥房','PHARMACY'],['西餅','BAKERY'],['書店','BOOKS'],
 ['花店','FLORIST'],['士多','STORE'],['眼鏡','OPTICAL'],['時裝','FASHION'],
 ['咖啡','COFFEE'],['洋服','TAILOR'],['冰室','CAFE'],['鐘錶','WATCHES'],
 ['攝影','PHOTO'],['髮型','HAIR SALON'],['麵家','NOODLES'],['茶莊','TEA'],
 ['皮具','LEATHER'],['餐室','KITCHEN'],['畫廊','GALLERY'],['麵包','BAKERY'],
 ['快餐','EXPRESS'],['工房','STUDIO'],['涼茶','HERBAL TEA'],['文具','STATIONERY'],
 ['洗衣','LAUNDRY'],['找換','EXCHANGE'],['水果','FRUIT'],['糕點','PASTRY'],
 ['糖水','DESSERT'],['酒家','RESTAURANT'],['電器','ELECTRICAL'],['精品','GIFTS']
]
function lettering(){
  const c=gridCanvas(2048,1024)
  c.fillStyle='#000';c.fillRect(0,0,2048,1024)
  c.textAlign='center';c.textBaseline='middle'
  names.forEach(([cn,en],i)=>{
    const x=(i%4)*512,y=Math.floor(i/4)*128
    c.fillStyle='white'
    c.font=(i%2?'600 ':'bold ')+'70px "Songti TC", sans-serif'
    c.fillText(cn.split('').join(' '),x+256,y+49,438)
    c.font='500 24px sans-serif'
    c.fillText(en.split('').join(' '),x+256,y+99,480)
  })
  // The shader reads only the red channel of this monochrome glyph atlas.
  // Pack the original resolution into R8, flipping once for the WebGL origin.
  const w=c.canvas.width,h=c.canvas.height
  const rgba=c.getImageData(0,0,w,h).data
  const mask=new Uint8Array(w*h)
  for(let y=0;y<h;y++){
    const row=(h-1-y)*w
    for(let x=0;x<w;x++)mask[row+x]=rgba[(y*w+x)*4]
  }
  c.canvas.width=c.canvas.height=1
  const t=new T.DataTexture(mask,w,h,T.RedFormat)
  t.anisotropy=4;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}
const vert=`
attribute vec4 wall,surface;
attribute vec4 finish;
varying vec3 P,local;
flat varying vec2 tangent;
flat varying vec4 feature;
flat varying vec2 part;
void main(){
  vec2 span=wall.zw-wall.xy;
  float width=max(.001,length(span));
  tangent=span/width;
  vec2 front=vec2(-tangent.y,tangent.x);
  float y=position.y+finish.y*surface.y;
  // Widen the spacing on a broad frontage, keeping the actual cups,
  // jars and clothing a believable size.
  float u=finish.w<0. ? position.x : mix(finish.w,position.x,min(1.,3.82/width));
  vec2 p=wall.xy+span*u+front*position.z;
  P=vec3(p.x,surface.x+y,p.y);
  local=vec3(u,y,position.z);
  feature=vec4(width,surface.yzw);
  part=finish.xz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const shared=`
uniform float sun,flash;
varying vec3 P,local;
flat varying vec2 tangent;
flat varying vec4 feature;
flat varying vec2 part;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+17.71);
  return fract((q.x+q.y)*q.z);
}
vec3 skyGlass(vec3 v,vec3 f){
  vec3 r=reflect(-v,f);
  float angle=dot(r.xz,tangent);
  float floorY=r.y*16.;
  vec2 grid=vec2(angle*8.+dot(P.xz,tangent)*.09,floorY);
  float glint=smoothstep(.63,.83,hash(floor(grid)))*(1.-smoothstep(.28,.44,abs(fract(floorY)-.5)));
  vec3 horizon=mix(vec3(.083,.14,.21),vec3(.45,.69,.79),sun)*(.28+.72*max(0.,r.y+.42));
  return horizon+glint*vec3(.34,.29,.22);
}
`

const frag=shadeShader+shared+`
uniform sampler2D signs,noiseTex;
vec3 product(float a){
  if(a<.24)return vec3(.77,.157,.091);
  if(a<.42)return vec3(.079,.32,.319);
  if(a<.6)return vec3(.825,.548,.202);
  if(a<.77)return vec3(.137,.207,.307);
  return vec3(.84,.756,.604);
}
void main(){
  float width=feature.x,H=feature.y,s=feature.z,type=feature.w;
  vec3 v=cameraPosition-P;
  float dist=length(v);v/=dist;
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  vec3 front=vec3(-tangent.y,0.,tangent.x);
  float x=local.x*width,y=local.y;
  float a=hash(vec2(s,173.)),b=hash(vec2(s,421.));
  vec3 warm=mix(vec3(1.,.724,.428),vec3(1.,.953,.851),a);
  if(b>.81)warm=vec3(.732,.909,1.);
  vec3 steel=mix(vec3(.207,.241,.268),vec3(.593,.592,.536),a);
  vec3 paint=product(b)*.76;
  float grain=texture2D(noiseTex,vec2(x*6.,y*57.)/256.).r-.5;
  float role=part.x;
  float sunbeam=sun*max(.0,dot(n,solarRay));
  if(sunbeam>.0)sunbeam*=1.-coverAt(P+n*.086);
  float side=dot(n,front);
  float relief=.655+.255*side+.236*n.y;
  float exposure=.559+sun*.37+.391*sunbeam;
  vec3 col=steel;
  float gloss=.21;
  if(role==1.){
    col=mix(vec3(.345,.316,.287),vec3(.464,.512,.537),b);
    col*=.85+.15*smoothstep(.015,.036,min(abs(fract(x*1.46)-.5),abs(fract(y*3.)-.5)));
    gloss=.03;
  }else if(role==2.){
    col=paint*exposure*relief;
    vec2 coord=vec2((local.x-.5)*max(1.,width/3.47)+.5,(y-H)/.675);
    if(side>.94&&min(coord.x,coord.y)>.0&&max(coord.x,coord.y)<1.){
      float i=mod(floor(s),32.);
      vec2 st=(vec2(mod(i,4.),7.-floor(i/4.))+coord)/vec2(4.,8.);
      col=mix(col+.047*warm,vec3(1.,.969,.893),texture2D(signs,st).r);
    }
  }else if(role==3.){
    col=skyGlass(v,front)*.77+vec3(.042,.066,.078);
    col+=.091*warm*(1.-sun)*smoothstep(.175,.84,y/H);
  }else if(role==4.){
    col=warm*(1.19-.37*sun);
  }else if(role==5.){
    col=mix(vec3(.33,.225,.17),vec3(.69,.64,.57),a);
    col*=.82+.18*smoothstep(.006,.037,abs(fract(x*4.23)-.5));
    gloss=.032;
  }else if(role==6.){
    col=mix(vec3(.27,.139,.095),vec3(.735,.45,.204),a)*(.94+.192*grain);
    gloss=.066;
  }else if(role==7.){
    col=vec3(.892,.629,.264);
    gloss=.59;
  }else if(role==8.){
    // Real folded profiles keep the joints visible around corners. Only
    // the brushed zinc finish, edge wear and dirt are procedural.
    float wear=hash(vec2(part.y,s));
    col=mix(steel,vec3(.539,.552,.548),.43)+grain*.091;
    col*=.924+.124*wear;
    col*=.65+.35*smoothstep(.12,.163,local.z);
    col*=.66+.34*smoothstep(.05,.33,y/H);
    gloss=.36;
  }else if(role==9.)col=steel*.348;
  else if(role==10.)col=product(hash(vec2(part.y,s)));
  else if(role==11.)col=vec3(.945,.924,.844);
  else if(role==12.)col=mix(vec3(.61,.21,.048),vec3(1.,.707,.24),hash(vec2(part.y,s)));
  else if(role==13.)col=paint;
  else col=vec3(.082,.081,.072);
  if(role!=2.&&role!=3.&&role!=4.){
    float lit=(type==6.||(type>1.&&type<5.&&local.x<.657&&y<H)) ? .99 : 0.;
    float lamp=lit*(.36+.46*smoothstep(.16,.84,y/H))*(1.-.65*sun);
    col*=exposure*relief+lamp*warm*(.61+.39*side);
    vec3 halfLight=normalize(v+mix(front*.36+vec3(.0,.933,.0),solarRay,sun));
    col+=gloss*pow(max(.0,dot(n,halfLight)),22.)*warm*(1.-sun+sunbeam);
    col+=gloss*.14*pow(1.-clamp(dot(n,v),0.,1.),3.);
    col*=.90+.10*smoothstep(.0,.155,local.z);
  }
  col*=1.-.37*(1.-smoothstep(-.08,.49,y));
  col*=1.+.053*grain;
  col+=vec3(.07,.046,.018)*flash;
  gl_FragColor=vec4(mix(col,mix(vec3(.16,.211,.295),vec3(.67,.722,.767),sun),1.-exp(-dist*.0006)),1.);
}`

const glassFragment=shared+`
void main(){
  vec3 v=normalize(cameraPosition-P);
  vec3 f=vec3(-tangent.y,0.,tangent.x);
  float edge=pow(max(0.,1.-abs(dot(f,v))),3.);
  gl_FragColor=vec4(skyGlass(v,f)+vec3(.085,.125,.149),.109+.42*edge);
}`

export function frontages(scene:T.Scene,atlas:Atlas,light:Light,element:HTMLElement){
  const last=new T.Vector3(1e5,0,0)
  const capacity=drawRange.shopLimit
  const letters=lettering(),resident=mapResidency([letters])
  let visible=false
  const material=new T.ShaderMaterial({
    vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,
    uniforms:{...light,signs:{value:letters}}
  })
  const glass=new T.ShaderMaterial({
    vertexShader:vert,fragmentShader:glassFragment,uniforms:{...light},
    transparent:true,depthWrite:false
  })
  const batch=(name:ShopModel,limit=capacity)=>{
    const geom=shopGeometry(name)
    const buffer=()=>new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage)
    const wall=buffer(),surface=buffer()
    geom.setAttribute('wall',wall);geom.setAttribute('surface',surface)
    const mesh=new T.Mesh(geom,name==='glass'?glass:material)
    mesh.name='Frontage '+name
    mesh.frustumCulled=false;mesh.visible=false
    mesh.layers.enable(1);mesh.layers.enable(3)
    scene.add(mesh)
    return {geom,mesh,wall,surface,add(row:Row){
      if(geom.instanceCount>=limit)return false
      const i=geom.instanceCount++
      wall.setXYZW(i,row.ax,row.az,row.bx,row.bz)
      surface.setXYZW(i,row.y,row.h,row.key,row.mode)
      return true
    }}
  }
  const racks={
    entry:batch('entry'),lobby:batch('lobby'),shutter:batch('shutter'),
    counter:batch('counter',32),hatch:batch('hatch',4),
    case:batch('case',capacity*3),glass:batch('glass',capacity*3),
    cafe:batch('cafe',64),market:batch('market',64),fashion:batch('fashion',64),goods:batch('goods',64)
  }
  const batches=Object.values(racks)
  let bins:ReturnType<typeof frontageIndex>|undefined
  element.dataset.fronts='loading'
  const ready=sceneFile(assetURL('fronts')).then(r=>{
    if(!r.ok||!r.body)throw Error('missing frontage index')
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }).then(data=>{
    bins=frontageIndex(atlas,data)
    const fitted:Row[]=[]
    for(const rows of bins.values())for(const row of rows)if(row.wall)fitted.push(row)
    addEastFronts(scene,fitted,light,shadeShader)
    scene.add(watchArcade(light))
    last.x=1e6
  })
  const nearby:Row[]=[]
  const draw=(eye:T.Vector3,t:number)=>{
    if(!bins)return false
    if(last.distanceToSquared(eye)<5**2){
      resident(visible,t)
      return false
    }
    last.copy(eye)
    const id=bucket(eye.x,eye.z)
    for(const {geom} of batches)geom.instanceCount=0
    nearby.length=0
    const reach=drawRange.shopCells
    for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
      const rows=bins.get(id+i+256*j)
      if(rows)for(const row of rows){
        if(row.wall)continue
        const d=(eye.x-row.x)**2+(eye.z-row.z)**2+(eye.y-row.y)**2
        if(d<drawRange.shops**2){row.d=d;nearby.push(row)}
      }
    }
    nearby.sort((a,b)=>a.d-b.d)
    let count=0
    for(const row of nearby){
      if(row.mode>=6){
        if(row.d<drawRange.counters**2&&(row.mode===6?racks.counter:racks.hatch).add(row))count++
      }else if(row.mode===0||row.mode===1||row.mode===5){
        const rack=row.mode===0?racks.entry:row.mode===1?racks.lobby:racks.shutter
        if(rack.add(row))count++
      }else if(racks.case.add(row)){
        count++
        racks.glass.add(row)
        if(row.d>drawRange.goods**2)continue
        // Keep solid cases in the middle distance. Individual products are
        // only needed when a visitor could see the public side of the glass.
        const dx=row.bx-row.ax,dz=row.bz-row.az
        if(dx*(eye.z-row.z)-dz*(eye.x-row.x)>-5.5*Math.hypot(dx,dz))racks[stockType(row.key)].add(row)
      }
    }
    for(const b of batches){
      b.mesh.visible=b.geom.instanceCount>0
      if(b.mesh.visible)b.wall.needsUpdate=b.surface.needsUpdate=true
    }
    visible=count>0
    resident(visible,t)
    element.dataset.fronts=String(count)
    return true
  }
  return Object.assign(draw,{ready})
}
