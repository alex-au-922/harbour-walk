import {BufferAttribute,type BufferGeometry} from 'three'
import {easternBank} from './shoreWalk.ts'

// The lower shell is stored in decimetres, including a 600 m X origin.
type Corner={x:number;y:number;z:number;id:number}
function clip(poly:Corner[],distance:(v:Corner)=>number){
  const out:Corner[]=[]
  if(!poly.length)return out
  let a=poly.at(-1)!,da=distance(a)
  for(const b of poly){
    const db=distance(b)
    if(da*db<0){
      const t=da/(da-db)
      out.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z),id:-1})
    }
    if(db>=0)out.push(b)
    a=b;da=db
  }
  return out
}

function lowerShell(g:BufferGeometry){
  const meta=g.getAttribute('meta')
  if(!meta?.array.includes(16523))return
  const p=g.getAttribute('position'),indices=g.index!.array
  // The coarse triangulation joins parapet tops to the middle of the path.
  // Keep the pile caps and piers below the slab at both ends of the ramp.
  for(let i=0;i<meta.count;i++)if(meta.getW(i)===16523){
    const y=p.getY(i),cap=p.getX(i)>-9800?35:44
    if(y>cap&&y<76)p.setY(i,cap)
  }
  // The same model continues east under the elevated walkway. Retain the
  // roof and cut only the parts of its sloping walls across the public deck.
  // Work one section of the inland rail at a time so the bends remain open.
  const xyz:number[]=[],attributes:number[]=[],faces:number[]=[]
  const vertex=(id:number):Corner=>({x:600+.1*p.getX(id),y:.1*p.getY(id),z:.1*p.getZ(id),id})
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    if(meta.getW(a)!==16523||Math.max(p.getY(a),p.getY(b),p.getY(c))<76||
       Math.min(p.getY(a),p.getY(b),p.getY(c))>=76){
      faces.push(a,b,c)
      continue
    }
    const tri=[vertex(a),vertex(b),vertex(c)]
    function emit(q:Corner){
      if(q.id>=0)return q.id
      q.id=p.count+xyz.length/3
      xyz.push(Math.round(10*(q.x-600)),Math.round(10*q.y),Math.round(10*q.z))
      attributes.push(meta.getX(a),meta.getY(a),meta.getZ(a),meta.getW(a))
      return q.id
    }
    function add(poly:Corner[]){
      for(let j=2;j<poly.length;j++)faces.push(emit(poly[0]),emit(poly[j-1]),emit(poly[j]))
    }
    add(clip(tri,q=>q.y-7.6))
    const lower=clip(tri,q=>7.6-q.y)
    for(let j=1;j<easternBank.length;j++){
      const [x,z]=easternBank[j-1],[u,v]=easternBank[j]
      if(lower.every(q=>q.z<z)||lower.every(q=>q.z>v))continue
      const section=clip(clip(lower,q=>q.z-z),q=>v-q.z)
      const bank=(q:Corner)=>x+(q.z-z)*(u-x)/(v-z)+.14
      add(clip(section,q=>q.x-bank(q)))
      // Close the underside of the overhang created by the cut. The
      // original triangles only have a vertical face here. Project the
      // exposed top edge of each removed piece back to the bank at the
      // same height, never adding a wall through the walking surface.
      const outer=clip(section,q=>bank(q)-q.x)
      // Return the cut skirt against the inland boundary, including at
      // the two recessed planter corners. Never bridge a gap in the mesh.
      if(outer.some(q=>q.x<bank(q)-.05))
        add(outer.map(q=>({...q,x:bank(q),id:-1})))
      const cut=outer.filter(q=>Math.abs(q.y-7.6)<1e-5)
      if(cut.length===2&&Math.abs(cut[0].z-cut[1].z)>.05){
        const [l,r]=cut
        const soffit=cut.slice()
        for(const q of [r,l])if(Math.round(bank(q)*10)>Math.round(q.x*10))
          soffit.push({...q,x:bank(q),id:-1})
        add(soffit)
      }
    }
  }
  for(const [name,values] of [['position',xyz],['meta',attributes]] as const){
    const old=g.getAttribute(name),array=new Int16Array(old.array.length+values.length)
    array.set(old.array);array.set(values,old.array.length)
    g.setAttribute(name,new BufferAttribute(array,old.itemSize))
  }
  g.setIndex(faces)
}

// I358461710903063A0 is the detailed survey. Its low resolution
// counterpart 16523 also includes the eastern approach and an overpass.
// Both are loaded on top of the continuous floor installed by shoreRails.
export function openAvenueShell(g:BufferGeometry,key?:string){
  if(!key)return lowerShell(g)
  const position=g.getAttribute('position')
  if(!key.endsWith('I358461710903063A0'))return
  // The original ramp changes gradient at a different station. Discard its
  // walking surface, retaining the edge walls, seats and information booths.
  const ix=g.index!.array,kept:number[]=[]
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    const x=position.getX(a),y=position.getY(a),z=position.getZ(a)
    const bx=position.getX(b),by=position.getY(b),bz=position.getZ(b)
    const cx=position.getX(c),cy=position.getY(c),cz=position.getZ(c)
    if(Math.max(x,bx,cx)>-380&&Math.max(y,by,cy)<4.82&&Math.min(y,by,cy)>3.56){
      const nx=(by-y)*(cz-z)-(bz-z)*(cy-y),ny=(bz-z)*(cx-x)-(bx-x)*(cz-z)
      const nz=(bx-x)*(cy-y)-(by-y)*(cx-x)
      const seat=Math.abs(y-4.43)<.01&&Math.abs(by-y)<.002&&Math.abs(cy-y)<.002
      if(!seat&&nx*nx+nz*nz<.035*ny*ny)continue
    }
    kept.push(a,b,c)
  }
  g.setIndex(kept)
}
