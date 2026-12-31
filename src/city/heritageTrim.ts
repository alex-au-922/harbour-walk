import * as T from 'three'
import { kioskReturn, pierReturn } from './heritageSides.ts'

// The marine signal tower's four faces are not a cross. The three narrow
// sashes and north door are at these bearings in the unrolled VHM drum.
export const towerFaces=[.096,1.19,2.97,-1.22]
export const mast={x:-17.357,z:135.726}

// Combine the mouldings with the original drum. Preserve the actual ball,
// mast, roof, foundation and original triangle indices in this same draw.
// FPF 01546j gives the reveals, key blocks and profile of the cap.
export function towerTrim(g:T.BufferGeometry){
  const pos=Array.from(g.getAttribute('position').array)
  const ix=Array.from(g.index!.array)
  const vertex=(a:number,u:number,y:number,r:number)=>{
    const c=Math.cos(a),s=Math.sin(a)
    return pos.push(mast.x+u*c+r*s,y,mast.z-u*s+r*c)/3-1
  }
  const quad=(a:number,b:number,c:number,d:number)=>ix.push(a,b,c,a,c,d)
  function profile(rows:number[][]){
    let previous:number[]=[]
    for(const [y,r] of rows){
      const ring=Array.from({length:64},(_,j)=>vertex(j*Math.PI/32,0,y,r))
      if(previous.length)for(let i=0;i<64;i++){
        const j=(i+1)%64
        quad(previous[i],previous[j],ring[j],ring[i])
      }
      previous=ring
    }
  }
  profile([[14.83,3.48],[15.19,3.395],[15.27,3.321],[15.30,3.321],[15.35,3.25],[15.39,3.25],[15.39,3.13]])
  profile([[20.76,3.13],[20.76,3.254],[20.82,3.254],[20.87,3.225],[21.28,3.225],
           [21.28,3.44],[21.37,3.49],[21.42,3.49],[21.48,3.56],[21.59,3.56],[21.62,3.445],[21.69,3.445]])
  for(let j=0;j<36;j++){
    const a=j*Math.PI/18
    // A sloped soffit turns each bracket back into the wall.
    const edge=(u:number)=>[[20.86,3.19],[20.86,3.274],[21.18,3.427],[21.32,3.427],[21.32,3.19]]
      .map(([y,r])=>vertex(a,u,y,r))
    const l=edge(-.067),r=edge(.067)
    for(let i=0;i<4;i++)quad(l[i],l[i+1],r[i+1],r[i])
    for(const s of [l,r])ix.push(s[0],s[1],s[2],s[0],s[2],s[3],s[0],s[3],s[4])
  }
  for(const [k,a] of towerFaces.entries()){
    const frame=(u:number,y:number,w:number,h:number,d:number)=>{
      const corners=(r:number)=>[-1,1].flatMap(i=>[-1,1].map(j=>vertex(a,u+i*w/2,y+j*h/2,r)))
      const [l,t,b,r]=corners(d),[L,T,B,R]=corners(2.91)
      quad(l,b,r,t);quad(l,L,B,b);quad(b,B,R,r);quad(t,r,R,T);quad(l,t,T,L)
    }
    const arch=(y:number,r:number,w:number,d:number,full:boolean)=>{
      let last:number[]=[]
      const count=full?32:16
      for(let i=0;i<=count;i++){
        const point=(radius:number,z:number)=>vertex(a,Math.cos(i*Math.PI/16)*radius,y+Math.sin(i*Math.PI/16)*radius,z)
        const row=[point(r,2.91),point(r,d),point(r+w,d),point(r+w,2.91)]
        if(i)for(let j=0;j<3;j++)quad(last[j],row[j],row[j+1],last[j+1])
        last=row
      }
      frame(0,y+r+w*.53,.15,w+.092,d+.056)
      if(full){
        frame(0,y-r-w*.53,.15,w+.092,d+.056)
        for(const side of [-1,1])frame(side*(r+w*.53),y,w+.092,.14,d+.056)
      }
    }
    arch(20.04,.46,.123,3.32,true)
    const door=k===0,base=door?14.88:16.11,spring=17.302,r=door?.662:.468,w=door?.232:.113
    arch(spring,r,w,door?3.43:3.303,false)
    for(const side of [-1,1]){
      const u=side*(r+w*.5)
      frame(u,(spring+base)*.5,w,spring-base,door?3.43:3.303)
      frame(u,spring-.028,w+.076,.10,door?3.502:3.36)
    }
    if(door){
      frame(0,18.325,2.62,.216,3.58)
      frame(0,18.48,2.73,.097,3.67)
      for(const side of [-1,1])frame(side*1.04,16.58,.258,3.32,3.49)
    }else frame(0,base-.063,1.39,.135,3.43)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(ix)
}

// Keep the surveyed top of each sill and close its exposed underside.
function sill(g:T.BufferGeometry,base:number,edge:number[][]){
  const pos=Array.from(g.getAttribute('position').array),ix=Array.from(g.index!.array)
  let last=-1
  for(const [x,y,z] of edge){
    const j=pos.push(x,y,z,x,base,z)/3-2
    if(last>=0)ix.push(last,last+1,j,j,last+1,j+1)
    last=j
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(ix)
}

// B355951732301063A0. Follow the four turns at the end of the brick
// return, then the lower diagonal of the projecting glass-front plinth.
// The original top stays at 4.031 m. The last edge dives below grade.
export function fireSill(g:T.BufferGeometry){
  sill(g,3.66,[[-67.7684,4.1414,133.9708],[-64.7686,4.1453,133.7275],
    [-64.8036,4.1461,133.3058],[-64.8036,4.1461,133.3095],[-63.9833,4.1633,133.251],
    [-63.9257,4.136,134.0791],[-63.8974,4.1354,134.4151],[-61.9258,4.0628,134.3065],
    [-61.5753,3.721,138.796]])
}

// The surveyed 3.67 m landing is a thin plane. Close just the exposed
// 11 cm edge beneath the brick corner.
export function annexSill(g:T.BufferGeometry){
  sill(g,3.28,[[-68.34,3.67,158.43],[-68.652,3.67,154.002],
    [-67.519,3.67,153.921],[-67.18,3.67,153.897],[-65.629,3.662,153.781],[-64.543,3.536,153.406]])
}

// The raised glass top is 12 cm over the underlying slab. The return
// path skirts and briefly crosses the ring. Retain a small reveal and
// bring only the ring top flush with the existing 14.914 m foot height.
export function glassApron(g:T.BufferGeometry){
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    if(Math.abs(p.getY(i)-15.022)>.003)continue
    const r=Math.hypot(p.getX(i)-mast.x,p.getZ(i)-mast.z)
    if(r>=3.68&&r<=7.28)p.setY(i,14.909)
  }
}

export function kioskSill(g:T.BufferGeometry){
  // Opening the north kiosk reveals the hollow bases either side of the
  // walk. Tie the remaining sill into the slab and cap the recess to the
  // surveyed wall returns. Keep the cap below the 14.914 m walking plane.
  const pos=Array.from(g.getAttribute('position').array),ix=Array.from(g.index!.array)
  for(let i=0;i<pos.length;i+=3){
    if(Math.abs(pos[i+1]-14.918)<.0003&&pos[i]> -9.23&&pos[i]< -6.55&&pos[i+2]>135.8&&pos[i+2]<140)
      pos[i+1]=14.894
  }
  const edge=[[-10.69,138.52],[-10.13,135.68],[-7.20,136.25],[-6.63,138.85],
    [-6.11,138.977],[-6.34,140.33],[-7.545,139.938],[-7.804,139.128]]
  const centre=pos.push(-7.69,14.899,138.68,-7.69,14.77,138.68)/3-2
  for(const [x,z] of edge)pos.push(x,14.899,z,x,14.77,z)
  for(let i=0;i<edge.length;i++){
    const a=centre+2+i*2,b=centre+2+((i+1)%edge.length)*2
    ix.push(centre,b,a,centre+1,a+1,b+1,a,b,b+1,a,b+1,a+1)
  }
  // Both existing walls end in single leaves at the sides of the cut.
  // Fold the stone back to the far cheek and line the shallow soffit.
  const row=(points:number[][],y:number)=>points.map(([x,z])=>pos.push(x,y,z)/3-1)
  const join=(a:number[],b:number[])=>{
    for(let i=1;i<a.length;i++)ix.push(a[i-1],a[i],b[i],a[i-1],b[i],b[i-1])
  }
  const lintel=row(kioskReturn,17.286)
  join(row(kioskReturn,14.891),lintel)
  join(lintel,row([[-7.757,139.096],[-7.204,136.267]],17.286))
  const moulding=row(pierReturn,16.746)
  join(row(pierReturn,14.891),moulding)
  const cornice=[[-6.963,138.632],[-7.301,139.014],[-7.522,139.772]]
  const cap=row(cornice,16.978)
  join(moulding,cap)
  join(cap,row(cornice,17.166))
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(ix)
}

// The two runs of five shop arches use one fitted radius (residuals on
// the faceted wall range from -12 to +5 cm). Profile a shallow projecting
// archivolt and a stone key in front of the unbroken shop glazing.
export function courtTrim(g:T.BufferGeometry){
  const pos=Array.from(g.getAttribute('position').array),ix=Array.from(g.index!.array)
  for(const first of [-21.634,10.903])for(let j=0;j<5;j++){
    const station=first+j*4.382
    const vertex=(u:number,y:number,r:number)=>{
      const a=(station+u)/41.905
      return pos.push(-45.35+r*Math.sin(a),y,134.475+r*Math.cos(a))/3-1
    }
    const quad=(a:number,b:number,c:number,d:number)=>ix.push(a,b,c,a,c,d)
    let prev:number[]=[]
    for(let i=0;i<=20;i++){
      const a=(i/10-1)*.819
      const point=(r:number,d:number)=>vertex(r*Math.sin(a),3.946+r*Math.cos(a),d)
      const row=[point(2.455,42.04),point(2.455,41.72),point(2.51,41.72),point(2.56,41.774),
                 point(2.645,41.774),point(2.678,41.736),point(2.737,41.736),point(2.737,42.04)]
      if(i)for(let k=1;k<row.length;k++)quad(prev[k-1],prev[k],row[k],row[k-1])
      prev=row
    }
    const block=(u:number,y:number,w:number,h:number,d:number)=>{
      const side=(r:number)=>[-1,1].flatMap(i=>[-1,1].map(k=>vertex(u+i*w*.5,y+k*h*.5,r)))
      const [a,b,c,e]=side(42.04),[A,B,C,E]=side(d)
      quad(A,C,E,B);quad(A,a,b,B);quad(B,b,e,E);quad(E,e,c,C);quad(C,c,a,A)
    }
    block(0,6.556,.278,.434,41.66)
    for(const sign of [-1,1]){
      block(sign*1.925,5.603,.444,.183,41.643)
      block(sign*1.925,5.468,.355,.091,41.703)
      block(sign*1.925,4.427,.281,1.994,41.746)
      block(sign*1.925,3.566,.392,.317,41.696)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(ix)
}
