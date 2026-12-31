import { random } from '../world.ts'
import { arc, Decorations, frame, turn, type Point } from './christmasLights.ts'

const amber=0xffad38,ivory=0xffe5a5,berry=0xcf173d

// Folded brass sheet has a ridge along each point, on both faces.
export function star(d:Decorations,p:Point,r:number,yaw:number,lit=true){
  const at=frame(p,yaw,r)
  const tip=(i:number)=>{
    const a=i*turn/10,w=i%2?.437:1
    return at(Math.sin(a)*w,Math.cos(a)*w)
  }
  for(let i=0;i<10;i++){
    const a=tip(i),b=tip(i+1)
    for(const side of [-1,1])
      d.tri(a,b,at(0,0,side*.259),i%2?0xffab28:0xffeea4,lit?224:140)
    if(lit&&i%2===0)d.bulb(a,r*.64,ivory)
  }
  if(lit)for(const side of [-1,1])d.bulb(at(0,0,side*.28),r*2,ivory)
}

export function bow(d:Decorations,p:Point,yaw:number,size:number){
  const at=frame(p,yaw,size)
  for(const s of [-1,1]){
    const edge=(u:number,v:number,w:number)=>at(u*s,v,w)
    const ribbon=[edge(.05,0,.01),edge(.65,-.18,0),edge(.82,-.085,.17),
      edge(.79,.21,.25),edge(.624,.335,.147),edge(.05,.07,.02)]
    for(let i=1;i<ribbon.length;i++){
      d.tri(ribbon[i-1],ribbon[i],edge(.09,.02,.29),[0,0x8e1032,0xde1433,0xff363b,0xed253d,0xa70e2d][i],93)
    }
    const a=edge(.05,0,0),b=edge(.41,-.71,.14),c=edge(.441,-.505,.115)
    d.tri(a,b,c,0x9c112c,80)
    d.quad(a,c,edge(.639,-.58,.11),edge(.225,-.026,.022),berry,77)
  }
  d.orb(at(0,0,.197),size*.147,amber)
}

function parcel(d:Decorations,p:Point,yaw:number,size:number,high:number,wrap:number){
  const at=frame(p,yaw,size)
  for(let i=0;i<4;i++){
    const a=i*turn/4,u=Math.cos(a),v=Math.sin(a)
    const side=(x:number,y:number,z:number)=>at(u*x+v*z,y,-v*x+u*z)
    function panel(w:number,low:number,top:number,z:number,col:number){
      d.quad(side(-w,low,z),side(w,low,z),side(w,top,z),side(-w,top,z),col,109)
    }
    panel(.5,0,high-.12,.5,wrap)
    panel(.531,high-.12,high,.531,wrap)
    panel(.084,0,high-.12,.509,ivory)
    panel(.084,high-.12,high,.54,ivory)
    d.quad(side(-.084,high+.006,.54),side(.084,high+.006,.54),side(.084,high+.006,0),side(-.084,high+.006,0),ivory,92)
    const loop=arc(8,t=>side(0,high+Math.sin(t*Math.PI)*.19,.286*Math.sin(t*Math.PI)+.057*Math.sin(t*turn)))
    d.tube(loop,size*.033,ivory,144,4)
  }
  d.quad(at(-.53,high,-.53),at(.53,high,-.53),at(.53,high,.53),at(-.53,high,.53),wrap,89)
}

