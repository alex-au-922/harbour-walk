import {p1Lift,stationTerrace,chathamVent} from './stationTrim.ts'
import {stationWellMesh} from './stationWell.ts'
import {podiumWall} from './kf124Mesh.ts'
import {stationGate,podiumRampRails,stationStair} from './eastPodium.ts'
import * as T from 'three'
import {box,metal,type Kit} from '../model.ts'
import type {Edge} from './atlas.ts'
import {liftApron,liftToe,liftTop,liftWidth,liftBack,liftLevel,liftDatum,liftTread,liftApproach} from './subway.ts'
import {escalator,p1,ramp,subwayLine,stationFlight,stationLanding,j2Threshold} from './subway.ts'
import {subwayGallery,subwayWall} from './subwayFinish.ts'
import {subtract} from './terminalShell.ts'

// Keep the survey roof and the pavement at the sides of I357871726504063A0.
// The old solid escalator and its entrance sill run through the new treads.
// Clip in flight coordinates so triangles crossing both walls are split.
export function openEscalator(g:T.BufferGeometry){
  // The old sill continues over the sidewalk, up to 14 cm above
  // the street at the end of the short step. Keep both side walls.
  openPassage(g,escalator,[[-.96,escalator.length+5.1,.28,6.98,-.965,.965]])
}

// The two street approaches enter the same sheltered court. 353139
// crosses the west wall and 353138 grazes the east return. Retain the
// canopy above both and leave the independent shaft untouched.
export function openP1Canopy(g:T.BufferGeometry){
  openPassage(g,p1,[[-5.18,-4.9,4.1,7.02,-.86,1.34],[.48,5.65,4.1,7.02,1.96,3.04]])
}
function openPassage(g:T.BufferGeometry,f:typeof escalator,boxes:Parameters<typeof subtract>[1][]){
  const p=g.getAttribute('position'),uv=g.getAttribute('uv'),index=g.index!
  const faces:number[]=[],xyz:number[]=[],st:number[]=[]
  const vertices=Array.from({length:p.count},(_,id)=>{
    const x=p.getX(id),z=p.getZ(id)
    return {id,xyz:[f.along(x,z),p.getY(id),f.across(x,z)],uv:uv?[uv.getX(id),uv.getY(id)]:[]}
  })
  function emit(point:typeof vertices[number]){
    if(point.id<0){
      const q=f.at(point.xyz[0],point.xyz[1],point.xyz[2])
      point.id=p.count+xyz.length/3
      xyz.push(q.x,q.y,q.z)
      st.push(...point.uv)
    }
    return point.id
  }
  for(let i=0;i<index.count;i+=3){
    const tri=[0,1,2].map(j=>vertices[index.getX(i+j)])
    let pieces=[tri]
    for(const box of boxes)pieces=pieces.flatMap(part=>subtract(part,box))
    for(const part of pieces)for(let j=2;j<part.length;j++)faces.push(emit(part[0]),emit(part[j-1]),emit(part[j]))
  }
  if(!xyz.length&&faces.length===index.count)return
  if(xyz.length){
    g.setAttribute('position',new T.Float32BufferAttribute([...p.array,...xyz],3))
    if(uv)g.setAttribute('uv',new T.Float32BufferAttribute([...uv.array,...st],2))
  }
  g.setIndex(faces)
}

function stairEntrance(k:Kit){
  const f=escalator,yaw=Math.atan2(f.u,f.v)
  const panel=(s:number,w:number,y:number,width:number,height:number,length:number,c:number)=>{
    const q=f.at(s,y,w)
    k.block(c,q.x,y,q.z,width,height,length,[0,yaw,0])
  }
  // Stainless comb plate and recessed grooves at J2. The upper
  // nosing is level across the full width, inside the two newels.
  panel(f.length,0,4.774,1.52,.048,.374,0x8b9395)
  panel(f.length-.149,0,4.799,1.477,.006,.043,0xe4af42)
  for(let j=-16;j<=16;j++)panel(f.length+.018,j*.043,4.799,.013,.004,.214,0x606864)
  panel(-.43,0,.9,1.96,.2,.93,0xb7b5a6)
  panel(-.89,0,3.24,2.04,5.35,.149,0x866f59)
  for(let i=-7;i<=7;i++)panel(-.8,.116*i,2.15,.031,2.29,.037,0x536566)
  for(const w of [-1,1]){
    const q=f.at((f.length-.9)*.5,3.33,w)
    subwayWall(k,q.x,q.y,q.z,.206,5.06,f.length+.94,yaw)
    panel((f.length-.9)*.5,w,5.88,.247,.105,f.length+1,0x506764)
  }
  panel(-.895,0,5.88,2.19,.108,.238,0x506764)
}

