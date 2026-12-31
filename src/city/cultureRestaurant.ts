import {BufferAttribute,type BufferGeometry} from 'three'

// The low-resolution parcel is shared with the exhibition wing and the
// 46 m tower. Only its rotated restaurant box belongs to the fine model
// B356651719501063A0. Match that model's streaming id, leaving the other
// wings visible even when the restaurant is the first part to load.
export function matchRestaurant(g:BufferGeometry){
  const meta=g.getAttribute('meta').array as Int16Array
  if(!meta.includes(4251)||!g.index)return
  const p=g.getAttribute('position').array as Int16Array,ix=g.index.array
  // Coordinates in blocks.bin are decimetres relative to x=600. Use
  // the actual frontage angle to stop at the adjoining north gallery.
  function inside(i:number){
    const x=p[3*i]+7443,z=p[3*i+2]-181,h=p[3*i+1]
    return h>=75&&h<=247&&Math.abs(.99685*x-.079*z)<151&&Math.abs(.079*x+.99685*z)<151
  }
  // Shared corners at the base must retain the original parcel on the
  // plaza triangles. The shader reads a flat id for the whole triangle.
  const copies=new Map<number,number>()
  function corner(i:number){
    let id=copies.get(i)
    if(id===undefined){id=p.length/3+copies.size;copies.set(i,id)}
    return id
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(meta[4*a+3]!==4251||!inside(a)||!inside(b)||!inside(c))continue
    if(Math.max(p[3*a+1],p[3*b+1],p[3*c+1])<105)continue
    ix[i]=corner(a);ix[i+1]=corner(b);ix[i+2]=corner(c)
  }
  if(!copies.size)return
  const pos=new Int16Array(p.length+3*copies.size),info=new Int16Array(meta.length+4*copies.size)
  pos.set(p);info.set(meta)
  for(const [i,d] of copies){
    pos.set(p.subarray(3*i,3*i+3),3*d)
    info.set(meta.subarray(4*i,4*i+4),4*d)
    info[4*d+3]=4527
  }
  g.setAttribute('position',new BufferAttribute(pos,3))
  g.setAttribute('meta',new BufferAttribute(info,4))
}
