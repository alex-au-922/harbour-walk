import { canopyPosts, timetables, streetLamps } from './fixtures.ts'
import * as T from 'three'
import type {Atlas} from './atlas'
import {Kit,shade,type V} from '../model'
import {gridCanvas} from './surface'
import { pierInterior } from './pierInterior'
import { kiosks } from './kiosks'

type Plate=(t:T.Material,x:number,y:number,z:number,w:number,h:number,a:number)=>void
type Board=(zh:string,en:string,bg:string,ink:string,arrow?:string,wide?:boolean)=>T.Material

function timetable(){
  const c=gridCanvas(512,752)
  c.fillStyle='#e8e5dc';c.fillRect(0,0,512,752)
  c.fillStyle='#075544';c.fillRect(0,0,512,123)
  c.fillStyle='#ffffff';c.font='bold 48px sans-serif'
  c.fillText('天星小輪',24,59)
  c.font='500 25px sans-serif';c.fillText('STAR FERRY   /   Tsim Sha Tsui',24,98)
  for(const [i,zh,en,colour] of [[0,'往中環','To Central','#247e55'],[1,'往灣仔','To Wan Chai','#366277']] as const){
    const y=158+i*242
    c.fillStyle=colour;c.fillRect(16,y,480,82)
    c.font='bold 34px sans-serif';c.fillStyle='white';c.fillText(zh,42,y+54)
    c.font='500 25px sans-serif';c.fillText(en,223,y+53)
    for(let j=0;j<4;j++){
      c.fillStyle='#c0ccce';c.fillRect(24,y+103+j*32,462,1)
      for(let l=0;l<4;l++){
        c.fillStyle='#616b69';c.fillRect(26+l*123,y+113+j*32,75+17*Math.cos(j*2+l),5)
      }
    }
  }
  c.font='bold 25px sans-serif';c.fillStyle='#1c3939';c.fillText('小心上落　　Mind the step',23,696)
  const map=new T.CanvasTexture(c.canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshBasicMaterial({map})
}

// Horizontal roof outlines follow the sampled model. Edge trims, notices,
// lights, queues, guides and paving are individual, estimated additions.
export function forecourt(group:T.Group,k:Kit,atlas:Atlas,plate:Plate,board:Board){
  pierInterior(group,atlas)
  kiosks(group)
  const eaves=(points:number[],height:number,depth:number,low=false)=>{
    const start=height-depth
    for(let i=2;i<points.length;i+=2){
      const x=points[i-2],z=points[i-1],dx=points[i]-x,dz=points[i+1]-z
      const len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx)
      const angle:V=[0,yaw,0]
      const band=(y:number,w:number,d:number,t:number)=>k.block(t,x+.5*dx,y,z+.5*dz,len+.031,w,d,angle)
      band(height-.017,.062,.133,0xa3a9a3)
      band(start+.087,.111,.139,low?0x0c6255:0x88a39b)
      band(start+.008,.052,.108,0x344843)
      band(start-.019,.018,.13,0xc8c0a6)
      const n=Math.max(1,Math.round(len/(low?1.58:1.46)))
      for(let j=0;j<n;j++){
        const a=x+j*dx/n,b=z+j*dz/n
        k.block(0x838880,a,height-.437*depth,b,.021,depth*.81,.096,angle)
        if(!low){
          for(const off of [-1,1]){
            const u=a+dx/(2*n),v=b+dz/(2*n)
            k.block(0x87897e,u,height-.34+off*.069,v,.71,.03,.1,angle)
          }
        }
      }
    }
  }
  eaves([35.03,15.08,36.92,16.88,37.88,17.33,38.97,17.33,43.7,14.96,48.26,13.46,53.14,12.72,55.65,12.67,60.65,13.22,63.08,13.81,65.43,14.61,69.82,16.75,73.65,19.48,76.98,22.88],7.367,.242,true)
  eaves([68.19,24.99,73.01,15.04,61.51,9.47,56.68,19.43,56.11,19.16,52.99,25.62,65.68,31.76,68.81,25.29,68.19,24.99],9.54,.973)
  eaves([66.11,40.44,94.34,75.17],9.54,.784)
  for(const [i,[x,z]] of canopyPosts.entries()){
    const y=atlas.ground(x,z)
    shade(group,x,z,2.83,2.95,.756,y+.018)
    const band=(bottom:number,top:number,r:number,colour:number)=>k.line(colour,[x,bottom,z],[x,top,z],r)
    band(y-.075,y+.32,.351,0x50594f)
    band(y+.32,y+.83,.346,0x30535a)
    band(y+.83,y+.91,.346,0xd5ba68)
    // A complete shaft and spreader support the roof even before the
    // detailed column model arrives. Match the two different soffits.
    band(y+.88,8.27,.339,0xbfc2b2)
    band(8.258,i<6?8.64:8.54,.365,0xbebcad)
    band(8.238,8.275,.377,0x7d8986)
    band(5.842,5.915,.342,0x576967)
    if(i>=5)continue
    const ax=x-.332,az=z-.146
    k.line(0x8d9997,[ax,y-.02,az],[ax,8.513,az],.051)
    for(let j=0;j<3;j++)k.line(0x4d5753,[ax,4.61+j*1.51,az],[ax,4.66+j*1.51,az],.058)
  }
  const info=timetable()
  for(const [x,z,yaw] of timetables){
    const y=atlas.ground(x,z)
    k.block(0x34514f,x,y+1.263,z,.89,1.323,.083,[0,yaw,0])
    plate(info,x+.106*Math.sin(yaw),y+1.263,z+.106*Math.cos(yaw),.836,1.223,yaw)
    for(const u of [-1,1]){
      const a=x+u*.467*Math.cos(yaw),b=z-u*.467*Math.sin(yaw)
      k.line(0x2f4242,[a,y-.035,b],[a,y+2.025,b],.036)
    }
    k.block(0x305a58,x,y+2.06,z,1.17,.114,.34,[0,yaw,0])
    k.lit(0xffecc5,x+.12*Math.sin(yaw),y+1.989,z+.12*Math.cos(yaw),.97,.046,.052,[0,yaw,0])
    shade(group,x,z,1.93,.94,.583,y+.013)
  }
  const taxi=board('的士站','TAXI STAND','#42322f','#fffcda','↓')
  plate(taxi,56.86,7.84,27.702,3.27,.702,-.451)
  for(const u of [-1,1])k.line(0x414b49,[56.91+u*.981,8.61,27.6+.474*u],[56.91+u*.981,8.148,27.6+.474*u],.025)
  const taxis=board('請在此排隊','Please queue here','#9f4134','#fefcd8')
  plate(taxis,54.88,6.014,25.902,1.55,.372,-.68)

  // Ribbed guidance paving and studs are geometry at street level.
  const stud=new T.CylinderGeometry(.012,.015,.007,8)
  const strip=(x:number,z:number,ax:number,az:number)=>{
    const dx=ax-x,dz=az-z,d=Math.hypot(dx,dz),n=Math.round(d/.303)
    const a=-Math.atan2(dz,dx),rotation:V=[0,a,0]
    for(let i=0;i<n;i++){
      const u=x+dx*(i+.5)/n,v=z+dz*(i+.5)/n,y=atlas.ground(u,v)
      k.block(0x998051,u,y+.007,v,d/n-.006,.031,.306,rotation)
      if(i>0&&i<n-1)for(let q=-1;q<=1;q++){
        k.block(0xcca15a,u-Math.sin(-a)*q*.088,y+.028,v+Math.cos(a)*q*.088,.256,.012,.038,rotation)
      }else for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++){
        k.form(stud,0xcca15a,[u+.057*(q*dx-r*dz)/d,y+.026,v+.057*(r*dx+q*dz)/d])
      }
    }
  }
  strip(19.4,34.72,26.33,28.11);strip(26.33,28.11,31.93,22.82)
  strip(31.93,22.82,39.12,16.53);strip(39.12,16.53,48.51,11.98)
  strip(32.02,22.99,37.52,27.942)
  const collar=new T.CircleGeometry(1,20).rotateX(-Math.PI/2)
  for(const [x,z] of streetLamps){
    const y=atlas.ground(x,z)
    k.form(collar,0x54514b,[x,y+.012,z],[.241,1,.241])
    shade(group,x,z,1.88,1.88,.62,y+.018)
  }
}

