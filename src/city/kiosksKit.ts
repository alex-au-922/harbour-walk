import * as T from 'three'
import { box, Kit, type V } from '../model'
import { gridCanvas } from './surface'

type Brush = CanvasRenderingContext2D
type Print = { w: number; h: number; paint: (ctx: Brush, w: number, h: number) => void }
type Face = { art: Print; corners: V[] }

export function artwork(w:number,h:number,paint:Print['paint']):Print {
  return {w,h,paint}
}

// All the lettering is set at native canvas resolution and packed once.
// Price cards, menus and wayfinding share one opaque draw and one texture.
function lettering(group:T.Group,faces:Face[]){
  if(!faces.length)return
  const tiles=[...new Set(faces.map(f=>f.art))].sort((a,b)=>b.h-a.h)
  const offsets=new Map<Print,[number,number]>()
  const width=2048
  let x=4,y=4,dy=0
  for(const tile of tiles){
    if(x+tile.w+4>width){x=4;y+=dy+8;dy=0}
    offsets.set(tile,[x,y])
    x+=tile.w+8
    dy=Math.max(dy,tile.h)
  }
  const height=y+dy+4
  const ctx=gridCanvas(width,height)
  for(const tile of tiles){
    const [u,v]=offsets.get(tile)!
    ctx.save();ctx.translate(u,v)
    ctx.beginPath();ctx.rect(0,0,tile.w,tile.h);ctx.clip()
    tile.paint(ctx,tile.w,tile.h)
    ctx.restore()
    // Bleed edges into the gutter for oblique views and mips.
    ctx.drawImage(ctx.canvas,u,v,1,tile.h,u-4,v,4,tile.h)
    ctx.drawImage(ctx.canvas,u+tile.w-1,v,1,tile.h,u+tile.w,v,4,tile.h)
    ctx.drawImage(ctx.canvas,u-4,v,tile.w+8,1,u-4,v-4,tile.w+8,4)
    ctx.drawImage(ctx.canvas,u-4,v+tile.h-1,tile.w+8,1,u-4,v+tile.h,tile.w+8,4)
  }
  const map=new T.CanvasTexture(ctx.canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const points:number[]=[],uv:number[]=[],index:number[]=[]
  for(const {art,corners} of faces){
    const [u,v]=offsets.get(art)!,i=points.length/3
    for(const p of corners)points.push(...p)
    const a=u/width,b=(u+art.w)/width,t=1-v/height,d=1-(v+art.h)/height
    uv.push(a,d,b,d,b,t,a,t)
    index.push(i,i+1,i+2,i,i+2,i+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  group.add(new T.Mesh(g,new T.MeshBasicMaterial({map})))
}

// Under the pier the light is local even at noon. Use a warm diffuse fill,
// a ceiling strip reflection and a cooler reflection from the open arcade.
function finish(surface:number){
  return new T.ShaderMaterial({
    uniforms:{surface:{value:surface}},
    transparent:surface===3, depthWrite:surface!==3,
    vertexShader:`
    varying vec3 P,N,C;
    void main(){
      mat4 m=modelMatrix*instanceMatrix;
      P=(m*vec4(position,1.)).xyz;
      mat3 basis=mat3(m);
      N=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
      C=max(vec3(0.),1.055*pow(instanceColor,vec3(.416667))-.055);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:`
    uniform int surface;
    varying vec3 P,N,C;
    void main(){
      vec3 n=normalize(N);
      vec3 v=normalize(cameraPosition-P);
      vec3 r=reflect(-v,n);
      float glint=exp(-abs(r.y-.28)*34.);
      float band=exp(-abs(r.y+.20)*8.);
      float rim=pow(max(0.,1.-abs(dot(v,n))),3.);
      float grain=sin(P.y*182.+.7*sin(P.z*4.+P.x*.8));
      float fill=.79+.149*n.y+.09*dot(n,vec3(-.74,.1,.67));
      float floorY=P.x>700.&&P.y>10.7?10.85:3.72;
      float h=P.y-floorY;
      float occlusion=(.68+.32*smoothstep(0.,.64,h))*(1.-.16*smoothstep(2.38,3.5,h));
      vec3 c=C*fill*occlusion;
      // Local coordinates in the timber counter. The display lamps and
      // downlights cast distinct pools on each shelf, wall and appliance.
      vec2 q=P.xz-vec2(97.84,34.77);
      float x=dot(q,vec2(.63615,.77156));
      float z=dot(q,vec2(-.77156,.63615));
      float wash=0.;
      if(x>0.&&x<8.36&&z>-2.42&&z<.2){
        float u=P.y-3.96;
        float front=1.-smoothstep(.05,.20,z);
        float cabinet=(1.-smoothstep(1.78,2.16,abs(x-2.65)))*smoothstep(.62,.92,u)*(1.-smoothstep(1.86,2.1,u));
        float strip=cos((u-.772)*29.498);
        float spot=max(0.,1.-abs(x-6.63)*1.07);
        float top=1.-smoothstep(.04,.53,abs(u-2.1));
        wash=(.058+cabinet*(.29+.083*strip)+top*.106+spot*(.19+.086*cos((z+1.)*3.2)))*front;
      }
      float alpha=1.;
      if(surface==1){
        float groove=grain*(1.-smoothstep(.009,.047,fwidth(P.y)));
        c=C*(.53+.17*n.y+.12*r.y+.026*groove)*occlusion;
        c+=vec3(.75,.85,.96)*(.15*rim+.35*band);
        c+=vec3(1.,.87,.64)*(.52*glint+.14*smoothstep(.3,.81,r.y));
      }else if(surface==2){
        float growth=P.y+sin(x*2.4+z*1.4)*.012+sin(x*6.1)*.003;
        float wood=sin(growth*124.)+.48*sin(growth*229.+x)+.23*sin(growth*520.);
        c*=1.+.034*wood*(1.-smoothstep(.012,.04,fwidth(growth)));
        c+=vec3(.055,.042,.02)*rim;
      }else if(surface==3){
        // A canopy tube and a row of posts reflected in the moving pane.
        vec3 sky=P+r*(7.01-P.y)/max(.035,r.y);
        float line=abs(fract(dot(sky.xz,vec2(.26,-.2)))-.5);
        float lamp=(1.-smoothstep(.013,.029,line))*smoothstep(.13,.31,r.y);
        float bar=smoothstep(.962,.995,cos(10.*r.x+3.*P.x+2.*P.z));
        c=mix(vec3(.45,.73,.87),vec3(1.,.91,.72),max(glint,lamp));
        alpha=.046+.21*rim+.073*glint+.045*bar+.109*lamp;
      }
      if(surface!=3)c+=wash*(C*vec3(.91,.56,.19)+vec3(.109,.065,.02));
      gl_FragColor=vec4(c,alpha);
    }`,
  })
}

const finishes=[0,1,2,3].map(finish)
const pane=new T.PlaneGeometry()
const pipe=new T.CylinderGeometry(1,1,1,8)
const up=new T.Vector3(0,1,0)

export class Arcade {
  readonly shell:Kit
  readonly fine:Kit
  readonly faces:Face[]=[]
  constructor(private parent:T.Group,center:V=[93,5,33]){
    const detail=new T.Group(),lod=new T.LOD()
    lod.position.set(...center)
    detail.position.copy(lod.position).negate()
    lod.addLevel(detail,0)
    lod.addLevel(new T.Group(),72,.1)
    parent.add(lod)
    this.shell=new Kit(parent)
    this.fine=new Kit(detail)
  }
  end(){
    this.shell.end()
    this.fine.end()
    lettering(this.parent,this.faces)
  }
}

// Local x follows the measured façade from left to right. Negative z goes
// into the shop, and local y starts at the finished floor of each unit.
export class Bay {
  readonly w:number
  readonly yaw:number
  private cos:number
  private sin:number
  constructor(private site:Arcade,private x:number,readonly floor:number,private z:number,x1:number,z1:number){
    this.w=Math.hypot(x1-x,z1-z)
    this.yaw=-Math.atan2(z1-z,x1-x)
    this.cos=Math.cos(this.yaw)
    this.sin=Math.sin(this.yaw)
  }
  point(x:number,y:number,z:number):V{
    return [this.x+this.cos*x+this.sin*z,this.floor+y,this.z-this.sin*x+this.cos*z]
  }
  form(g:T.BufferGeometry,colour:number,x:number,y:number,z:number,w:number,h:number,d:number,
       material=0,angle=0,tilt=0,fine=true){
    const k=fine?this.site.fine:this.site.shell
    const rot:V|T.Quaternion=tilt?
      new T.Quaternion().setFromEuler(new T.Euler(tilt,this.yaw+angle,0,'YXZ')):[0,this.yaw+angle,0]
    k.form(g,finishes[material],this.point(x,y,z),[w,h,d],rot,colour)
  }
  block(colour:number,x:number,y:number,z:number,w:number,h:number,d:number,material=0,angle=0){
    this.form(box,colour,x,y,z,w,h,d,material,angle,0,false)
  }
  trim(colour:number,x:number,y:number,z:number,w:number,h:number,d:number,material=0,angle=0,tilt=0){
    this.form(box,colour,x,y,z,w,h,d,material,angle,tilt)
  }
  light(colour:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    this.site.shell.lit(colour,...this.point(x,y,z),w,h,d,[0,this.yaw+angle,0])
  }
  glow(x:number,y:number,z:number,size:number,power:number){
    this.site.fine.glow(...this.point(x,y,z),0xffb35c,size,power)
  }
  glass(x:number,y:number,z:number,w:number,h:number,angle=0){
    this.form(pane,0xffffff,x,y,z,w,h,1,3,angle)
  }
  tube(colour:number,x:number,y:number,z:number,r:number,h:number,material=0){
    this.form(pipe,colour,x,y,z,r,h,r,material)
  }
  rod(colour:number,a:V,b:V,r:number,material=1){
    const start=new T.Vector3(...this.point(...a))
    const delta=new T.Vector3(...this.point(...b)).sub(start)
    const mid=start.addScaledVector(delta,.5)
    const len=delta.length()
    // Scissor gates are made from flat straps. Use a box for the narrow
    // strips and reserve round sections for rails, posts and spouts.
    const flat=material===0&&r<.012
    this.site.fine.form(flat?box:pipe,finishes[material],mid.toArray(),flat?[2*r,len,2*r]:[r,len,r],
      new T.Quaternion().setFromUnitVectors(up,delta.normalize()),colour)
  }
  print(art:Print,x:number,y:number,z:number,w:number,h:number,angle=0){
    const a=w*.5*Math.cos(angle),b=w*.5*Math.sin(angle),r=h*.5
    this.site.faces.push({art,corners:[
      this.point(x-a,y-r,z+b),this.point(x+a,y-r,z-b),
      this.point(x+a,y+r,z-b),this.point(x-a,y+r,z+b),
    ]})
  }
  cornice(start=0,end=this.w){
    const w=end-start+.022,x=(start+end)*.5
    const y=6.63-this.floor
    this.block(0xcfc8b6,x,y+.385,-.135,w,.79,.36)
    this.block(0xe5deca,x,y+.045,.015,w,.093,.218)
    this.block(0x496155,x,y+.144,.069,w,.073,.086)
    this.trim(0x989e91,x,y+.21,.057,w,.036,.058,1)
    this.trim(0x867659,x,y+.418,.056,w,.018,.029)
  }
}
