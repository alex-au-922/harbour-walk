import type { Kit, V } from '../model.ts'
import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// Each of these thirteen proxy IDs is a single unsupported triangle
// (some have a reverse copy) at 11–12.5 m above the tunnel alignment.
const scraps=new Set([16509,16516,16519,16526,16528,16529,16534,16538,16540,16542,16543,16545,16548])

// The low-detail tunnel is one 304 m object. Its eastern approach rises
// right through the two 7 m road ribbons, peaking at 7.5 m under KF124.
// Keep the covered section west of the portal and the lower shell. These
// limits in packed decimetres sit below the three local road grades.
export function seatSalisburyApproach(p:Int16Array,meta:Int16Array,index:Uint16Array){
  let check=false
  for(let i=3,j=0;i<meta.length;i+=4,j+=3){
    if(meta[i]>=16509&&meta[i]<=16548&&scraps.has(meta[i]))check=true
    if(meta[i]!==16508||p[j]>-12132)continue
    const z=p[j+2],cap=z>=2850?35:z>=2550?38:40
    p[j+1]=Math.min(p[j+1],cap)
  }
  if(!check)return index
  // Only omit whole faces. Other surfaces may reuse a vertex.
  const inside=(v:number,id:number)=>{
    const j=v*3
    return meta[v*4+3]===id&&p[j]>=-13318&&p[j]<=-10709&&p[j+1]>=110&&p[j+1]<=125&&p[j+2]>=1467&&p[j+2]<=2927
  }
  const kept=new Uint16Array(index.length)
  let n=0
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2],id=meta[a*4+3]
    if(scraps.has(id)&&inside(a,id)&&inside(b,id)&&inside(c,id))continue
    kept[n++]=a;kept[n++]=b;kept[n++]=c
  }
  return kept.subarray(0,n)
}

// Seaward, central and inland reserves between the parallel road edges,
// fitted to the street survey and the 2025 Lands Department orthophoto.
// End the inland wall before the lanes merge. The ground is continuous
// in this edition. Leave the mouths open and keep its running level.
const stations=[
  [-638.32,216.76, -632.59,223.17, -626.95,229.48],
  [-660.39,231.09, -654.74,237.41, -648.95,243.88],
  [-670.98,238.74, -665.39,244.99, -659.83,251.22],
  [-683.95,248.24, -678.32,254.54, -672.63,260.90],
  [-695.85,257.44, -690.15,263.82, -684.51,270.13],
  [-703.56,263.82, -697.93,270.12, -692.31,276.40],
  [-708.15,267.69, -702.60,273.90, -696.96,280.21],
  [-719.18,277.11, -713.63,283.31, -707.97,289.65],
  [-729.98,286.78, -724.59,292.81],
  [-737.40,293.48, -732.00,299.52],
]
type Terrain=Pick<Atlas,'ground'>
export function approachDividers(atlas:Terrain){
  const panels=[]
  for(const side of [0,2,4]){
    let x=stations[0][side],z=stations[0][side+1],y=atlas.ground(x,z)
    const top=side===2?.54:.77,radius=side===2?.205:.246
    for(const row of stations.slice(1)){
      if(side>=row.length)break
      const a=x,b=z,dx=row[side]-a,dz=row[side+1]-b,n=Math.ceil(Math.hypot(dx,dz)/3.3)
      for(let i=1;i<=n;i++){
        const u=a+dx*i/n,v=b+dz*i/n,h=atlas.ground(u,v)
        panels.push({x,z,y,u,v,h,top,radius})
        x=u;z=v;y=h
      }
    }
  }
  return panels
}
export function dividerBarriers(atlas:Terrain,walls:Barriers){
  for(const {x,z,y,u,v,h,top,radius} of approachDividers(atlas))
    walls.span(x,z,y,u,v,h,radius,-.18,top,true)
}
export function dividerMasonry(atlas:Terrain,k:Kit){
  for(const [i,q] of approachDividers(atlas).entries()){
    const {x,z,y,u,v,h,top,radius}=q,dx=u-x,dz=v-z,dy=h-y
    const run=Math.hypot(dx,dz),length=Math.hypot(run,dy)
    const rot:V=[0,Math.atan2(-dz,dx),Math.atan2(dy,run)]
    function panel(color:number,level:number,height:number,width:number,overlap:number){
      k.block(color,(x+u)/2,(y+h)/2+level,(z+v)/2,length+overlap,height,width,rot)
    }
    panel(0x807b73,.023,.416,2*radius,.021)
    panel(0x77746f,top/2,top-.047,2*radius-.145,.021)
    panel(i%3?0xc2bcb0:0xb8b5ac,(top+.151)/2,top-.266,2*radius-.119,-.014)
    panel(0xd5d1c6,top-.034,.068,2*radius-.086,-.012)
    if(i%2===0){
      k.block(0x3d3f41,(x+u)/2,(y+h)/2+top-.132,(z+v)/2,.281,.103,2*radius-.093,rot)
      k.lit(0xe5a740,(x+u)/2,(y+h)/2+top-.132,(z+v)/2,.212,.058,2*radius-.087,rot)
    }
  }
}
