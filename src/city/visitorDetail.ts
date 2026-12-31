import * as T from 'three'
import {sceneFile} from './cache.ts'
import {atlasWidth,crowdFile,joints,liftFrames,poseCount,stillFrames,strideFrames} from './visitorFormat.ts'
import {visitorLooks} from './visitorLooks.ts'

export async function loadVisitorDetail(){
  const r=await sceneFile(crowdFile)
  if(!r.ok||!r.body)throw new Error('Could not read the visitor wardrobe')
  const stream=r.body.pipeThrough(new DecompressionStream('gzip'))
  return visitorDetail(await new Response(stream).arrayBuffer())
}

// The three instance draws share one vertex table and one motion table.
// Each range picks a different reduction of this exact outfit.
export function visitorDetail(bytes:ArrayBuffer){
  const [count,vertices,medium,far,distant]=new Uint32Array(bytes,0,5)
  const sizes=[medium,far,distant],starts=[0,medium,medium+far]
  const stride=medium+far+distant,indexCount=stride*count
  const start=20+4*count,indices=start+16*vertices,frames=indices+indexCount*2
  if(count!==visitorLooks.length||frames+poseCount*count*joints*24!==bytes.byteLength)
    throw new Error('Incomplete visitor wardrobe')
  const offsets=new Uint32Array(bytes,20,count)
  const points=new Uint32Array(Math.ceil(vertices/atlasWidth)*atlasWidth*4)
  points.set(new Uint32Array(bytes,start,vertices*4))
  const corners=new Uint16Array(Math.ceil(indexCount/atlasWidth)*atlasWidth)
  corners.set(new Uint16Array(bytes,indices,indexCount))
  const poses=new Uint16Array(bytes,frames)
  const geometry=new T.DataTexture(points,atlasWidth,points.length/(4*atlasWidth),T.RGBAIntegerFormat,T.UnsignedIntType)
  const faces=new T.DataTexture(corners,atlasWidth,corners.length/atlasWidth,T.RedIntegerFormat,T.UnsignedShortType)
  const animation=new T.DataTexture(poses,joints*3,poseCount*count,T.RGBAFormat,T.HalfFloatType)
  for(const texture of [geometry,faces,animation])texture.needsUpdate=true
  function dispose(){
    for(const texture of [geometry,faces,animation])texture.dispose()
  }
  const uniforms={wardrobe:{value:geometry},corners:{value:faces},bones:{value:animation}}
  return {offsets,sizes,starts,stride,vertices,uniforms,dispose}
}
export type VisitorDetail=ReturnType<typeof visitorDetail>

// Eight standing poses keyed by the same identity as human(). Both a
// raised phone and a wave use the player's matching arm and hand pose.
export function visitorPose(key:number,id:number,f:number,walk:number,lift:number,peace:boolean){
  const first=key*poseCount,rest=first+id%stillFrames
  if(lift){
    const start=first+stillFrames+(peace?liftFrames:0)
    const t=lift*liftFrames,j=Math.min(liftFrames-1,Math.floor(t))
    return {a:j?start+j-1:rest,b:start+j,mix:t-j}
  }
  if(!walk)return {a:rest,b:rest,mix:0}
  const start=first+stillFrames+2*liftFrames
  const u=f/(2*Math.PI),t=(u-Math.floor(u))*strideFrames,j=Math.floor(t)
  return {a:start+j,b:start+(j+1)%strideFrames,mix:t-j}
}

export const visitorVertex=`
attribute vec4 tint,cycle,coverage;
uniform highp usampler2D wardrobe,corners;
uniform highp sampler2D bones;
varying vec2 fade;
varying vec3 dye, N, P;
varying vec4 cloth;
ivec2 cell(int index){return ivec2(index%${atlasWidth},index/${atlasWidth});}
vec4 joint(int j,int row){
  ivec2 at=ivec2(3*j+row,int(cycle.z));
  vec4 a=texelFetch(bones,at,0);
  if(coverage.w>0.)a=mix(a,texelFetch(bones,ivec2(at.x,int(cycle.w)),0),coverage.w);
  // Slow visitors and the first/last steps blend the interpolated
  // stride with the idle stance. Rounding to the nearer frame here
  // would make a wrist or ankle jump every few centimetres.
  if(cycle.y>0.&&cycle.y<1.){
    int rest=int(tint.x)*${poseCount}+int(tint.w)%${stillFrames};
    a=mix(texelFetch(bones,ivec2(at.x,rest),0),a,cycle.y);
  }
  return a;
}
vec4 skin(int a,int b,int row,float weight){
  vec4 m=joint(a,row);
  if(weight>0.)m=mix(m,joint(b,row),weight);
  return m;
}
void main(){
  int index=int(texelFetch(corners,cell(int(tint.y)+gl_VertexID),0).r);
  uvec4 data=texelFetch(wardrobe,cell(int(tint.z)+index),0);
  ivec3 q=ivec3(int(data.x)<<16,int(data.x),int(data.y)<<16)>>16;
  vec3 source=vec3(q)/16384.;
  int a=int((data.y>>16u)&255u),b=int(data.y>>24u);
  float w=float(data.z>>24u)/255.;
  vec3 normal0=vec3(data.w&255u,(data.w>>8u)&255u,(data.w>>16u)&255u)-128.;
  vec4 X=skin(a,b,0,w),Y=skin(a,b,1,w),Z=skin(a,b,2,w);
  // The fitted player faces -Z, the promenade heading uses +Z.
  vec4 v=vec4(source,1.);
  vec3 posed=vec3(-dot(X,v),dot(Y,v),-dot(Z,v));
  vec3 n=vec3(-dot(X.xyz,normal0),dot(Y.xyz,normal0),-dot(Z.xyz,normal0));
  vec4 p=instanceMatrix*vec4(posed,1.);
  P=p.xyz;N=normalize(mat3(instanceMatrix)*n);
  dye=vec3((data.z>>16u)&255u,(data.z>>8u)&255u,data.z&255u)/255.;
  cloth=vec4(source,float(data.w>>24u));fade=vec2(coverage.x*coverage.z,coverage.x);
  gl_Position=projectionMatrix*viewMatrix*p;
}`
