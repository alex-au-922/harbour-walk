import { anchorPlaza } from './anchorPlaza.ts'
import { wheel, booths, wheelLamps } from './fixtures.ts'
import * as T from 'three'
import { Kit, joint, make, tau } from '../model'
import type { Atlas } from './atlas'
import type { Light } from './weather'
import { statueSquare } from './statueSquare'
import { terminalInterior } from './terminalInterior'
import { pierTrim } from './pierTrim'
import { centralArcade } from './kiosksCentral'
import { dialTint } from './dial'
import { lampGlows } from './lamps'

// A sign's physical width and height determine the lettering aspect ratio.
// Draw once at street resolution and mipmap for oblique and distant views.
function enamel(k:Kit,x:number,y:number,z:number,w:number,h:number,cn:string,en:string,bg:string,num=''){
  const canvas=document.createElement('canvas')
  canvas.width=num?576:384;canvas.height=Math.round(canvas.width*h/w)
  const ctx=canvas.getContext('2d')!, H=768*h/w
  ctx.scale(canvas.width/768,canvas.height/H)
  ctx.fillStyle=bg;ctx.fillRect(0,0,768,H)
  ctx.fillStyle=ctx.strokeStyle='#fff5dc'
  ctx.lineWidth=2;ctx.strokeRect(6,6,756,H-12)
  ctx.textAlign='center';ctx.textBaseline='middle'
  const badge=num?H:0
  if(num){
    ctx.beginPath();ctx.arc(H*.51,H*.5,H*.355,0,tau);ctx.lineWidth=4;ctx.stroke()
    ctx.font='bold '+H*.57+'px Arial';ctx.fillText(num,H*.51,H*.535)
  }
  ctx.font='bold '+H*.41+'px "PingFang HK","Noto Sans TC",sans-serif'
  ctx.fillText(cn,384+badge*.47,H*.37,716-badge)
  ctx.font='bold '+H*.224+'px Arial'
  ctx.fillText(en,384+badge*.47,H*.726,713-badge)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  k.block(0x263a39,x,y,z-.143,w+.12,h+.12,.26)
  make(k.root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z)
}

