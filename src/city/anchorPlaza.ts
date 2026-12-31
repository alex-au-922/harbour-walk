import * as T from 'three'
import { Kit, joint, make, tau, type V } from '../model.ts'
import type { Atlas } from './atlas.ts'
import { apron, cabinet, deckRise, displays, lane, monument, passage, plaza,
  plazaAt, seatAt, station, stations } from './anchorSite.ts'

// The opened pavilion has blue structural fins, a luminous interior and a
// stockless anchor with stud links. Geometry and projection are drawn here.
// https://www.hkmaritimemuseum.org/_files/ugd/d6d758_90a9c2847141435b80d5df9e02db49df.pdf
const point=(a:V,b:V,t:number):V=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
class Panels {
  private xyz:number[]=[]
  private rgb:number[]=[]
  tri(a:V,b:V,c:V,col:number){
    const {r,g,b:blue}=new T.Color(col)
    this.xyz.push(...a,...b,...c)
    this.rgb.push(r,g,blue,r,g,blue,r,g,blue)
  }
  quad(a:V,b:V,c:V,d:V,col:number){
    this.tri(a,b,c,col);this.tri(a,c,d,col)
  }
  mesh(group:T.Group,material:T.Material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.computeVertexNormals()
    return make(group,g,material)
  }
}
const face=(roughness:number,metalness:number)=>new T.MeshStandardMaterial({
  roughness,metalness,side:T.DoubleSide,vertexColors:true
})
const chalk=0xdfdfd4,limestone=0xb7b6ac,slate=0x586678,amber=0xffdda0
const blue=0x256698,ink=0x1d3341

// All coordinates are relative to the promenade. Carry the actual paving
// samples into the ramp, so the same slope supports shoes and shadow.
function platform(stone:Panels,light:Panels,ground:(u:number,v:number)=>number){
  for(let i=0;i<stations;i++){
    const a=station(i),b=station(i+1)
    for(const s of [-1,1]){
      const foot=(u:number,r:number):V=>{
        const v=s*lane(u)*r
        return [u,ground(u,v)+deckRise(u)+.014,v]
      }
      for(let j=0;j<4;j++){
        const v=j/4,w=(j+1)/4
        stone.quad(foot(a,v),foot(a,w),foot(b,w),foot(b,v),[0x8e979a,0x9ba19f,0x818f96][(i+2*j)%3])
      }
      const lip=(u:number,h:number,r:number):V=>[u,h,s*(lane(u)+(apron(u,s)-lane(u))*r)]
      // Warm recessed nosing around the three arcs of pale precast stone.
      for(let j=0;j<3;j++){
        const r=1-j*.091,h=.215+j*.198,next=j===2?0:r-.091
        const top=lip(a,h,r),end=lip(b,h,r),base=j?h-.198:-.16
        stone.quad(lip(a,base,r),lip(b,base,r),end,top,j===0?limestone:chalk)
        stone.quad(top,end,lip(b,h,next),lip(a,h,next),j===2?0xcec4af:0xd4cbbb)
        if(j===0)light.quad(lip(a,.101,1.003),lip(b,.101,1.003),lip(b,.131,1.003),lip(a,.131,1.003),amber)
      }
      stone.quad(lip(a,-.11,0),lip(a,.611,0),lip(b,.611,0),lip(b,-.11,0),slate)
    }
  }
}

