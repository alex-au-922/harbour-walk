import * as T from 'three'
import {box,metal,type Kit,type V} from '../model'
import type {Atlas} from './atlas.ts'
import {oceanEnd,oceanLevel,oceanPoint,oceanRuns,oceanSide,oceanYaw} from './oceanStair.ts'

const at=(u:number,v:number,y:number):V=>{
  const p=oceanPoint(u,v)
  return [p.x,y,p.z]
}
export function oceanSteps(k:Kit,atlas:Atlas,stone:T.Material){
  const level=(u:number,v:number)=>oceanLevel(atlas,u,v)
  function slab(a:number,b:number,start:number,end:number,tread:boolean){
    const u=(a+b)/2,h1=level(a,end),h2=level(b,end),h=(h1+h2)/2
    const tilt=Math.atan2(h2-h1,b-a),width=Math.hypot(b-a,h2-h1)
    const facing=new T.Quaternion().setFromEuler(new T.Euler(0,oceanYaw,tilt,'YXZ'))
    const atHeight=(v:number,y:number)=>at(u-y*Math.sin(tilt),v,h+y*Math.cos(tilt))
    // Overlap the riser by 1 mm so independent float transforms cannot
    // expose a seam at the exact junction between a flight and a landing.
    k.form(box,stone,atHeight((start+end)/2-.0005,-.13),[width,.26,end-start+.001],facing,0xaea797)
    if(tread)k.form(box,0x635c53,atHeight(start+.045,.002),[width,.004,.035],facing)
  }
  const rail=(u:number,v:number)=>at(u,v,level(u,v)+.98)
  for(const [i,[a,b,,n]] of oceanRuns.entries()){
    const end=oceanRuns[i+1]?.[0]??oceanEnd
    for(let j=0;j<n;j++){
      const start=a+(b-a)*j/n,finish=a+(b-a)*(j+1)/n
      // The front step follows the change of crossfall on the forecourt.
      if(!i){
        slab(-oceanSide,.8,start,finish,true)
        slab(.8,oceanSide,start,finish,true)
      }else slab(-oceanSide,oceanSide,start,finish,true)
    }
    slab(-oceanSide,oceanSide,b,end,false)
    for(const u of [-oceanSide,oceanSide]){
      k.line(metal,rail(u,a),rail(u,b),.035)
      k.line(metal,rail(u,b),rail(u,end),.035)
      for(const v of [a,(a+b)/2,b,(b+end)/2]){
        k.line(metal,at(u,v,level(u,v)-.03),rail(u,v),.029)
      }
    }
  }
  // The mall interior is outside this walk. End with visible brass stanchions.
  for(let i=0;i<=4;i++){
    const u=oceanSide*(i/2-1),v=oceanEnd
    k.line(0xb59458,at(u,v,level(u,v)),rail(u,v),.04)
    k.orb(0xc3a571,...rail(u,v),.073)
    if(i)k.line(0x8c2026,rail(u-oceanSide/2,v),rail(u,v),.035)
  }
}
