import {drawRange} from './viewRange.ts'
import * as T from 'three'
import {Kit} from '../model'
import {random} from '../world'
import {gridCanvas} from './surface'
import type {Light} from './weather'
import type {Atlas} from './atlas'
import {cast} from './shade'

// Outdoor detailing registered to the street elevations of B3585617595,
// B3582617623, B3582517528, B3581017541, B3573817856 and B3572917973.
// Room occupancy, air conditioners, shutters and window divisions are estimates.
function tileWall(){
  const c=gridCanvas(512,512),rng=random(976)
  c.fillStyle='#a8a29c';c.fillRect(0,0,512,512)
  for(let j=0;j<32;j++)for(let i=0;i<16;i++){
    const b=220+Math.floor(rng()*34)
    c.fillStyle=`rgb(${b},${b-3},${b-6})`
    c.fillRect(i*32+.6,j*16+.7,31.2,15.24)
  }
  for(let i=0;i<1200;i++){
    c.fillStyle=`rgba(71,63,57,${rng()*.037})`
    c.fillRect(rng()*512,rng()*512,rng()*7,rng()*91)
  }
  const tile=new T.CanvasTexture(c.canvas)
  tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.colorSpace=T.SRGBColorSpace
  tile.anisotropy=8
  return new T.MeshStandardMaterial({map:tile,bumpMap:tile,bumpScale:.027,roughness:.88})
}
function glazing(light:Light){
  return new T.ShaderMaterial({uniforms:{...light},
    vertexShader:`varying vec2 st;
      varying vec3 world;
      varying vec3 info;
      void main(){
        st=uv;info=instanceColor;
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying vec2 st;
      varying vec3 world;
      varying vec3 info;
      uniform float sun;
      float line(float x,float w){
        float aa=max(.001,fwidth(x));
        return (1.-smoothstep(w-aa*.5,w+aa*.5,abs(fract(x)-.5)))*min(1.,w*2./aa);
      }
      void main(){
        vec3 v=normalize(cameraPosition-world);
        float facing=max(.002,abs(v.x-.065*v.z));
        vec2 q=st+vec2(v.z,-v.y)*(.149+info.y*.27)/(facing+.219);
        float reveal=smoothstep(.01,.145,min(st.x,min(1.-st.x,1.-st.y)));
        float curtain=1.-smoothstep(.018,.067,abs(q.x-.43)-.014-.52*info.y);
        float glow=smoothstep(.61,.69,info.x);
        float blind=.78+.18*cos(q.x*56.+.6*sin(41.*q.x));
        if(info.z<.441)blind=.719+.254*line(q.y*19.,.33);
        float lamp=max(0.,1.-length((q-vec2(.51,.683))*vec2(1.62,1.314)));
        vec3 tint=mix(vec3(1.,.692,.392),vec3(.728,.883,1.),step(.59,info.z));
        float lit=glow*(.39+.39*lamp+.283*line(q.y-.227,.026)*line(q.x,.365));
        vec3 interior=tint*lit*(blind*(1.-.73*curtain))*(1.-sun*.759);
        vec3 r=reflect(-v,normalize(vec3(1.,0.,-.065)));
        float high=smoothstep(-.16,.51,r.y);
        vec3 ray=mix(vec3(.039,.062,.083),vec3(.107,.173,.244),high);
        float block=floor((world.z+r.z*36.)*.158);
        float window=step(.43,fract(17.1*sin(block*5.+floor((world.y+r.y*35.)*.31))));
        ray+=window*line((world.z+r.z*36.)*.62,.324)*line((world.y+r.y*35.)*.31,.226)*vec3(.149,.133,.105);
        vec3 rgb=interior+ray*(.64+.37*info.y+.49*pow(1.-facing,2.)+sun*1.44);
        rgb*=.716+.284*reveal;
        gl_FragColor=vec4(rgb,1.);
      }`
  })
}