function pavilion(k:Kit,shell:Panels,screen:Panels,light:Panels,fins:Panels){
  const rib=(t:number,s:number):V=>[8.28*t,.632,s*(5.12-1.27*t*t)]
  const crest=(t:number):V=>[-1.8+13.4*(.58*t+.42*Math.sin(t*Math.PI/2)),5.91-.75*t+1.44*t*t,0]
  const rim=(t:number,s:number,h:number):V=>[passage*t,h,s*lane(passage*t)]
  const peak=(t:number):V=>[passage*t,4.75-.67*t*t,0]
  for(const s of [-1,1]){
    for(let i=0;i<=35;i++){
      const t=i*2/35-1,q=(i+1)*2/35-1
      const a=rib(t,s),b=crest(t)
      const outside=(p:V,d:number):V=>[p[0],p[1]+d*.58,p[2]+d*s]
      const u=outside(a,.147),v=outside(b,.147)
      // A tapered aluminium fin casts its own reveal on the recessed hull.
      for(const side of [-1,1]){
        const offset=(p:V):V=>[p[0]+side*.037,p[1],p[2]]
        shell.quad(offset(a),offset(b),offset(v),offset(u),side===1?0x9caeb3:0x697d88)
      }
      const left=(p:V):V=>[p[0]-.037,p[1],p[2]]
      const right=(p:V):V=>[p[0]+.037,p[1],p[2]]
      shell.quad(left(u),left(v),right(v),right(u),0xd5e1db)
      shell.quad(left(b),right(b),right(v),left(v),chalk)
      fins.quad(outside(left(u),.005),outside(left(v),.005),outside(v,.005),outside(u,.005),0x43c6ff)
      if(i===35)break
      shell.quad(a,b,crest(q),rib(q,s),i%3?blue:0x245d90)
      shell.quad(rim(t,s,.61),rim(q,s,.61),rim(q,s,1.43),rim(t,s,1.43),0x547383)
      light.quad(rim(t,s,1.42),rim(q,s,1.42),rim(q,s,1.47),rim(t,s,1.47),amber)
      screen.quad(rim(t,s,1.47),rim(t,s,2.31),rim(q,s,2.31),rim(q,s,1.47),0xffffff)
      screen.quad(rim(t,s,2.31),peak(t),peak(q),rim(q,s,2.31),0xffffff)
    }
    // Four short projector cabinets on each side, recessed behind the
    // guide strip. Keep the 2.885 m minimum opening free at both ends.
    for(const u of [-6.72,-2.24,2.24,6.72]){
      const z=s*(lane(u)+.35)
      k.block(0x394e62,u,1.073,z,.83,.925,.686)
      k.block(0x8197a2,u,1.572,z,.84,.095,.684)
      k.lit(0x89dcff,u,1.624,z,.36,.013,.124)
    }
  }
  for(const e of [-1,1]){
    const apex=crest(e),base=rib(e,1),h=e<0?2.73:2.85
    const u=(y:number)=>base[0]+(apex[0]-base[0])*(y-base[1])/(apex[1]-base[1])
    const at=(s:number,y:number):V=>[u(y),y,s*base[2]*(apex[1]-y)/(apex[1]-base[1])]
    shell.tri(at(-1,h),at(1,h),apex,0x505d62)
    for(let y=h+.08;y<apex[1]-.06;y+=.113){
      const a=at(-1,y),b=at(1,y)
      k.block(0xaeb5b4,a[0]+.02*e,y,0,.078,.053,b[2]*2)
    }
    for(const s of [-1,1]){
      const top:V=[u(h),h,s*lane(u(h))],foot:V=[u(.61),.61,s*lane(u(h))]
      shell.quad(foot,top,at(s,h),at(s,.61),0xc6cdcb)
      shell.quad(rim(e,s,.61),rim(e,s,2.31),top,foot,0x566c78)
      screen.quad(rim(e,s,2.31),peak(e),[u(h),h,0],top,0xffffff)
      k.line(0xd3ddd8,at(s,.63),apex,.097)
      k.line(0x6f8994,foot,top,.064)
    }
  }
}

