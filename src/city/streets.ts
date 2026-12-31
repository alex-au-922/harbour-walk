import {drawRange} from './viewRange.ts'
import {eastLane} from './eastLaneMesh.ts'
import {landingTrim} from './landingTrim.ts'
import { entranceDoors,oceanApron } from './publicThresholdMesh'
import { wayfinding,bollards,stationRails,shortPosts,busBays,stationBins,streetLamps } from './fixtures.ts'
import * as T from 'three'
import { Kit, make, metal, tau, joint, shade, type V } from '../model'
import { gridCanvas } from './surface'
import type { Atlas } from './atlas'
import { cast } from './shade'
import type { Light } from './weather'
import { lampGlows } from './lamps'
import { mapResidency } from './residency'
import { bay } from './coverage'
import { random } from '../world'

const steel=0x767e7e,railBlue=0x227382
function board(zh:string,en:string,bg:string,ink:string,symbol='',wide=false) {
  const w=1024,h=wide?162:248
  const ctx=gridCanvas(w,h)
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
  ctx.strokeStyle=ink;ctx.lineWidth=6
  ctx.beginPath();ctx.roundRect(10,10,w-20,h-20,15);ctx.stroke()
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle=ink
  const x=symbol?421:512,b=symbol?750:958
  ctx.font='bold '+(wide?80:114)+'px sans-serif';ctx.fillText(zh,x,h*.348,b)
  ctx.font='600 '+(wide?40:60)+'px sans-serif';ctx.fillText(en,x,h*.76,b)
  if(symbol){
    ctx.font='bold '+(wide?113:162)+'px sans-serif';ctx.fillText(symbol,890,h*.5,181)
  }
  const t=new T.CanvasTexture(ctx.canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return new T.MeshBasicMaterial({map:t,side:T.DoubleSide})
}

function fixtures(root:T.Group,atlas:Atlas){
  const k=new Kit(root)
  function plate(m:T.Material,x:number,y:number,z:number,w:number,h:number,yaw:number){
    const p=make(root,new T.PlaneGeometry(w,h),m,x,y,z)
    p.rotation.y=yaw
    k.block(0x424748,x-.061*Math.sin(yaw),y,z-.061*Math.cos(yaw),w+.054,h+.049,.102,[0,yaw,0])
  }
  function rail(a:number,b:number,c:number,d:number,style=0){
    const height=style===2?.827:1.07
    const L=Math.hypot(c-a,d-b),n=Math.ceil(L/1.83)
    const tone=style===1?railBlue:style===2?0xb39e42:steel
    const dx=(c-a)/n,dz=(d-b)/n
    for(let i=0;i<=n;i++){
      const x=a+dx*i,z=b+dz*i,y=atlas.ground(x,z)
      k.line(tone,[x,y-.075,z],[x,y+height,z],.046)
      k.line(0x495257,[x,y-.08,z],[x,y+.069,z],.086)
      if(i>0){
        const u=x-dx,v=z-dz,h=atlas.ground(u,v)
        for(const level of style===0?[.19,.77,height]:[.24,.64,height]){
          k.line(level===height&&style===0?metal:tone,[u,h+level,v],[x,y+level,z],level===height?.047:.026)
        }
        if(!style)for(let j=1;j<=9;j++){
          const t=j/10,U=u+dx*t,V=v+dz*t,H=h+(y-h)*t
          k.line(steel,[U,H+.18,V],[U,H+.77,V],.014)
        }
      }
    }
  }
  function bollard(x:number,z:number){
    const y=atlas.ground(x,z)
    k.line(0x344247,[x,y-.135,z],[x,y+.868,z],.112)
    k.line(0x536266,[x,y-.072,z],[x,y+.107,z],.145)
    k.line(metal,[x,y+.848,z],[x,y+.91,z],.114)
    k.line(0xe9ca57,[x,y+.61,z],[x,y+.693,z],.114)
  }
  function litter(x:number,z:number){
    const y=atlas.ground(x,z)
    for(const [h,b,w,m] of [[-.089,.122,.32,0x343638],[.116,.786,.299,0xec6b20],[.78,.986,.271,0x22242b],[.969,1.041,.306,0xf27924],[.54,.633,.3,0xe8d7af]]){
      k.line(m,[x,y+h,z],[x,y+b,z],w)
    }
    k.orb(0xfb7e2e,x,y+1.027,z,.307,.094,.307)
    for(const s of [-1,1])k.block(0xd7661f,x+.267*s,y+.864,z,.05,.228,.2)
  }
  function lantern(x:number,z:number,a:number,h=7.4){
    const y=atlas.ground(x,z)
    const u=Math.cos(a),v=-Math.sin(a)
    k.line(0x464f56,[x,y-.269,z],[x,y+1.08,z],.161)
    k.line(0x899694,[x,y+1.06,z],[x,y+h,z],.083)
    k.line(steel,[x,y+h-.077,z],[x+u*1.45,y+h+.348,z+v*1.45],.048)
    k.block(0x839791,x+u*1.67,y+h+.363,z+v*1.67,.886,.148,.467,[0,a,0])
    k.lit(0xfff3d2,x+u*1.67,y+h+.279,z+v*1.67,.752,.059,.395,[0,a,0])
    k.glow(x+u*1.67,y+h+.2,z+v*1.67,0xffcf92,4.9,.82)
    k.glow(x+u*1.67,y+h+.18,z+v*1.67,0xffe8ca,1.49,1)
    k.block(0xdbc765,x,y+1.666,z,.175,.115,.186)
  }
  function busStop(x:number,z:number,r:number,code:string,color:string){
    const y=atlas.ground(x,z)
    k.line(0x7e8382,[x,y-.079,z],[x,y+2.961,z],.059)
    const canvas=gridCanvas(320,320),c=canvas
    c.fillStyle=color;c.fillRect(0,0,320,320);c.fillStyle='white'
    c.beginPath();c.arc(160,160,144,0,tau);c.fill()
    c.fillStyle=color;c.textAlign='center';c.font='bold 43px sans-serif';c.fillText('巴士站',160,93)
    c.font='bold 89px sans-serif';c.fillStyle='#191f25';c.fillText(code,160,198)
    c.font='bold 27px sans-serif';c.fillText('BUS STOP',160,246)
    const tex=new T.CanvasTexture(c.canvas);tex.colorSpace=T.SRGBColorSpace
    const p=make(root,new T.CircleGeometry(.423,48),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),x,y+2.929,z)
    p.rotation.y=r
    const yaw:V=[0,r,0]
    k.block(0xd6d4c8,x,y+1.491,z,.473,1.247,.162,yaw)
    const u=Math.sin(r)*.09,v=Math.cos(r)*.09
    k.block(0xbe2931,x+u,y+2.052,z+v,.439,.112,.037,yaw)
    for(let i=0;i<12;i++){
      k.block(i%4?0x68625e:0x147589,x+u,y+1.946-i*.088,z+v,i%4?.301:.418,i%4?.011:.052,.02,yaw)
    }
  }
  return {k,plate,rail,lantern,bollard,busStop,litter}
}
import {forecourt} from './forecourt'
function station(group:T.Group,atlas:Atlas){
  const {k,plate,rail,lantern,bollard,litter,busStop}=fixtures(group,atlas)
  const offWhite=0xc6c6b8
  // The terminal sign sits on the diagonal panel between two roof spans.
  const facade=Math.atan2(-3.8,4.6)
  plate(board('天 星 碼 頭','STAR FERRY PIER','#f7eed7','#173f39'),65.86,8.13,4.19,5.97,1.166,facade)
  // The surveyed canopy is 7.37 m here. Both feet stay below the back
  // of the sign so the lettering is readable from the upper promenade.
  for(const u of [-2.23,0,2.23]){
    const x=65.86+Math.cos(facade)*u-.084*Math.sin(facade)
    const z=4.19-Math.sin(facade)*u-.084*Math.cos(facade)
    k.block(steel,x,7.409,z,.28,.08,.26,[0,facade,0])
    k.block(0x424748,x,7.45,z,.084,.34,.074,[0,facade,0])
  }
  for(const [x,z,dir] of [[42.4,11.38,1],[60.9,9.28,1],[48.8,6.56,-1]]){
    const q=dir===1?-1.386:Math.PI-1.386
    for(const u of [-.91,.91]){
      const a=x+Math.cos(q)*u-.067*Math.sin(q),b=z-Math.sin(q)*u-.067*Math.cos(q)
      k.line(0x414b49,[a,6.045,b],[a,7.157,b],.019)
      k.block(0x414b49,a,7.068,b,.108,.05,.12,[0,q,0])
    }
    plate(board(dir>0?'往 中 環':'往 灣 仔',dir>0?'CENTRAL':'WAN CHAI','#075148','#fffcde',dir>0?'→':'←'),x,5.802,z,2.68,.487,q)
  }
  const sign=board('天星碼頭','Star Ferry Pier','#1b604f','#fffbee','→')
  for(const [x,z,yaw] of wayfinding){
    const y=atlas.ground(x,z)
    const dx=Math.cos(yaw),dz=-Math.sin(yaw)
    const p=(r:number,h:number,v=0):V=>[x+dx*r-dz*v,y+h,z+dz*r+dx*v]
    k.line(0x616c70,p(0,-.16),p(0,3.039),.061)
    k.line(0x364353,p(0,-.1),p(0,.551),.078)
    k.line(0x516067,p(0,.006),p(0,.071),.143)
    for(const a of [-.077,.077])for(const b of [-.077,.077])k.line(metal,p(a,.065,b),p(a,.094,b),.015)
    for(const high of [2.566,2.879]){
      k.line(0x59625d,p(-.76,high,.064),p(.76,high,.064),.024)
      k.line(metal,p(0,high-.041),p(0,high+.043),.078)
    }
    plate(sign,...p(0,2.72,.149),1.91,.474,yaw)
    shade(group,x,z,1.46,1.61,.66,y+.02)
  }
  for(const [x,z] of bollards)bollard(x,z)
  for(const [a,b,c,d,style] of stationRails)rail(a,b,c,d,style)
  for(const [x,z] of shortPosts){
    k.line(0x086777,[x,3.413,z],[x,4.489,z],.197)
    k.line(0xddd3ba,[x,4.49,z],[x,4.582,z],.199)
  }
  // pierInterior.canopy already mounts the fluorescents on the soffit.
  // The old freestanding row at 5.93 m intersected the direction signs.
  // Fluted undersides and fluorescent fixtures give the bus roofs depth.
  for(let j=0;j<3;j++){
    const x=58.67+3.58*j,z=16.24+1.83*j
    for(let i=0;i<5;i++){
      const w=i*2.27
      const a=x-.439*w,b=z+.898*w
      k.block(offWhite,a,8.563,b,.112,.137,2.267,[0,-.452,0])
      k.lit(0xfff6dc,a,8.48,b,.183,.088,1.69,[0,-.452,0])
      k.glow(a,8.36,b,0xffce8e,2.767,.61)
    }
  }
  for(const [i,[x,z]] of busBays.entries()){
    busStop(x-.892, z+1.11, -1.035,['1A','2','6'][i],i===1?'#b24b28':'#c23e32')
  }
  forecourt(group,k,atlas,plate,board)
  if(bay){entranceDoors(k,plate,board);oceanApron(k,plate,board)}
  for(const [x,z] of stationBins)litter(x,z)
  for(const [x,z,a] of streetLamps)lantern(x,z,a)
  k.end(40)
}

