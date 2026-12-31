import * as T from 'three'
import type { Light } from './weather'

export type Point=[number,number,number]
export const turn=2*Math.PI
export function frame([x,y,z]:Point,a=0,s=1){
  const c=s*Math.cos(a),d=s*Math.sin(a)
  return (u:number,v:number,w=0):Point=>[x+c*u+d*w,y+s*v,z-d*u+c*w]
}
export const arc=(n:number,at:(t:number)=>Point)=>Array.from({length:n+1},(_,i)=>at(i/n))

// The atlas has two rows of two upright fir sprays. Premultiplied mipmaps
// keep the fine needle tips green when they occupy a fraction of a pixel.
export const firShader=`
  uniform sampler2D firAtlas;
  vec3 needles(vec2 st,float light){
    vec4 leaf=texture2D(firAtlas,st,-.24);
    if(leaf.a<.26)discard;
    vec3 pigment=leaf.rgb/max(.44,leaf.a);
    float tip=smoothstep(.4,.68,pigment.g)*smoothstep(.64,1.,light);
    return pigment*vec3(.627,.894,1.032)*light+vec3(.066,.081,.086)*tip;
  }
`

// One indexed, opaque batch and one string of point lights per locality.
// Colours are display-referred, as in the city's sky and projection shaders.
// The fourth byte distinguishes matte pine from foil, glass and lit wire.
export class Decorations {
  private xyz:number[]=[]
  private finish:number[]=[]
  private index:number[]=[]
  private lamps:number[]=[]
  private glow:number[]=[]
  private distant=0
  point([x,y,z]:Point,colour:number,gloss=0){
    this.finish.push(colour>>16,(colour>>8)&255,colour&255,gloss)
    return this.xyz.push(x,y,z)/3-1
  }
  bulb([x,y,z]:Point,width=.32,colour=0xffae4d){
    this.lamps.push(x,y,z)
    this.glow.push((colour>>16)/255,((colour>>8)&255)/255,(colour&255)/255,width)
  }
  tri(a:Point,b:Point,c:Point,tint:number,gloss=0){
    this.index.push(this.point(a,tint,gloss),this.point(b,tint,gloss),this.point(c,tint,gloss))
  }
  quad(a:Point,b:Point,c:Point,d:Point,tint:number,gloss=0){
    const i=this.point(a,tint,gloss)
    this.point(b,tint,gloss);this.point(c,tint,gloss);this.point(d,tint,gloss)
    this.index.push(i,i+1,i+2,i,i+2,i+3)
  }
  // Reserve finish byte 1 for cutouts. Store UV and illumination in RGB
  // so each locality still uses one vertex format and a single opaque draw.
  sprig(a:Point,b:Point,c:Point,d:Point,cell:number,light:number){
    const u=1+128*(cell&1),v=1+128*((cell>>1)&1)
    const root=(u<<16)|(v<<8)|Math.round(light*.68)
    const tip=(u<<16)|((v+125)<<8)|light
    const i=this.point(a,root,1)
    this.point(b,root+(125<<16),1);this.point(c,tip+(125<<16),1);this.point(d,tip,1)
    this.index.push(i,i+1,i+2,i,i+2,i+3)
  }
  // Consecutive parallel rings share normals. Closing each ring with the
  // first index avoids a seam in the polished tree ornaments.
  private skin(rows:number,n:number,at:(j:number,a:number)=>Point,tint:number,gloss:number){
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
      const u=this.point(at(j,turn*i/n),tint,gloss)
      if(!j)continue
      const v=i===n-1?u-n+1:u+1
      this.index.push(u-n,v-n,u,u,v-n,v)
    }
  }
  orb([x,y,z]:Point,r:number,tint:number,n=7){
    const rows=Math.round(n*.5)
    const low=this.point([x,y-r,z],tint,183),high=this.point([x,y+r,z],tint,183)
    this.skin(rows-2,n,(j,a)=>{
      const h=((j+1)/rows-.5)*Math.PI,d=r*Math.cos(h)
      return [x+Math.sin(a)*d,y+Math.sin(h)*r,z+Math.cos(a)*d]
    },tint,183)
    const top=(rows-2)*n
    for(let i=0;i<n;i++){
      const u=high+1+i,v=high+1+(i+1)%n
      this.index.push(low,v,u,high,u+top,v+top)
    }
  }
  bauble(p:Point,r:number,tint:number,n=8){
    this.orb(p,r,tint,n)
    this.drum([p[0],p[1]+r*.91,p[2]],r*.232,r*.27,0xd79c43,157,5)
  }
  drum([x,y,z]:Point,r:number,h:number,tint:number,gloss=50,n=48){
    const rim=(j:number,a:number):Point=>[x+Math.sin(a)*r,y+j*h,z+Math.cos(a)*r]
    this.skin(1,n,rim,tint,gloss)
    for(let i=0;i<n;i++)this.tri([x,y+h,z],rim(1,i*turn/n),rim(1,(i+1)*turn/n),tint,gloss)
  }
  tube(p:Point[],r:number,tint:number,gloss=64,n=5){
    const axis=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3()
    const from=new T.Vector3()
    this.skin(p.length-1,n,(i,a)=>{
      if(a===0){
        axis.fromArray(p[Math.min(i+1,p.length-1)]).sub(from.fromArray(p[Math.max(i-1,0)])).normalize()
        if(i===0)up.set(0,Math.abs(axis.y)>.93?0:1,Math.abs(axis.y)>.93?1:0)
        side.crossVectors(axis,up).normalize();up.crossVectors(side,axis)
      }
      const u=r*Math.cos(a),v=r*Math.sin(a)
      return [p[i][0]+u*side.x+v*up.x,p[i][1]+u*side.y+v*up.y,p[i][2]+u*side.z+v*up.z]
    },tint,gloss)
  }
  // The silhouette and bright strings can still be seen from the other
  // bank. Drop the fittings and small parcels once they are sub-pixel.
  endSilhouette(){this.distant=this.index.length}
  build(name:string,paint:T.ShaderMaterial,light:T.ShaderMaterial,reflect:number){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geometry.setAttribute('finish',new T.Uint8BufferAttribute(this.finish,4,true))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const solid=new T.Mesh(geometry,paint)
    const lights=new T.BufferGeometry()
    lights.setAttribute('position',new T.Float32BufferAttribute(this.lamps,3))
    lights.setAttribute('halo',new T.Float32BufferAttribute(this.glow,4))
    lights.computeBoundingSphere()
    const bulbs=new T.Points(lights,light)
    bulbs.onBeforeRender=r=>r.getCurrentViewport(light.uniforms.viewport.value)
    bulbs.renderOrder=3
    solid.name=name;bulbs.name=name+' lights'
    if(reflect)for(const o of [solid,bulbs])o.layers.enable(reflect)
    const bounds=geometry.boundingSphere!.clone().union(lights.boundingSphere!)
    return {solid,bulbs,bounds,distant:this.distant}
  }
}

