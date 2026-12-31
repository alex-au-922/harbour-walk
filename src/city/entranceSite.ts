import type {Atlas} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// HK1980 grid, metres. Local +Z points out of the lower doors. The bridge
// landing opens on the opposite side. Width/depth use the shaft, not the
// outline of both projecting roofs or the coarser pedestrian obstacle.
export const entrances=[
  {key:'11-sw-5a/B363531755101063A0',id:2320,x:-832.769,z:370.277,yaw:Math.atan2(4.19,-3.754),
    width:5.626,depth:2.972,hood:2.52,soffit:7.199,deck:9.7,top:14.853,bays:2},
  {key:'11-sw-5a/B364591780701063A0',id:2139,x:-935.43,z:624.55,yaw:Math.atan2(5.20,-4.74),
    width:7.01,depth:4.45,hood:2.44,soffit:7.52,deck:9,top:15.28,bays:2},
  {key:'11-sw-5a/B365111767801063A0',id:2068,x:-990.47,z:496.66,yaw:Math.atan2(2.94,-2.64),
    width:3.95,depth:3.74,hood:1.72,soffit:7.54,deck:9,top:15.6,bays:1},
  {key:'11-sw-5a/B365261775001063A0',id:2037,x:-1008.19,z:572.2,yaw:Math.atan2(-4.75,4.26),
    width:6.38,depth:4.16,hood:2.05,soffit:7.33,deck:9,top:15.63,bays:2},
] as const
export type Entrance=typeof entrances[number]
export const entranceProxyIds=entrances.map(site=>site.id)
export const isEntrance=(key:string)=>entrances.some(site=>site.key===key)

function local(site:Entrance,x:number,z:number){
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw)
  return {u:(x-site.x)*c-(z-site.z)*s,v:(x-site.x)*s+(z-site.z)*c}
}

// Automatic street-level shops attached to twelve walls on these four
// structures. Test their wall midpoint in the actual oriented footprint.
export function entranceFront(x:number,z:number){
  if(x> -824||x< -1017||z<362||z>633)return false
  return entrances.some(site=>{
    const {u,v}=local(site,x,z)
    return Math.abs(u)<site.width*.5+.12&&v<.12&&v> -site.depth-.12
  })
}

export function entranceBarriers(atlas:Atlas,m:Barriers){
  for(const site of entrances){
    const {x,z,yaw,width,depth,top}=site
    const a=x-Math.sin(yaw)*depth*.5,b=z-Math.cos(yaw)*depth*.5
    m.box(a,b,yaw,width,depth,atlas.ground(x,z)-1,top)
    // The waiting area has two solid returns on the upper floor only.
    if(site.id===2037)for(const u of [-2.76,2.58]){
      const c=Math.cos(yaw),s=Math.sin(yaw),v=-depth-1.8
      m.box(x+u*c+v*s,z-u*s+v*c,yaw,.1,3.6,9.48,13.2)
    }
  }
}

// Door spurs in the pedestrian graph terminate at or behind the door
// plane. Stop at the public side with room for the walking capsule. Apply
// this before Paths measures each edge so lengths and map picks agree.
export function fitEntranceApproaches(line:{x:number;y:number;z:number}[]){
  for(const p of line){
    if(p.x> -824||p.x< -1017||p.z<362||p.z>633)continue
    for(const site of entrances){
      const {u,v}=local(site,p.x,p.z)
      if(Math.abs(u)>site.width/2-.45)continue
      const upper=p.y>8&&p.y<11
      if(!upper&&(p.y<3||p.y>5))continue
      const distance=upper?-v-site.depth:v
      if(distance<-.6||distance>=.45)continue
      const shift=(upper?-1:1)*(.45-distance)
      // The original twin-door spurs aim at the divider between bays.
      // Line up with the inner glazed leaf, clear of the call button.
      const across=site.bays===1?0:Math.sign(u)*(site.width/4-.336)-u
      p.x+=Math.sin(site.yaw)*shift+Math.cos(site.yaw)*across
      p.z+=Math.cos(site.yaw)*shift-Math.sin(site.yaw)*across
    }
  }
}

// The Grand Stanford survey encloses both ends of the small waiting
// area across the e725 approach and 6 cm inside the upper doors. Remove
// the two planar caps only. The sloped piers, deck, side walls and roof
// share some of their vertices but do not lie on either plane.
export function openLiftLanding(key:string,g:import('three').BufferGeometry){
  if(key!=='11-sw-5a/I364481767703063A0'||!g.index)return
  const site=entrances.find(s=>s.id===2037)!
  const pos=g.getAttribute('position'),index=g.index
  const cap=(i:number)=>{
    if(pos.getY(i)<9.47||pos.getY(i)>13.21)return 0
    const {u,v}=local(site,pos.getX(i),pos.getZ(i))
    if(Math.abs(u)>2.8)return 0
    return Math.abs(v+4.095)<.029?1:Math.abs(v+7.69)<.029?2:0
  }
  const kept:number[]=[]
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    const wall=cap(a)
    if(!wall||cap(b)!==wall||cap(c)!==wall)kept.push(a,b,c)
  }
  if(kept.length!==index.count)g.setIndex(kept)
}
