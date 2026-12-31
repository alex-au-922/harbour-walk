import {treeSites} from './treeSites.ts'
import {stampTreeWells,wellShader} from './treeWells.ts'
import {clearFerryApron} from './ferryApron.ts'
import { sceneTexture } from './cache.ts'
import {clearPierTenWalk,plantedAreas} from './paving'
import {graphics} from './quality'
import * as T from 'three'
import type { Atlas, Edge } from './atlas'
import { random } from '../world'
import { shadeShader } from './shade'
import type { Light } from './weather'

// All maps are local, including the alpha cutouts. Colour in the custom
// terrain shaders is already display-referred. Standard materials use sRGB.
export async function plantMaps(){
  const loader=new T.TextureLoader()
  const names=['camphor','camphor-n','bark','bark-n','palmbark','palmbark-n',
    'leaflets','leaflets-n','bermuda','shoots','turf','turf-n','lawn','soil','fir'] as const
  const maps={} as Record<typeof names[number],T.Texture>
  await Promise.all(names.map(async name=>{
    const tex=await sceneTexture(loader,'/flora-'+name+'.webp')
    tex.name=name
    if(name==='camphor'||name==='bark'||name==='palmbark')tex.colorSpace=T.SRGBColorSpace
    if(name==='fir')tex.premultiplyAlpha=true
    if(name!=='leaflets'&&name!=='leaflets-n'&&name!=='bermuda'&&name!=='shoots'&&name!=='fir'){
      tex.wrapS=tex.wrapT=T.RepeatWrapping
    }
    tex.anisotropy=4
    maps[name]=tex
  }))
  return maps
}
export type Plants=Awaited<ReturnType<typeof plantMaps>>

const intersects=(g:number[],x:number,z:number,r:number)=>{
  let l=1e6,b=1e6,u=-1e6,v=-1e6
  for(let i=0;i<g.length;i+=2){
    l=Math.min(l,g[i]);b=Math.min(b,g[i+1])
    u=Math.max(u,g[i]);v=Math.max(v,g[i+1])
  }
  return x+r>l&&x-r<u&&z+r>b&&z-r<v
}
function trace(c:CanvasRenderingContext2D,g:number[]){
  c.beginPath()
  for(let i=0;i<g.length;i+=2)c.lineTo(g[i],g[i+1])
}