function starPier(root:T.Group,atlas:Atlas){
  centralArcade(root)
  terminalInterior(root,-1,atlas)
  pierTrim(root)
  const pier=joint(root,847.4,0,-797.36)
  pier.rotation.y=Math.PI-.397
  const k=new Kit(pier)
  enamel(k,-16.5,9.27,11.95,11.25,2.05,'中 環　天 星 碼 頭','CENTRAL    •    STAR FERRY     /     TSIM SHA TSUI','#075345','7')
  enamel(k,16.5,9.27,11.95,10.8,2.05,'香 港 海 事 博 物 館','HONG KONG MARITIME MUSEUM','#153d59','8')
  // The large fanlight is directly above the central passage. Set the
  // glazing behind its stone voussoirs, with a radial iron glazing bar grid.
  const trim=0xd6b48c
  k.block(0xb79777,0,14.12,11.22,26.76,6.98,.36)
  k.block(trim,0,10.78,11.51,26.93,.41,.49)
  k.block(trim,0,17.57,11.48,27.28,.25,.63)
  for(let j=0;j<13;j++)k.block(0x987757,0,11.12+j*.505,11.409,26.71,.027,.021)
  k.form(new T.CircleGeometry(4.08,48,0,Math.PI),0x314558,[0,12.21,11.44],[1,1,1],undefined,0xffffff,true)
  k.form(new T.TorusGeometry(4.18,.225,7,42,Math.PI),trim,[0,12.21,11.535])
  k.form(new T.TorusGeometry(2.11,.068,6,28,Math.PI),0x304039,[0,12.21,11.51])
  for(let i=1;i<12;i++){
    const a=i*Math.PI/12
    k.line(0x423e35,[0,12.21,11.53],[4.11*Math.cos(a),12.21+4.11*Math.sin(a),11.53],.051)
    k.block(0xe5c9a0,4.19*Math.cos(a),12.21+4.19*Math.sin(a),11.57,.52,.114,.43,[0,0,a])
  }
  k.block(0x334339,0,12.18,11.55,8.92,.159,.26)
  k.lit(0xffdaa7,0,11.97,11.59,8.67,.065,.107)
  for(const s of [-1,1]){
    for(const x of [4.99,13.17]){
      k.block(trim,x*s,14.11,11.55,.48,6.82,.46)
      k.block(0xf2d6af,x*s,17.26,11.6,.84,.46,.56)
    }
    for(const x of [7.41,10.65]){
      k.block(trim,x*s,14.38,11.48,2.09,3.46,.145)
      k.lit(0x685442,x*s,14.38,11.57,1.63,3.01,.048)
      for(const h of [13.48,14.31,15.14])k.block(0x263c3a,x*s,h,11.64,1.7,.084,.09)
      k.block(0x263c3a,x*s,14.38,11.64,.086,3.09,.09)
      k.block(trim,x*s,12.69,11.71,2.43,.21,.44)
    }
    k.block(0x31473f,16.5*s,10.5,10.67,11.73,.23,3.12)
    for(const x of [12,21])k.block(0x52675d,x*s,9.54,10.36,.12,1.82,2.67)
    k.lit(0xffe7b2,16.5*s,8.151,11.78,10.87,.061,.15)
    for(const x of [15.3,20.9,28.1,34.8,42.1,s<0?47.26:49.2,56.2]){
      const d=9.58
      k.block(0x294536,x*s,8.27,d,.22,.57,.29)
      k.lit(0xffedc6,x*s,8.21,d+.134,.168,.395,.11)
      k.glow(x*s,8.17,d+.22,0xffb662,2,.52)
    }
    k.lit(0xffcb86,s*38,14.235,10.49,53,.064,.064)
    for(const x of [12.7,38.1,63.45])k.block(0x526355,s*x,14.27,9.33,.16,.16,2.32)
  }
  k.lit(0xffe1a2,0,17.36,11.74,9.62,.084,.11)
  k.end()

  // Four illuminated dials share one minute-resolution texture and two
  // instanced meshes. The survey's clock housing spans 23.27–27.26 m.
  const c=document.createElement('canvas');c.width=c.height=192
  const ctx=c.getContext('2d')!,tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;ctx.translate(96,96);ctx.scale(.75,.75)
  const face=new T.MeshBasicMaterial({map:tex}),dial=new T.CircleGeometry(1.4,48)
  const bezel=new T.TorusGeometry(1.47,.098,6,48)
  const clocks=new Kit(pier)
  for(let i=0;i<4;i++){
    const a=i*tau/4,dx=Math.sin(a),dz=Math.cos(a)
    clocks.form(dial,face,[dx*2.16,25.28,dz*2.16],[1,1,1],[0,a,0])
    clocks.form(bezel,0xd6bb8b,[dx*2.16,25.28,dz*2.16],[1,1,1],[0,a,0])
  }
  clocks.end()

  // The small oval utility housing by the museum has only a narrow strip
  // of surveyed texture. Follow its silhouette with a slatted weather cover.
  const vent=joint(root,901.48,0,-754.17)
  vent.rotation.y=-.29
  const v=new Kit(vent),y=atlas.ground(901.48,-754.17)
  const sleeve=new T.CylinderGeometry(1.15,1.61,3.67,28)
  const band=new T.CylinderGeometry(1,1,1,28)
  v.form(sleeve,0x385253,[0,5.96,0],[1,1,1.5])
  for(let i=0;i<10;i++){
    const r=1.22+i*.05
    v.form(band,i<2?0x566e69:0x7e9188,[0,7.79-i*.39,0],[r,.142,1.5*r])
  }
  v.form(band,0xbdb39b,[0,y+.042,0],[1.855,.31,2.76])
  v.form(band,0xffd899,[0,7.689,0],[1.208,.038,1.806],undefined,0xffffff,true)
  v.end()
  let previous=-1
  return (ms:number,sun:number)=>{
    dialTint(face,sun)
    const minute=Math.floor(ms/60000)+480
    if(minute===previous)return
    previous=minute
    ctx.fillStyle='#ffffff';ctx.fillRect(-128,-128,256,256)
    ctx.fillStyle='#30271f'
    for(let j=0;j<60;j++){
      if(j%5===0)ctx.fillRect(-4,-124,8,22)
      else ctx.fillRect(-1.5,-124,3,9)
      ctx.rotate(tau/60)
    }
    for(const [period,w,len] of [[720,11,70],[60,6,99]]){
      ctx.save();ctx.rotate(tau*(minute%period)/period)
      ctx.fillRect(-w/2,-len,w,len+17);ctx.restore()
    }
    tex.needsUpdate=true
  }
}

