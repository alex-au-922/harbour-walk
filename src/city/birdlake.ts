import * as T from 'three'
import {Kit,make,tau,type V} from '../model'
import {random} from '../world'
import type {Atlas,Pond} from './atlas'
import type {Light} from './weather'
import type {Plants} from './flora'
import {basin} from './gardens'
import {displaySpace} from './colours'
import {cast} from './shade'
import {bay} from './coverage'

export const pondLamps=[[-11.2,722.6],[6.68,726.85],[20.54,721.46],[-41.83,727.72],[-6.2,698.73],
    [-28.22,689.04],[15.3,696.6],[-87.38,715.93],[-102.81,721.76],[-102,761.2],[-108,790.32],[-120,749.66]]
const vec=(v:V)=>new T.Vector3(...v)
const sphere=new T.SphereGeometry(1,18,12)
// Tiny petals only cover a handful of pixels, even from the pond rail.
const blossom=sphere
const rippleStone = (seed:number)=>{
  const g=new T.IcosahedronGeometry(1,1),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const r=1+.115*Math.sin(seed+1.52*x+4*z)*Math.cos(1.67*y-1.86*z)
    p.setXYZ(i,x*r,Math.min(.73,y)*r,z*r)
  }
  g.computeVertexNormals()
  return g
}

