import * as T from 'three'
import { make, tau } from '../model.ts'
import { platform, tent } from './carnivalSite.ts'
import type { Atlas } from './atlas.ts'

// Fold the curtain against the circular drum. The tiebacks, tassels and
// scalloped borders share its curvature instead of floating on a plane.
export function circusCloth(root:T.Object3D,atlas:Atlas){
  const {x,z,r}=tent,y=platform(atlas,tent,r)
  const pos:number[]=[],rgb:number[]=[],indices:number[]=[]
  const ruby=new T.Color(0xcc2244),velvet=new T.Color(0x94173e)
  const trim=new T.Color(0xffbc48),rim=new T.Color(0x671633)
  const cloth=(u:number,h:number,d:number,colour:T.Color,intensity=1)=>{
    const a=u/r
    pos.push(x+Math.sin(a)*(r+d),y+h,z+Math.cos(a)*(r+d))
    rgb.push(colour.r*intensity,colour.g*intensity,colour.b*intensity)
  }
  function panel(w:number,h:number,point:(s:number,t:number)=>void){
    const first=pos.length/3
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      point(i/w,j/h)
      if(!i||!j)continue
      const a=first+j*(w+1)+i
      indices.push(a-w-2,a-w-1,a,a-w-2,a,a-1)
    }
  }
  panel(128,5,(s,t)=>{
    const fold=.5+.5*Math.cos(s*16*tau)
    const cover=Math.min(1,Math.sin(Math.PI*s)*7)
    cloth((s-.5)*9.83,t*6.28-1.24,-.21+.193*fold,velvet,(.38+.74*fold)*(.52+.48*cover))
  })
  for(const side of [-1,1]){
    const drape=(s:number,t:number,gold:boolean)=>{
      const h=-1.25+5.98*t
      const edge=3.39-.078*(h-1.16)**2-.042*Math.max(h-1.16,0)**3
      const width=4.92-edge
      const fold=.5+.5*Math.cos(s*4*tau)
      cloth(side*(edge+width*s),h,.012+.082*fold+(gold?.01:0),gold?trim:ruby,.57+.84*fold)
    }
    panel(32,18,(s,t)=>drape(s,t,false))
    panel(1,18,(s,t)=>drape(s*.042,t,true))
    panel(18,1,(s,t)=>cloth(side*(3.355+1.59*s),1.08+.125*t-.11*Math.sin(Math.PI*s),.1,trim))
    const valance=(s:number,t:number,gold:boolean)=>{
      const rise=1-Math.sin(Math.PI*s)
      const fold=.5+.5*Math.cos(s*8*tau)
      cloth(side*s*4.95,3.47+rise*.61+t*1.12,.16+.085*fold+(gold?.013:0),gold?trim:ruby,.62+.85*fold)
    }
    panel(48,4,(s,t)=>valance(s,t,false))
    panel(48,1,(s,t)=>valance(s,.075*t,true))
  }
  // Cut the runner into bands. The paving drops nearly half a metre
  // across the carpet, so each vertex takes its height from the ground.
  const band=(a:number,b:number,c:T.Color)=>{
    panel(Math.ceil((b-a)*2),16,(s,t)=>{
      const u=x+a+(b-a)*s,v=z+r+6.78-7.46*t
      pos.push(u,atlas.ground(u,v)+.025,v)
      const edge=Math.min(1,Math.max(0,(1-t)*5))
      const f=(.73+edge*.29)*(.95+.05*Math.cos((u-x)*11))
      rgb.push(c.r*f,c.g*f,c.b*f)
    })
  }
  band(-3.12,3.12,ruby)
  for(const side of [-1,1]){
    let u=3.12
    for(const [w,c] of [[.047,trim],[.079,velvet],[.115,trim],[.21,rim]] as const){
      const a=side*u,b=side*(u+w)
      band(Math.min(a,b),Math.max(a,b),c)
      u+=w
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94})
  make(root,g,mat).name='Circus drapery'
}
