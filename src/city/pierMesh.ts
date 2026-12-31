import {fitBusShelter} from './pierShelters.ts'
import {gangway,pierLocal,pierFront} from './pierPassage.ts'

// Each source texture covers several unrelated surfaces on B354191720501063A0.
// Only cut faces whose vertices all lie on the corresponding shop frontage.
const fronts=pierFront.slice(0,-1).map(([x,z,tex],i)=>{
  const dx=pierFront[i+1][0]-x,dz=pierFront[i+1][1]-z
  return {tex,x,z,dx,dz,l2:dx*dx+dz*dz}
})

// Operate once on the decoded buffers. Removing the triangles here also
// opens the entrances to camera, reflection, picking and shadow rays.
export function openPierDetail(tex:number,p:Float32Array,index:Uint16Array|Uint32Array){
  // The only four faces in batch 19 formed an unsupported billboard across
  // the office roof. pierRoof builds the screen, posts and footing together.
  if(tex===19&&index.length===12)return index.subarray(0,0)
  const front=fronts.filter(row=>row.tex===tex),photo=front.length?new Uint8Array(p.length/3):undefined
  for(let j=0;j<p.length;j+=3){
    const y=p[j+1]
    // One corner shared by seven triangles in three texture batches was
    // displaced 11.3 m into the gallery. Align it with the measured post
    // immediately above and below, keeping its UVs and the window frame.
    if((tex===4||tex===12||tex===13)&&Math.abs(y-5.715)<.003&&
       Math.abs(p[j]-144.116)<.003&&Math.abs(p[j+2]-38.461)<.003){
      p[j]=152.913
      p[j+2]=31.379
    }
    // The two long sides are continuous photos from slab to upper deck.
    // Retain the upper storey above the new open-sided boarding gallery.
    if(tex===7&&y>3.2&&y<3.26){
      const {u,v}=pierLocal(p[j],p[j+2]),d=Math.abs(u-gangway(v))
      if(v< -9&&v> -52.15&&d>2.6&&d<4.2)p[j+1]=6.57
    }
    if(y<3.64||y>7.8)continue
    // The two small stands below the west return are separate from the
    // raised canopy. Keep their posts and metal tops on a common level.
    if((tex===0||tex===1||tex===16||tex===17)&&y<5.89&&
       p[j]>37.6&&p[j]<41.7&&p[j+2]>4.3&&p[j+2]<8.5){
      if(y>5.6)p[j+1]=y+.421
      continue
    }
    const {u,v}=pierLocal(p[j],p[j+2])
    if(photo&&y<=6.76)for(const f of front){
      const a=p[j]-f.x,b=p[j+2]-f.z
      const t=Math.max(0,Math.min(1,(a*f.dx+b*f.dz)/f.l2))
      if((a-t*f.dx)**2+(b-t*f.dz)**2<.24**2){photo[j/3]=1;break}
    }
    // Compress the old 0.7 m fascia, preserving the shallow outward fall
    // and raising the columns with it. Include the curved ticket-office end
    // while retaining the original elevations on the seaward pier.
    const straight=Math.min((u+65)/8,(18-u)/5,(v+4)/3.7,(17-v)/3)
    const arc=Math.min((u+94)/4,(-46-u)/7,(v+2)/3,(46-v)/3,(p[j+2]+9)/3)
    const w=Math.min(1,Math.max(straight,arc),y-4.55)
    if(w>0)p[j+1]+=w*Math.max(0,7.36+.35*(y-6.6)-y)
  }
  fitBusShelter(p)
  if(!photo)return index
  let n=0
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(photo[a]&&photo[b]&&photo[c])continue
    index[n++]=a;index[n++]=b;index[n++]=c
  }
  return index.subarray(0,n)
}

// The fallback footprint uses a different, simplified outline in packed
// decimetres. Keep its upper floor and leave the same storefront bays open
// while the textured mesh is still streaming or disabled.
export function openPierProxy(p:Int16Array,meta:Int16Array){
  for(let i=3,j=0;i<meta.length;i+=4,j+=3){
    if(meta[i]!==5136)continue
    const {u,v}=pierLocal(600+p[j]/10,p[j+2]/10)
    if(p[j+1]>=68){
      if(p[j+1]>=96&&v>=-12&&u<11.2)p[j+1]=115
      continue
    }
    if(u>=-65&&u<=11.2&&v>=-1&&v<=5.4||p[j]===-5380&&p[j+2]===-57||p[j]===-5462&&p[j+2]===45)p[j+1]=68
  }
}
