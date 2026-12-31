import type {Pattern} from './personShape.ts'
import {headOf,type Appearance} from '../avatar.ts'
import {chart} from './skinChart.ts'

export const femaleSkin=(a:Appearance)=>a.body?headOf(a)===2:!!(a.face%2)

// Both halves of the head share their midline vertices. Each half has
// its own photographic data. Keep natural asymmetry through morphs.
const table=atob(chart)
const UV=new DataView(Uint8Array.from(table,c=>c.charCodeAt(0)).buffer)
export function skinCoordinates(k:Pattern,a:Appearance){
  const base=femaleSkin(a)?4:0
  return (i:number,side:number,v:number)=>{
    const at=base+8*i+(side>0?0:UV.byteLength/2)
    k.skinUV[v*2]=UV.getUint16(at,true)/65535
    k.skinUV[v*2+1]=UV.getUint16(at+2,true)/65535
  }
}