// Use an independent floor so the opening is supported before a streamed
// shell arrives. Only the covered end sits directly underneath traffic.
function subwayRamp(k:Kit,stone:T.Material){
  for(let i=1;i<subwayLine.length;i++){
    const a=subwayLine[i-1],b=subwayLine[i],dx=b.x-a.x,dz=b.z-a.z
    const len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,slope=(b.y-a.y)/len
    const yaw=Math.atan2(dx,dz),rot=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan(slope),yaw,0,'YXZ'))
    const covered=i<=4,back=covered?(i===1?.98:.52):.024,front=i<4?.52:.024
    const span=len+back+front,scale=Math.hypot(1,slope)
    const slab=(c:number|T.Material,w:number,lift:number,width:number,h:number,light=false)=>{
      const s=(len+front-back)/2
      k.form(box,c,[a.x+ux*s-uz*w,a.y+s*slope+lift-h*scale*.5,a.z+uz*s+ux*w],
        [width,h,span*scale],rot,0xffffff,light)
    }
    slab(stone,0,-.014,2.94,.168)
    // Narrow, inset tactile guide beside the continuous grab rails.
    slab(0xd9b455,-.74,-.006,.192,.026)
    for(const w of [-1,1]){
      const wallTop=covered?3.25:5.9
      const bottom=Math.min(a.y,b.y)-.27
      const t=(len+front-back)/2,x=a.x+ux*t-uz*w*1.465,z=a.z+uz*t+ux*w*1.465
      subwayWall(k,x,(bottom+wallTop)/2,z,.151,wallTop-bottom,span,yaw,i<=3)
      if(!covered)k.block(0x748c87,x,wallTop,z,.206,.088,span,[0,yaw,0])
      slab(0x4c636a,w*1.39,.152,.143,.192)
      slab(0x97aba9,w*1.37,.164,.092,.026)
      if(!covered){
        slab(0x477a8c,w*1.38,1.226,.035,.108)
        slab(0xd6b25f,w*1.38,1.277,.035,.038)
      }
      for(const h of [.631,.934])slab(metal,w*1.31,h,.049,.052)
      for(let j=0;j<len;j+=1.55){
        const u=w*1.35
        k.block(0x60746e,a.x+ux*j-uz*u,a.y+j*slope+.512,a.z+uz*j+ux*u,.062,.835,.057,[0,yaw,0])
      }
      if(covered)slab(0xffedd1,w*1.14,2.524,.095,.061,true)
    }
    if(i===4)subwayGallery(k,a.x,a.z,a.y+1.607,ux,uz)
    if(covered)slab(0x99978a,0,2.708,2.99,.151)
    if(i===1){
      k.block(0x5b706d,a.x-ux*.91,1.936,a.z-uz*.91,2.95,2.81,.115,[0,yaw,0])
      for(let j=-10;j<=10;j++)
        k.block(0x3f5857,a.x-ux*.833-uz*j*.134,1.925,a.z-uz*.833+ux*j*.134,.034,2.47,.033,[0,yaw,0])
    }
  }
  const q=ramp.at(8,4.62)
  k.block(0xadb4ab,q.x,q.y,q.z,3.02,2.57,.142,[0,Math.atan2(ramp.u,ramp.v),0])
}

function liftSteps(k:Kit){
  const f=liftApron,yaw=Math.atan2(f.u,f.v),run=(liftTop-liftToe)/4
  const piece=(color:number,s:number,y:number,w:number,width:number,height:number,length:number)=>{
    const p=f.at(s,y,w)
    k.block(color,p.x,p.y,p.z,width,height,length,[0,yaw,0])
  }
  for(let i=0;i<4;i++){
    const s=liftToe+i*run,y=liftDatum+liftTread*(i+1)
    piece(i%2?0xaea797:0x9a968d,s+.5*run,y-.108,0,2*liftWidth,.216,run+.002)
    piece(0xe6bb5e,s+.031,y+.003,0,2*liftWidth-.08,.006,.042)
  }
  piece(0x9c9892,(liftBack+liftTop)/2,liftLevel-.09,0,2*liftWidth,.18,liftBack-liftTop)
}