function nathan(group:T.Group,atlas:Atlas){
  const {k,plate,lantern,rail,litter,bollard,busStop}=fixtures(group,atlas)
  const cross=board('彌 敦 道','Nathan Road','#f3eddd','#1c2530','',false)
  const station=board('尖沙咀站','Tsim Sha Tsui Station','#214459','#fffbea','→',true)
  // Nathan Road runs slightly east of north in screen coordinates.
  const west=(z:number)=>-257.22+.063*(z-383)
  const east=(z:number)=>-276.86+.068*(z-383)
  for(const side of [east,west]){
    const left=side===west
    const sign=left?1:-1
    for(let i=0;i<22;i++){
      const a=217.4+i*26.41
      if(a>363&&a<416)continue
      const x=side(a)
      lantern(x,a,left?Math.PI:0,9.21)
      if(i%5===1)litter(x+sign*.41,a+1.96)
    }
    for(const [a,b] of [[305,314],[329,353],[358,368],[383.8,394.4],[409,427],[430,447.2],[460.4,486],[492,504],[514,559],[571.8,587],[596,643]]){
      rail(side(a),a,side(b),b)
    }
    const z=left?382.73:388.1,x=side(z)
    const y=atlas.ground(x,z)
    k.line(steel,[x,y-.179,z],[x,y+3.81,z],.069)
    plate(cross,x-.921*sign,y+3.388,z,1.838,.517,Math.PI+.063)
    // Traffic signal facing approaching vehicles.
    k.block(0x282c2c,x,y+2.64,z,.382,1.032,.383)
    for(let j=0;j<3;j++){
      const on=j===2,col=j===2?0x58ffd0:0x543c33
      const cz=z+sign*.231
      const disc=new T.CylinderGeometry(.125,.125,.095,20).rotateX(Math.PI/2)
      k.form(disc,col,[x,y+2.936-j*.306,cz],[1,1,1],[0,0,0],0xffffff,on)
      if(on)k.glow(x,y+2.314,z+sign*.314,0x40ffcb,1.113,.64)
    }
  }
  for(const z of [417.4,358.9]){
    const x=west(z)+3.16,y=atlas.ground(x,z)
    k.line(0x627281,[x-1,y-.077,z],[x-1,y+3.397,z],.066)
    k.line(0x627281,[x+1.02,y-.082,z],[x+1.02,y+3.397,z],.066)
    plate(station,x,y+3.19,z-.1,2.73,.48,Math.PI+.063)
  }
  for(const z of [382.1,384.6,393.5])bollard(west(z)+.85,z)
  busStop(east(421.76)-.45,421.76,.415,'1A','#ba121b')
  busStop(west(439.2)+.345,439.2,Math.PI-.22,'6','#c42633')
  k.end(40)
}

