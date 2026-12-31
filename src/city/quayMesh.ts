import * as T from 'three'
import { type Kit, type V, make, metal } from '../model'
import { aperture, terrace, quayPosts, quayPairs, quayRadius, upper, inTerrace } from './deck.ts'
import type {Atlas} from './atlas.ts'

// The public pier is below the lookout. The stairs, paired white columns,
// berth bands and louvres follow CCIDA location 01835 A–F. Bay spacing
// and letter positions are estimates fitted to this deck's survey rim.
const under=upper-.71,ivory=0xe0e1db
type XY=[number,number]
const glass=new T.MeshStandardMaterial({color:0x99c8c8,roughness:.18,transparent:true,opacity:.31,depthWrite:false})
let pane:T.BoxGeometry|undefined

export function quayGlass(k:Kit,at:(t:number,u:number,h:number)=>V,u:number,run:number,level:V){
  const count=8
  if(!pane){
    // Vertical pane joints at both landings. Rotating a rectangular slab
    // instead would leave a glass corner overhanging the upper pavement.
    const delta=(at(1,u,0)[1]-at(0,u,0)[1])/count
    pane=new T.BoxGeometry(.031,.933,run/count-.009)
    const p=pane.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+p.getZ(i)*delta/(run/count))
    pane.computeVertexNormals()
  }
  for(let j=0;j<count;j++)k.form(pane,glass,at((j+.5)/count,u,.582),[1,1,1],level)
  for(let j=0;j<=count;j++)k.line(0x6a8f92,at(j/count,u,.13),at(j/count,u,1.043),.011)
  k.line(metal,at(0,u,1.05),at(1,u,1.05),.032)
}

// Cross sections of the real outline, including both stair voids. Where
// the two street alignments meet, cut the ceiling battens at their mitre.
function frame([x,z]:XY,[a,b]:XY){
  const L=Math.hypot(a-x,b-z),dx=(a-x)/L,dz=(b-z)/L
  const nx=dx>0?-dz:dz,nz=dx>0?dx:-dx
  return {dx,dz,nx,nz,d:x*nx+z*nz}
}
const straight=frame([-123.51,-58.35],[-1.37,-68.33])
const turn=frame([26.13,-9.8],[12.02,-59.82])
function louvres(k:Kit,f:typeof turn,g:typeof turn){
  const {dx,dz,nx,nz}=f
  const at=(u:number,v:number):XY=>[u*dx+v*nx,u*dz+v*nz]
  const outlines=[terrace,aperture].map(loop=>loop.map(([x,z])=>[x*dx+z*dz,x*nx+z*nz]))
  const ends=outlines[0].map(p=>p[0]),start=Math.min(...ends),stop=Math.max(...ends)
  const angle:V=[0,Math.atan2(nx,nz),0]
  for(let n=0,u=start+.14;u<stop;u+=.27,n++){
    const cuts:number[]=[]
    for(const loop of outlines){
      for(let i=0;i<loop.length;i++){
        const [a,b]=loop[i],[c,d]=loop[(i+1)%loop.length]
        if((u<a)!==(u<c))cuts.push(b+(d-b)*(u-a)/(c-a))
      }
    }
    cuts.sort((a,b)=>a-b)
    const mitre=(f.d-g.d+u*(dx*g.nx+dz*g.nz))/(1-nx*g.nx-nz*g.nz)
    for(let j=1;j<cuts.length;j+=2){
      const a=cuts[j-1]+.23,b=Math.min(cuts[j],mitre)-.14
      if(b-a<.6)continue
      const [x,z]=at(u,(a+b)/2)
      if(!inTerrace(x,z)||!inTerrace(...at(u-.028,a))||!inTerrace(...at(u+.028,a))||
        !inTerrace(...at(u-.028,b))||!inTerrace(...at(u+.028,b)))continue
      k.block(0xbabbb6,x,under-.069,z,.056,.164,b-a,angle)
      if(n%18===9&&b-a>4){
        const [px,pz]=at(u+.131,a+2.34)
        k.block(0x737773,px,under-.04,pz,.145,.09,1.78,angle)
        k.lit(0xfff4d9,px,under-.089,pz,.095,.032,1.68,angle)
      }
    }
  }
}

function berthSigns(k:Kit){
  // A single small atlas for the six hanging numbers. Face into both
  // directions of travel as well as the landward side of each pair.
  const atlas=document.createElement('canvas')
  atlas.width=512;atlas.height=768
  const ctx=atlas.getContext('2d')!
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 104px serif'
  const corners:number[]=[],uv:number[]=[],triangles:number[]=[]
  for(const {a:[ax,az],b:[bx,bz],n} of quayPairs){
    if(!n)continue
    const x=(ax+bx)/2,z=(az+bz)/2,L=Math.hypot(bx-ax,bz-az)
    const ux=(bx-ax)/L,uz=(bz-az)/L,half=L/2+.388
    const y=under-.594
    k.block(0x303133,x,y,z,half*2,.72,.778,[0,-Math.atan2(uz,ux),0])
    const row=128*(n-1)
    for(const side of [0,1]){
      ctx.fillStyle=side?'#202121':'#faf7ef'
      ctx.fillRect(side*256,row,256,128)
      ctx.fillStyle=side?'#faf7ef':'#202121'
      ctx.fillText(String(n),side*256+128,row+70)
    }
    for(const s of [-1,1])for(const end of [0,1]){
      const dx=(end?uz:ux)*s,dz=(end?-ux:uz)*s
      const w=end?.391:half,d=end?half+.005:.394
      const i=corners.length/3
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        corners.push(x+dx*w*a-dz*d,y+.354*b,z+dz*w*a+dx*d)
        uv.push((end*256+128+a*(end?63:126))/512,1-(row+64-62*b)/768)
      }
      triangles.push(i,i+1,i+2,i,i+2,i+3)
    }
  }
  const texture=new T.CanvasTexture(atlas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(corners,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(triangles)
  make(k.root,geometry,new T.MeshBasicMaterial({map:texture})).name='Public pier berths'
}

export function quayStructure(k:Kit,atlas:Pick<Atlas,'ground'>){
  for(const [x,z] of quayPosts){
    const h=atlas.ground(x,z)
    k.line(ivory,[x,h-.21,z],[x,under+.05,z],quayRadius)
    k.line(0x626564,[x,h-.19,z],[x,h+.144,z],quayRadius+.013)
    k.line(0xc7c8bd,[x,under-.207,z],[x,under+.031,z],quayRadius+.051)
  }
  for(const {a,b} of quayPairs){
    const yaw=-Math.atan2(b[1]-a[1],b[0]-a[0])
    k.block(0xb2b5af,(a[0]+b[0])/2,under-.097,(a[1]+b[1])/2,2.23,.261,.877,[0,yaw,0])
  }
  berthSigns(k)
  louvres(k,straight,turn)
  louvres(k,turn,straight)
}
