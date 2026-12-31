import {drawRange} from './viewRange.ts'
import {stationMask} from './stationRamp.ts'
import {stationGround} from './stationRampMesh.ts'
import {clearFerryApron} from './ferryApron.ts'
import { subwayMask } from './subway.ts'
import { berthStencil } from './berthEdge.ts'
import {clearPierTenWalk,pavingShader,plantedAreas} from './paving'
import {vehicleStreets,roadSection,roadLanes,roadPaint,crossingInk} from './roadPaint'
import {crossingPlanner} from './crossingPaint.ts'
import {coastArea} from './bounds.ts'
import {graphics} from './quality'
import * as T from 'three'
import { Lawns, lawnMaterial,type Plants } from './flora'
import { shadeShader } from './shade'
import { harbourAir } from './buildings'
import { Atlas, type Shore } from './atlas'
import { gardenMesh,type GardenPatch } from './gardenSteps.ts'
import { width,depth,limits as L } from './city'
import type { Light } from './weather'
import { pierPavements, publicPierId } from './publicPierSite.ts'

export function pen(c:CanvasRenderingContext2D,arr:number[],close=false){
  c.beginPath()
  c.moveTo(arr[0],arr[1])
  for(let i=2;i<arr.length;i+=2)c.lineTo(arr[i],arr[i+1])
  if(close)c.closePath()
}
function bounds(arr:number[]){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(let i=0;i<arr.length;i+=2){
    x0=Math.min(arr[i],x0);x1=Math.max(arr[i],x1);z0=Math.min(arr[i+1],z0);z1=Math.max(arr[i+1],z1)
  }
  return {x0,z0,x1,z1}
}
export function gridCanvas(w:number,h:number){
  const c=document.createElement('canvas');c.width=w;c.height=h
  return c.getContext('2d')!
}
export function polygon(c:CanvasRenderingContext2D,shapes:number[][],color:string){
  c.fillStyle=color
  for(const arr of shapes){pen(c,arr,true);c.fill()}
}
export function streetWidth(w:number){return Math.max(2.2,w)}
function texture(c:CanvasRenderingContext2D){
  const t=new T.CanvasTexture(c.canvas)
  t.flipY=false
  return t
}
// The local 160 m square is an index of survey lines, not a picture.
// At walking distance a 16 cm line used to occupy two pixels in the
// 2048² mask. Keep both edges in metres all the way to the fragment.
const cells=40,side=160/cells,tableWidth=256,tableHeight=64
const unmarked=0,edgeOnly=1,divided=2,zebra=3,stud=4
class RoadTable{
  // The densest index in either survey uses 8,210 of 16,384 texels.
  private data=new Float32Array(tableWidth*tableHeight*4)
  readonly texture=new T.DataTexture(this.data,tableWidth,tableHeight,T.RGBAFormat,T.FloatType)
  private bins=Array.from({length:cells*cells},()=>[] as number[])
  private x=0
  private z=0
  begin(x:number,z:number){
    this.x=x-80;this.z=z-80
    for(const bin of this.bins)bin.length=0
  }
  // Unit axis (u,v), length along the axis, half width across it.
  // Overlap adjacent cells so even the antialiased edge has both samples.
  add(x:number,z:number,u:number,v:number,length:number,r:number,type:number,phase=0){
    const a=x-this.x,b=z-this.z,c=a+u*length,d=b+v*length,pad=r+.72
    const first=Math.max(0,Math.floor((Math.min(a,c)-pad)/side))
    const last=Math.min(cells-1,Math.floor((Math.max(a,c)+pad)/side))
    const top=Math.max(0,Math.floor((Math.min(b,d)-pad)/side))
    const end=Math.min(cells-1,Math.floor((Math.max(b,d)+pad)/side))
    const reach=(pad+side*Math.SQRT1_2)**2
    for(let j=top;j<=end;j++)for(let i=first;i<=last;i++){
      const dx=(i+.5)*side-a,dz=(j+.5)*side-b
      const t=Math.max(0,Math.min(length,u*dx+v*dz))
      if((dx-u*t)**2+(dz-v*t)**2>reach)continue
      this.bins[j*cells+i].push(a,b,u,v,length,r,type,phase)
    }
  }
  commit(){
    // One header texel per cell, then two texels per primitive.
    // Offsets are in texels so the GPU never interpolates indices.
    let offset=this.bins.length*4
    for(let i=0;i<this.bins.length;i++){
      const bin=this.bins[i]
      this.data[4*i]=offset/4
      this.data[4*i+1]=bin.length/8
      this.data.set(bin,offset)
      offset+=bin.length
    }
    this.texture.needsUpdate=true
  }
}
export class Surfaces {
  readonly lawns:Lawns
  areas:Path2D
  shore:Shore
  mask:T.CanvasTexture
  far:CanvasRenderingContext2D
  private markings=new RoadTable()
  detail=this.markings.texture
  readonly words=roadWords()
  center=new T.Vector2(1e6,1e6)
  private roads
  private crossing
  constructor(private atlas:Atlas){
    this.lawns=new Lawns(atlas)
    const m=this.shore=atlas.shore
    this.areas=new Path2D()
    for(const arr of [...m.land,...pierPavements(m)]){
      const path=new Path2D()
      path.moveTo(arr[0],arr[1])
      for(let i=2;i<arr.length;i+=2)path.lineTo(arr[i],arr[i+1])
      path.closePath();this.areas.addPath(path)
    }
    const g=this.far=gridCanvas(graphics.mask,graphics.mask*7/9)
    g.fillStyle='black';g.fillRect(0,0,g.canvas.width,g.canvas.height)
    g.save()
    g.scale(g.canvas.width/width,g.canvas.height/depth);g.translate(-L.east,-L.south)
    // Piers 9 and 10 have their own exact deck and recessed landing steps.
    polygon(g,m.land,'#ff0000');polygon(g,m.piers.filter(row=>!publicPierId(row)),'#ff0000')
    g.save();g.clip(this.areas)
    polygon(g,plantedAreas(m.green),'#ffff00');polygon(g,m.water,'#ffbf99')
    // The Clock Tower forecourt is paved despite the park area around it.
    g.fillStyle='#ff0000'
    g.beginPath()
    for(const [x,z] of [[-71,-24],[-29,24],[16,33],[35,11],[19,-22],[-38,-59],[-70,-49]])g.lineTo(x,z)
    g.closePath();g.fill()
    g.strokeStyle='#ff0044';g.lineCap='round';g.lineJoin='round'
    for(const e of atlas.paths.edges){
      if(e.kind===2||e.kind===8||e.kind===9)continue
      g.beginPath()
      for(const p of e.line)g.lineTo(p.x,p.z)
      g.lineWidth=e.kind===1?2.1:1.6;g.stroke()
    }
    clearPierTenWalk(g,'#ff0044')
    clearFerryApron(g,'#ff0044')
    // The pier's loading spur and its access lane share the paved forecourt.
    // The actual carriageway curves towards the traffic island, not into the
    // queueing area. Keep the source geometry intact for map queries.
    this.roads=vehicleStreets(m.streets).filter(s=>!s[2]).map(([kind,w,,line])=>{
      const forecourt=kind===0&&line[0]===22.1&&line[1]===72.2
      if(forecourt)
        line=[22.1,72.2,25,54,29.6,40.1,31.56,36.81,35.92,34.72,39.8,32.23]
      if(kind>=0)({line,w}=roadSection(line,w))
      return {kind,w:streetWidth(w),line,forecourt,...bounds(line)}
    }).filter(r=>r.kind!==0||r.line[0]!==34||r.line[1]!==28.6)
    this.crossing=crossingPlanner(this.roads,atlas.paths.edges)
    for(const {kind,w,line} of this.roads){
      g.strokeStyle=kind<0?'#ff0044':'#ff00ff';g.lineWidth=w
      pen(g,line);g.stroke()
    }
    g.restore();g.restore()
    this.mask=texture(g)
  }
  isLand(x:number,z:number){return x>L.east+.6&&z>L.north-depth+.6&&x<L.west-.6&&z<L.north-.6&&this.far.isPointInPath(this.areas,x,z)}
  move(x:number,z:number){
    if(Math.abs(x-this.center.x)<41&&Math.abs(z-this.center.y)<41)return
    x=Math.round(x/40)*40;z=Math.round(z/40)*40
    this.center.set(x,z)
    this.lawns.move(x,z)
    const road=this.markings
    road.begin(x,z)
    for(const r of this.roads){
      if(r.kind<0||r.x0>=x+96||r.x1<=x-96||r.z0>=z+96||r.z1<=z-96)continue
      const {line,w,kind,forecourt}=r
      const type=kind>0?divided:forecourt?edgeOnly:unmarked
      let phase=0
      for(let i=2;i<line.length;i+=2){
        const a=line[i-2],b=line[i-1],dx=line[i]-a,dz=line[i+1]-b
        const length=Math.hypot(dx,dz)
        if(!length)continue
        road.add(a,b,dx/length,dz/length,length,w/2,type,phase)
        phase=(phase+length)%9
      }
      if(forecourt){
        // The old crossing straddled the triangular pavement at the bend.
        // Keep all ten bars inside the yellow edges on the curved approach.
        const u=Math.cos(.48),v=Math.sin(.48)
        for(let i=0;i<10;i++){
          const along=(i-4.5)*.927-.195
          road.add(29.91+u*along,39.58+v*along,u,v,.39,1.58,zebra)
        }
      }
    }
    const done=new Set()
    for(let a=-80;a<=88;a+=24)for(let b=-80;b<=88;b+=24){
      for(const e of this.atlas.paths.nearby(x+a,z+b)){
        if(done.has(e))continue
        if(e.kind!==6&&(e.kind<30||e.kind>32))continue
        done.add(e)
        const A=e.line[0],B=e.line[e.line.length-1]
        if(coastArea(A.x,A.z)){
          for(const mark of this.crossing(e))road.add(...mark)
          continue
        }
        if(e.kind===6)continue
        const dx=B.x-A.x,dz=B.z-A.z,length=Math.hypot(dx,dz)
        if(!length)continue
        const u=dx/length,v=dz/length
        for(let i=.85;i<length-.6;i+=.92){
          const px=A.x+u*i,pz=A.z+v*i
          if(e.kind===32&&this.atlas.streets.distance(px+.21*u,pz+.21*v)>-.3)continue
          if(e.kind>=31)road.add(px,pz,u,v,.42,1.6,zebra)
          else for(const j of [-1.56,1.84])road.add(px-j*v,pz+j*u,u,v,.5,.14,stud)
        }
      }
    }
    road.commit()
  }
}
// Generate white road lettering at source resolution. Each half of the
// alpha mask reads from its own kerb. Coordinates below are canvas pixels.
function roadWords(){
  const g=gridCanvas(1024,768)
  g.textAlign='center';g.fillStyle='white'
  for(const left of [true,false]){
    g.save()
    g.translate(512,left?192:576)
    g.font='bold 122px Arial, sans-serif'
    g.fillText(left?'LOOK LEFT':'LOOK RIGHT',left?135:-135,-33,660)
    g.font='bold 159px "PingFang HK", "Noto Sans CJK TC", sans-serif'
    g.fillText(left?'望 左':'望 右',left?135:-135,132,480)
    if(left)g.scale(-1,1)
    g.beginPath()
    for(const [x,y] of [[230,-21],[408,-21],[356,-83],[405,-83],[488,0],[405,83],[356,83],[408,21],[230,21]])g.lineTo(x,y)
    g.closePath();g.fill();g.restore()
  }
  const t=texture(g)
  t.anisotropy=4
  return t
}
const vertex=`varying vec3 point;
varying float sunken;
void main(){sunken=uv.x;point=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`
// At harbour distance individual grass texels disappear. Shade groups of
// trees at the scale of the terrain, across both elevation grids.
const hillside=`
vec3 canopy(vec3 n,float grove){
  float direct=max(0.,dot(n,solarDisc.xyz))*twilight.z;
  vec3 leaves=mix(vec3(.062,.127,.125),vec3(.231,.327,.197),smoothstep(.1,.91,grove));
  return leaves*(.75+.63*direct+.16*n.x)+vec3(.133,.048,.013)*direct*twilight.x;
}
`
const frag=(shore:Shore)=>shadeShader+lawnMaterial+harbourAir+hillside+pavingShader+`
varying vec3 point;
varying float sunken;
uniform vec2 origin;
uniform sampler2D mapTex,detail,roadGlyphs;
uniform float sun,flash,localWeight;
float stripe(float x,float w,float aa){float d=abs(fract(x+.5)-.5);return 1.-smoothstep(w-aa,w+aa,d);}
vec4 roadData(int i){
 return texelFetch(detail,ivec2(i%${tableWidth},i/${tableWidth}),0);
}
vec3 carriageway(vec2 p,float intensity,out float kerbDistance,out vec3 apron,out vec4 refuge){
 refuge=vec4(0.,0.,1.,0.);
 vec2 glyph=vec2(-1.);
 apron=vec3(0.,0.,1.);
 float edge=1.,lined=1.,lane=1.,bars=1.,studs=1.,signals=1.,island=1.;
 if(intensity>0.){
   ivec2 cell=ivec2(floor(p/${side.toFixed(1)}));
   ivec2 range=ivec2(roadData(cell.x+${cells}*cell.y).xy);
   for(int i=0;i<range.y;i++){
     int id=range.x+i*2;
     vec4 axis=roadData(id),shape=roadData(id+1);
     vec2 rel=p-axis.xy;
     float along=dot(rel,axis.zw);
     float across=abs(dot(rel,vec2(-axis.w,axis.z)));
     float ends=max(-along,along-shape.x);
     if(shape.z<${zebra}.){
       // Union of round-ended road segments. Mark only the exposed
       // kerb, so a side street leaves an opening at the junction.
       float e=length(vec2(across,max(ends,0.)))-shape.y;
       edge=min(edge,e);
       if(shape.z>=${edgeOnly}.)lined=min(lined,e);
       if(shape.z>=${divided}.){
${roadLanes}
       }
     }else{
       float box=max(ends,across-shape.y);
       if(shape.z<${stud}.)bars=min(bars,box);
       else if(shape.z<5.)studs=min(studs,box);
       else if(shape.z<6.)signals=min(signals,box);
       else if(shape.z<7.){
         float relief=length(vec2(across,max(ends,0.)))-shape.y;
         if(relief<island)refuge=vec4(along-shape.x*.5,across,relief,shape.w);
         island=min(island,relief);
       }
       else if(shape.z<8.)signals=min(signals,box);
       else if(shape.z<10.){
         if(box<=0.)glyph=vec2(.5+.5*dot(rel,vec2(-axis.w,axis.z))/shape.y,
                                 .5*(shape.z-7.-along/shape.x));
       }else if(box<apron.z)apron=vec3(along,dot(rel,vec2(-axis.w,axis.z)),box);

     }
   }
 }
 // Take derivatives after the lookup so subpixel edges stay smooth
 // even at grazing angles and across adjacent cells of the spatial index.
 if(refuge.w==5.&&edge>.14)refuge.w=0.;
 edge=max(edge,-island);
 kerbDistance=edge;
 float rim=max(abs(lined+.23)-.08,-.38-edge);
 // Square off the centre dash before each zebra, with asphalt visible
 // between the outermost white bar and the kerb line, even on bends.
${crossingInk}
}
void main(){
 vec2 p=point.xz, uv=(p+vec2(2100.,2700.))/vec2(5400.,4200.);
 vec3 m=texture2D(mapTex,uv).rgb;
${berthStencil(shore)}
 if(m.r<.49)discard;
 if(sunken<.5){
${stationMask}
 }
 if(p.x>=-568.&&p.x<=-431.&&p.y>=120.&&p.y<=167.){
${subwayMask}
 }
 float d=length(point-cameraPosition);
 vec2 q=(p-origin)/160.+.5;
 float near=localWeight*(1.-smoothstep(.405,.49,max(abs(q.x-.5),abs(q.y-.5))));
 float kerbDistance;
 vec3 apron;
 vec4 refuge;
 vec3 road=carriageway(p-origin+80.,near,kerbDistance,apron,refuge);
 float street=mix(smoothstep(.61,.94,m.b)*(1.-m.g),road.r,near);
 float foot=1.-smoothstep(.03,.21,abs(m.b-.26));
 // Seeded aggregate in world metres. No image-based paving.
 float noise=texture2D(noiseTex,p*.236).r;
 vec3 grain=vec3(texture2D(noiseTex,p*.0077).r,texture2D(noiseTex,p*.048).r,noise);
 float t=grain.g*.82+.18*noise;
 vec3 paving=pavingAt(p);
 if(sunken>.5){paving=vec3(laneST(p),22.);street=0.;kerbDistance=18.;foot=1.;}
 vec3 stoneColor=pavestone(p,paving,noise,grain.g,kerbDistance,near);
 float square=1.-smoothstep(35.,58.,length(p-vec2(-18.,-11.)));
 vec3 local=texture2D(lawns,q).rgb;
 float green=mix(smoothstep(.42,.80,m.g)*(1.-smoothstep(.24,.367,m.b)),smoothstep(.117,.826,local.r),near);
 if((p.x<73.&&p.x> -45.&&p.y> -45.&&p.y<69.)||abs(p.x+261.-.062*(p.y-383.))<18.)green=0.;
 vec2 u=mat2(.758,-.652,.652,.758)*(p+vec2(9.95,9.29));
 if(paving.z==12.)green=0.;
 float pattern=texture2D(noiseTex,p*.048/256.).r;
 vec3 albedo=stoneColor;
 if(green>.001)albedo=mix(stoneColor,turfAt(p,d,sun),green);
 albedo=treeWell(albedo,p,local.b,near*(1.-smoothstep(.01,.14,max(max(green,local.g),street))),noise);
 albedo=mix(albedo,vec3(.068,.153,.116)*(.43+grain.g),smoothstep(85.,235.,point.y)*(1.-foot)*(1.-green)*(1.-near));
 float ornamental = p.x<67.&&p.x> -63.&&p.y>-48.&&p.y<60.?0.:1.;
 albedo=mix(albedo,vec3(.048,.151,.173)*(.731+grain.b),ornamental*mix(smoothstep(.45,.61,m.b)*smoothstep(.55,.791,m.g),smoothstep(.1,.9,local.g),near));
 // Granite carries real paving joints. Asphalt gets its own aggregate,
 // including the glints under the street lamps and inside painted bars.
${roadPaint}
 if(sunken>.5){
   green=0.;
   albedo=stoneColor;
   if(sunken>1.5)albedo=vec3(.447,.438,.403)*(.83+.28*noise);
 }
 // Dark wet concrete along the fender, blending into the upper apron.
 if(quayGap>=0.&&quayGap<1.45){
   float lip=smoothstep(.145,.164,quayGap);
   vec3 coping=mix(vec3(.052,.063,.069),vec3(.214,.237,.224),lip)*(.72+.48*noise);
   albedo=mix(albedo,coping,1.-smoothstep(1.09,1.45,quayGap));
 }
 float pools=.315+.265*cos(.475*p.x+.24*p.y+.16*t)*cos(.18*p.y-.077*p.x);
 vec3 tint=mix(vec3(.57,.68,.86)+vec3(.83,.47,.21)*pools*pools,vec3(1.32,1.31,1.24),sun);
 // The ground also casts into the 3x3 shadow kernel. Sample the turf
 // above its surface to avoid alternating rows of self-shadow at noon.
 float shade=coverAt(point+vec3(0.,green*.16,0.));
 vec3 c=albedo*tint*(1.-mix(.043,.433,sun)*shade)+vec3(.085,.065,.04)*flash;
 c+=vec3(.053,.028,.008)*(1.-sun)*pools*clamp(1.3-t,0.,1.)*street;
 c*=mix(.92+.16*noise,1.,green);
 if(p.x>16.&&p.x<100.&&p.y>-15.&&p.y<86.){
   float walkBand=1.-smoothstep(1.5,7.,abs(p.y-8.-.017*(p.x-53.)*(p.x-53.)));
   float awning=1.-smoothstep(5.,17.,length(p-vec2(60.,22.)));
   float gleam=.49+.51*pow(.5+.5*cos((p.x+3.)*1.874),2.);
   float lamp=1.-smoothstep(.0,9.,length(p-vec2(34.,29.)));
   c+=vec3(.22,.155,.078)*(1.-sun)*(.79*walkBand*gleam+.76*awning+.58*lamp)*(.69+.68*mix(grain.r,dust,street));
 }
 if(abs(p.x+262.-.062*(p.y-383.))<27.){
   float gleam=.31+.69*pow(.5+.5*cos((p.y-217.4)*.2379),2.);
   c+=vec3(.134,.112,.086)*(1.-sun)*gleam*(.72+.28*noise);
 }
 c+=(1.-sun)*square*.3*vec3(.81,.45,.204)*max(0.,1.-length(vec2(mod(u.x+2.61,5.22)-2.61,abs(u.y)-5.78))/3.8);
 vec3 ray=normalize(point-cameraPosition);
 c+=vec3(.064,.072,.097)*pow(1.-abs(ray.y),5.)*(1.-green)*(.66+.62*noise);
 float mountain=sun*smoothstep(111.,227.,point.y)*smoothstep(625.,1130.,d)*(1.-foot)*(1.-street);
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 if(mountain>0.)c=mix(c,canopy(n,pattern),mountain);
 vec3 air=skyMist(mix(vec3(.116,.169,.254),vec3(.63,.705,.754),sun),ray);
 c=mix(c,air,1.-exp(-d*mix(.00043,.00024,sun)));
 gl_FragColor=vec4(c,1.);
}`
function grid(x:number,z:number,n:number,m:number,step:number,y:(x:number,z:number)=>number,garden?:GardenPatch[]){
  const geom=new T.BufferGeometry(), pos=new Float32Array((n+1)*(m+1)*3)
  const idx=(n+1)*(m+1)<=65535?new Uint16Array(n*m*6):new Uint32Array(n*m*6)
  let a=0,b=0
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const X=x+i*step,Z=z+j*step
    pos[a++]=X;pos[a++]=y(X,Z);pos[a++]=Z
    if(i<n&&j<m){
      const k=j*(n+1)+i
      idx[b++]=k;idx[b++]=k+n+1;idx[b++]=k+1
      idx[b++]=k+1;idx[b++]=k+n+1;idx[b++]=k+n+2
    }
  }
  const inset=garden&&step===5?gardenMesh(garden,x,z,n,m,pos,idx):undefined
  geom.setAttribute('position',new T.BufferAttribute(inset?.pos??pos,3))
  geom.setIndex(new T.BufferAttribute(inset?.idx??idx,1))
  return geom
}
export function surface(scene:T.Scene,atlas:Atlas,shore:Surfaces,_stone:T.Texture,sun:Light,plants:Plants){
  const localWeight={value:0}
  const terrain=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:frag(atlas.shore),
    uniforms:{...sun,localWeight,origin:{value:shore.center},mapTex:{value:shore.mask},detail:{value:shore.detail},roadGlyphs:{value:shore.words},
      lawns:{value:shore.lawns.mask},grassTex:{value:plants.turf},grassN:{value:plants['turf-n']},
      dryGrass:{value:plants.lawn},loam:{value:plants.soil}},
  })
  const slope=new T.Mesh(stationGround(),terrain)
  slope.name='station-ramp'
  slope.layers.enable(1)
  scene.add(slope)
  const farMaterial=new T.ShaderMaterial({vertexShader:vertex,uniforms:{...sun},fragmentShader:harbourAir+hillside+`
    varying vec3 point;
    uniform sampler2D noiseTex;
    uniform float sun;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){
      if(point.x>=-2100.&&point.x<=3300.&&point.z>=-2700.&&point.z<=1500.)discard;
      float d=length(point-cameraPosition);
      vec3 n=normalize(cross(dFdx(point),dFdy(point)));
      float hills=smoothstep(0.,120.,point.y);
      vec3 color=vec3(.09,.145,.216)*(.89+.37*n.z);
      if(sun>0.)color=mix(color,canopy(n,texture2D(noiseTex,point.xz*.048/256.).r),sun);
      vec2 coord=floor(point.xz/14.);
      float g=hash(coord);
      float lamps=smoothstep(.76,.98,g)*(1.-hills);
      color+=vec3(.91,.62,.30)*lamps*(1.-sun*.96);
      vec3 air=skyMist(mix(vec3(.166,.235,.337),vec3(.642,.709,.769),sun),(point-cameraPosition)/d);
      gl_FragColor=vec4(mix(color,air,1.-exp(-d*mix(.000195,.000239,sun))),1.);
    }`})
  // Reuse the same height samples, with small local indices and independent
  // bounds. A camera facing the harbour can skip the mountains behind it.
  const farN=120
  for(let z0=-14400;z0<14400;z0+=4800)for(let x0=-14400;x0<14400;x0+=4800){
    const farGrid=grid(x0,z0,farN,farN,4800/farN,(x,z)=>atlas.far[(x+14400)/40+721*((z+14400)/40)])
    const tris=farGrid.index!.array,pts=farGrid.getAttribute('position'),keep:number[]=[]
    for(let i=0;i<tris.length;i+=3){
      const v=tris[i],x=pts.getX(v),z=pts.getZ(v)
      if(x>L.east+40&&x<L.west-40&&z>L.north-depth+40&&z<L.north-40)continue
      if(pts.getY(v)<1&&pts.getY(tris[i+1])<1&&pts.getY(tris[i+2])<1)continue
      keep.push(v,tris[i+1],tris[i+2])
    }
    if(!keep.length)continue
    farGrid.setIndex(keep)
    const mountains=new T.Mesh(farGrid,farMaterial)
    mountains.layers.enable(1);scene.add(mountains)
  }
  const tiles:{x:number;z:number;mesh:T.Mesh;low:T.BufferGeometry;high?:T.BufferGeometry}[]=[]
  for(let z=L.south;z<L.north;z+=300)for(let x=L.east;x<L.west;x+=300){
    const h=(x:number,z:number)=>atlas.ground(x,z)
    const low=grid(x,z,12,12,25,h)
    const mesh=new T.Mesh(low,terrain)
    mesh.layers.enable(1)
    scene.add(mesh);tiles.push({mesh,x:x+150,z:z+150,low})
  }
  // Vertical stone embankments hide the seam between sea level and the DTM.
  const vertices:number[]=[]
  for(const arr of [...atlas.shore.coast,...atlas.shore.piers.filter(row=>!publicPierId(row))]){
    for(let i=2;i<arr.length;i+=2){
      // Several waterfront outlines span hundreds of metres between
      // vertices. Follow the terrain throughout each edge so a higher
      // bridge at one end cannot extrude a wall across the promenade.
      const a=arr[i-2],b=arr[i-1],dx=arr[i]-a,dz=arr[i+1]-b
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/2.4))
      let x=a,z=b,h=atlas.ground(x,z)
      for(let j=1;j<=n;j++){
        const u=a+j*dx/n,v=b+j*dz/n,k=atlas.ground(u,v)
        vertices.push(x,.15,z,x,h,z,u,k,v,x,.15,z,u,k,v,u,.15,v)
        x=u;z=v;h=k
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const bank=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x313942,side:T.DoubleSide}))
  scene.add(bank)
  const last=new T.Vector3(1e6,1e6,1e6)
  const radius=drawRange.terrain
  return (p:T.Vector3)=>{
    // Fade the local road and lawn masks into the city map before pausing
    // their canvas updates. Refresh on descent even within one LOD step.
    localWeight.value=1-T.MathUtils.smoothstep(p.y-atlas.ground(p.x,p.z),96,160)
    if(localWeight.value>0)shore.move(p.x,p.z)
    if(p.distanceToSquared(last)<256)return
    last.copy(p)
    for(const tile of tiles){
      // Never allocate every 5 m terrain patch on the whole map. Retain
      // fine patches across the boundary to avoid thrashing on a return trip.
      const d=Math.hypot(tile.x-p.x,tile.z-p.z,p.y-atlas.ground(tile.x,tile.z))
      if(d<radius&&!tile.high){
        tile.high=grid(tile.x-150,tile.z-150,60,60,5,(x,z)=>atlas.ground(x,z),atlas.garden)
        tile.mesh.geometry=tile.high
      }else if(d>radius+93&&tile.high){
        tile.mesh.geometry=tile.low
        tile.high.dispose()
        tile.high=undefined
      }
    }
  }
}
