import * as T from 'three'
import { box, metal, type Kit, type V, type Surface } from '../model'
import { distance, type Atlas, type P } from './atlas'

// Along Shelley Street several survey nodes belong to the lower road layer.
// Lift all incident ends together so streets, guided walks and manual steps join.
export function alignShelley(atlas:Atlas){
  const heights=new Map<number,number>()
  for(const e of atlas.paths.edges){
    if(!(e.flags&2))continue
    const {x}=e.line[0]
    if(x<1689||x>1743)continue
    for(const p of e.line){
      if(p.z< -1351||p.z> -1290)continue
      const floor=atlas.ground(p.x,p.z)+.25
      if(floor>p.y)heights.set(p===e.line[0]?e.a:e.b,floor)
    }
  }
  // Blend back onto the pavement at Staunton Street and Elgin Street.
  for(const [x,z,r] of [[1701.5,-1303.7,.8],[1745.6,-1351,1.4]]){
    for(const e of atlas.paths.nearby(x,z)){
      for(const [p,node] of [[e.line[0],e.a],[e.line.at(-1)!,e.b]] as const){
        if(Math.hypot(p.x-x,p.z-z)<r)heights.set(node,Math.max(p.y,atlas.ground(p.x,p.z)))
      }
    }
  }
  for(const e of atlas.paths.edges){
    if(!heights.has(e.a)&&!heights.has(e.b))continue
    const a=e.line[0],b=e.line.at(-1)!
    a.y=heights.get(e.a)??a.y
    b.y=heights.get(e.b)??b.y
    e.length=e.line.slice(1).reduce((sum,p,i)=>sum+distance(e.line[i],p),0)
  }
}