export function winterMaterials(light:Light,winterPhase:{value:number},fir:T.Texture){
  const paint=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{sun:light.sun,flash:light.flash,solarRay:light.solarRay,firAtlas:{value:fir}},
    vertexShader:`
      attribute vec4 finish;
      varying vec4 tone;
      varying vec3 N,P;
      void main(){
        tone=finish; N=mat3(modelMatrix)*normal; P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:firShader+`
      uniform float sun,flash;
      uniform vec3 solarRay;
      varying vec4 tone;
      varying vec3 N,P;
      void main(){
        if(abs(tone.a-1./255.)<.001){
          gl_FragColor=vec4(needles(tone.rg,tone.b*(.78+.56*sun))+flash*.07,1.);
          return;
        }
        vec3 eye=normalize(cameraPosition-P);
        vec3 n=N*inversesqrt(max(dot(N,N),.00001));
        if(dot(n,eye)<0.) n=-n;
        vec3 key=normalize(mix(normalize(vec3(.72,1.,-.42)),solarRay,sun));
        float facing=max(0.,dot(n,key));
        float rim=pow(max(0.,1.-dot(n,eye)),3.);
        float foil=smoothstep(.08,.59,tone.a);
        float emission=smoothstep(.73,1.,tone.a);
        vec3 shine=reflect(-eye,n);
        float glint=pow(max(0.,dot(shine,key)),23.)+.62*pow(max(0.,dot(shine,vec3(-.6,.8,0.))),14.);
        vec3 shade=mix(vec3(.62,.56,.54),vec3(.69,.73,.8),sun);
        vec3 col=tone.rgb*(shade+facing*.37+foil*.14+rim*.13);
        col+=vec3(1.,.9,.69)*glint*foil*.78+rim*vec3(.105,.147,.22)*foil;
        // Lacquered glass picks up a bright sky above a narrow horizon,
        // warm paving underneath and two small, view-dependent pin lights.
        if(abs(tone.a-183./255.)<.001){
          float sky=smoothstep(-.19,.57,shine.y);
          float floorLight=1.-smoothstep(-.92,-.2,shine.y);
          float gleam=pow(max(0.,dot(shine,vec3(-.51,.7,.498))),53.);
          col=tone.rgb*(.37+.38*facing+.162*floorLight+.30*sky+.176*sun);
          col+=vec3(.076,.108,.152)*sky+vec3(.16,.115,.075)*rim;
          col+=vec3(1.,.95,.79)*(glint*.91+gleam*.82);
        }
        col=mix(col,tone.rgb*1.23,emission*(1.-sun*.84));
        gl_FragColor=vec4(col+flash*.07,1.);
      }`
  })
  const bulbs=new T.ShaderMaterial({
    uniforms:{viewport:{value:new T.Vector4()},sun:light.sun,winterPhase},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec4 halo;
      uniform vec4 viewport;
      uniform float winterPhase,sun;
      varying vec3 rgb;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        float size=.5*halo.w*viewport.w*projectionMatrix[1][1]/max(.3,-eye.z);
        gl_PointSize=clamp(size,2.6,75.);
        float phase=dot(position,vec3(2.86,1.9,4.41));
        float glow=.87+.13*sin(phase+winterPhase*11.);
        float wave=.94+.06*cos(position.y*1.46-winterPhase*6.);
        rgb=halo.rgb*glow*wave*(1.-.93*sun)*smoothstep(.1,2.3,size);
      }`,
    fragmentShader:`
      varying vec3 rgb;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        float a=max(0.,1.-sqrt(r));
        vec3 core=mix(rgb,rgb.gbr,.21)*(1.-smoothstep(.004,.046,r));
        gl_FragColor=vec4(core*1.35+rgb*a*a*.77,1.);
      }`
  })
  return {paint,bulbs}
}
