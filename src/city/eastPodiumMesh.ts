import {Float32BufferAttribute,type BufferGeometry} from 'three'
import {stairHead,stairWell,podiumTile} from './eastPodium.ts'
import {subtract} from './terminalShell.ts'

// The closed shell crosses two existing paths in crossings.ts. Clip
// inside their sloping passages, retaining the outside of each triangle.
// Coordinates match the rendered flights of 352831 and 353507 (x,y,z).
const entrance=[
  // KF124 joins this platform at 12.654 m. Open the mouth of each
  // approach at deck height, leaving the original underside below.
  [-667.25,12.64,286.62,-665.4,12.654,288.2,2.72],
  [-665.4,12.654,288.2,-663.5,12.654,290.4,1.25],
  [stairWell.x,stairWell.y,stairWell.z,stairHead.x,stairWell.y,stairHead.z,stairWell.half],
  [-664.7,12.654,289,-673.8,12.997,295.4,.89],
  [-673.8,12.997,295.4,-667.8,13.643,303.7,.89],
  [-667.8,13.643,303.7,-667.3,13.643,304.4,.89],
  [-667.3,13.643,304.4,-666,13.643,303.4,.89],
  [-666,13.643,303.4,-666.5,13.643,302.6,.89],
  [-666.5,13.643,302.6,-671,14.127,296.2,.89],
  [-671,14.127,296.2,-666.9,14.127,293.4,.89],
  [-666.9,14.127,293.4,-663.3,14.597,299.8,.89],
  [-663.3,14.597,299.8,-661.1,15.1,304,1.15],
].map(([x,y,z,a,b,c,w])=>{
  const length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length,rise=(b-y)/length
  const local=([X,Y,Z]:number[])=>{
    const s=u*(X-x)+v*(Z-z)
    return [s,Y-y-rise*s,u*(Z-z)-v*(X-x)]
  }
  const world=([s,h,t]:number[])=>[x+u*s-v*t,y+h+rise*s,z+v*s+u*t]
  // The ends of the sloped cuts must clear the walker at a bend, not
  // just a vertical ray. Include the diagonal projection of each tread.
  // On the two inside returns the old parapet reaches 15.27 m.
  // Cutting through it at head height leaves tapering shards in midair.
  // The inner corner extends 22 cm beyond the usual cut. Follow that
  // return only on the side of the void. Keep the outer wall intact.
  const upper=x===-666.5?3.75:x===-671?2.68:rise===0?2.4:2.1
  const start=x===-671||x===-673.8||x===-666||x===-667.3?-.86:x===-666.9?-.44:-.16,end=length+(a===-671||a===-673.8||a===-666||a===-667.3?.86:a===-666.9?.44:.16)
  const box:[number,number,number,number,number,number]=x===stairWell.x&&z===stairWell.z?
    [stairWell.start,stairWell.end,-.41,7.4,-w,w]:[start,end,-.14,upper,-w,x===-671?1.37:w]
  return {local,world,box}
})

export function fitEastPodium(g:BufferGeometry){
  const p=g.getAttribute('position'),uv=g.getAttribute('uv'),index=g.index!.array
  // One garden panel vertex misses the adjacent panel edge by 11.7 mm.
  // Weld all copies at deck level only, keeping the bus station below.
  for(let i=0;i<p.count;i++){
    if(Math.abs(p.getY(i)-15.31347)>.001||Math.abs(p.getX(i)+657.03088)>.001||
       Math.abs(p.getZ(i)-341.46875)>.001)continue
    p.setX(i,-657.03875)
    p.setZ(i,341.47745)
    p.needsUpdate=true
  }
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),tile=podiumTile(p.getX(i),y,p.getZ(i))
    if(y!==tile)p.setY(i,tile)
  }
  p.needsUpdate=true
  const xyz:number[]=[],st:number[]=[],indices:number[]=[]
  const vertex=(id:number)=>({id,xyz:[p.getX(id),p.getY(id),p.getZ(id)],uv:uv?[uv.getX(id),uv.getY(id)]:[]})
  function emit(point:ReturnType<typeof vertex>){
    if(point.id>=0)return point.id
    point.id=p.count+xyz.length/3
    xyz.push(...point.xyz)
    st.push(...point.uv)
    return point.id
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(Math.min(p.getX(a),p.getX(b),p.getX(c))> -658||Math.max(p.getX(a),p.getX(b),p.getX(c))< -675||
       Math.min(p.getZ(a),p.getZ(b),p.getZ(c))>306||Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<285.5||
       Math.max(p.getY(a),p.getY(b),p.getY(c))<9||Math.min(p.getY(a),p.getY(b),p.getY(c))>18){
      indices.push(a,b,c)
      continue
    }
    let pieces=[[vertex(a),vertex(b),vertex(c)]]
    for(const {local,world,box} of entrance){
      pieces=pieces.flatMap(poly=>{
        const points=poly.map(v=>({...v,xyz:local(v.xyz)}))
        return subtract(points,box).map(face=>face.map(v=>({...v,xyz:world(v.xyz)})))
      })
    }
    for(const poly of pieces)for(let k=2;k<poly.length;k++)indices.push(emit(poly[0]),emit(poly[k-1]),emit(poly[k]))
  }
  if(xyz.length){
    g.setAttribute('position',new Float32BufferAttribute([...p.array,...xyz],3))
    if(uv)g.setAttribute('uv',new Float32BufferAttribute([...uv.array,...st],2))
  }
  g.setIndex(indices)
}