// Retain the measured centre lines. Keep the roof structure outside both
// walking tracks, with an open lower face and clear headroom at every rib.
export function coveredWalk(k:Kit,a:P,b:P,w:number){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,h=Math.hypot(dx,dz)
  const length=Math.hypot(h,dy),yaw=Math.atan2(dx,dz),slope=Math.atan2(dy,h)
  const rot=new T.Quaternion().setFromEuler(new T.Euler(-slope,yaw,0,'YXZ'))
  const level:V=[0,yaw,0]
  const point=(u:number,y:number,t:number):V=>[a.x+dx*t+u*dz/h,a.y+dy*t+y,a.z+dz*t-u*dx/h]
  const beam=(mat:Surface,u:number,y:number,width:number,height:number,lit=false)=>
    k.form(box,mat,point(u,y,.5),[width,height,length+.032],rot,0xffffff,lit)
  const fixture=(mat:Surface,u:number,y:number,t:number,width:number,height:number,depth:number,lit=false)=>
    k.form(box,mat,point(u,y,t),[width,height,depth],level,0xffffff,lit)
  const green=0x659485,edge=0x345d57,trim=0xd9d9c6,half=w*.5
  const rising=Math.abs(dy/h)>.205
  beam(0x404949,0,rising?-.258:-.159,w,.29)
  if(rising){
    const n=Math.max(1,Math.ceil(Math.abs(dy)/.168))
    const down=Math.sign(dy)
    for(let i=0;i<n;i++){
      const t=(i+.5)/n
      fixture(0x656e70,0,-.112,t,w-.12,.229,h/n+.009)
      fixture(0xe9b236,0,.006,t-down*(.5-.017*n/h)/n,w-.18,.01,.034)
      fixture(0x38434a,0,.006,t-down*(.5-.051*n/h)/n,w-.25,.01,.014)
    }
  }else {
    beam(0x757f7d,0,-.019,w-.135,.05)
    const n=Math.ceil(length/.52)
    for(let i=1;i<n;i++)k.form(box,0x363c40,point(0,.008,i/n),[w-.21,.006,.012],rot)
  }
  for(const sign of [-1,1]){
    const side=sign*(half-.065)
    beam(0x7d8b87,side,.381,.133,.824)
    beam(0x455455,side,.135,.151,.308)
    beam(metal,side,.818,.152,.11)
    beam(trim,side,.915,.088,.112)
    beam(0x1a2022,side,1,.143,.08)
    beam(0xffe6b9,side-sign*.081,.239,.014,.032,true)
    beam(0xe8ae31,side-sign*.125,rising?.096:.012,.036,.009)
    beam(edge,sign*(half+.182),2.716,.118,.184)
    beam(green,sign*(half+.196),2.824,.149,.072)
    beam(0x202f33,sign*(half-.157),2.884,.128,.081)
    beam(0xffefce,sign*(half-.157),2.836,.063,.025,true)
    for(const t of [0,1]){
      fixture(0x435453,side,.52,t,.186,.839,.211)
      fixture(metal,side,.96,t,.172,.093,.226)
      fixture(0x162627,side,.657,t,.2,.187,.246)
      fixture(0x75eda3,side,.656,t,.102,.043,.251,true)
      fixture(0xdb4d32,side,.825,t,.198,.082,.102)
    }
  }
  const reach=half+.22
  // Shallow curved aluminium canopy on transverse, haunched steel frames.
  const crown=(u:number)=>3.111-.283*(u/reach)**2
  for(let i=0;i<8;i++){
    const l=reach*(i/4-1),r=l+reach/4,u=(l+r)*.5
    const angle=Math.atan2((crown(r)-crown(l))*Math.cos(slope),r-l)
    const q=rot.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle))
    k.form(box,i%2?0xa1b8ab:0xa9bfb1,point(u,(crown(l)+crown(r))*.5,.5),
      [(r-l)/Math.cos(angle)+.016,.064,length+.095],q)
  }
  beam(green,0,3.146,.12,.051)
  const spans=Math.max(1,Math.round(h/4.65))
  const board=a.x<1530?['半山','Mid-Levels']:a.x>1748&&a.x<1751?['堅道','Caine Road']:a.x>1946?['羅便臣道','Robinson Road']:null
  if(board&&typeof document!=='undefined'){
    const t=(.18+(h-.36)*(a.x>1748&&a.x<1751?2:1)/spans)/h
    const width=Math.min(1.7,w-.32)
    fixture(edge,0,2.488,t,width+.064,.421,.117)
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=128
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='#135952';ctx.fillRect(0,0,512,128)
    ctx.strokeStyle=ctx.fillStyle='#f7f5dd';ctx.lineWidth=3
    ctx.strokeRect(5,5,502,118)
    ctx.textAlign='center'
    ctx.font='600 53px sans-serif';ctx.fillText(board[0],299,62,376)
    ctx.font='600 43px Arial';ctx.fillText(board[1],299,109,375)
    ctx.lineWidth=11;ctx.beginPath()
    ctx.moveTo(34,64);ctx.lineTo(66,31);ctx.lineTo(98,64)
    ctx.moveTo(66,31);ctx.lineTo(66,103);ctx.stroke()
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const sign=new T.Mesh(new T.PlaneGeometry(width,.38),new T.MeshBasicMaterial({map}))
    sign.position.set(...point(0,2.488,t-.061/h))
    sign.rotation.y=yaw+Math.PI
    k.root.add(sign)
  }
  for(let i=0;i<=spans;i++){
    const t=(.18+(h-.36)*i/spans)/h
    fixture(edge,0,2.717,t,reach*2,.096,.116)
    fixture(green,0,2.775,t,reach*2,.043,.117)
    for(const sign of [-1,1]){
      const side=sign*(half+.024)
      fixture(green,side,1.366,t,.116,2.72,.119)
      fixture(edge,side,.141,t,.16,.384,.181)
      fixture(edge,side,2.51,t,.144,.207,.175)
      const p=point(side,2.408,t),q=point(side-sign*.331,2.69,t)
      k.line(green,p,q,.035)
      fixture(trim,side-sign*.093,2.59,t,.042,.06,.158)
    }
  }
}
