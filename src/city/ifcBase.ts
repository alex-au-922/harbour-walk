import * as T from 'three'

// From Yiu Sing Street the curved tower and adjoining podium are a single
// skyline. Their street façades stop 2–3.5 m above the 4.6 m terrain here.
// Run the exposed lower edges down to the grade using the measured curve,
// keeping both sides of the tower/podium party wall out of the new skirt.
export function ifcBase(key:string,g:T.BufferGeometry){
  const tower=key==='11-sw-8b/B344541627001063A0'
  if(!g.index||(!tower&&key!=='11-sw-8b/B342851634802063A0'))return
  const p=g.getAttribute('position'),ix=g.index.array
  const low=(i:number)=>tower?
    p.getY(i)<8.12&&(p.getX(i)<1061||p.getZ(i)> -892):
    p.getY(i)<7.46&&p.getX(i)<1088&&p.getZ(i)< -939
  const extra:number[]=[],walls:number[]=[]
  for(let j=0;j<ix.length;j+=3){
    const a=ix[j],b=ix[j+1],c=ix[j+2]
    const A=low(a),B=low(b),C=low(c)
    if(Number(A)+Number(B)+Number(C)!==2)continue
    const i=!A?b:!B?c:a,k=!A?c:!B?a:b,h=!A?a:!B?b:c
    if(p.getY(h)<Math.max(p.getY(i),p.getY(k))+.05)continue
    const x=p.getX(i),z=p.getZ(i),u=p.getX(k),v=p.getZ(k)
    // Leave soffits, canopies and angled roof triangles alone. The
    // third corner must be within 5 cm of the lower edge in plan.
    const length=Math.hypot(u-x,v-z)
    if(length<.013||Math.abs((u-x)*(p.getZ(h)-z)-(v-z)*(p.getX(h)-x))>.05*length)continue
    const n=p.count+extra.length/3
    extra.push(x,4.35,z,u,4.35,v)
    walls.push(k,i,n,k,n,n+1)
  }
  if(!walls.length)return
  const pos=new Float32Array(p.count*3+extra.length)
  pos.set(p.array)
  pos.set(extra,p.count*3)
  const indices=pos.length/3>=65536?new Uint32Array(ix.length+walls.length):new Uint16Array(ix.length+walls.length)
  indices.set(ix)
  indices.set(walls,ix.length)
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setIndex(new T.BufferAttribute(indices,1))
}
