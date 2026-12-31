import type { BufferAttribute, InterleavedBufferAttribute } from 'three'
import type { Pattern } from './personShape.ts'

// Add a curved midpoint only where a long chord cuts across the ear
// or the lower outline. The walking mesh and all landmarks stay fixed.
// One shared midpoint per undirected edge, even at the mirror seam.
export function roundContour(k:Pattern){
  const {p,ix,ids,weights,rgb,faceData,skinUV}=k
  const count=p.length/3, end=ix.length
  const ns=new Float32Array(p.length),samples:number[]=[]
  const region=new Uint8Array(count)
  for(let i=0;i<count;i++){
    if(faceData[i*3]!==1)continue
    const x=Math.abs(p[i*3]),y=p[i*3+1],z=-p[i*3+2]
    if(x>.064&&z<.037&&z>.003&&y>1.55&&y<1.62)region[i]=2
    else if(z>.019&&y>1.48&&y<1.567&&(x>.046||y<1.511))region[i]=1
  }
  for(let t=0;t<end;t+=3){
    const a=ix[t]*3,b=ix[t+1]*3,c=ix[t+2]*3
    if(!(region[a/3]||region[b/3]||region[c/3]))continue
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
    const r=p[c]-p[a],s=p[c+1]-p[a+1],l=p[c+2]-p[a+2]
    const x=v*l-w*s,y=w*r-u*l,z=u*s-v*r
    const inv=1/Math.sqrt(Math.sqrt(x*x+y*y+z*z)+1e-14)
    for(let i=t;i<t+3;i++){
      const j=ix[i]*3
      ns[j]+=x*inv;ns[j+1]+=y*inv;ns[j+2]+=z*inv
    }
  }
  for(let i=0;i<p.length;i+=3){
    if(!region[i/3])continue
    const length=Math.hypot(ns[i],ns[i+1],ns[i+2])||1
    ns[i]/=length;ns[i+1]/=length;ns[i+2]/=length
  }
  const edges=new Map<number, number>()
  function mid(a:number,b:number){
    if(!region[a]||!region[b])return 0
    const key=a<b?a*count+b:b*count+a
    const cached=edges.get(key)
    if(cached!==undefined)return cached
    const i=3*a,j=3*b
    const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2]
    const na=ns[i]*x+ns[i+1]*y+ns[i+2]*z
    const nb=ns[j]*x+ns[j+1]*y+ns[j+2]*z
    // Evaluate the cubic edge using the tangent planes at both ends.
    // Stay linear across creases and short edges with little curvature.
    // Resolve the long arcs from the cheek to the chin more finely
    // than the shorter creases that turn under the jaw.
    const jawArc=x*x+y*y>.000052&&x*x+y*y>z*z
    const threshold=region[a]+region[b]>2?.00208:jawArc?.00178:.00429
    if(Math.abs(nb-na)<threshold)return 0
    const dot=ns[i]*ns[j]+ns[i+1]*ns[j+1]+ns[i+2]*ns[j+2]
    if(dot<.12)return 0
    const amount=.125*Math.min(1,dot*1.6)
    const at=(d:number)=>(p[i+d]+p[j+d])*.5+(ns[j+d]*nb-ns[i+d]*na)*amount
    const spine=(v:number)=>ids[4*v+1]===1?weights[4*v+1]:0
    const m=k.v([2,1,(spine(a)+spine(b))/510],0,at(0),at(1),at(2),1)
    for(let c=0;c<3;c++){
      rgb[3*m+c]=(rgb[i+c]+rgb[j+c])*.5
      faceData[3*m+c]=(faceData[i+c]+faceData[j+c])*.5
    }
    for(let c=0;c<2;c++)skinUV[2*m+c]=((skinUV[2*a+c]??0)+(skinUV[2*b+c]??0))*.5
    const u=ns[i]+ns[j],v=ns[i+1]+ns[j+1],w=ns[i+2]+ns[j+2]
    const inv=1/Math.sqrt(u*u+v*v+w*w)
    samples.push(u*inv,v*inv,w*inv)
    edges.set(key,m)
    return m
  }
  for(let t=0;t<end;t+=3){
    const a=ix[t],b=ix[t+1],c=ix[t+2]
    if(!(region[a]||region[b]||region[c]))continue
    const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a)
    if(!(ab||bc||ca))continue
    if(ab&&bc&&ca){
      ix[t]=ab;ix[t+1]=bc;ix[t+2]=ca
      ix.push(a,ab,ca,b,bc,ab,c,ca,bc)
      continue
    }
    // Rotate so the first edge is divided and the last is not.
    const start=ab&&!ca?0:bc&&!ab?1:2
    const u=ix[t+start],v=ix[t+(start+1)%3],w=ix[t+(start+2)%3]
    const uv=start===0?ab:start===1?bc:ca
    const vw=start===0?bc:start===1?ca:ab
    ix[t]=u;ix[t+1]=uv;ix[t+2]=w
    if(vw)ix.push(uv,v,vw,uv,vw,w)
    else ix.push(uv,v,w)
  }
  // Use the parent normals, not the area of the new triangles, at
  // patch borders. A single split on one side must not harden the jaw.
  return (normal:BufferAttribute|InterleavedBufferAttribute)=>{
    for(let v=0;v<count;v++){
      if(region[v])normal.setXYZ(v,ns[3*v],ns[3*v+1],ns[3*v+2])
    }
    for(let i=0;i<samples.length;i+=3){
      normal.setXYZ(count+i/3,samples[i],samples[i+1],samples[i+2])
    }
  }
}