// A ring of wrapped gifts fits entirely inside each plinth. Use the same
// edge count and radius as the circular barrier in the Central forecourt.
export const platformSides=48
export function christmasTree(origin:Point,r:number,height:number,yaw:number,central:boolean){
  const d=new Decorations()
  const rng=random(central?116346:38734)
  const at=frame(origin)
  const polar=(a:number,y:number,rad:number)=>at(Math.sin(a)*rad,y,Math.cos(a)*rad)
  const base=r*.116
  d.drum(at(0,-.11),r,base+.11,0xa21a34,75,platformSides)
  d.drum(at(0,base*.89),r*.992,base*.18,0xffc976,221)
  d.drum(at(0,base*1.07),r*.963,.039,0x224443,63)
  d.drum(at(0,base*.094),r*1.001,.063,0xd19957,115)
  const centre=height*.945
  const crown=height-centre
  d.drum(at(0,height*.837),height*.0052,height*.102,amber)
  star(d,at(0,centre),crown,yaw)
  star(d,at(0,centre),crown*.925,yaw+turn*.25)

  // Each skirt sweeps upward into the one above it. Stagger the branches
  // and break up the silhouette, including when looking down from the wheel.
  const tiers=central?15:12
  const pine=[0x153e2b,0x204e34,0x1e5038,0x133227,0x2a5739,0x17442f]
  const sections=Array.from({length:tiers},(_,j)=>{
    const f=j/tiers,w=r*(.813-.786*f),y=height*(.096+.791*f)
    const rise=Math.min((.921*height-y),height*1.53/tiers)
    const count=Math.round(20+37*(1-f)),angle=2.4*j
    const bough=(i:number,u:number,t:number)=>polar(angle+i*turn/count,y+rise*t,w*u)
    for(let i=0;i<count;i++){
      const left=bough(i,.942,.012),right=bough(i+1,.942,.012)
      const top=bough(i+.5,j===tiers-1?.01:.52,1)
      const end=bough(i+.5,.941+rng()*.06,-.032-rng()*.091)
      d.tri(left,top,end,pine[(i+j)%6])
      d.tri(end,top,right,pine[(i*3+j+1)%6])
      d.tri(end,right,at(0,y-rise*.08),0x0b322b)
      d.tri(left,end,at(0,y-rise*.08),0x0c3b2c)
    }
    return {w,y,rise,count,bough}
  })
  d.endSilhouette()

  for(const {w,y,rise,count,bough} of sections){
    for(let i=0;i<count;i++){
      const u=i+.5,t=.18+rng()*.23
      // Two overlapping sprays follow the slope of each skirt. Keep the
      // dark, folded core visible through the needles at the outer rim.
      const out=1.069+rng()*.038
      if(i%2)d.sprig(bough(u-1.86,.844,.422),bough(u+1.86,.842,.458),
        bough(u+1.93,.987,-.244),bough(u-1.75,.993,-.211),i,154+i%29)
      for(const side of [-1,1]){
        const j=u+side*.358,v=t-.416+side*.093
        const reach=out-side*.036
        d.sprig(bough(u-1.34,.765,t+.25),bough(u+1.34,.78,t+.271),
          bough(j+1.26,reach+.028*side,v),bough(j-1.26,reach-.028*side,v-.073),
          2*i+(side===1?1:0),181+(i*23+side*13+59)%72)
      }
      for(let k=0;k<3;k++){
        const h=rng()*.49-.072
        d.bulb(polar(turn*rng(),y+rise*h,w*(1.051-h*.39)),r*(.061+.054*rng()),k===1?0xffdb81:0xffa52e)
      }
    }
  }

  for(let j=0;j<tiers-1;j++){
    const {w,y,rise}=sections[j],n=Math.max(3,Math.round(9*w/r))
    const scallop=(t:number,offset=0)=>{
      const h=.15+.132*Math.cos(turn*n*t)
      return polar((t+.036*j)*turn,y+rise*h,w*(1.083-h*.36)+offset)
    }
    const lights=arc(n*12,t=>scallop(t))
    d.tube(lights,.011*r,j%2?0xd9a156:0xffbd52,221,4)
    lights.slice(1).forEach((p,i)=>d.bulb(p,r*(i%3?.071:.105),i%4?ivory:amber))
    for(let k=0;k<n;k++){
      const a=turn*(k/n+.036*j),t=(k+.5)/n
      const size=r*(.034+rng()*.025)*(1-j*.022)
      const p=scallop(t,size*.24)
      p[1]-=size*.91
      d.bauble(p,size,[0xe3213a,0xf5b94b,central?0xc12348:0x269995,0xffdc91,0xbf1c34][(j*3+k)%5],9)
      d.bulb(frame(p,a)(0,size*.62,size*.87),size*.92,ivory)
      const anchor=scallop(k/n,r*.044)
      if((j+k)%4===0)star(d,anchor,r*.073,a)
      else if(j%3===1)bow(d,anchor,a,r*.14)
      else d.orb(anchor,size*.73,(j+k)%2?berry:amber)
    }
  }
  const count=central?22:16
  for(let i=0;i<count;i++){
    const a=i*turn/count
    parcel(d,polar(a,base*1.07+.038,r*.763),a-.18+rng()*.36,r*(.13+.074*rng()),.76+.66*rng(),
      [0xd4193e,0x128b78,0xb52337,0xe39536,0x19516f][i%5])
  }
  for(let i=0;i<120;i++){
    const a=turn*i/120
    d.bulb(polar(a,base*.59,r*1.005),r*.077)
    if(i%5===0)star(d,polar(a,base*.55,r*1.005),base*.29,a,false)
  }
  return d
}
