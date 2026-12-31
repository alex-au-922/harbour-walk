import type { Atlas } from './atlas.ts'
import type { Tree } from './treeSites.ts'

// Use the unused blue channel of the local planting mask. One metre
// contains eight samples. Interpolate radius and resolve the narrow iron
// edging in the fragment shader instead of rasterising jagged rings here.
export function stampTreeWells(c:CanvasRenderingContext2D,atlas:Atlas,trees:Tree[],
  pixels:Uint8ClampedArray,size:number,x:number,z:number){
  const scale=size/160
  c.save()
  c.globalCompositeOperation='lighter'
  for(const t of trees){
    const u=size*.5+(t.x-x)*scale,v=size*.5+(t.z-z)*scale
    if(u<0||u>=size||v<0||v>=size||t.y!==atlas.ground(t.x,t.z))continue
    // Never cut a hole in grass, a pond or a raised planter.
    const index=4*(Math.floor(u)+size*Math.floor(v))
    if(pixels[index]>40||pixels[index+1]>40)continue
    // Distance to the added vehicle shoulder, with a paving margin.
    const cap=t.x===-714.3&&t.z===420.6?1.01:t.x===-725&&t.z===427.6?.88:1.20
    const radius=Math.min(cap,Math.max(.64,t.radius*2.08),atlas.streets.distance(t.x,t.z)-.11)
    if(radius<t.radius+.13)continue
    const r=radius*1.25*scale
    const field=c.createRadialGradient(u,v,0,u,v,r)
    field.addColorStop(0,'#0000ff')
    field.addColorStop(1,'#000000')
    c.fillStyle=field
    c.fillRect(u-r,v-r,r*2,r*2)
  }
  c.restore()
}

// Flush, dark soil with a pressed double lip. Hard paving and the existing
// root shadow remain on the same terrain triangles, including slopes.
export const wellShader=`
vec3 treeWell(vec3 pavingColor,vec2 p,float field,float visibility,float noise){
  float aa=clamp(.64*fwidth(field),.005,.068);
  if(field<.12||visibility<.002)return pavingColor;
  vec3 earth=texture2D(loam,p*.91,0.).rgb*vec3(.50,.43,.35);
  vec3 iron=vec3(.205,.20,.174)*(.78+.47*noise);
  iron+=.124*(1.-smoothstep(.006,.017+aa,abs(field-.239)));
  iron*=.57+.43*smoothstep(.005,.016+aa,abs(field-.282));
  vec3 bed=mix(iron,earth,smoothstep(.313-aa,.313+aa,field));
  return mix(pavingColor,bed,visibility*smoothstep(.20-aa,.20+aa,field));
}
`