// The city mask resolves about 1.5 m per texel. That is fine for the hills
// but insufficient to tell a path edge from the grass next to a shoe.
// R = growing bed, G = inner shore of a park pond, B = soil/shade.
export class Lawns {
  readonly canvas=document.createElement('canvas')
  readonly mask=new T.CanvasTexture(this.canvas)
  private ctx:CanvasRenderingContext2D
  private size:number
  private x=Infinity
  private z=Infinity
  private pixels?:Uint8ClampedArray
  version=0
  constructor(private atlas:Atlas){
    this.size=this.canvas.width=this.canvas.height=graphics.lawn
    this.ctx=this.canvas.getContext('2d',{willReadFrequently:true})!
    this.mask.flipY=false
    this.mask.anisotropy=2
  }
  get active(){return !!this.pixels}
  planted(x:number,z:number){
    if(!this.pixels)return false
    const i=Math.floor(((x-this.x)/160+.5)*this.size),j=Math.floor(((z-this.z)/160+.5)*this.size)
    if(i<0||i>=this.size||j<0||j>=this.size||this.pixels[4*(i+j*this.size)]<=185)return false
    // Match the stone-only strip in surface.ts. The survey's lawn crosses
    // the museum stair apron. Without this check blades grow out of grout.
    return Math.abs(x+261-.062*(z-383))>=18
  }
  move(x:number,z:number){
    if(this.x===x&&this.z===z)return
    this.x=x;this.z=z
    const c=this.ctx,m=this.atlas.shore,mpp=this.size/160
    c.fillStyle='#000';c.fillRect(0,0,this.size,this.size)
    const beds=plantedAreas(m.green).filter(g=>intersects(g,x,z,81)),ponds=m.water.filter(g=>intersects(g,x,z,81))
    this.version++
    this.mask.needsUpdate=true
    this.pixels=undefined
    const nearby=this.atlas.treeData?.length?treeSites(this.atlas).filter(t=>Math.abs(t.x-x)<80&&Math.abs(t.z-z)<80):[]
    if(!beds.length&&!ponds.length&&!nearby.length)return
    c.save()
    c.scale(mpp,mpp);c.translate(80-x,80-z)
    c.lineCap='round';c.lineJoin='round'
    c.fillStyle='#ff0000'
    for(const g of beds){trace(c,g);c.fill()}
    c.fillStyle='#000'
    // The park outline reaches z = -54.8 across the paved end of the reflecting pools.
    c.fillRect(-65,-55,160,139)
    c.fillRect(774,-904,83,42)
    // Keep the Park Lane terraced shop walk and the pier decks paved.
    c.beginPath();c.moveTo(-276,321);c.lineTo(-240,321);c.lineTo(-203,879);c.lineTo(-252,879);c.fill()
    for(const [kind,width,bridge,line] of m.streets){
      if(bridge||!intersects(line,x,z,94))continue
      c.lineWidth=kind<0?Math.max(1.68,width):width+1.64
      trace(c,line);c.strokeStyle='#000';c.stroke()
    }
    const done=new Set<Edge>()
    for(let i=-80;i<=88;i+=24)for(let j=-80;j<=88;j+=24){
      for(const e of this.atlas.paths.nearby(x+i,z+j)){
        if(e.kind===2||e.kind===8||e.kind===9||done.has(e))continue
        done.add(e)
        c.lineWidth=e.kind===1?2.36:1.91
        c.strokeStyle='#000';c.beginPath()
        for(const p of e.line)c.lineTo(p.x,p.z)
        c.stroke()
      }
    }
    if(x>585&&x<810&&z> -1092&&z< -857)clearPierTenWalk(c,'#000')
    if(x>680&&x<1272&&z> -901&&z< -560)clearFerryApron(c,'#000')
    for(const g of ponds){
      trace(c,g)
      c.closePath()
      c.strokeStyle='#000';c.lineWidth=.67;c.stroke()
      c.fillStyle='#00ff00';c.fill()
    }
    c.restore()
    this.pixels=c.getImageData(0,0,this.size,this.size).data
    if(nearby.length)stampTreeWells(c,this.atlas,nearby,this.pixels,this.size,x,z)
    if(!beds.length)this.pixels=undefined
  }
}

export const lawnMaterial=`
uniform sampler2D noiseTex,lawns,grassTex,grassN,dryGrass,loam;
uniform float time;
${wellShader}
float hashBlade(vec2 p){return texture2D(noiseTex,p/256.).r;}
vec3 turfAt(vec2 p,float d,float sunAmount){
  // Two non-aligned scales suppress regular tiling at oblique angles.
  mat2 turfBasis=mat2(.837,.547,-.547,.837);
  vec2 uv=turfBasis*p/2.47;
  vec2 region=mat2(.987,-.16,.16,.987)*p/5.29;
  float pattern=.58*hashBlade(p*.413)+.26*hashBlade(p*.973)+.16*hashBlade(p*3.22);
  vec3 macro=texture2D(dryGrass,region).rgb;
  vec3 raw=texture2D(grassTex,uv).rgb;
  vec3 soil=texture2D(loam,p*.412).rgb;
  vec3 dry=vec3(.249,.267,.164)*(.55+1.56*macro.r);
  vec3 green=raw*vec3(.408,.602,.437)*(.93+macro.g*.58);
  vec3 col=mix(green,dry,smoothstep(.41,.79,pattern)*.86);
  float mud=smoothstep(.651,.843,pattern*.74+.26*raw.r);
  col=mix(col,soil*vec3(.83,.748,.54),mud);
  vec3 n=normalize(texture2D(grassN,uv).xyz*2.-1.);
  // The normal map uses the rotated turf axes, with Z pointing up.
  float daylight=max(0.,dot(n,vec3(turfBasis*solarRay.xz,solarRay.y)));
  float r=mix(dot(n,vec3(.39,.43,.72)),daylight,sunAmount);
  float density=(.726+.378*pattern)*mix(.478+.577*r,1.,smoothstep(7.,28.,d));
  return col*density*(.83+.16*sunAmount);
}
`