export function streetFurniture(scene:T.Scene,atlas:Atlas,light:Light) {
  const layers: {node:T.Group;x:number;z:number;radius:number;lights:T.Points[];resident:ReturnType<typeof mapResidency>}[]=[]
  function add(x:number,z:number,radius:number,build:(g:T.Group,a:Atlas)=>void){
    const node=joint(scene)
    build(node,atlas)
    cast(node)
    const lights=lampGlows(light,node)
    const signs:T.Texture[]=[]
    node.traverse(o=>{
      // Only signs generated by this module, never a shared city material.
      if(o instanceof T.Mesh&&o.material instanceof T.MeshBasicMaterial&&o.material.map instanceof T.CanvasTexture)
        signs.push(o.material.map)
    })
    layers.push({node,x,z,radius:radius*drawRange.furniture,lights,resident:mapResidency(signs,3200)})
  }
  add(48,35,272,station)
  if(bay)landingTrim(add,light,board)
  if(bay)add(-649,267,113,eastLane)
  if(bay)add(1066.6,-686.57,105,(group,atlas)=>{
    const {k,plate}=fixtures(group,atlas)
    entranceDoors(k,plate,board,true)
    k.end()
  })
  if(!bay)add(-252,452,430,nathan)
  return (p:T.Vector3,t:number)=>{
    for(const {node,x,z,radius,lights,resident} of layers){
      node.visible=(x-p.x)**2+(z-p.z)**2+p.y**2<radius*radius
      resident(node.visible,t)
      for(const o of lights)o.visible=light.sun.value<1
    }
  }
}