function facade(group:T.Group,glass:T.ShaderMaterial,tile:T.Material,seed:number){
  const k=new Kit(group),rng=random(seed)
  // Local X points along the pavement. The public side faces +Z.
  const pane=new T.PlaneGeometry(1,1)
  function opening(x:number,y:number,w:number,h:number,d:number,business=false){
    const frame=rng()<.334?0x625f59:rng()<.5?0xb9bbb7:0x524a40
    const p=w-.029
    const hue=new T.Color().setRGB(business?.5+.5*rng():rng(),rng(),rng())
    k.block(0x21262c,x,y,d,p,h,.068)
    k.form(pane,glass,[x,y,d+.039],[p-.076,h-.066,1],undefined,hue.getHex())
    const divisions=business?4:rng()<.42?2:3
    for(let i=0;i<=divisions;i++){
      const s=x+(i/divisions-.5)*(p-.042)
      k.block(frame,s,y,d+.075,i>0&&i<divisions?.039:.054,h,.07)
    }
    for(const a of [-1,1]){
      k.block(frame,x,y+a*(h*.5-.026),d+.087,p,.051,.092)
    }
    k.block(frame,x,y+h*(business?.22:.228+rng()*.07),d+.081,p,.041,.078)
    if(rng()<.2||business)k.block(0x4d4947,x,y-h*.245,d+.079,p,.026,.051)
  }
  const bezel=new T.CylinderGeometry(1,1,1,18).rotateX(Math.PI/2)
  function conditioner(x:number,y:number,d:number,scale:number){
    const color=rng()>.45?0xb2b1a3:0xd8d2bf
    k.block(0x444c55,x,y-.214*scale,d+.242,.836*scale,.052,.491)
    k.block(color,x,y,d+.198,.747*scale,.466*scale,.409)
    k.form(bezel,0x22282b,[x-.105*scale,y,d+.407],[.193*scale,.193*scale,.018])
    for(let i=-4;i<=4;i++){
      k.block(0x979994,x-.102*scale,y+i*.041*scale,d+.425,.387*scale,.016,.025)
    }
    k.block(0x31598e,x+.185*scale,y+.101*scale,d+.409,.138,.036,.013)
    k.line(0x495360,[x+.226*scale,y-.213*scale,d+.372],[x+.226*scale,y-.491*scale,d],.021)
  }
  function floorplate(span:number,bottom:number,top:number,tone:number){
    const height=top-bottom
    const wall=new T.PlaneGeometry(span,height)
    const uv=wall.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*span/2,uv.getY(i)*height/2)
    k.block(0x655e52,span*.5,(bottom+top)*.5,-.066,span,height,.119)
    k.form(wall,tile,[span*.5,(bottom+top)*.5,.003],undefined,undefined,tone)
  }
  function flats(span:number,start:number,end:number,levels:number,cols:number){
    const height=(end-start)/levels,bay=span/cols
    floorplate(span,start,end,0xd3c3a6)
    for(let j=0;j<levels;j++){
      const y=start+j*height
      k.block(0x8f8172,span*.5,y+.027,.072,span,.082,.18)
      k.block(0xb8a893,span*.5,y+.842,.094,span,.16,.236)
      for(let i=0;i<cols;i++){
        const x=(i+.5)*bay
        opening(x,y+height*.594,bay-.154,height*.604,.044)
        if(rng()<.63)conditioner(x+(rng()-.5)*(bay-.965),y+.495,.058,.873+rng()*.161)
        if(rng()<.124){
          const t=rng()
          const tint=t>.79?0x357064:t>.43?0x564744:0xb5b6ae
          k.block(tint,x,y+height*.905,.298,bay-.09,.065,.734,[.218,0,0])
          k.block(tint,x,y+height*.872,.641,bay-.09,.119,.027)
        }
      }
    }
    for(let i=1;i<cols;i+=3){
      const x=bay*i
      const tone=rng()>.5?0x90958d:0x6a6b66
      for(const [dx,d,r] of [[-.081,.221,.059],[.05,.175,.046]]){
        k.line(tone,[x+dx,start+.36,d],[x+dx,end,d],r)
        for(let j=0;j<levels;j+=2){
          const y=start+height*j+.405
          k.line(0x515354,[x+dx,y,d],[x+dx,y+.146,d],r+.018)
        }
      }
    }
  }
  function podium(span:number,bottom:number,top:number,bays:number){
    const height=top-bottom,p=span/bays
    floorplate(span,bottom,top,0xaca28f)
    for(const yy of [bottom+.088,bottom+.37,top-.279,top-.09]){
      k.block(0x37393c,span*.5,yy,.099,span,.117,.135)
      k.block(0xb7ae9c,span*.5,yy+.069,.122,span,.038,.177)
    }
    for(let i=0;i<bays;i++){
      const x=(i+.5)*p
      opening(x,bottom+height*.548,p-.31,height*.631,.082,true)
      k.block(0x767778,x,bottom+.594,.234,p-.111,.32,.48)
      k.block(0x46494c,x,bottom+.767,.234,p-.113,.036,.466)
      for(let j=0;j<4;j++)k.block(0x55504b,x,bottom+.461+.073*j,.483,p-.251,.025,.025)
      if(rng()>.53)conditioner(x-p*.33,bottom+.95,.21,1.012)
      k.block(0x605c58,x+p*.5-.12,bottom+height*.504,.229,.117,height-.76,.41)
      k.block(0xaaa395,x+p*.5-.12,bottom+height*.504,.437,.067,height-.76,.024)
      if(i%2)k.lit(0xffde97,x,bottom+height-.415,.12,p*.778,.029,.115)
    }
    k.block(0x393636,span*.5,bottom-.091,.072,span,.177,.91)
    k.lit(0xffdea2,span*.5,bottom-.176,.451,span-.017,.035,.083)
  }
  return {flats,podium,end:()=>k.end(42)}
}