// One blade bends twice from an embedded heel up to a tapered tip. The
// breeze term is evaluated per clump so tips flex while the roots stay put.
function blades(close:boolean){
  const geom=new T.InstancedBufferGeometry()
  const coords:number[]=[],uvs:number[]=[],colours:number[]=[],index:number[]=[]
  const rng=random(573)
  const count=close?7:3
  for(let i=0;i<count;i++){
    const theta=i*2.399+rng()*.6
    const dir=Math.cos(theta),side=Math.sin(theta)
    const r=close?.029*rng():.042*rng(),h=(close?.077:.094)*(.7+.65*rng())
    const lean=close?.18+.7*rng():.16+rng()*.3
    const width=(close?.0109:.175)*(.69+.52*rng())
    const arch=close?3:2
    const tone=rng()
    const pick=Math.floor(rng()*8)
    for(let j=0;j<=arch;j++){
      const t=j/arch
      const x=(r+lean*h*t*t),y=t*h-.011-(close?.011*lean*t*t:0)
      const blade=width*(close?.935+.44*t-1.337*t*t:1.)
      const off=coords.length/3
      for(const u of [-.5,.5]){
        coords.push(dir*x-side*u*blade,y,side*x+dir*u*blade)
        if(close)uvs.push(u+.5,t)
        else uvs.push((pick%4+.5+.959*u)/4,1-(Math.floor(pick/4)+.98-.933*t)/3)
        colours.push(t,tone)
      }
      if(j<arch)index.push(off,off+1,off+3,off,off+3,off+2)
    }
  }
  geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geom.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geom.setAttribute('fade',new T.Float32BufferAttribute(colours,2))
  geom.setIndex(index)
  return geom
}
function stripMaterial(plants:Plants,light:Light,close:boolean){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...light,clumps:{value:plants.bermuda}},
    defines:close?{BLADE:1}:{},
    vertexShader:`
    uniform float time;
    attribute vec4 origin;
    attribute vec3 slope;
    attribute vec2 fade;
    varying vec2 st;
    varying vec3 col,point;
    void main(){
      vec2 r=slope.xy;
      vec2 delta=mat2(r.x,r.y,-r.y,r.x)*position.xz;
      float d=distance(origin.xyz,cameraPosition);
      #ifdef BLADE
      float fadeOut=1.-smoothstep(5.9,9.,d);
      #else
      float fadeOut=(1.-smoothstep(15.,23.,d))*(.339+.661*smoothstep(2.1,9.8,d));
      #endif
      if(fadeOut<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
      float gust=.72*sin(time*2.9+dot(origin.xz,vec2(.82,.57)))+.37*sin(time*5.4+origin.z*4.7);
      delta+=vec2(.825,.439)*(.018*gust*fade.x*fade.x);
      point=origin.xyz;
      point.xz+=delta;
      point.y+=(position.y+.012)*origin.w*fadeOut-.012;
      float straw=clamp(.68*fade.y+.39*slope.z,0.,1.);
      col=mix(vec3(.123,.226,.121),vec3(.423,.466,.223),straw);
      col*=.49+.758*fade.x;
      st=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
    fragmentShader:shadeShader+`
    uniform float sun;
    uniform sampler2D clumps;
    varying vec2 st;
    varying vec3 col,point;
    void main(){
      vec3 c=col;
      #ifndef BLADE
      vec4 tex=texture2D(clumps,st,-.32);
      if(tex.a<.24)discard;
      c*=.837+tex.g*.66;
      #else
      c*=.82+.31*st.x+.14*(1.-abs(2.*st.x-1.));
      #endif
      float shade=coverAt(point+vec3(0.,.13,0.));
      vec3 lighting=mix(vec3(.421,.538,.648),vec3(1.096,1.086,1.02),sun);
      c*=lighting*(1.-(.144+sun*.392)*shade);
      c+=vec3(.013,.018,.016);
      gl_FragColor=vec4(c,1.);
    }`
  })
}

export function grass(scene:T.Scene,atlas:Atlas,lawns:Lawns,plants:Plants,light:Light){
  const mobile=matchMedia('(pointer:coarse)').matches
  function field(close:boolean){
    // World-anchored cells form a rolling 7x7 grid. Walking one cell only
    // rebuilds its leading edge. Turning the camera reuses the exact plants.
    const template=blades(close),material=stripMaterial(plants,light,close)
    const radius=close?9:23,spacing=close?(mobile?.165:.112):(mobile?.28:.19)
    const cells=Math.ceil((radius+.4)/(3*spacing)),width=cells*spacing
    const size=cells*cells
    const origin=new Float32Array(4*size),slope=new Float32Array(3*size)
    function allocate(){
      const g=new T.InstancedBufferGeometry()
      g.setIndex(template.index)
      for(const [name,attr] of Object.entries(template.attributes))g.setAttribute(name,attr)
      const a=new T.InstancedBufferAttribute(new Float32Array(4*size),4).setUsage(T.DynamicDrawUsage)
      const b=new T.InstancedBufferAttribute(new Float32Array(3*size),3).setUsage(T.DynamicDrawUsage)
      g.setAttribute('origin',a);g.setAttribute('slope',b)
      g.boundingSphere=new T.Sphere()
      const mesh=new T.Mesh(g,material)
      scene.add(mesh)
      return {mesh,g,a,b}
    }
    const grid=Array.from({length:49},()=>({x:Infinity,z:Infinity,patch:undefined as ReturnType<typeof allocate>|undefined}))
    let lastX=Infinity,lastZ=Infinity,revision=-1
    const lastCull=new T.Vector3()
    const bounds=new T.Box3(),point=new T.Vector3()
    function fill(x0:number,z0:number){
      let n=0
      bounds.makeEmpty()
      for(let i=x0;i<x0+cells;i++){
        for(let j=z0;j<z0+cells;j++){
          // Mix both halves before jittering the grid. Adjacent cells
          // otherwise give the same diagonal clumps at grazing angles.
          const seed=Math.imul(i,1597334677)^Math.imul(j,3812015801)
          const k=Math.imul(seed^(seed>>>16),0x7feb352d)
          const x=(i+(k&65535)/65536)*spacing,z=(j+(k>>>16)/65536)*spacing
          if(!lawns.planted(x,z))continue
          const h=atlas.ground(x,z)
          if(h<1.97)continue
          const variation=Math.imul(k^(k>>>15),0x846ca68b)
          const th=(variation>>>16)/65536*6.28318
          const strength=.382+.178*Math.sin(x*.72+Math.sin(z*.64))+.161*Math.sin(z*1.19+x*1.37)+.27*((variation&255)/256-.5)
          origin[4*n]=x;origin[4*n+1]=h;origin[4*n+2]=z
          origin[4*n+3]=.526+strength*.636+.387*((variation>>>8)&255)/256
          slope[3*n]=Math.cos(th);slope[3*n+1]=Math.sin(th);slope[3*n+2]=strength
          bounds.expandByPoint(point.set(x,h,z))
          n++
        }
      }
      return n
    }
    return (p:T.Vector3)=>{
      if(!lawns.active||p.y-atlas.ground(p.x,p.z)>radius+.4){
        if(lastX!==Infinity)for(const c of grid)if(c.patch)c.patch.mesh.visible=false
        lastX=Infinity
        return
      }
      const i=Math.floor(p.x/width),j=Math.floor(p.z/width)
      if(i===lastX&&j===lastZ&&revision===lawns.version&&lastCull.distanceToSquared(p)<.36)return
      lastCull.copy(p)
      const reset=revision!==lawns.version
      lastX=i;lastZ=j;revision=lawns.version
      for(let x=i-3;x<=i+3;x++)for(let z=j-3;z<=j+3;z++){
        const c=grid[(x%7+7)%7+7*((z%7+7)%7)]
        if(!reset&&c.x===x&&c.z===z){
          if(c.patch)c.patch.mesh.visible=c.patch.g.instanceCount>0&&c.patch.g.boundingSphere!.distanceToPoint(p)<radius+.61
          continue
        }
        c.x=x;c.z=z
        const n=fill(x*cells,z*cells)
        if(n){
          const {mesh,g,a,b}=c.patch??=allocate()
          g.instanceCount=n
          bounds.expandByScalar(.31).getBoundingSphere(g.boundingSphere!)
          // Entire cells beyond the blade shader's fade need no draw.
          // The margin covers the camera's movement between culls.
          mesh.visible=g.boundingSphere!.distanceToPoint(p)<radius+.61
          a.array.set(origin.subarray(0,4*n));b.array.set(slope.subarray(0,3*n))
          a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true
          b.clearUpdateRanges();b.addUpdateRange(0,n*3);b.needsUpdate=true
        }else if(c.patch){
          c.patch.g.instanceCount=0
          c.patch.mesh.visible=false
        }
      }
    }
  }
  const fine=field(true),clumps=field(false)
  return (p:T.Vector3)=>{fine(p);clumps(p)}
}