// Bent leaf cards follow a simple arch and have a small central vein.
function frond(leaf:boolean,curve:number){
  const pos:number[]=[],uv:number[]=[],face:number[]=[],tints:number[]=[]
  const steps=leaf?7:6
  for(let i=0;i<=steps;i++){
    const l=i/steps
    const w=leaf?.028+.054*Math.sin(Math.PI*l):.212
    const b=leaf?1-Math.pow(l,3):1
    for(let k=-1;k<2;k++){
      pos.push(w*b*k+.07*Math.sin(l*3.14)*curve,
        l*(1.52-l*curve)-Math.abs(k)*.042*b,l*l*(leaf?.82:.466))
      uv.push(leaf?(k+1)/2:.024+.433*(k+1)*.5,leaf?l:1-(.10+.848*(1-l)))
      const f=(.44+.56*l)*(1+(.043*k))
      tints.push(f,f,f)
      if(i&&k<1){
        const j=i*3+k+1
        face.push(j-3,j-2,j,j,j-2,j+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(face)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  g.computeVertexNormals()
  return g
}

function gardenArt(plants:Plants){
  const shoots=plants.shoots.clone()
  shoots.needsUpdate=true
  const thicket=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.764,
    map:shoots,alphaTest:.48})
  const wax=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.49})
  return {hedge:frond(false,.67),thicket,leaves:[frond(true,.68),frond(true,1.185),frond(true,1.94)],wax,
    boulders:[rippleStone(4),rippleStone(6.5),rippleStone(-1)]}
}
type Garden=ReturnType<typeof gardenArt>
function copse(kit:Kit,art:Garden,rng:()=>number,x:number,y:number,z:number,h:number,flowering=false){
  const n=flowering?24:15
  const hue=Math.floor(4*rng())
  const rgb=[0xd4e798,0x97cb98,0xaac05a,0x98b561]
  for(let i=0;i<n;i++){
    const a=i*2.399,h0=h*(.58+rng()*.52)
    const r=rng()*h*.42
    const u=x+r*Math.sin(a),v=z+r*Math.cos(a)
    kit.form(art.hedge,art.thicket,[u,y-.1,v],[h0*1.68,h0*1.2,h0*1.24],
        [rng()*.24-.118,a,.17-.34*rng()],rgb[(hue+(i%3===0?1:0))%4])
    if(flowering&&rng()<.43){
      const p=u+.59*h0*Math.sin(a),q=v+.59*h0*Math.cos(a)
      for(let j=0;j<7;j++){
        const th=tau*rng(),s=.035+rng()*.048
        kit.form(blossom,[0xf6a2b6,0xd74b8d,0xffc9c2,0xf07796][j%4],
          [p+.101*Math.cos(th),y+.88*h0+rng()*.14,q+.086*Math.sin(th)],
          [s*.875,s*.62,s],[th,a,0])
      }
    }
  }
}
function dracaena(kit:Kit,art:Garden,rng:()=>number,x:number,y:number,z:number,height:number){
  const bark=0x615039
  const count=height>1.5?3:1
  const bases:V[]=[]
  for(let i=0;i<count;i++){
    const a=tau*(i/count)+.7*rng()
    const r=height*(.08+.249*rng())
    const h=height*(.513+.487*rng())
    const base:V=[x+Math.cos(a)*r*.47,y+h*.356,z+Math.sin(a)*r*.47]
    const tip:V=[x+Math.cos(a)*r,y+h,z+Math.sin(a)*r]
    kit.line(bark,[x,y-.122,z],base,height*.021)
    kit.line(bark,base,tip,height*.015)
    bases.push(tip)
  }
  for(const [u,h,v] of bases){
    const size=.59+.133*height
    for(let j=0;j<64;j++){
      const l=j/64,t=2.4*j
      const k=size*(.568+rng()*.58)
      kit.form(art.leaves[Math.min(2,Math.floor(l*3))],art.wax,[u,h-.124*l,v],[k*.509,k,k],
        new T.Quaternion().setFromEuler(new T.Euler(.22*(1.51-l*2.1),t,rng()*.1,'YXZ')),
        [0xb3c361,0x6f9837,0x578739,0x38622d,0x335726][Math.floor(l*5)])
    }
  }
}
function ring(k:Kit,pond:Pond,atlas:Atlas,art:Garden,rng:()=>number){
  const {name,line,level:h}=pond
  const lagoon=name==='birds',wild=lagoon||name==='marsh'
  const rock=[0x6d6252,0x4d5443,0x807568,0x898077,0x716557,0x444e42]
  const deck=0x56584e
  for(let i=2;i<line.length;i+=2){
    const a=line[i-2],b=line[i-1],dx=line[i]-a,dz=line[i+1]-b
    const d=Math.hypot(dx,dz)
    if(d<.01)continue
    const nx=-dz/d,nz=dx/d
    const bearing=Math.atan2(dx,dz)
    k.block(wild?0x3a4234:0x766e64,a+.5*dx,h-.047,b+.5*dz,.235,.373,d+.165,[0,bearing,0])
    const n=Math.ceil(d/(wild?.522:.821))
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=a+dx*t,z=b+dz*t
      const space=(offset:number):V=>[x+nx*offset,h,z+nz*offset]
      if(wild||name==='chinese'){
        const s=.26+rng()*.52
        const [u,,v]=space(.017+.23*rng())
        k.form(art.boulders[j%3],rock[Math.floor(rng()*rock.length)],
          [u,h-.113+rng()*.146,v],[s*.689,s*.534,s],[rng()*.51-.25,bearing+rng()*.4,rng()*.5-.25])
      }else k.block(j%3?0xa29a87:0x8f897d,x,h+.136,z,.331,.124,d/n-.017,[0,bearing,0])
    }
    const m=Math.ceil(d/1.65)
    const rail=lagoon&&b>=716.2||name==='chinese'||name==='garden'&&b>708
    for(let j=0;j<m;j++){
      const t=(j+.5)/m,xx=a+dx*t,zz=b+dz*t
      const view=lagoon&&zz>716.2
      const offset=view?.64+.923*rng():.44+rng()*1.932
      const x=xx+nx*offset,z=zz+nz*offset
      const y=atlas.ground(x,z)
      if(rail){
        const out=.276
        const p=(l:number,high:number):V=>[a+nx*out+dx*l/m,h+high,b+nz*out+dz*l/m]
        k.line(deck,p(j,-.153),p(j,1.136),.041)
        k.line(deck,p(j,.064),p(j,.198),.063)
        k.line(0x333b38,p(j,1.116),p(j+1,1.116),.039)
        if(j===m-1)k.line(deck,p(m,-.153),p(m,1.136),.038)
        k.line(deck,p(j,.206),p(j+1,.206),.024)
        for(let q=0;q<11;q++)k.line(0x41483e,p(j+q/11,.206),p(j+q/11,1.11),.0085)
      }
      if(atlas.submerged(x,z)||atlas.walls.test(x,z,.7)||atlas.paths.nearest(x,z,undefined,undefined,1.08))continue
      if((!view||rng()<.38)&&name!=='round'&&name!=='pool'){
        if(rng()<.28)dracaena(k,art,rng,x,y,z,.87+2.54*rng())
        else copse(k,art,rng,x,y,z,(view?.36:1)*(.97+1.24*rng()),rng()<.082)
      }
    }
  }
}