// Two linked sections of the display change with scene time. The projected
// ocean shares a seam-free horizontal coordinate along the ridge. No video,
// photos or network textures are used.
function projection(facade:boolean){
  return new T.ShaderMaterial({
    uniforms:{tick:{value:0},sun:{value:1}},side:T.DoubleSide,
    vertexShader:`varying vec3 p;
      void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;
      uniform float tick,sun;
      void main(){
        float t=tick;
        vec2 q=vec2(p.x,p.z*1.4);
        vec3 light;
        #ifdef FIN
          float a=.57+.43*sin(.53*p.x-.84*t+.34*p.y);
          light=mix(vec3(.009,.087,.34),vec3(.031,.65,1.),a)*(1.-sun*.77);
        #else
          q+=.19*vec2(sin(q.y*2.+t*.53),sin(q.x*1.98-t*.44));
          float w=sin(2.1*q.x+t)+sin(1.9*q.y+t*.6)+sin(q.y*3.+q.x*1.22-.46*t);
          float bands=pow(max(0.,1.-abs(w)*.63),4.);
          float shafts=.5+.5*sin(1.19*q.x+.31*q.y+.42*t);
          light=mix(vec3(.005,.084,.22),vec3(.025,.44,.79),.33+.26*shafts+.08*w+.16*cos(q.y*.8));
          light+=vec3(.11,.29,.24)*bands;
          for(int i=0;i<5;i++){
            float j=float(i),speed=.57+.098*j;
            vec2 d=vec2(mod(p.x+10.-t*speed+3.17*j,20.)-10.,
              p.z-1.22*sin(j*2.42+t*.26)-.22*cos(p.x*.7-j));
            d.y+=.03*sin(t*3.26-j*4.+d.x*5.);
            float fish=min(length(d*vec2(2.5,10.)),max(abs(d.x+.43)*9.,abs(d.y)*6.+(d.x+.55)*4.));
            light*=.36+.64*smoothstep(.936,1.15,fish);
          }
        #endif
        gl_FragColor=vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    defines:facade?{FIN:1}:{}
  })
}

function waveSteps(stone:Panels,light:Panels,base:number){
  const count=64
  for(let j=0;j<3;j++)for(let i=0;i<count;i++){
    const edge=(n:number,h:number,level:number):V=>{
      const p=seatAt(n*tau/count,level)
      return [p.u,base+h,p.v]
    }
    const h=.19+j*.185,low=j?h-.185:-.18
    const a=edge(i,h,j),b=edge(i+1,h,j),c=edge(i+1,h,j+.118),d=edge(i,h,j+.118)
    stone.quad(a,b,edge(i+1,low,j),edge(i,low,j),j?chalk:limestone)
    stone.quad(a,b,c,d,0xd9d5c7)
    if(j<2)stone.quad(d,c,edge(i+1,h,j+1),edge(i,h,j+1),0xbfad8e)
    else stone.tri(d,c,[monument.u,base+h,monument.v],0xcdb791)
    if(!j)light.quad(edge(i,.115,-.012),edge(i+1,.115,-.012),edge(i+1,.145,-.012),edge(i,.145,-.012),amber)
  }
}

function seaGiant(root:T.Group,base:number){
  const group=joint(root,monument.u,base+.56,monument.v)
  group.rotation.y=monument.yaw
  const k=new Kit(group),steel=new Panels()
  const orange=0xfa641c
  // A rounded octagonal section picks up the warm edge light. The crown
  // arches over the cradle, with both integral flukes tapering to a point.
  function cast(rings:V[][]){
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      for(let n=1;n<rings.length;n++){
        const a=rings[n-1],b=rings[n]
        steel.quad(a[i],a[j],b[j],b[i],i%2?0xff8034:orange)
      }
      if(i>0&&j)for(const r of [rings[0],rings[rings.length-1]])steel.tri(r[0],r[i],r[j],orange)
    }
  }
  const bevel=[[1,.79],[.79,1],[-.79,1],[-1,.79],[-1,-.79],[-.79,-1],[.79,-1],[1,-.79]]
  cast(Array.from({length:19},(_,i)=>{
    const t=i/9-1,f=1-t*t
    return bevel.map(([v,y]):V=>[t*2.225,.423+.376*f+y*(.407+.133*f),v*(.36+.205*f)])
  }))
  for(const s of [-1,1]){
    cast([[.78,1.02,.703,.417],[1.17,1.02,.588,.35],[1.55,1.02,.456,.267],
      [3.71,1.015,.412,.173],[4.93,1.24,.176,.108],[5.54,1.39,.052,.047]].map(
      ([y,u,w,d])=>bevel.map(([a,b]):V=>[s*(u+a*w),y,b*d-.057*y])))
    k.block(0x6e4735,s*1.69,.077,0,.275,.147,.7)
    k.line(0xd64f1b,[s*.56,.83,-.589],[s*.56,.83,-.48],.134)
  }
  // 7 m shank, tilted back towards the chain. The welded eye and the
  // pin sit in the same plane as the uppermost stud link.
  cast([[.67,.317,.285],[1.46,.294,.251],[6.83,.219,.203],[7.02,.234,.217]].map(
    ([y,w,d])=>bevel.map(([a,b]):V=>[a*w,y*.955,b*d+y*.296])))
  const paint=face(.44,.28)
  steel.mesh(group,paint)
  const pin=new T.CylinderGeometry(.155,.155,.82,16).rotateZ(Math.PI/2)
  k.form(pin,paint,[0,6.56,2.036],[1,1,1],undefined,0xff6521)
  const chain=new T.MeshStandardMaterial({color:0x963510,metalness:.4,roughness:.57})
  const oval=new T.CatmullRomCurve3(Array.from({length:16},(_,i)=>{
    const a=tau*i/16
    return new T.Vector3(.18*Math.cos(a),.343*Math.sin(a),0)
  }),true)
  const link=new T.TubeGeometry(oval,24,.065,7,true)
  const stud=new T.CylinderGeometry(.046,.046,.373,8).rotateZ(Math.PI/2)
  const q=new T.Quaternion()
  function loop(a:V,b:V,i:number){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    q.setFromUnitVectors(new T.Vector3(0,1,0),v)
    if(i%2)q.premultiply(new T.Quaternion().setFromAxisAngle(v,Math.PI/2))
    const p=point(a,b,.5)
    k.form(link,chain,p,[1,1,1],q);k.form(stud,chain,p,[1,1,1],q)
  }
  const top:V=[0,6.56,2.04],bend:V=[0,-.312,3.08],end:V=[-4.41,-.312,3.08]
  for(let i=0;i<12;i++)loop(point(top,bend,i/12),point(top,bend,(i+1)/12),i+1)
  for(let i=0;i<8;i++)loop(point(bend,end,i/8),point(bend,end,(i+1)/8),i)
  k.line(0x89959b,[0,0,1.02],[0,6.36,2.079],.106)
  k.end()
  return (night:number)=>{
    paint.emissive.setRGB(.48*night,.016*night,.004*night)
    chain.emissive.setRGB(.16*night,.013*night,.002*night)
  }
}

// Original bilingual lettering and line-art displays on one canvas atlas.
// The small plinths are visible exhibit labels, without a modal or a URL.
function information(group:T.Group,ground:(u:number,v:number)=>number){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d')!
  const font=(size:number)=>{ctx.font='bold '+size+'px "PingFang HK", "Noto Sans TC", sans-serif'}
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle='#dbddda';ctx.fillRect(0,0,1024,512)
  ctx.fillStyle='#685333'
  font(41);ctx.fillText('香港海事博物館',256,75)
  font(47);ctx.fillText('賽馬會海事廣場',256,139)
  font(21);ctx.fillText('HONG KONG MARITIME MUSEUM',256,200)
  font(22);ctx.fillText('JOCKEY CLUB ANCHOR PLAZA',256,224)
  ctx.fillStyle='#194561';ctx.fillRect(0,256,512,256)
  for(let j=0;j<7;j++){
    ctx.fillStyle=j%2?'#2d92ae':'#419db2'
    ctx.beginPath();ctx.moveTo(0,512)
    for(let x=0;x<=516;x+=4)ctx.lineTo(x,414+j*15+5*Math.sin(x*.039+j))
    ctx.lineTo(516,512);ctx.fill()
  }
  ctx.fillStyle='#f4e8c9';font(34);ctx.fillText('我 們 的 海 洋',256,310)
  font(18);ctx.fillText('OUR OCEAN   /   VICTORIA HARBOUR',256,347)
  ctx.fillStyle='#fff4d8';ctx.beginPath()
  for(const [x,y] of [[115,398],[225,398],[225,377],[268,377],[268,391],[349,391],[389,383],[345,419],[141,419]])ctx.lineTo(x,y)
  ctx.fill()
  for(let i=0;i<3;i++){
    const x=512+170*i+1
    ctx.fillStyle=['#0a425b','#06577c','#166982'][i]
    ctx.fillRect(x,0,168,512);ctx.fillStyle='#e6fff9'
    font(24);ctx.fillText(['香港海事','海上巨人','船舶演變'][i],x+84,53)
    font(15);ctx.fillText(['MARITIME','SEAWISE GIANT','VESSELS'][i],x+84,92)
    ctx.fillStyle='#ffbc76';font(33);ctx.fillText(['碼頭','36 t','船錨'][i],x+84,198)
    for(let j=0;j<3;j++){
      ctx.fillStyle=j%2?'#deeeee':'#68bed1'
      ctx.fillRect(x+18,286+j*57,132,44)
      ctx.fillStyle='#1b3349';font(17);ctx.fillText(['中環','維多利亞港','香港'][j],x+84,308+j*57)
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const signs=new T.MeshBasicMaterial({map})
  const boards=new T.BufferGeometry(),pos:number[]=[],uv:number[]=[]
  function sign(u:number,y:number,v:number,w:number,h:number,yaw:number,x:number,q:number,a:number,b:number){
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      pos.push(u+(i-.5)*w*Math.cos(yaw),y+(j-.5)*h,v-(i-.5)*w*Math.sin(yaw))
      uv.push((x+a*i)/1024,1-(q+b*(1-j))/512)
    }
  }
  const k=new Kit(group)
  for(const [i,{u,v,yaw}] of displays.entries()){
    const y=ground(u,v)
    k.block(ink,u,y+.751,v,.78,1.614,.48,[0,yaw,0])
    k.block(chalk,u,y+.8,v,.799,1.496,.389,[0,yaw,0])
    k.block(0x989d98,u,y+.074,v,.803,.15,.508,[0,yaw,0])
    sign(u+.244*Math.sin(yaw),y+.957,v+.244*Math.cos(yaw),.593,.981,yaw,516+i*170,7,161,492)
  }
  const b=cabinet,x=b.u,z=b.v,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  const side=(u:number,v:number)=>[x+u*c+v*s,z-u*s+v*c]
  const height=(u:number)=>3.03-2.4*Math.max(0,(u-2.76)/1.53)**1.6
  const ramp=new Panels()
  for(let i=0;i<30;i++){
    const u=b.width*(i/30-.5),v=b.width*((i+1)/30-.5)
    function p(a:number,d:number,h:number):V{const [x,z]=side(a,d);return [x,h,z]}
    for(const d of [-1.02,1.02])ramp.quad(p(u,d,-.14),p(v,d,-.14),p(v,d,height(v)),p(u,d,height(u)),chalk)
    ramp.quad(p(u,-1.02,height(u)),p(u,1.02,height(u)),p(v,1.02,height(v)),p(v,-1.02,height(v)),limestone)
    k.line(0xf3d8ac,p(u,-1.03,height(u)-.057),p(v,-1.03,height(v)-.057),.055)
  }
  for(const u of [-4.28,4.28]){
    const [x,z]=side(u,0)
    k.block(limestone,x,height(u)/2-.06,z,.033,height(u)+.13,2.042,[0,b.yaw,0])
  }
  for(const u of [-3.31,-1.83,-.35,1.13,2.61]){
    const [x,z]=side(u,1.032)
    k.block(0x707d82,x,1.331,z,1.442,2.46,.055,[0,b.yaw,0])
    for(let i=0;i<12;i++){
      const [x,z]=side(u,1.074)
      k.block(0x99a7aa,x,.34+.159*i,z,1.28,.113,.035,[0,b.yaw,0])
    }
  }
  for(const [u,w,h,q] of [[-2.15,3.2,1.8,256],[1.24,3.01,1.518,0]]){
    const [x,z]=side(u,-1.084),[a,d]=side(u,-1.134)
    k.block(q?ink:chalk,x,1.593,z,w+.103,h+.103,.111,[0,b.yaw,0])
    sign(a-.011*s,1.593,d-.011*c,w,h,b.yaw+Math.PI,4,q+4,504,248)
  }
  ramp.mesh(group,face(.76,.02));k.end()
  boards.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  boards.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  make(group,boards,signs)
}

export function anchorPlaza(parent:T.Group,atlas:Atlas){
  const y=atlas.ground(plaza.x,plaza.z)
  const root=joint(parent,plaza.x,y,plaza.z)
  root.name='Anchor Plaza'
  root.rotation.y=plaza.yaw
  function ground(u:number,v:number){
    const {x,z}=plazaAt(u,v)
    return atlas.ground(x,z)-y
  }
  const k=new Kit(root),stone=new Panels(),shell=new Panels(),light=new Panels()
  const sea=new Panels(),fins=new Panels()
  platform(stone,light,ground)
  pavilion(k,shell,sea,light,fins)
  const base=ground(monument.u,monument.v)
  waveSteps(stone,light,base)
  const tint=seaGiant(root,base)
  information(root,ground)
  stone.mesh(root,face(.81,.016))
  shell.mesh(root,face(.49,.24))
  const glow=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  light.mesh(root,glow)
  const ocean=projection(false),strips=projection(true)
  sea.mesh(root,ocean);fins.mesh(root,strips)
  k.end()
  return (ms:number,sun:number)=>{
    const night=1-sun
    tint(night)
    glow.color.setScalar(.68+.32*night)
    ocean.uniforms.tick.value=strips.uniforms.tick.value=ms/1000%3600
    strips.uniforms.sun.value=sun
  }
}
