import * as T from 'three'
import { Kit, joint, make, tau } from '../model'
import type { Atlas } from './atlas'
import type { Light } from './weather'

// Repeated recessed window bays share a single texture. The granite piers,
// cornices, balusters and semicircular archivolts project in front of it.
function courtBay(){
  const canvas=document.createElement('canvas')
  canvas.width=192;canvas.height=512
  const c=canvas.getContext('2d')!
  const stone=c.createLinearGradient(0,0,192,0)
  for(const [p,color] of [[0,'#e6c18f'],[.3,'#b19171'],[.5,'#9d8068'],[.7,'#b19171'],[1,'#e6c18f']] as const)
    stone.addColorStop(p,color)
  c.fillStyle=stone;c.fillRect(0,0,192,512)
  c.fillStyle='#442e241f'
  for(let i=0;i<30;i++){
    c.fillRect(0,i*18,192,1.5)
    c.fillRect(45+(i%2)*74,i*18,1.5,18)
  }
  for(const y of [125,368]){
    c.save()
    c.beginPath();c.arc(96,y,73,Math.PI,tau);c.lineTo(169,y+145);c.lineTo(23,y+145);c.closePath()
    c.clip()
    const shadow=c.createLinearGradient(0,y-73,0,y+140)
    shadow.addColorStop(0,'#211f24');shadow.addColorStop(.7,'#745a43');shadow.addColorStop(1,'#ca9963')
    c.fillStyle=shadow;c.fillRect(0,y-74,192,220)
    c.fillStyle='#211e21';c.fillRect(55,y-31,82,178)
    const glass=c.createLinearGradient(0,y-24,0,y+140)
    glass.addColorStop(0,'#414048');glass.addColorStop(.46,'#eab76f');glass.addColorStop(1,'#7f5d47')
    c.fillStyle=glass;c.fillRect(62,y-22,68,165)
    c.fillStyle='#342923'
    for(let j=0;j<7;j++)c.fillRect(58,y-22+j*25,76,3)
    for(const x of [78,94,111])c.fillRect(x,y-22,3,166)
    c.fillStyle='#eccc9d';c.fillRect(48,y-40,96,6)
    c.restore()
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return new T.MeshBasicMaterial({map:tex})
}

function court(root:T.Group){
  const building=joint(root,953.9,0,-1397.4)
  building.rotation.y=Math.PI/2-.275
  const stone=0xe9d2af,crest=0xffe7bf,sill=0xb59a7b
  const window=courtBay(),panel=new T.PlaneGeometry(1,1)
  const arch=new T.TorusGeometry(1,.102,5,18,Math.PI)
  // West elevation overlooking the pools, then the portico on Chater Road.
  for(const [angle,width,depth,count] of [[0,70.6,19.85,14],[-Math.PI/2,39,35.44,8]]){
    const face=joint(building)
    face.rotation.y=angle
    const k=new Kit(face),step=width/count
    k.block(sill,0,4.71,depth,width+.77,2.21,1.13)
    for(const [y,h,d] of [[5.72,.27,1.54],[11.49,.43,1.36],[11.84,.22,1.59],[17.46,.58,1.63],[18,.31,1.92],[19.31,.17,1.44]]){
      k.block(y===17.46?sill:stone,0,y,depth,width+1.04,h,d)
      if(y===11.84||y===18)k.lit(0xedb977,0,y-.12,depth+d*.51,width+.91,.039,.045)
    }
    for(let i=0;i<=count;i++){
      const x=-width*.5+step*i
      k.block(sill,x,12.06,depth+.14,.77,13.22,.83)
      for(const y of [5.81,11.96]){
        k.line(stone,[x,y,depth+.48],[x,y+5.27,depth+.48],.367)
        for(const [h,w] of [[.1,1.13],[.367,.92],[4.96,.92],[5.16,1.11]])
          k.block(crest,x,y+h,depth+.48,w,.188,w)
        k.lit(0xffdda3,x,y+.62,depth+.889,.17,.32,.09)
        k.glow(x,y+.58,depth+.97,0xffba65,2.27,.57)
      }
      k.block(stone,x,18.63,depth,.77,1.37,.94)
      if(i===count)continue
      const mid=x+step*.5
      k.form(panel,window,[mid,11.22,depth],[step+.03,12.48,1])
      for(const y of [8.49,14.43])
        k.form(arch,stone,[mid,y,depth+.23],[step*.403,1.82,1.8])
      for(let j=1;j<=8;j++){
        k.block(stone,x+j*step/9,18.64,depth,.18,1.29,.27)
        k.block(stone,x+j*step/9,12.56,depth+.22,.15,1.24,.21)
      }
      k.block(crest,mid,13.02,depth+.19,step,.149,.52)
    }
    if(angle!==0){
      const gable=new T.Shape()
      gable.moveTo(-12.8,0);gable.lineTo(0,4.34);gable.lineTo(12.8,0);gable.closePath()
      make(face,new T.ShapeGeometry(gable),0xb7a083,0,18.17,depth+1.04)
      for(const s of [-1,1]){
        k.block(crest,s*6.39,20.37,depth+1.05,13.68,.39,.73,[0,0,-s*.324])
        k.lit(0xffcb7f,s*6.39,20.2,depth+1.39,13.68,.059,.089,[0,0,-s*.324])
      }
      k.block(crest,0,18.11,depth+1.03,26.52,.52,.83)
      k.line(crest,[0,19.9,depth+1.01],[0,19.9,depth+1.29],1.12)
    }
    k.end()
  }
  const cupola=new Kit(building)
  const drum=new T.CylinderGeometry(1,1,1,32)
  for(const [y,h,r,tint] of [[26.38,4.02,9.97,0xa58b6e],[28.22,.46,10.15,stone],[29.88,2.92,7.35,0xb39876],[31.25,.41,7.71,stone],
    [37.68,.32,2.57,stone],[38.35,1.15,1.85,0x534f4e],[39.01,.25,2.01,stone]]){
    cupola.form(drum,tint,[0,y,0],[r,h,r])
  }
  const roof=new T.SphereGeometry(1,32,12,0,tau,0,Math.PI/2)
  cupola.form(roof,0x526675,[0,31.17,0],[7.58,6.92,7.58])
  cupola.form(roof,0x526675,[0,39.06,0],[1.88,1.42,1.88])
  const rib=new T.TorusGeometry(1,.012,4,12,Math.PI/2)
  for(let i=0;i<16;i++){
    const a=i*tau/16,x=Math.cos(a),z=-Math.sin(a)
    cupola.block(stone,x*9.95,26.35,z*9.95,.51,3.49,.35,[0,a,0])
    const bay=a+tau/32
    cupola.block(0x574f46,9.88*Math.cos(bay),26.54,-9.88*Math.sin(bay),.24,2.22,2.17,[0,bay,0])
    cupola.lit(0xd29d68,10.02*Math.cos(bay),26.54,-10.02*Math.sin(bay),.071,1.76,1.71,[0,bay,0])
    cupola.form(rib,0xb59b78,[0,31.17,0],[7.63,6.97,7.63],[0,a,0])
    cupola.block(stone,x*7.31,29.86,z*7.31,.59,2.75,.38,[0,a,0])
    cupola.lit(0xffca7e,x*7.41,31.02,z*7.41,.21,.105,2.35,[0,a,0])
    cupola.glow(x*7.65,30.84,z*7.65,0xffbf71,2.85,.56)
  }
  cupola.line(0xcaad7e,[0,40.15,0],[0,42.39,0],.093)
  cupola.end()
}

// Stone coping follows the outlines in the street map. Split-level pools
// keep each sheet of water horizontal on the sloping plaza.
function fountains(root:T.Group,atlas:Atlas,light:Light){
  const k=new Kit(root)
  const water=new T.ShaderMaterial({
    uniforms:{...light},
    vertexShader:`varying vec3 P;
      void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`varying vec3 P; uniform sampler2D noiseTex; uniform float time,sun;
      void main(){
        vec3 eye=normalize(cameraPosition-P);
        vec2 uv=vec2(P.x-P.z,P.x+P.z);
        float ripples=texture2D(noiseTex,uv*vec2(.023,.074)+time*.021).r-.5;
        float ripple2=texture2D(noiseTex,uv*vec2(.06,.082)-time*.016).r-.5;
        float wave=ripples+.44*ripple2;
        float edge=pow(max(0.,1.-abs(eye.y)),3.);
        float shine=pow(.5+.5*sin(uv.x*2.4+wave*5.),5.);
        vec3 base=mix(vec3(.048,.193,.235),vec3(.086,.373,.412),sun);
        vec3 glint=mix(vec3(.68,.443,.239),vec3(.52,.677,.815),sun);
        gl_FragColor=vec4(base*(.94+.36*wave)+edge*(glint*shine*.55+vec3(.084,.148,.176)),1.);
      }`
  })
  for(const line of atlas.shore.water){
    const [a,b]=line
    if(a<980||a>1022||b< -1415||b> -1345||line.length>24)continue
    const h=b< -1386?5.59:b< -1366?6.24:b< -1355?5.27:5.02
    // The narrow connecting channel climbs a surveyed retaining wall.
    if(line[2]>1015&&b> -1375)continue
    const pts:T.Vector2[]=[]
    for(let i=0;i+3<line.length;i+=2){
      const [x,z,u,v]=line.slice(i,i+4)
      pts.push(new T.Vector2(x,-z))
      const d=Math.hypot(u-x,v-z),yaw=-Math.atan2(v-z,u-x)
      const mx=(x+u)/2,mz=(z+v)/2
      k.block(0x827362,mx,h-.59,mz,d+.13,1.32,.24,[0,yaw,0])
      k.block(0xd7bfa0,mx,h+.09,mz,d+.21,.145,.36,[0,yaw,0])
      k.lit(0xe6be88,mx,h+.009,mz,d,.034,.302,[0,yaw,0])
      atlas.walls.add(x,z,u,v)
    }
    make(root,new T.ShapeGeometry(new T.Shape(pts)).rotateX(-Math.PI/2),water,0,h,0)
  }
  const rise=new T.CylinderGeometry(.015,.047,1,5)
  const ring=new T.TorusGeometry(1,.021,4,26).rotateX(Math.PI/2)
  for(const [cx,cz,h] of [[1001.22,-1376.6,6.24],[1009.9,-1399.5,5.59]]){
    for(let j=-2;j<=2;j++){
      const x=cx+j*.648,z=cz-j*2.05
      const height=1.26-.26*Math.abs(j)
      k.form(rise,0xc4f0fe,[x,h+.5*height,z],[1,height,1],undefined,0xffffff,true)
      k.glow(x,h+.17,z,0x86dffb,1.15,.45)
      for(let i=0;i<5;i++){
        const a=i*tau/5+j
        k.form(rise,0x7bbdcf,[x+.16*Math.sin(a),h+.27*height,z+.16*Math.cos(a)],[.7,.61*height,.7],[.42*Math.cos(a),0,-.42*Math.sin(a)],0xffffff,true)
      }
      for(const r of [.37,.66])k.form(ring,0x93c7c6,[x,h+.023,z],[r,.61,r])
    }
  }
  k.end()
}

export function statueSquare(root:T.Group,atlas:Atlas,light:Light){
  court(root)
  fountains(root,atlas,light)
  // The low enclosure stands inside the L-shaped pool's return.
  const hut=joint(root,993.4,0,-1378.05)
  hut.rotation.y=-.275
  const k=new Kit(hut)
  k.block(0x70675a,0,6.69,0,4.56,3.07,5.91)
  k.block(0xb2a38c,0,8.24,0,5.1,.18,6.4)
  k.lit(0xfed6a2,0,8.104,0,4.87,.062,6.13)
  for(const s of [-1,1]){
    for(let i=-9;i<=9;i++)k.block(0x987356,s*2.32,7.09,i*.297,.16,1.91,.115)
    for(let i=-7;i<=7;i++)k.block(0x987356,i*.294,7.09,s*2.99,.107,1.91,.153)
  }
  k.end()
}
