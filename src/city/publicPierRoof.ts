import * as T from 'three'
import type {Kit,V} from '../model.ts'
import {canopyLength,canopyRadius,postOffset,sides} from './publicPierSite.ts'

const rib=new T.CylinderGeometry(1,1,1,6)
const crown=(x:number)=>11.31-.049*x*x
const chord=(x:number)=>9.47+.025*x*x
export const concrete=0xd5d2c5,steel=0x869799,trim=0x607378

export function canopy(k:Kit,details:Kit){
  const arc=Array.from({length:9},(_,i)=>(i-4)*1.29)
  const length=canopyLength
  const glass=new T.MeshPhongMaterial({color:0x98bfc7,transparent:true,opacity:.35,
    specular:0xdfe9f0,shininess:44,side:T.DoubleSide,depthWrite:false})
  glass.forceSinglePass=true
  const bar=(a:V,b:V,r=.049)=>k.line(steel,a,b,r,rib)
  for(let i=0;i<arc.length;i++){
    const x=arc[i],h=crown(x)
    bar([x,h,0],[x,h,length],.067)
    if(!i)continue
    const a=arc[i-1],b=crown(a),w=Math.hypot(x-a,h-b)
    k.block(glass,(x+a)*.5,(h+b)*.5,length/2,w,.026,length,[0,0,Math.atan2(h-b,x-a)])
  }
  for(let v=0;v<=length;v+=3){
    for(let i=1;i<arc.length;i++){
      const a=arc[i-1],b=arc[i]
      bar([a,crown(a),v],[b,crown(b),v],.057)
      bar([a,chord(a),v],[b,chord(b),v])
      if(i%2===0&&i<8&&(v>0||i!==4))bar([b,chord(b),v],[b,crown(b),v],.034)
    }
    for(const side of sides){
      bar([side*5.15,9.95,v],[side*2.58,crown(2.58),v],.043)
      if(v%6===3){
        const x=side*3.8
        details.line(trim,[x,chord(x)+.05,v],[x,chord(x)-.14,v],.172)
        details.bulb(x,chord(x)-.152,v,.108,0xffe7bd,2.41,.78)
      }
    }
  }
  // Two solid, upswept wings over the outer galleries.
  const shape=new T.Shape()
  shape.moveTo(-.55,0);shape.lineTo(canopyRadius-postOffset,1.18);shape.lineTo(canopyRadius-postOffset,.94)
  shape.lineTo(.49,-.72);shape.lineTo(-.55,-.72);shape.closePath()
  const wing=new T.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false})
  for(const side of sides){
    k.form(wing,concrete,[side*postOffset,9.94,side>0?0:length],[1,1,1],[0,side>0?0:Math.PI,0])
    k.block(0x91a3a4,side*canopyRadius,11.1,length/2,.094,.174,length)
    k.block(trim,side*4.45,9.69,length/2,.113,.179,length)
    for(let v=0;v<length;v+=1.5)details.block(0xa59e8f,side*4.48,9.49,v+.08,.022,.58,.031)
  }
  bar([0,10.73,.24],[0,11.31,.24])
  k.line(0xe3e2d9,[0,10.34,.194],[0,10.34,.286],.584,new T.CylinderGeometry(1,1,1,32))

  // Turn the same pair of profiles round the seaward end. The white
  // perimeter beam and glass meet above the last benches, with no gable
  // closing the view back through the canopy. TDOP T11-SW-B, Jan 2025.
  const sweep=(profile:T.Vector2[])=>new T.LatheGeometry(profile.reverse(),24,-Math.PI/2,Math.PI)
  k.form(sweep(shape.getPoints().map(p=>new T.Vector2(postOffset+p.x,9.94+p.y))),concrete,[0,0,length])
  k.form(sweep(arc.slice(4).map(r=>new T.Vector2(r,crown(r)))),glass,[0,0,length])
  function polar(r:number,y:number,i:number):V{
    const angle=(i-12)*Math.PI/24
    return [r*Math.sin(angle),y,length+r*Math.cos(angle)]
  }
  for(let i=1;i<=24;i++){
    k.line(0x91a3a4,polar(canopyRadius,11.1,i-1),polar(canopyRadius,11.1,i),.084,rib)
    k.line(trim,polar(4.45,9.69,i-1),polar(4.45,9.69,i),.082,rib)
    for(let j=1;j<=4;j++){
      const r=arc[4+j],a=arc[3+j]
      bar(polar(r,crown(r),i-1),polar(r,crown(r),i),.053)
      if(i%4||i===24)continue
      bar(polar(a,crown(a),i),polar(r,crown(r),i),.061)
      bar(polar(a,chord(a),i),polar(r,chord(r),i))
      if(j===2)bar(polar(r,crown(r),i),polar(r,chord(r),i),.034)
    }
  }
}