const flamingoNeck=[
  [[.16,.046,0],[.264,.141,.016],[.208,.273,.019],[.136,.409,.034],[.166,.529,.035],[.271,.565,0]],
  [[.16,.046,0],[.282,.105,.011],[.323,.234,.022],[.233,.346,.011],[.072,.324,.01],[-.047,.204,.026]],
  [[.16,.035,0],[.284,.024,.016],[.375,-.104,.017],[.374,-.259,.021],[.358,-.421,.018],[.431,-.516,0]],
  [[.16,.049,0],[.254,.129,.02],[.217,.255,.059],[.11,.333,.108],[.114,.497,.14],[.213,.597,.201]],
] as V[][]
function birds(parent:T.Object3D,lake:Pond){
  const rng=random(57412),h=lake.level
  const flock=new Kit(parent)
  const tops=new T.Group(),throats=new Kit(tops)
  const pivots:{base:T.Vector3;a:number;index:number;phase:number}[]=[]
  parent.add(tops)
  const necks=flamingoNeck.map(row=>{
    const curve=new T.CatmullRomCurve3(row.map(vec))
    return new T.TubeGeometry(curve,22,.022,9,false)
  })
  const rings:number[]=[]
  const placed:{x:number;z:number}[]=[]
  // Small companies resting on a shallow shelf. S-curves run from the keel
  // to the skull, with the ankle folding backwards under the body.
  for(let j=0;j<46;j++){
    const spot=[[-8,704.68],[-31.17,698.12],[12.58,701.79],[-42,710.81]][j<22?0:j<30?1:j<40?2:3]
    const x=spot[0]+(rng()-.5)*9.35,z=spot[1]+(rng()-.5)*4.78
    if(!lake.contains(x,z)||placed.some(p=>(p.x-x)**2+(p.z-z)**2<.604))continue
    placed.push({x,z})
    const i=Math.floor(rng()*4),a=rng()*tau,c=Math.cos(a),s=Math.sin(a)
    const scale=.911+.283*rng()
    const height=.621+.082*rng(),tone=[0xf9c7be,0xffd9cc,0xffb9b6,0xf4d8c9][j%4]
    const xyz=(u:number,v:number,w:number):V=>[x+scale*(c*u+s*w),h+scale*(height+v),z+scale*(c*w-s*u)]
    let shapes=flock
    const ellipse=(u:number,v:number,w:number,r:number,t:number,b:number,o:number,m:number)=>
      shapes.form(shapes===flock&&r<.1?blossom:sphere,m,xyz(u,v,w),[r*scale,t*scale,b*scale],new T.Quaternion().setFromEuler(new T.Euler(0,a,o,'YXZ')))
    ellipse(-.178,.019,0,.204,.068,.088,-.142,0x4f403b)
    ellipse(-.125,.036,0,.244,.098,.124,-.11,tone)
    ellipse(0,0,0,.243,.152,.128,.103,tone)
    for(const side of [-1,1]){
      ellipse(-.051,.014,.05*side,.204,.112,.091,.072,0xfe8b83)
      ellipse(-.088,.04,.042*side,.209,.092,.1,.035,tone)
      for(let j=0;j<6;j++)ellipse(-.148+j*.027,.012-j*.013,.118*side,.088,.016,.022,.38,j%2?0xf7b0a8:0xffc1b0)
      const u=-.013+side*.043,w=side*.052
      const hip=xyz(u,-.076,w),knee=xyz(u-.054,-.331,w)
      const ankle=xyz(side===1&&i===1?u+.208:u+.013,side===1&&i===1?-.191:-height-.119,w)
      flock.line(0xbd776d,hip,knee,.012)
      flock.line(0xc5635e,knee,ankle,.0093)
      flock.form(blossom,0xaa6558,knee,[.015,.021,.014])
    }
    shapes=throats
    pivots.push({base:vec(xyz(.16,.046,0)),a,index:i,phase:(x*21.777+z*3.212)%13})
    throats.form(necks[i],tone,xyz(0,0,0),[scale,scale,scale],[0,a,0])
    const [u,v,w]=flamingoNeck[i].at(-1)!
    const dir=i===1?-1:1
    ellipse(u,v,w,.078,.066,.059,.02,tone)
    for(const side of [-1,1]){
      ellipse(u+dir*.027,v+.005,w+.05*side,.0081,.009,.006,0,0xffb340)
      ellipse(u+dir*.031,v+.007,w+.054*side,.005,.005,.004,0,0x222222)
    }
    ellipse(u+dir*.093,v-.013,w,.067,.03,.035,-.37*dir,0xe8927e)
    ellipse(u+dir*.135,v-.067,w,.056,.021,.027,-1.09*dir,0x201d22)
    rings.push(x,z,rng()*13)
  }
  flock.end(36);throats.end()
  const rig=tops.children.map(body=>{
    const mesh=body as T.InstancedMesh
    const rest=Array.from({length:mesh.count},(_,i)=>{
      const matrix=new T.Matrix4();mesh.getMatrixAt(i,matrix);return matrix
    })
    // Seven pieces share each skull pivot. Each neck shape has its own batch.
    const pose=necks.indexOf(mesh.geometry as T.TubeGeometry)
    const bones=pose<0?rest.map((_,i)=>Math.floor(i/7)):pivots.flatMap((p,i)=>p.index===pose?[i]:[])
    return {mesh,rest,bones}
  })
  const updates=pivots.map(()=>new T.Matrix4())
  const turn=new T.Quaternion(),nod=new T.Quaternion(),up=new T.Vector3(0,1,0),axis=new T.Vector3()
  const mat=new T.Matrix4(),center=new T.Vector3()
  function move(now:number){
    for(let i=0;i<pivots.length;i++){
      const {index,a,phase,base}=pivots[i]
      const t=phase+now*(.87+.33*Math.cos(phase))
      const lift=index===2?-.079+.135*Math.cos(t):.041*Math.cos(t*1.47)
      nod.setFromAxisAngle(axis.set(Math.sin(a),0,Math.cos(a)),lift)
      turn.setFromAxisAngle(up,.317*Math.sin(t*.715)+.159*Math.cos(t*.99)).multiply(nod)
      updates[i].makeRotationFromQuaternion(turn)
      updates[i].setPosition(center.copy(base).multiplyScalar(-1).applyQuaternion(turn).add(base))
    }
    for(const {mesh,rest,bones} of rig){
      for(let i=0;i<bones.length;i++)mesh.setMatrixAt(i,mat.multiplyMatrices(updates[bones[i]],rest[i]))
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  return {rings,move}
}

function raindrops(parent:T.Object3D,rings:number[],h:number,light:Light){
  const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const m=new T.ShaderMaterial({
    vertexShader:`uniform float time;varying vec2 p;varying float f;
    void main(){
      p=uv-.5;vec4 center=instanceMatrix[3];
      f=fract(.251*time+instanceMatrix[1][1]);
      gl_Position=projectionMatrix*viewMatrix*(center+vec4(position*(.32+2.39*f),0.));
    }`,
    fragmentShader:`varying vec2 p;varying float f;
    void main(){
      float d=length(p);
      float a=(smoothstep(.179,.296,d)-smoothstep(.382,.462,d))*(.56+.44*cos(92.*d));
      gl_FragColor=vec4(.741,.797,.714,a*.433*smoothstep(0.,.21,f)*(1.-f));
    }`,uniforms:light,transparent:true,depthWrite:false,
  })
  const obj=new T.InstancedMesh(g,m,rings.length/3)
  for(let i=0;i<rings.length;i+=3){
    obj.setMatrixAt(i/3,new T.Matrix4().makeScale(1,rings[i+2],1).setPosition(rings[i],h+.028,rings[i+1]))
  }
  parent.add(obj)
}

function lotus(k:Kit,lake:Pond,rng:()=>number){
  const leaf=new T.CircleGeometry(1,24,.115,6.053).rotateX(-Math.PI/2)
  for(let i=0;i<51;i++){
    const u=lake.x+rng()*2*lake.r-lake.r,v=lake.z+rng()*lake.r-lake.r/2
    for(let j=0;j<14;j++){
      const x=u+rng()*4.1-2,z=v+rng()*3-1.5
      if(!lake.contains(x,z))continue
      const angle=rng()*tau,y=lake.level+.021+rng()*.035
      const r=.09+rng()*.197
      k.form(leaf,[0x306137,0x4e843e,0x879041][j%3],[x,y,z],[r,1,r*.937],[.084*rng(),angle,.1*rng()])
      if(j===1)for(let l=0;l<10;l++){
        const a=angle+tau*l/10
        k.form(blossom,l%2?0xf1dfda:0xfeb4bf,[x+.043*Math.sin(a),y+.064,z+.043*Math.cos(a)],
          [.027,.072,.025],new T.Quaternion().setFromEuler(new T.Euler(.557+.272*rng(),a,0,'YXZ')))
      }
    }
  }
}

// Allocate only on approach. A visitor on the pier incurs no cost for the
// high-density planting or shore details in the gardens across town.
export function birdLake(scene:T.Scene,atlas:Atlas,light:Light,plants:Plants,material:T.Material){
  const plots=atlas.ponds.map(p=>{
    const pts:T.Vector3[]=[]
    for(let i=0;i<p.line.length-2;i+=2)pts.push(new T.Vector3(p.line[i],0,p.line[i+1]))
    const surface=make(scene,basin(pts),material,0,p.level,0)
    return {p,surface,bed:null as null|T.Group}
  })
  let animate:((t:number)=>void)|undefined
  let library:Garden|undefined
  return (position:T.Vector3)=>{
    let nearest=135,height=0
    for(const plot of plots){
      const {p}=plot
      const d2=(p.x-position.x)**2+(p.z-position.z)**2+(position.y-p.level)**2
      plot.surface.visible=d2<675**2
      // Kowloon Park is only a backdrop in the waterfront edition. Its
      // ponds still show in aerial views, without activating a mirror pass.
      if(bay)continue
      const d=Math.sqrt(d2)
      if(d<nearest){nearest=d;height=p.level}
      if(!plot.bed&&d<172){
        const area=new T.Group()
        const k=new Kit(area),rng=random(193+Math.round(p.level*175))
        library??=gardenArt(plants)
        ring(k,p,atlas,library,rng)
        if(p.name==='birds'){
          const post=new T.CylinderGeometry(1,1,1,16)
          const crown=new T.CylinderGeometry(.34,1,1,24)
          for(const [x,z] of pondLamps){
            const y=atlas.ground(x,z)
            k.line(0x29322c,[x,y-.12,z],[x,y+3.25,z],.052)
            k.form(crown,0x34413c,[x,y+.32,z],[.126,.912,.126])
            k.form(post,0x404b40,[x,y+3.26,z],[.227,.082,.227])
            k.form(post,0xffda91,[x,y+3.401,z],[.139,.222,.139],undefined,0xffffff,true)
            k.form(crown,0x263d3a,[x,y+3.57,z],[.315,.17,.315])
            k.glow(x,y+3.395,z,0xffc788,1.52,.408)
            for(let q=0;q<6;q++){
              const a=q*tau/6
              k.line(0x293630,[x+.18*Math.cos(a),y+3.28,z+.18*Math.sin(a)],[x+.18*Math.cos(a),y+3.52,z+.18*Math.sin(a)],.011)
            }
          }
        }
        if(p.name==='garden'||p.name==='chinese')lotus(k,p,rng)
        k.end(36)
        if(p.name==='birds'){
          const flock=birds(area,p)
          animate=flock.move
          raindrops(area,flock.rings,p.level,light)
        }
        area.traverse(o=>{if(o instanceof T.Mesh&&o.material?.transparent!==true)o.layers.enable(3)})
        cast(area);displaySpace(area)
        scene.add(area);plot.bed=area
      }
      if(plot.bed)plot.bed.visible=d<188
    }
    if(animate&&nearest<98)animate(light.time.value)
    return height
  }
}
