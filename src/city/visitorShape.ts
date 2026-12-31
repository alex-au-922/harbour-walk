import type {TypedArray} from 'three'
import {fringeShade} from './skin.ts'
import {visitorGarment} from './visitorGarment.ts'

export type VisitorShape={
  key:number
  slingEase?:number
  aperture?:[number,number]
  fringe:{data:Uint8Array,width:number,height:number}
  index:TypedArray
  attributes:[string,TypedArray,number,boolean][]
}

// This short-lived worker receives an index into a fixed, local wardrobe.
// No player appearances, positions or room state enter the worker.
self.onmessage=({data:key}:MessageEvent<number>)=>{
  const geometry=visitorGarment(key)
  const {data,width,height}=fringeShade(geometry).image
  if(!(data instanceof Uint8Array))throw new TypeError('Unexpected fringe texture')
  const result:VisitorShape={key,slingEase:geometry.userData.slingEase,aperture:geometry.userData.aperture,fringe:{data,width,height},
    index:geometry.index!.array,attributes:[]}
  const transfer=[result.index.buffer,data.buffer]
  for(const [name,a] of Object.entries(geometry.attributes)){
    result.attributes.push([name,a.array,a.itemSize,a.normalized])
    transfer.push(a.array.buffer)
  }
  self.postMessage(result,{transfer:transfer as ArrayBuffer[]})
}
