import {fitArcadeFootings} from './cultureArcade.ts'
import {fitGardenBlock,gardenBarriers} from './pierGardenWalls.ts'
import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// Small independent survey parts in the two gardens between Central piers.
// Bounds of the stone plinths in world metres, with the major axis towards
// the quay. Keep the larger round plinth clear of both paths beside it.
export const quayStones:[string,number,number,number,number,number][]=[
  ['11-sw-8b/B343791650001063A0',1140.56,-680.185,.87,1.215,.017],
  ['11-sw-8b/B343861649701063A0',1133.66,-682.195,.87,1.215,.017],
  ['11-sw-8b/B343931649601063A0',1126.50,-684.375,.93,1.30,.017],
  ['11-sw-8b/B344021649301063A0',1117.75,-686.875,1.78,1.89,-.384],
  ['11-sw-8b/B344111649101063A0',1108.895,-689.355,1.012,1.20,-.035],
  ['11-sw-9a/B345641644001063A0',955.38,-740,.97,1.234,.262],
  ['11-sw-9a/B345711643701063A0',948.375,-742.75,.97,1.234,.262],
  ['11-sw-9a/B345781643501063A0',941.5,-745.44,.88,1.335,.279],
  ['11-sw-9a/B345951642801063A0',924.5,-752.125,.97,1.234,.262],
  ['11-sw-9a/B346021642501063A0',917.56,-754.815,.97,1.234,.262],
  ['11-sw-9a/B346091642201063A0',910.815,-757.50,.88,1.50,.279]
]
const keys=new Set(quayStones.map(([key])=>key))

export function fitQuayStone(key:string,p:Float32Array,atlas:Atlas){
  fitGardenBlock(key,p,atlas)
  fitArcadeFootings(key,p,atlas)
  // Hankow Road / Salisbury Road. The corner skirt on the south face
  // is up to 13.4 cm above the pavement. Extend just the low masonry
  // ring across all four survey groups, preserving the level window sill.
  if(key.endsWith('B356631735402063A0')){
    for(let i=0;i<p.length;i+=3)
      if(p[i+2]<146&&p[i+1]<4.02)p[i+1]=Math.min(p[i+1],atlas.ground(p[i],p[i+2])-.062)
    return
  }
  if(!keys.has(key))return
  // Original bases are 0.3–1.2 m above the triangulated park. Keep the
  // coping level and extend just the bottom ring down the grassy slope.
  let low=Infinity,crest=-Infinity
  for(let i=0;i<p.length;i+=3){
    low=Math.min(low,p[i+1])
    crest=Math.max(crest,atlas.ground(p[i],p[i+2]))
  }
  // One base has a small projecting stone lip below its circular skirt.
  const skirt=key.endsWith('B344021649301063A0')?low+.057:low
  for(let i=0;i<p.length;i+=3){
    const h=p[i+1]-skirt
    p[i+1]=h<.01?atlas.ground(p[i],p[i+2])-.036:crest+h
  }
}

export function quayStoneBarriers(atlas:Atlas,m:Barriers){
  gardenBarriers(m)
  for(const [,x,z,w,d,yaw] of quayStones){
    const y=atlas.ground(x,z)
    if(w>1.7)m.span(x,z,y,x,z,y,2.03,-.26,1.28)
    else m.box(x,z,-yaw,2*w,2*d,y-.2,y+1.1)
  }
}
