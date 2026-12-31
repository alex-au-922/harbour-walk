import * as T from 'three'
import { random } from '../world'
import { tau } from '../model'
import { gridCanvas } from './surface'
import { shadeShader } from './shade'
import type { Plants } from './flora'
import type { Light } from './weather'

const vector=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const up=vector(0,1,0)
const tips=[[126,93,112,241],[530,65,110,334],[119,407,158,251],[432,405,128,256],[221,644,128,316],[369,706,131,267],[39,711,128,281]]

// Assemble irregular twig fans from the individual leaf UV islands in the
// Procedural leaf atlas from tools/city/leaf-atlas.mjs. The texture runs from the twig base (v=0) towards its tip.
export function sprayAtlas(plants:Plants,kind:number){
  const size=matchMedia('(pointer:coarse)').matches?512:1024
  const c=gridCanvas(size,size),rng=random(91+kind*14836)
  c.scale(size/1024,size/1024)
  function leaf(x:number,y:number,a:number,len:number){
    c.save()
    c.translate(x,y);c.rotate(a)
    const [u,v,w,h]=tips[Math.floor(rng()*tips.length)]
    const k=(plants.leaflets.image as HTMLImageElement).width/1024
    const ratio=.388+.254*rng()
    c.drawImage(plants.leaflets.image as HTMLImageElement,u*k,v*k,w*k,h*k,
      -.5*len*ratio,-len,len*ratio,len)
    c.restore()
  }
  function twig(x:number,y:number,a:number,l:number,count:number){
    const dx=l*Math.sin(a),dy=-l*Math.cos(a)
    c.strokeStyle='#5e5035';c.lineWidth=2.8
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.6,y+dy*.39,x+dx,y+dy);c.stroke()
    for(let j=0;j<count;j++){
      const t=(j+.66)/count
      leaf(x+t*dx,y+t*dy,a+(j%2?-1:1)*(.38+.922*rng()),(kind===1?123:142)*(.733+.624*rng()))
    }
    leaf(x+dx,y+dy,a+.03,127)
  }
  c.lineWidth=6;c.lineCap='round';c.strokeStyle='#695639'
  c.beginPath();c.moveTo(511,1026);c.bezierCurveTo(544,784,465,537,512,196);c.stroke()
  for(let j=0;j<13;j++){
    const t=j/13
    const l=.74+.287*rng()
    twig(517-Math.sin(5.76*t)*10,968-664*t,(j%2?-1:1)*(.731+rng()*.874),
      398*l*(.65+.357*Math.sin((t-.12)*3.9)),8+Math.round(6*rng()))
  }
  twig(512,314,0,177,11)
  const tex=new T.CanvasTexture(c.canvas)
  tex.anisotropy=4
  return tex
}

