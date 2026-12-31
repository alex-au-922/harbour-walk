import {places as all,place as lookup} from './city.ts'
import {bayOnly} from './edition.ts'

export const bay=bayOnly||(typeof location!=='undefined'&&new URLSearchParams(location.search).get('area')==='bay')
import {coastArea} from './bounds.ts'
export {coastArea}
export const places=bay?all.filter(p=>coastArea(p.x,p.z)):all
export function place(id:string){
  const p=lookup(id)
  return !bay||coastArea(p.x,p.z)?p:all[0]
}
// The ridgeline, skyline and elevation are shared, even in the small edition.
const trimmed=new Set(['layers','paths','walls','trees','fronts','shore'])
export const assetURL=(file:string)=>'/city/'+(bay&&trimmed.has(file)?'bay/':'')+file+'.bin'

