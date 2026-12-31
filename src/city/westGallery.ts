import {treeWalk,treeWalkBarriers,treeWalkRails,treeWalkSlab} from './treeGallery.ts'
import {arcadeBarriers} from './cultureArcade.ts'
import {heritageSides} from './heritageSides.ts'
import {towerStepRails} from './heritageStairMesh.ts'
import {towerStepBarriers} from './heritageSteps.ts'
import type {Kit,V} from '../model.ts'
import type {Atlas,P} from './atlas.ts'
import type {Barriers} from './barriers.ts'

type Plan=[number,number]
type Edge={a:Plan,b:Plan,y:number}
const guards:Edge[]=[]

// Offset consecutive survey segments to the edge of the same slab.
// Intersect the returns at each bend instead of leaving floating rail ends.
function gallery(y:number,side:number,...line:Plan[]){
  const normal=line.slice(1).map(([x,z],i)=>{
    const dx=x-line[i][0],dz=z-line[i][1],l=Math.hypot(dx,dz)
    return [dz/l,-dx/l]
  })
  const points=line.map(([x,z],i):Plan=>{
    const [a,b]=normal[Math.max(i-1,0)],[c,d]=normal[Math.min(i,normal.length-1)]
    const t=side/(1+a*c+b*d)
    return [x+(a+c)*t,z+(b+d)*t]
  })
  for(let i=1;i<points.length;i++)guards.push({a:points[i-1],b:points[i],y})
}
for(const side of [-1.21,1.21]){
  gallery(8.3,side,[-30.2,138.8],[-30.6,136.9],[-30.6,134.4],[-30,132.2])
}
gallery(8.3,-1.12,[-32.2,147.2],[-30,149.6],[-28.9,150.25])
// Join the south side to the lift jamb and the north side of the
// curved gallery to the next turn. The crossways at both ends stay free.
gallery(8.3,1.12,[-33.2,147.2],[-32.2,147.2],[-30,149.6],[-28.93,150.25])
gallery(8.3,-1.19,[-9.1,146.6],[-14.1,149],[-19.4,149.1],[-24.4,146.8],[-26.5,148.9])
gallery(8.3,1.15,[-4.3,132.6],[-3.9,137],[-5,142.7],[-9.1,146.6],[-14.1,149],
  [-15.6,149],[-19.4,149.1],[-24.4,146.8],[-26.5,148.9],[-27.2,149.64])

// Protect the exposed gallery edge and the short stair returns.
// The Star House landing already steps down along both sides.
gallery(7.3,1.22,[-164.55,21.82],[-174.15,29.9])
// Stop the end post just inside the diagonal 1881 court wall.
gallery(10.8,0,[-26.164,146.844],[-24.69,145.37])
// Keep the mouth of the descending flight open. Continue the handrail
// back along the raised gallery, on the exposed side of the stair.
gallery(7.3,0,[-132.50,50.23],[-132.60,48.34],[-132.97,47.44])
gallery(7.3,0,[-133.02,46.91],[-132.79,45.78])
// At the switchback the sloped rails stop at the last riser. Join them
// to the two sides of the masonry parapet, leaving its faces intact.
gallery(5.7,0,[-132.115,56.128],[-132.89,56.69])
gallery(5.7,0,[-132.864,57.144],[-132.817,57.52])
gallery(5.7,0,[-136.513,56.489],[-135.628,57.003])
gallery(5.7,0,[-135.615,57.37],[-135.575,57.771])

// Thin masonry piers sit in the bay, away from the lower arcade. Do not
// drop a post through every short polyline segment on the floors below.
const [treeX,treeY,treeZ]=treeWalk[2]
const piers:[number,number,number][]=[
  [-30.6,135.75,8.3],[-22.3,147.76,8.3],[-15,149,8.3],[treeX,treeZ,treeY],[-26.2,145.42,10.8]
]
export function westGalleryBarriers(atlas:Atlas,m:Barriers){
  towerStepBarriers(m)
  treeWalkBarriers(m)
  arcadeBarriers(atlas,m)
  // The existing mesh screen and its canopy post outside the former
  // fire station. The rest of the guard already follows the fitted wall.
  m.span(-76.576,131.234,3.85,-78.85,131.989,3.85,.018,0,1.37)
  m.span(-78.85,131.989,3.85,-80.151,132.538,3.85,.018,0,1.37)
  m.span(-77.75,131.64,3.79,-77.75,131.64,3.79,.081,0,2.91)
  heritageSides(m)
  // Existing parapet on the Cultural Centre north gallery, B356701722402063A0.
  // The 40 cm coping narrows at the ramp and turns north at the other end.
  // Only the upper level is solid. Keep the lower walk and arcade open.
  m.span(-201.374,51.309,7.3,-170.268,48.782,7.3,.205,-.24,1.085,true)
  m.span(-170.268,48.782,7.3,-170.229,49.387,7.3,.207,-.24,1.085)
  m.span(-170.229,49.387,7.3,-169.62,57.252,7.3,.239,-.01,1.085,true)
  m.span(-201.37,51.423,7.3,-203.139,51.566,7.3,.09,-.22,1.09)
  m.span(-203.139,51.566,7.3,-221.282,53.044,6.42,.108,-.32,1.09,true)
  // Existing masonry at the arcade pier, upper parapet and both ends
  // of the landing. Leave the public passage beneath the high rail free.
  m.span(-135.25,49.56,4.4,-133.46,49.41,4.4,.03,-.25,2.48)
  m.span(-135.79,49.10,4.4,-133.50,48.91,4.4,.03,-.25,2.48)
  m.span(-133.02,46.91,7.3,-132.97,47.44,7.3,.03,-.05,1.06)
  m.span(-132.917,56.642,5.7,-132.864,57.144,5.7,.025,-.08,1.06)
  m.span(-135.628,56.966,5.7,-135.615,57.37,5.7,.025,-.08,1.06)
  for(const {a,b,y}of guards)m.span(a[0],a[1],y,b[0],b[1],y,.065,-.06,1.08)
  for(const [x,z,level]of piers){
    const base=atlas.ground(x,z)-.55
    m.span(x,z,base,x,z,base,.325,0,level-.35-base)
  }
}