class Wood {
  pos:number[]=[]
  uv:number[]=[]
  index:number[]=[]
  // Parallel-transport the cross section down curved stems. A wider,
  // fluted root collar narrows gradually before the first scaffold limb.
  tube(control:T.Vector3[],girth:number[],sides:number,rings:number,flute=0,seed=0){
    const path=new T.CatmullRomCurve3(control)
    const length=path.getLength()
    const circumference=Math.max(.076,Math.round(girth[0]*46.2))
    let tangent=path.getTangent(0)
    let xAxis=vector(1,0,0).applyQuaternion(new T.Quaternion().setFromUnitVectors(up,tangent))
    for(let i=0;i<=rings;i++){
      const t=i/rings,p=path.getPoint(t),dir=path.getTangent(t)
      xAxis.applyQuaternion(new T.Quaternion().setFromUnitVectors(tangent,dir))
      const zAxis=xAxis.clone().cross(dir).normalize()
      tangent=dir
      const w=t*(girth.length-1),k=Math.min(Math.floor(w),girth.length-2)
      const radius=T.MathUtils.lerp(girth[k],girth[k+1],w-k)
      for(let j=0;j<=sides;j++){
        const a=j*tau/sides
        const rib=Math.pow(.5+.5*Math.cos(7*a+1.7*t+seed),2)
        const n=.062*Math.sin(a*3+seed+t*5)+.04*Math.sin(a*4+t*2-seed)
        const r=radius*(1+flute*(rib*(1.06*Math.exp(-5*t)+.187)+n))
        const pt=p.clone().addScaledVector(xAxis,r*Math.sin(a)).addScaledVector(zAxis,r*Math.cos(a))
        const b=this.pos.length/3
        this.pos.push(pt.x,pt.y,pt.z)
        this.uv.push(j/sides*circumference+seed,(length*t+p.y*.145)*7.931+seed*.314)
        if(i<rings&&j<sides)this.index.push(b,b+1,b+sides+1,b+1,b+sides+2,b+sides+1)
      }
    }
  }
  limb(a:T.Vector3,b:T.Vector3,r:number,tip:number,sides:number){
    const v=b.clone().sub(a)
    const rot=new T.Quaternion().setFromUnitVectors(up,v.clone().normalize())
    const length=v.length()
    for(let j=0;j<=sides;j++){
      const angle=j*tau/sides,q=vector(Math.sin(angle),0,Math.cos(angle)).applyQuaternion(rot)
      const n=this.pos.length/3,u=j/sides*Math.max(.08,56*r)
      this.pos.push(a.x+r*q.x,a.y+r*q.y,a.z+r*q.z,b.x+tip*q.x,b.y+tip*q.y,b.z+tip*q.z)
      this.uv.push(u,a.y*6.9,u,(a.y+length)*6.9)
      if(j<sides)this.index.push(n,n+2,n+1,n+2,n+3,n+1)
    }
  }
  build(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    // A damp, shaded root collar gradually gives way to dry exposed bark.
    const tint=new Uint8Array(this.pos.length)
    for(let i=0;i<this.pos.length;i+=3){
      const dry=T.MathUtils.smoothstep(this.pos[i+1],-.007,.094)
      tint[i]=133+122*dry;tint[i+1]=145+110*dry;tint[i+2]=131+124*dry
    }
    g.setAttribute('color',new T.Uint8BufferAttribute(tint,3,true))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

export function plantShape(kind:number,close:boolean){
  const seed=392846+kind*119
  const rng=random(seed),wood=new Wood()
  const leafy:number[]=[],card:number[]=[],normal:number[]=[],tex:number[]=[],tone:number[]=[],indices:number[]=[]
  const banyan=kind===2||kind===3
  const width=[.39,.327,.529,.55,.412][kind]
  const scale=banyan?1.198:1
  const lean=vector(.102*rng()-.051,0,.093*rng()-.046)
  const foot=vector(0,0,0)
  const collar=vector(.006-rng()*.012,.061,.005-rng()*.01)
  const forkH=(banyan?.226:.263)+.053*rng()
  const fork=vector(0,forkH,0).addScaledVector(lean,.52)
  const top=vector(0,.835,0).add(lean)
  const mid=fork.clone().lerp(top,.48);mid.z+=.028;mid.x-=.021
  const start=vector(0,-.046,0)
  const trunk=collar.clone().lerp(fork,.52).add(vector((rng()-.5)*.024,.004,.01))
  wood.tube([start,foot,collar,trunk,fork,mid,top],
    [.043*scale,.035*scale,.028*scale,.024*scale,.023*scale,.013,.003],
    close?32:9,close?28:9,.78,seed*.015)
  if(close){
    const roots=random(seed*31)
    for(let j=0;j<8;j++){
      const t=j*tau/8+roots()*.41
      const d=vector(Math.cos(t),0,Math.sin(t))
      const br=vector(-d.z,0,d.x)
      const origin=collar.clone().lerp(trunk,.43*roots()).addScaledVector(d,.0032*scale)
      const knuckle=d.clone().multiplyScalar(scale*(.037+.0053*roots()));knuckle.y=.015
      const point=d.clone().multiplyScalar(.052+roots()*.032).addScaledVector(br,.031*(roots()-.5));point.y=.004
      const buried=point.clone().addScaledVector(d,.035+roots()*.024);buried.y=-.026
      wood.tube([origin,knuckle,point,buried],[.0127*scale,.012*scale,.006,.001],9,9,.33,t)
    }
  }
  function fan(origin:T.Vector3,theta:number,len:number,slope:number,rng:()=>number){
    const dir=vector(Math.cos(theta),slope,Math.sin(theta)).normalize()
    const axis=dir.clone().cross(up).normalize().applyAxisAngle(dir,(rng()-.5)*2.46)
    const right=axis.multiplyScalar(len*(.408+.159*rng()))
    const center=origin.clone().addScaledVector(dir,len*.48)
    const apex=origin.clone().addScaledVector(dir,len)
    const left=center.clone().sub(right),east=center.clone().add(right)
    center.y+=len*.106;apex.y-=len*(banyan?.129:.067)
    const pigment=.73+.45*rng()
    const curvature=rng()-.5
    function add(p:T.Vector3,u:number,v:number){
      leafy.push(p.x,p.y,p.z);tex.push(u,v)
      const n=vector(p.x+.11*curvature,p.y-.537,p.z-.22*curvature).normalize()
      normal.push(n.x,n.y,n.z)
      tone.push(pigment*(.69+.39*v))
    }
    const i=leafy.length/3
    // Bend each side of a twig down. Keep the side shoots and outer leaf tips
    // inside the mesh, including those just below the apex on a steep spray.
    const corner=(a:T.Vector3,sign:number,down:number)=>{
      const pt=a.clone().addScaledVector(right,sign)
      pt.y-=down*len;return pt
    }
    // Every twig keeps the same four corners, texture and pigment. In the
    // distance draw two triangles instead of eight, never a different set
    // of enlarged twigs. The five extra vertices settle onto those exact
    // triangles before the simpler mesh takes over (diagonal b to c).
    const a=corner(origin,-.91,.091),b=corner(origin,.91,.091)
    const c=corner(apex,-.971,.133),d=corner(apex,.971,.133)
    if(!close){
      add(a,0,0);add(b,1,0);add(c,0,1);add(d,1,1)
      indices.push(i,i+2,i+1,i+1,i+2,i+3)
      return
    }
    const mid=(p:T.Vector3,q:T.Vector3)=>p.clone().lerp(q,.5)
    for(const p of [a,mid(a,b),b,mid(a,c),mid(b,c),mid(b,d),c,mid(c,d),d])card.push(p.x,p.y,p.z)
    add(a,0,0);add(origin,.5,0);add(b,1,0)
    add(left,0,.5);add(center,.5,.5);add(east,1,.5)
    add(c,0,1);add(apex,.5,1);add(d,1,1)
    indices.push(i,i+3,i+1,i+1,i+3,i+4, i+1,i+4,i+2,i+2,i+4,i+5,
      i+3,i+6,i+4,i+4,i+6,i+7, i+4,i+7,i+5,i+5,i+7,i+8)
  }
  const n=banyan?17:14,twigs=random(seed*91+17),vines=random(seed*517)
  for(let i=0;i<n;i++){
    const t=i/n,theta=i*2.399+.54*rng()
    const r=width*(.61+.435*rng())*Math.sqrt(1-t*t)
    const h=(banyan?.433:.457)+.387*t+.089*rng()
    const v=vector(Math.cos(theta),0,Math.sin(theta))
    const corner=vector(-v.z,0,v.x)
    const crown=t<.5?fork.clone().lerp(mid,1.79*t):mid.clone().lerp(top,1.69*(t-.5))
    const elbow=crown.clone().addScaledVector(v,r*.32).addScaledVector(corner,(rng()-.5)*.142)
    elbow.y+=(h-crown.y)*(.204+.461*rng())
    const wrist=crown.clone().lerp(elbow,.23).addScaledVector(v,r*.558)
    wrist.y+=(h-crown.y)*(.68+.173*rng())
    const end=vector(r*v.x,h,r*v.z).add(lean)
    if(close){
      wood.tube([crown,elbow,wrist,end],[.016-.006*t,.012-.004*t,.0078-.003*t,.002],i<7?9:6,i<7?9:6,.335,theta)
      if(banyan&&i<7&&vines()>.28){
        const root=wrist.clone().lerp(elbow,.216+vines()*.52)
        const length=Math.min(root.y-.222,.042+vines()*.207)
        for(let j=0;j<7;j++){
          const a=root.clone().addScaledVector(v,.011*(vines()-.5))
          const b=a.clone().add(vector((vines()-.5)*.012,-length*(.17+.837*vines()),(vines()-.5)*.015))
          const c=b.clone().lerp(a,.56).addScaledVector(corner,.003)
          wood.limb(a,c,.00158,.00104,4);wood.limb(c,b,.00102,.00037,3)
        }
      }
    }else{
      // Retain the elbow and wrist that carry the leaves. A chord straight
      // from the fork to the end visibly cut across the empty lower crown.
      wood.tube([crown,elbow,wrist,end],[.016-.006*t,.012-.004*t,.0078-.003*t,.002],4,3,.335,theta)
    }
    for(let j=0;j<5;j++){
      const stem=j===4?end:j===3?elbow:wrist
      const phi=theta+(j%2?-1:1)*(.32+1.379*twigs())
      const twig=stem.clone().add(vector(.106*Math.cos(phi),.093*twigs()+.012,.105*Math.sin(phi)))
      if(close)wood.limb(stem,twig,.004,.00096,5)
      for(let s=0;s<8;s++){
        const point=twig.clone().lerp(stem,twigs()*.73)
        const length=.114+twigs()*.084,slope=twigs()*1.98-.679
        fan(point,phi+s*2.4,length,slope,twigs)
      }
    }
  }
  const leaves=new T.BufferGeometry()
  leaves.setAttribute('position',new T.Float32BufferAttribute(leafy,3))
  leaves.setAttribute('card',close?new T.Float32BufferAttribute(card,3):leaves.getAttribute('position'))
  leaves.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  leaves.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  leaves.setAttribute('tone',new T.Float32BufferAttribute(tone,1))
  leaves.setIndex(indices)
  return {timber:wood.build(),leaves}
}

export function crown(light:Light,map:T.Texture,focus:T.Vector3,detail:number){
  return new T.ShaderMaterial({
    uniforms:{...light,sprig:{value:map},groveFocus:{value:focus},detail:{value:detail}},side:T.DoubleSide,
    vertexShader:`attribute float tone;
    attribute vec3 card;
    uniform vec3 groveFocus;
    uniform float detail;
    varying vec2 st;varying vec3 w,n,tint;varying float depthTone;
    uniform float time;
    void main(){
      st=uv;tint=instanceColor;
      float range=distance(instanceMatrix[3].xyz,groveFocus);
      vec3 leaf=mix(position,card,smoothstep(.51*detail,detail-5.,range));
      w=(instanceMatrix*vec4(leaf,1.)).xyz;
      n=normalize(mat3(instanceMatrix)*normal);
      float t=.66*sin(time*1.52+w.x*.62+.58*w.z)+.34*sin(time*3.6+w.y*2.45);
      w.x+=.043*t*st.y+.055*sin(time*.92+w.z*.37)*leaf.y;
      w.y+=.028*t*st.y;
      depthTone=tone*(.618+.589*smoothstep(.13,.57,length((leaf-vec3(.0,.54,.0))*vec3(1.,1.18,1.))));
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
    fragmentShader:shadeShader+`
    varying vec2 st;varying vec3 w,n,tint;varying float depthTone;
    uniform sampler2D sprig;
    uniform float sun;
    void main(){
      vec4 leaf=texture2D(sprig,st,-.38);
      if(leaf.a<.304)discard;
      vec3 lightDir=solarRay;
      vec3 viewer=normalize(cameraPosition-w);
      float facing=max(.0,dot(normalize(n),lightDir));
      float d=distance(w,cameraPosition);
      float occlusion=d<94.?coverAt(w):0.;
      float top=n.y*.398+.602;
      vec3 albedo=max(vec3(.09),leaf.rgb/max(leaf.a,.618));
      // Keep the olive and bronze variation of the individual UV islands.
      vec3 col=vec3(mix(albedo.g,albedo.r,.43)*.68,albedo.g*.815,albedo.b*.676)*tint*depthTone;
      col*=mix(vec3(.9,.957,1.),vec3(1.063,1.029,.968),st.y);
      float diffuse=dot(lightDir,normalize(n))*.38+.574;
      float transmission=pow(clamp(dot(-lightDir,viewer),.0,1.),4.)*(1.-occlusion*.63);
      vec3 ambient=mix(vec3(.239,.336,.447),vec3(.547,.663,.757),sun);
      col*=ambient*(.491+.653*top)+vec3(1.,.926,.726)*diffuse*(1.-occlusion*.66)*(.221+.647*sun);
      col+=vec3(.232,.213,.102)*transmission*depthTone*sun;
      col+=vec3(.069,.055,.016)*(1.-top)*(1.-sun);
      col+=vec3(.122,.117,.084)*pow(abs(dot(n,normalize(lightDir+viewer))),16.)*facing*sun;
      col=mix(col,mix(vec3(.11,.155,.229),vec3(.59,.697,.78),sun),1.-exp(-d*.00102));
      gl_FragColor=vec4(col,1.);
    }`
  })
}

export function grain(plants:Plants,kind:number){
  const ridged=kind===0||kind===4
  return new T.MeshStandardMaterial({
    map:ridged?plants.bark:plants.camphor,
    normalMap:ridged?plants['bark-n']:plants['camphor-n'],
    normalScale:new T.Vector2(ridged?.79:1.343,ridged?.9:1.39),
    vertexColors:true,color:ridged?0xc1cdd5:0xa9afa5,roughness:.942,side:T.DoubleSide
  })
}

// Shrubs at ankle height carry individual folded leaves with their own
// cutouts and normal maps. Geometry is shared by the tree wells and hedges.
export function glossyLeaves(plants:Plants){
  const diffuse=plants.leaflets.clone()
  diffuse.colorSpace=T.SRGBColorSpace
  diffuse.needsUpdate=true
  const surface=new T.MeshStandardMaterial({map:diffuse,normalMap:plants['leaflets-n'],
    normalScale:new T.Vector2(.781,.958),side:T.DoubleSide,alphaTest:.397,
    color:0xb1ff91,roughness:.49})
  const shapes=tips.map(([x,y,w,h],i)=>{
    const geom=new T.PlaneGeometry(1,1,2,5)
    const p=geom.getAttribute('position'),uv=geom.getAttribute('uv')
    for(let j=0;j<p.count;j++){
      const u=p.getX(j),t=p.getY(j)+.5
      p.setXYZ(j,.425*u+.069*Math.sin(t*3.7+i)*t,.94*t-(.742+.255*i/7)*t*t-.098*Math.abs(u),-.72*t)
      uv.setXY(j,(x+w*(.5+u))/1024,1-(y+h*(1-t))/1024)
    }
    geom.computeVertexNormals()
    return geom
  })
  return {surface,shapes}
}
