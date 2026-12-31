import * as T from 'three'
import {Kit,joint,make} from '../model.ts'
import {waterLevel} from './city.ts'
import {lampGlows} from './lamps.ts'
import {shadeShader} from './shade'
import {publicDeck,publicFascia} from './publicPierDeck.ts'
import {canopy,concrete,steel,trim} from './publicPierRoof.ts'
import {cleatInset,mooringGap,posts,postOffset,seats,seatOffset,sides,stepInside,stepRun,stepStarts,
  publicPierSites,type PublicPier} from './publicPierSite.ts'
import type {Atlas} from './atlas.ts'
import type {Light} from './weather.ts'

// A grey granite grid with a pair of dark inlaid bands, as seen beneath
// the translucent roof in the Film Promotion location library (site 1649).
// UVs are in metres along and across the pier, including on its apron.
function pavement(light:Light){
  return new T.ShaderMaterial({uniforms:{...light},vertexShader:`
    varying vec2 st;
    varying vec3 P;
    void main(){
      st=uv;
      P=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:shadeShader+`
    varying vec2 st;
    varying vec3 P;
    uniform float sun,flash;
    uniform sampler2D noiseTex;
    float line(float x,float w){
      float aa=clamp(.5*fwidth(x),.0005,.24);
      return 1.-smoothstep(w-aa,w+aa,abs(x));
    }
    void main(){
      vec2 q=st/vec2(.63,.6);
      float noise=texture2D(noiseTex,st*.39).r;
      float grain=texture2D(noiseTex,(floor(q)+.5)/256.).r;
      vec2 t=abs(fract(q+.5)-.5);
      float seam=max(line(t.x,.008),line(t.y,.009))*(1.-smoothstep(.024,.45,length(fwidth(q))));
      float band=max(line(mod(st.y+1.5,3.)-1.5,.061),line(abs(st.x)-2.52,.071));
      band=max(band,max(line(abs(st.x)-.16,.062),line(abs(st.x)-5.04,.14)));
      vec3 tone=mix(vec3(.658,.642,.568),vec3(.253,.272,.294),band);
      tone*=(.87+.15*grain+.11*noise)*(1.-.37*seam);
      float lamps=exp(-.15*pow(abs(abs(st.x)-4.),2.)-.19*pow(abs(mod(st.y+1.5,6.)-3.),2.));
      vec3 night=vec3(.46,.51,.63)+lamps*vec3(.54,.43,.29);
      vec3 day=vec3(1.,1.01,1.04)*(1.-.36*coverAt(P+vec3(0.,.08,0.)));
      gl_FragColor=vec4(tone*mix(night,day,sun)+flash*.07,1.);
    }`})
}

// The quay-facing roundel and paired landing numbers use one small
// lettering sheet. Draw each side separately so no number reads backwards.
function numerals(){
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const g=c.getContext('2d')!
  g.textAlign='center';g.textBaseline='middle'
  g.font='bold 100px Arial'
  for(const [i,n] of [1,2,3,4,5,6,9,10].entries()){
    const x=64+128*(i%4),y=i<4?64:192
    g.fillStyle=i>=6?'#e3e2d9':'#1c292d'
    g.fillRect(x-64,y-64,128,128)
    g.fillStyle=i>=6?'#18252a':'#f1ecdf'
    g.fillText(String(n),x,y+4,111)
  }
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return new T.MeshBasicMaterial({map:t})
}
function signs(root:T.Group,p:PublicPier,material:T.Material){
  const points:number[]=[],uv:number[]=[],faces:number[]=[]
  function panel(x:number,y:number,z:number,n:number,s:number,round=false){
    const cell=n>6?n-3:n-1
    for(const side of sides){
      const a=points.length/3,N=round?32:4
      for(let i=0;i<N;i++){
        const angle=(i+.5)*2*Math.PI/N
        const u=Math.cos(angle)*(round?.5:Math.SQRT1_2),v=Math.sin(angle)*(round?.5:Math.SQRT1_2)
        points.push(x+side*u*s,y+v*s,z+side*(round?.049:.383))
        uv.push((cell%4+.5+.97*u)*.25,(Math.floor(cell/4)===0?.75:.25)+.485*v)
        if(i>1)faces.push(a,a+i-1,a+i)
      }
    }
  }
  panel(0,10.34,.24,p.id,1.14,true)
  for(const side of sides)for(let i=0;i<3;i++)panel(side*postOffset,7.53,posts[1+i*4],i+(side>0?1:4),.608)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(faces)
  make(root,g,material)
}

function structure(k:Kit,details:Kit,p:PublicPier,atlas:Atlas){
  const ground=(u:number,v:number)=>atlas.ground(...p.at(u,v))
  const rise=waterLevel-.52
  for(const side of sides){
    for(const v of posts){
      const x=side*postOffset,h=ground(x,v)
      k.block(concrete,x,(h+8.8)/2,v,.676,8.8-h+.216,.75)
      k.block(0x8f8981,x,h+.115,v,.69,.26,.756)
      for(const s of sides)
        k.block(concrete,x,8.92,v+s*.51,.666,.33,1.23,[s*-.676,0,0])
      k.block(concrete,x,9.16,v,.682,.352,2.31)
      k.line(0x55575b,[x,rise,v],[x,h-.27,v],.41)
      details.block(trim,x-side*.36,7.89,v,.086,.368,.192)
      details.block(steel,x-side*.68,8.02,v,.71,.075,.132)
      details.line(0x32615c,[x-side*.96,8.1,v],[x-side*.96,7.94,v],.238)
      details.bulb(x-side*.96,7.93,v,.133,0xffedcb,2.18,.84)
    }
    for(const v of seats){
      const x=side*seatOffset,h=ground(x,v)
      for(const end of [-.886,.886]){
        details.block(trim,x,h+.194,v+end,.561,.463,.106)
        details.block(steel,x+side*.287,h+.632,v+end,.072,.556,.083)
      }
      for(let j=0;j<6;j++)details.block(j%2?0xab7445:0x875334,x-.271+.106*j,h+.45,v,.095,.067,2.45)
      for(let j=0;j<3;j++)details.block(0xad794e,x+side*.255,h+.568+j*.125,v,.058,.107,2.45)
    }
    for(const start of stepStarts){
      // Twin flights down to a common landing just above water. The top
      // rail follows each recess. These are scenery, not ferry triggers.
      const n=17,run=.312,level=waterLevel+.447
      for(const end of sides){
        const v0=start+(end>0?stepRun:0),h=ground(side*stepInside,v0)
        for(let j=0;j<n;j++){
          const v=v0-end*(j+.5)*run,outer=Math.abs(p.edge(side,v))
          const y=h+(level-h)*(j+1)/n
          const u=side*(outer+stepInside)*.5
          k.block(j%2?0x938e87:0x96938e,u,(y+rise)/2,v,outer-stepInside,y-rise,run+.002)
          details.block(0xd8b657,u,y+.004,v-end*.124,outer-stepInside,.012,.045)
        }
        const f=v0+end*mooringGap,cleat=p.edge(side,f)-side*cleatInset
        details.line(0x2d373e,[cleat,h-.091,f],[cleat,h+.29,f],.168)
        details.block(0x354147,cleat,h+.293,f,.42,.106,.35)
        // Timber-faced rubber fenders on the short wall beside each flight.
        for(let j=0;j<3;j++){
          const v=f+end*j*1.29,u=p.edge(side,v)
          k.block(0x252f38,u+side*.13,(h+rise)/2-.16,v,.325,h-rise-.24,.476)
          details.block(0x51636d,u+side*.29,(h+rise)/2-.18,v,.052,h-rise-.29,.131)
        }
      }
      const mid=start+stepRun*.5,edge=Math.abs(p.edge(side,mid))
      k.block(0x838487,side*(edge+stepInside)*.5,(level+rise)/2,mid,
        edge-stepInside,level-rise,stepRun-2*n*run+.003)
    }
    for(const v of [2.2,23.5,44.5,65.5,70.5]){
      const x=side*(v>68?7.26:8.03)
      k.line(0x545961,[x,rise,v],[x,4.22,v],.356)
    }
  }
  for(const x of [-4.5,0,4.5])k.line(0x525961,[x,rise,74.2],[x,4.17,74.2],.37)
}

export function publicPiers(scene:T.Scene,atlas:Atlas,light:Light){
  const tile=pavement(light),sign=numerals()
  const fascia=new T.MeshStandardMaterial({color:0xa3998a,side:T.DoubleSide})
  const groups=publicPierSites(atlas.shore).map(p=>{
    const main=joint(scene,p.x,0,p.z),near=joint(main)
    main.rotation.y=p.yaw
    main.name='Central public pier '+p.id
    const floor=make(scene,publicDeck(p,atlas),tile)
    floor.name=main.name+' deck'
    const beam=make(scene,publicFascia(p,atlas),fascia)
    floor.layers.enable(1);beam.layers.enable(1)
    const k=new Kit(main),details=new Kit(near)
    structure(k,details,p,atlas)
    canopy(k,details)
    signs(near,p,sign)
    k.end();details.end()
    main.traverse(o=>{
      if(o instanceof T.Mesh&&!o.material.transparent){o.layers.enable(1);o.layers.enable(2)}
    })
    const lamps=lampGlows(light,near)
    const [x,z]=p.at(0,39)
    return {near,lamps,x,z}
  })
  return (eye:T.Vector3)=>{
    for(const {near,lamps,x,z} of groups){
      near.visible=(eye.x-x)**2+(eye.z-z)**2+(eye.y-6)**2<178**2
      for(const glow of lamps)glow.visible=light.sun.value<1
    }
  }
}