function coveredP1(k:Kit){
  const yaw=-Math.atan2(p1.v,p1.u)
  function panel(color:number,s:number,t:number,y:number,w:number,d:number,h:number){
    const p=p1.at(s,y,t)
    k.block(color,p.x,y,p.z,w,h,d,[0,yaw,0])
  }
  p1Lift(k)
  // A metal reveal at the court entrance and a 32 cm recess behind
  // the east pavement. The surveyed roof and structural corners stay.
  for(const t of [-.86,1.34]){
    panel(0x536369,-5.03,t,5.655,.18,.13,2.77)
    panel(0x919da1,-5.03,t,4.461,.22,.17,.38)
  }
  panel(0x536369,-5.03,.24,6.985,.19,2.34,.12)
  panel(0x687478,3.09,3.025,6.987,5.25,.50,.112)
  panel(0xbfc1b9,3.09,3.26,5.658,5.18,.12,2.77)
  panel(0x687478,5.66,3.025,5.658,.09,.50,2.77)
  panel(0x596769,3.09,3.17,4.453,5.20,.084,.40)
  for(let i=0;i<=5;i++)panel(0x839094,.53+i*1.022,3.18,5.798,.035,.05,2.34)
}

export function subwayMesh(k:Kit,e:Edge,stone:T.Material){
  const a=e.line[0]
  if(stationStair(e))stationWellMesh(k)
  if(e.kind===1&&Math.hypot(a.x+665.4,a.z-288.2)<.01){
    const {left:[x,z],right:[X,Z],cheek:[u,v,s,t]}=stationGate
    const yaw=Math.atan2(z-Z,X-x)
    // Tie the skew corner to the fixed cheek. No overhead frame:
    // this is the outdoor approach, not a second tunnel.
    k.form(box,stone,[(x+X)/2,12.530,(z+Z)/2],[Math.hypot(X-x,Z-z)+.84,.208,1.92],[0,yaw,0],0xacaba1)
    const length=Math.hypot(s-u,t-v),turn=Math.atan2(s-u,t-v)
    k.block(0xa19e94,(u+s)/2,13.113,(v+t)/2,.142,1.098,length,[0,turn,0])
    k.block(metal,(u+s)/2,13.67,(v+t)/2,.154,.077,length+.016,[0,turn,0])
  }
  if(e.kind===23){
    const rails=podiumRampRails(e)
    for(const [i,[p,q]] of rails.entries()){
      podiumWall(k,p,q,i<rails.length/2?-1:1)
      // Support the outer corner beyond the end of both rectangular
      // slabs. The inner corner already bears on their overlap.
      const j=i%(e.line.length-1)+1
      if(j+1>=e.line.length)continue
      const a=e.line[j-1],b=e.line[j],c=e.line[j+1]
      const h=Math.hypot(b.x-a.x,b.z-a.z),u=(b.x-a.x)/h,v=(b.z-a.z)/h
      const along=(q.x-b.x)*u+(q.z-b.z)*v,across=(q.z-b.z)*u-(q.x-b.x)*v
      if(along>.17&&(q.x-b.x)*(c.x-b.x)+(q.z-b.z)*(c.z-b.z)<0)
        k.block(0x838c89,(q.x+b.x)/2,b.y-.172,(q.z+b.z)/2,along+.082,.30,Math.abs(across)+.082,[0,-Math.atan2(v,u),0])
    }
  }
  if(e.kind===1&&Math.hypot(a.x+599,a.z-262.7)<.01)chathamVent(k)
  if(e.kind===1&&Math.hypot(a.x+661.2,a.z-377.8)<.01)coveredP1(k)
  // The J2 threshold uses the continuous street paving and tactile
  // studs. A generic stair would bury a rail and a nosing in the path.
  if(e.kind===12&&j2Threshold(e.line))return true
  if(liftApproach(e.line)){
    if(e.kind===12)liftSteps(k)
    return true
  }
  if(e.kind===1&&a.y===stationLanding&&Math.abs(stationFlight.along(a.x,a.z)-stationFlight.length)<.02){
    stationTerrace(k,stone)
    return true
  }
  if(e.kind===8&&Math.hypot(a.x-escalator.x,a.z-escalator.z)<.05)stairEntrance(k)
  if(e.kind===11&&Math.hypot(a.x-subwayLine[0].x,a.z-subwayLine[0].z)<.05){
    subwayRamp(k,stone)
    return true
  }
  return false
}