export function westGallery(k:Kit,atlas:Atlas){
  const iron=0x303633,cap=0x9d835a,sill=0xddd0b7
  const posts=new Set<string>()
  for(const {a:[x,z],b:[u,v],y}of guards){
    const dx=u-x,dz=v-z,h=Math.hypot(dx,dz),n=Math.ceil(h/1.68)
    const angle:V=[0,Math.atan2(dx,dz),0]
    const modern=y<8.3
    const rail=(color:number,rise:number,w:number,d:number)=>
      k.block(color,x+dx/2,y+rise,z+dz/2,w,d,h+.012,angle)
    if(modern){
      const teal=0x397073
      rail(teal,.09,.102,.202)
      rail(0xa5b9b8,.58,.051,.041)
      rail(0xc3cbc9,1.032,.102,.076)
      for(let j=0;j<=n;j++)k.block(teal,x+dx*j/n,y+.52,z+dz*j/n,.071,1.04,.071,angle)
      continue
    }
    rail(sill,.049,.18,.133)
    rail(iron,.2,.044,.04)
    rail(iron,.87,.036,.033)
    rail(iron,1.01,.066,.071)
    rail(cap,1.054,.067,.02)
    for(let j=0;j<=n;j++){
      const a=x+dx*j/n,b=z+dz*j/n,id=a.toFixed(3)+','+b.toFixed(3)
      if(posts.has(id))continue
      posts.add(id)
      k.block(iron,a,y+.56,b,.077,.984,.077,angle)
      k.block(iron,a,y+.17,b,.119,.126,.119,angle)
      k.block(cap,a,y+.944,b,.102,.036,.102,angle)
    }
    const bars=Math.max(2,Math.round(h/n/.158))
    for(let j=0;j<n*bars;j++){
      if(j%bars===0)continue
      const t=j/(n*bars)
      k.block(iron,x+dx*t,y+.587,z+dz*t,.022,.796,.022,angle)
    }
  }
  towerStepRails(k)
  treeWalkRails(k)
  // Upper door of the same lift serving the lower court. Inside the
  // measured enclosure a deep threshold joins the existing gallery.
  const yaw=Math.atan2(1.4,-.2),sin=Math.sin(yaw),cos=Math.cos(yaw)
  const door=(colour:number,u:number,h:number,v:number,w:number,r:number,d:number)=>
    k.block(colour,-34.4+u*cos+v*sin,8.3+h,147.4-u*sin+v*cos,w,r,d,[0,yaw,0])
  door(0xa07255,0,-.08,-.22,2.23,.17,1.25)
  door(0x534841,0,1.15,-.742,2.31,2.32,.13)
  for(const side of [-1,1]){
    door(0xafa493,.421*side,1.034,-.642,.821,2.06,.094)
    door(0xd5c8ae,.842*side,1.03,-.59,.035,2.06,.12)
    door(0x877256,.975*side,1.07,-.622,.216,2.15,.14)
  }
  door(0xceb58b,0,2.144,-.62,2.16,.157,.14)
  door(0x34413a,0,2.14,-.541,.42,.118,.035)
  door(0xeabe65,0,2.14,-.516,.041,.071,.012)
  door(0x3e4443,.957,1.115,-.52,.098,.275,.048)
  door(0xe6b546,.957,1.12,-.485,.051,.051,.025)
  // Protect the separate stair landing on the upper return.
  // The wall approaches the far corner by another nine centimetres.
  // Trim the wall end only, keeping the outer edge under the handrail.
  k.block(0xb58570,-25.443,10.8-.097,145.923,2.4,.208,1.13,[0,Math.PI/4,0])
  for(const [x,z,level]of piers){
    const y=atlas.ground(x,z)-.55
    k.block(0xd5bd9d,x,(y+level-.33)/2,z,.414,level-.33-y,.414)
    k.block(sill,x,y+.57,z,.556,1.14,.556)
    k.block(sill,x,level-.62,z,.585,.284,.585)
    k.block(0xb59069,x,level-.47,z,.712,.075,.712)
    k.block(sill,x,level-.365,z,.805,.146,.805)
  }
}

// Both galleries sit on an occupied podium. The structure under the
// surveyed floor is already present, except for the five separate piers.
export function podiumLanding(a:P,b:P){
  if(treeWalkSlab(a,b))return true
  if(a.y!==b.y)return false
  const x=(a.x+b.x)/2,y=a.y,z=(a.z+b.z)/2
  return x> -36&&x< -2&&z>124&&z<157&&y>=8.3||
    x>41&&x<54&&z>153&&z<157&&y===6.7||
    x> -225&&x< -115&&z> -6&&z<62&&y===7.3
}