function wheelCourt(root:T.Group,atlas:Atlas){
  const updatePlaza=anchorPlaza(root,atlas)
  const plaza=joint(root,wheel.x,0,wheel.z);plaza.rotation.y=wheel.yaw
  const q=new Kit(plaza)
  for(const side of [-1,1]){
    // Enclosures on either side of the steps. The surveyed cabins are
    // differently sized and sit slightly off the wheel's axis.
    const [x,z]=booths[side<0?0:1]
    const red=side<0
    q.block(red?0x9c1f33:0x194862,x,6.39,z,6.61,3.9,4.07)
    q.block(0xefe6d4,x,8.55,z,7.13,.19,4.54)
    q.lit(0xffde9d,x,8.39,z+2.21,6.98,.073,.054)
    for(let i=-1;i<=1;i++){
      q.block(0x293849,x+i*1.98,6.48,z+2.062,1.78,1.72,.079)
      q.lit(i===0?0xffda99:0xb77c54,x+i*1.98,6.6,z+2.12,1.62,1.23,.04)
      q.block(0xb6a388,x+i*1.98,5.94,z+2.22,1.91,.12,.53)
    }
    enamel(q,x,7.87,z+2.24,5.8,.94,red?'摩 天 輪　售 票 處':'遊 客 服 務','HONG KONG OBSERVATION WHEEL   /   '+(red?'TICKETS':'INFORMATION'),red?'#992132':'#10536b')
    for(const u of [7.78,9.81,11.84,13.87])q.block(0x333339,side*u,6.97,5.055,.071,1.074,.07)
    q.block(0x41494e,side*10.825,7.49,5.055,6.16,.073,.079)
    q.lit(0xf19a73,side*10.825,7.019,5.055,6.13,.041,.042)
  }
  q.end()
  const lights=new Kit(root)
  const poles=wheelLamps
  for(const [x,z] of poles){
    const y=atlas.ground(x,z)
    lights.line(0x3a454e,[x,y-.17,z],[x,y+3.82,z],.064)
    lights.line(0x48515c,[x,y-.17,z],[x,y+.78,z],.125)
    lights.line(0x495059,[x,y+3.88,z],[x,y+3.99,z],.38)
    lights.bulb(x,y+3.68,z,.178,0xffe8bd,2.48,.74)
  }
  lights.end()
  // Soft pools of light follow the terrain. A single vertex-coloured batch
  // avoids shadow maps or an extra dynamic light per lamp.
  const pts:number[]=[],tints:number[]=[],indices:number[]=[]
  for(const [x,z] of poles){
    const start=pts.length/3
    for(let row=0;row<=10;row++)for(let col=0;col<=10;col++){
      const u=(col-5)*.2,v=(row-5)*.2
      const a=x+u*5.8,b=z+v*5.8,fall=Math.max(0,1-u*u-v*v)**3
      pts.push(a,atlas.ground(a,b)+.049,b)
      tints.push(.078*fall,.032*fall,.011*fall)
      const i=start+row*11+col
      if(row&&col)indices.push(i-12,i-1,i-11,i-11,i-1,i)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.setIndex(indices)
  const spill=make(root,geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.55,
    depthWrite:false,blending:T.AdditiveBlending}))
  spill.layers.disable(2)
  return {spill,updatePlaza}
}

export function central(scene:T.Scene,atlas:Atlas,light:Light){
  const pier=joint(scene),plaza=joint(scene),square=joint(scene)
  const clock=starPier(pier,atlas)
  const {spill,updatePlaza}=wheelCourt(plaza,atlas)
  statueSquare(square,atlas,light)
  const dots=lampGlows(light,pier,plaza,square)
  return (ms:number,p:T.Vector3)=>{
    pier.visible=Math.hypot(p.x-850,p.y,p.z+785)<290
    plaza.visible=Math.hypot(p.x-800,p.y,p.z+910)<235
    square.visible=Math.hypot(p.x-978,p.y,p.z+1382)<285
    if(plaza.visible)updatePlaza(ms,light.sun.value)
    if(pier.visible)clock(ms,light.sun.value)
    spill.material.opacity=.55*(1-light.sun.value)
    spill.visible=spill.material.opacity>0
    for(const dot of dots)dot.visible=spill.visible
  }
}