function stationGrille(group:T.Group){
  // Sloping louvres on the isolated ventilation stack by the junction.
  const k=new Kit(group)
  const frame=0xa9a99e,skin=0x727973
  for(const [x,z,w,a] of [[0,-1.56,6.237,Math.PI],[3.109,0,3.17,Math.PI/2],
      [-3.109,0,3.17,-Math.PI/2],[0,1.56,6.237,0]]){
    const u=Math.cos(a),v=Math.sin(a)
    function part(m:number,across:number,h:number,gap:number,len:number,height:number,depth:number){
      k.block(m,x+u*across+v*gap,h,z-v*across+u*gap,len,height,depth,[0,a,0])
    }
    part(frame,0,2.96,.0,w,6.5,.257)
    part(0x414644,0,.192,.132,w,.563,.113)
    for(let i=0;i<3;i++)part(skin,0,.57+.431*i,.152,w,.028,.023)
    part(0x17242b,0,3.94,.171,w-.297,3.706,.119)
    for(let i=0;i<38;i++){
      const y=2.147+i*.097
      part(0x526062,0,y,.258,w-.303,.059,.079)
      part(0xa5aaa0,0,y+.027,.28,w-.297,.02,.088)
    }
    const bays=w>4?5:3
    for(let j=0;j<=bays;j++)part(0xb5b5ab,(j/bays-.5)*(w-.219),3.94,.265,.104,3.957,.159)
    for(const h of [1.955,5.891,6.12])part(frame,0,h,.162,w+.134,.117,.249)
  }
  k.block(0x525653,0,6.191,0,6.61,.149,3.627)
  k.end(42)
}

