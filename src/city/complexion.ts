import {DataTexture,LinearFilter,Vector2,Vector3,type Texture} from 'three'
import {facePlate,type Appearance} from '../avatar.ts'
import {chartSide,coordinates,gains} from './castChart.ts'

const registration=new DataTexture(Uint8Array.from(atob(coordinates),c=>c.charCodeAt(0)),chartSide*4,chartSide*2)
registration.magFilter=registration.minFilter=LinearFilter
registration.needsUpdate=true

export function faceUniforms(style:Appearance){
  const plate=facePlate(style)
  const ring=style.iris===0?[0,3,0,1,3,1,0,3][plate]:[0,1,3,2,2,2,2,1][style.iris]
  return {
    irisCell:{value:new Vector2(ring%2,Math.floor(ring/2))},
    castCell:{value:new Vector2(plate%4,Math.floor(plate/4))},
    castGain:{value:new Vector3().fromArray(gains[plate])}
  }
}

// The city and wardrobe share these local material atlases. No personal
// photos or player data are stored in the scene texture cache.
export const skinMaps={
  castRegistration:{value:registration},
  castAtlas:{value:null as Texture|null},
  irisAtlas:{value:null as Texture|null},
  irisReady:{value:0},
  castReady:{value:0},
  skinAtlas:{value:null as Texture|null},
  skinReady:{value:0},
  clothAtlas:{value:null as Texture|null},
  clothReady:{value:0},
  weaveAtlas:{value:null as Texture|null},
  weaveReady:{value:0},
  strandAtlas:{value:null as Texture|null},
  strandReady:{value:0}
}
export function useComplexion(map:Texture,cloth?:Texture,strands?:Texture,faces?:Texture,irises?:Texture,weave?:Texture){
  for(const atlas of [map,cloth,strands,faces,irises,weave]){
    if(!atlas)continue
    atlas.flipY=false
    atlas.anisotropy=4
    atlas.needsUpdate=true
  }
  for(const [key,atlas] of Object.entries({skin:map,cloth,strand:strands,cast:faces,iris:irises,weave})){
    const name=key as 'skin'|'cloth'|'strand'|'cast'|'iris'|'weave'
    skinMaps[`${name}Atlas`].value=atlas??null
    skinMaps[`${name}Ready`].value=atlas?1:0
  }
}