export function facadeDetails(scene:T.Scene,atlas:Atlas,light:Light){
  const glass=glazing(light),tile=tileWall()
  const chunks:{root:T.Group;reach:number}[]=[]
  function chunk(x:number,y:number,z:number,yaw:number,reach:number){
    const root=new T.Group()
    root.position.set(x,y,z);root.rotation.y=yaw;scene.add(root)
    chunks.push({root,reach:reach*drawRange.facades})
    return root
  }
  function fit(x:number,z:number,span:number,bottom:number,top:number,n:number,cols:number){
    const root=chunk(x,0,z,Math.PI/2+.066,198)
    const surface=facade(root,glass,tile,Math.floor(-x*100))
    if(n)surface.flats(span,bottom,top,n,cols)
    else surface.podium(span,bottom,top,cols)
    surface.end()
  }
  fit(-274.42,449.53,54.42,15.29,56.57,14,21)
  fit(-282.96,369.69,19.11,16.25,60.87,15,8)
  fit(-277.43,449.62,40.49,9.644,14.912,0,9)
  fit(-279.521,409.14,20.12,9.156,15.161,0,5)
  fit(-282.626,372.51,28.14,8.613,14.78,0,7)
  const vent=chunk(-287.085,4.562,385.201,.101,108)
  stationGrille(vent)
  // Paired utility housings along the MTR entrances, sitting above the two
  // stepped service passages. Recessed joints, grilles and a metal parapet.
  for(const [x,z,y,len] of [[-256.57,399.297,9.644,6.571],[-257.985,375.28,9.101,6.093]]){
    const g=chunk(x,y,z,-Math.PI/2+.062,140)
    const k=new Kit(g)
    const ht=y-atlas.ground(x,z)+.134
    k.block(0x686e72,0,-ht*.5,0,len,ht,3.37)
    for(const side of [-1,1]){
      for(const face of [true,false]){
        const sx=face?0:side,sz=face?side:0,angle=Math.atan2(sx,sz)
        const span=face?len:3.38,depth=face?1.69:len*.5
        const draw=(col:number,dx:number,h:number,r:number,w:number,v:number,t:number)=>
          k.block(col,sx*(depth+r)+sz*dx,h,sz*(depth+r)-sx*dx,w,v,t,[0,angle,0])
        draw(0x4c545c,0,-ht+.258,.04,span,.54,.163)
        for(let j=0;j<4;j++){
          draw(0x989b9a,0,-ht+.812+j*.529,.038,span,.516,.114)
        }
        draw(0x20282e,0,-1.05,.094,span-.102,2.118,.086)
        for(let j=0;j<19;j++)draw(0x56616b,0,-1.976+j*.103,.167,span-.152,.044,.082)
        for(let j=0;j<5;j++)draw(0xb9b9b5,(j-2)*(span-.137)*.25,-1.123,.184,.093,2.203,.134)
        draw(0xb7babc,0,-2.154,.151,span,.113,.165)
      }
    }
    k.block(0x525c61,0,.092,0,len+.527,.166,3.822)
    k.end(42)
  }
  // Glazed upper gallery beneath the park with a continuous planter on the roof.
  const grass=new T.MeshStandardMaterial({color:0x4b623b,roughness:1})
  for(const [x,z,len] of [[-229.215,606.34,65.5],[-225.034,671.671,67.028],[-219.219,766.231,83.7]]){
    const root=chunk(x,0,z,-Math.PI/2+.064,204)
    const k=new Kit(root),rand=random(Math.round(z))
    const bays=Math.ceil(len/5.89),span=len/bays,upper=z<740?16.52:18.36
    for(let i=0;i<bays;i++){
      const p=(i+.5)*span
      const y=atlas.ground(x+.064*p,z+p)+4.06
      const h=upper-y
      k.block(0x72716a,p,y+h*.5,.036,span,h,.18)
      k.block(0x2a3740,p,y+.578*h,.133,span-.167,h*.63,.182)
      for(let q=0;q<5;q++){
        k.block(0x8c9396,p+span*(q-2)*.239,y+.578*h,.239,.063,h*.638,.068)
        k.block([0x314047,0x424d51,0x5a6060,0x595956][Math.floor(rand()*4)],p+span*(q-2)*.19,y+h*.577,.225,span*.173,h*.563,.017)
      }
      k.block(0x272c32,p,y+.08,.192,span,.197,.511)
      k.lit(0xffe8be,p,y+.014,.453,span*.943,.034,.02)
      k.block(0x9a917f,p,upper-.135,.192,span,.269,.65)
      k.block(0x585656,p,upper+.075,.174,span,.14,1.064)
      for(let j=0;j<8;j++){
        const t=p-span*.45+j*span*.126
        k.orb(grass,t,upper+.337,.132,.568,.31+rand()*.28,.32)
      }
    }
    k.end(42)
  }
  for(const {root} of chunks){
    cast(root)
    root.traverse(o=>{o.layers.enable(1);o.layers.enable(3)})
  }
  return (p:T.Vector3)=>{
    for(const {root,reach} of chunks)root.visible=root.position.distanceToSquared(p)<reach*reach
  }
}

