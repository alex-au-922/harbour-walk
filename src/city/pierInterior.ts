import * as T from 'three'
import { Kit, box, joint, make, metal } from '../model'
import type { Atlas } from './atlas'
import { type Arcade, Bay } from './kiosksKit'
import { pierBoard, pierPoster, sign } from './kiosksArt'
import { terminalInterior } from './terminalInterior'
import { pierMaterial } from './pierFinish'
import { pierRoof } from './pierRoof.ts'
import { gangway, pierApron, pierCeiling, pierEnd, pierFlights, pierUpper, pierFloor, pierFront, pierLevel, pierLocal,
  pierWidth, pierWorld, pierYaw } from './pierPassage'

const height=pierCeiling-pierLevel,green=0x155848,ivory=0xf0ead6,enamel=0xa8c1b9
const slope=Math.atan(gangway(1)-gangway(0))

// Share the arcade's lettering atlas and metal finish instead of creating
// more textures for the same company sign and repeated direction boards.
export function pierSigns(site:Arcade){
  const axis=pierWorld(1,0),b=new Bay(site,121.8,pierLevel,58.3,axis.x,axis.z)
  b.print(pierBoard('天星小輪往中環及灣仔','Star Ferry to Central & Wan Chai','↑',940,112),
    -39.8,2.52,1.346,6.48,.635)
  b.print(sign('出 口　・　尖 沙 咀','Exit to Tsim Sha Tsui','#134f40','#fff1d6',558,94),
    -38.75,2.505,1.092,2.99,.505,Math.PI)
  b.print(pierPoster,-41.676,1.543,1.249,1.95,1.06)
  b.print(pierBoard('中 環 上 層','Central ・ Upper Deck','→',456,105),-37.66,1.921,-6.552,2.19,.485)
  b.print(pierBoard('灣 仔','Wan Chai','←',412,105),-40.38,1.921,-6.552,2.19,.485)
  const central=pierBoard('往 中 環','To Central','↑',560,100)
  const exit=sign('返 回 尖 沙 咀','Exit to Tsim Sha Tsui','#134f40','#fff1d6',556,100)
  for(const v of [-18.96,-32.76]){
    const x=gangway(v)
    b.block(0x304342,x,2.51,v,3.27,.56,.113,0,slope)
    for(const side of [-1,1]){
      const t=side*.062
      b.print(side===1?central:exit,x+t*Math.sin(slope),2.51,v+t*Math.cos(slope),
        3.193,.521,slope+(side===1?0:Math.PI))
    }
  }
  const [link,other]=pierFlights
  for(const f of [link,other]){
    const {x,z,du,dv,landing}=f
    const art=f===link?pierBoard('中 環 上 層','Central ・ Upper Deck','↑',476,95):
      pierBoard('灣 仔 候 船 室','Wan Chai Waiting Area','→',476,95)
    b.print(art,x+du*(landing-.112),pierUpper-pierLevel+2.4,z+dv*(landing-.112),
      2.164,.424,Math.atan2(-du,-dv))
  }
}

function canopy(k:Kit,finish?:T.Material){
  // A continuous soffit follows the measured return around the two shop
  // corners. It also closes the roof while the survey texture is loading.
  const edgePoints=[[119.20,75.07],[76.98,22.88],[73.65,19.48],[69.82,16.75],
    [65.43,14.61],[63.08,13.81],[60.65,13.22],[55.65,12.67],[53.14,12.72],
    [48.26,13.46],[43.70,14.96],[38.97,17.33],[37.88,17.33],[36.92,16.88],[35.03,15.08]]
  const shape=new T.Shape([...pierFront,...edgePoints].map(([x,z])=>{
    const {u,v}=pierLocal(x,z)
    return new T.Vector2(u,v)
  }))
  const ceiling=new T.ExtrudeGeometry(shape,{depth:.135,bevelEnabled:false})
  ceiling.rotateX(Math.PI/2)
  make(k.root,ceiling,finish??ivory,0,7.217-pierLevel)
  const yaw=Math.atan2(1.6193,67.1096)
  const edge=(u:number)=>13.9092-(u+55.407)*Math.tan(yaw)
  const fascia=(y:number,h:number,colour:number)=>
    k.block(colour,-21.852,y-pierLevel,edge(-21.852)+.024,67.14,h,.135,[0,yaw,0])
  fascia(7.375,.09,0xf0eadb)
  fascia(7.227,.218,green)
  fascia(7.122,.039,0xbba569)
  for(let i=0;i<22;i++){
    const u=-53.88+i*3.05,z=edge(u)
    k.block(0x366b60,u,3.535,z+.097,.034,.345,.047)
    k.block(0xb5b4a3,u,3.343,z-3.91,.078,.072,7.61)
    k.block(0x65736d,u,3.302,z-4.2,1.72,.086,.25,[0,yaw,0])
    for(const v of [-.06,.06])k.lit(0xfff5d8,u,3.243,z-4.2+v,1.55,.044,.054,[0,yaw,0])
  }
  for(const v of [1.2,3.9,6.6]){
    k.block(0xb4af9d,-21.852,3.351,edge(-21.852)-v,66.9,.04,.084,[0,yaw,0])
  }
  // A second row of fluorescent channels lights the recessed doorways.
  for(const u of [-39.08,-9.15,-6.1,-3.05,0,3.05,6.10,9.15]){
    const v=u< -20?3.61:2.64
    k.block(0x777e73,u,3.334,v,1.97,.103,.285)
    for(const side of [-1,1]){
      k.lit(0xfff4da,u,3.267,v+side*.062,1.84,.037,.061)
      k.block(0xb8bfb1,u+side*.942,3.273,v,.062,.071,.24)
    }
    k.glow(u,3.212,v,0xffd4a8,1.85,.166)
  }
  for(const v of [1.07,2.64,4.21]){
    k.block(0xc8c4ac,0,3.334,v,21.2,.072,.073)
    k.block(0x696d63,0,3.303,v-.012,21.2,.022,.022)
  }
  for(const [x,z,angle] of [[49,10,.28],[53.4,8.9,.17],[57.9,8.2,0],[61.7,7.5,-.25],
    [65.1,7.1,-.52],[68.35,8.87,-.61],[71.42,11.48,-.79],[73.72,14.8,-.85],[76.1,17.9,-.89]]){
    const {u,v}=pierLocal(x,z)
    k.block(0x65736d,u,3.34,v,2.04,.102,.234,[0,angle-pierYaw,0])
    k.lit(0xfff5d8,u,3.269,v,1.91,.046,.165,[0,angle-pierYaw,0])
  }
}

function upperEntrance(k:Kit){
  // Preserve the 6.66 m bay between the surveyed chamfers. The centre of
  // this door leads to two real stair flights modelled by crossings.ts.
  k.block(0xd8d5c4,-39.8,3.27,1.126,6.71,.82,.34)
  k.block(green,-39.8,3.02,1.241,6.69,.071,.18)
  k.block(0x213f4a,-39.8,2.52,1.22,6.66,.704,.244)
  k.lit(0xf9f7de,-39.8,2.883,1.314,6.54,.03,.067)
  for(const [x,w] of [[-41.69,2.88],[-36.86,.78]]){
    k.block(ivory,x,.978,1.089,w,2.47,.282)
    k.block(green,x,.346,1.082,w,.896,.312)
    k.block(0x303e39,x,.084,1.094,w,.153,.343)
    for(const s of [-1,1])k.block(0x939692,x+s*(w*.5-.042),1.09,1.226,.082,2.2,.08)
  }
  k.block(green,-41.676,1.543,1.219,2.061,1.147,.05)
  k.block(0xcba34b,-38.75,.012,1.194,3.02,.016,.118)
  for(const [u,v] of [[-38.9,.42],[-38.9,-1.811],[-39.24,-4.98],[-34.88,-5.14],[-44.7,-4.93]]){
    k.block(0x647974,u,2.848,v,2.065,.115,.269)
    k.lit(0xfff6dc,u,2.778,v,1.93,.035,.194)
  }
  for(const s of [-1,1]){
    const x=-38.75+s*1.554
    k.block(0x75897f,x,1.07,1.185,.134,2.27,.32)
    k.block(green,x,.509,1.175,.151,1.091,.358)
  }
  for(const x of [-37.66,-40.38])k.block(0x344e46,x,1.921,-6.6,2.29,.569,.088)
  const rise=pierUpper-pierLevel
  for(const {u,v,x,z,length,landing,du,dv} of pierFlights){
    const yaw=Math.atan2(du,dv),run=Math.hypot(length,rise)
    const tilt=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(rise,length),yaw,0,'YXZ'))
    const slab=(w:number,h:number,offset:number,y:number,c:number)=>
      k.form(box,c,[(u+x)/2+dv*offset,rise/2+y,(v+z)/2-du*offset],[w,h,run+.25],tilt)
    const level=(d:number,h:number,y:number,offset:number,c:number,w:number,at=landing/2)=>
      k.block(c,x+dv*offset+du*at,rise+y,z-du*offset+dv*at,w,h,d,[0,yaw,0])
    slab(2.63,.13,0,2.97,ivory)
    level(landing,.145,2.91,0,ivory,2.64)
    for(const s of [-1,1]){
      slab(.108,3.38,1.228*s,1.35,ivory)
      slab(.039,1.27,1.161*s,.516,enamel)
      // The second stair turns into the side of the Wan Chai waiting
      // room. Terminate both returns where they meet its angled opening.
      const run=du<0?(s<0?4.04:3.54):landing
      level(run,.91,.423,1.179*s,enamel,.156,run/2)
      level(run,2.09,1.892,1.219*s,ivory,.094,run/2)
      level(run,.076,1.03,1.102*s,green,.083,run/2)
    }
    level(.201,.535,2.4,0,green,2.27,landing)
    level(.205,.051,2.815,0,0xece4cf,1.46)
    for(let i=0;i<5;i++){
      const t=(i+.5)/5
      k.block(0x606760,u+du*length*t,rise*t+2.829,v+dv*length*t,1.64,.15,.257,[0,yaw,0])
      k.lit(0xfff8db,u+du*length*t,rise*t+2.742,v+dv*length*t,1.52,.038,.172,[0,yaw,0])
    }
  }
}

function boardingGallery(k:Kit,finish?:T.Material){
  const front=-8.8,len=front-pierEnd,z=(front+pierEnd)*.5
  // The terminal and the bridge are oblique. Shearing these slabs instead
  // of rotating them keeps both thresholds square to their door frames.
  const slab=new T.BoxGeometry(7.93,1,len)
  slab.applyMatrix4(new T.Matrix4().makeShear(0,0,0,0,Math.tan(slope),0))
  k.form(slab,finish??0xb6ae99,[gangway(z)+.39,-.249,z],[1,.502,1])
  k.form(slab,finish??ivory,[gangway(z)+.39,height+.15,z],[1,.30,1])
  const strip=(dx:number,y:number,w:number,h:number,colour:number)=>
    k.block(colour,gangway(z)+dx,y,z,w,h,len/Math.cos(slope),[0,slope,0])
  for(const side of [-1,1]){
    const x=side*pierWidth
    strip(x,.233,.155,.56,enamel)
    strip(x,.498,.176,.077,green)
    strip(x,2.749,.184,.335,green)
    strip(x,2.542,.149,.066,ivory)
    strip(x*.867,.005,.076,.009,0x756d60)
    for(const h of [.69,.86,1.081]){
      const dx=x-.049*side
      k.line(metal,[gangway(front)+dx,h,front],[gangway(pierEnd)+dx,h,pierEnd],h>1?.039:.018)
    }
    for(let j=0;j<=20;j++){
      const v=front-len*j/20,u=gangway(v)+x
      if(j%2===0){
        k.block(ivory,u,1.638,v,.202,2.249,.205,[0,slope,0])
        k.block(green,u,.829,v,.218,.735,.223,[0,slope,0])
        k.block(0xb8ab86,u,1.188,v,.227,.051,.231,[0,slope,0])
      }else k.line(metal,[u,.48,v],[u,1.104,v],.032)
    }
  }
  for(let j=0;j<10;j++){
    const v=front-len*(j+.5)/10,u=gangway(v)
    k.block(enamel,u,2.821,v,5.08,.179,.156,[0,slope,0])
    k.block(0x516059,u,2.739,v,1.966,.131,.252,[0,slope,0])
    for(const d of [-.063,.063])k.lit(0xfff7dd,u,2.655,v+d,1.814,.049,.064,[0,slope,0])
    k.glow(u,2.616,v,0xffd49f,1.95,.19)

  }
  // Four tactile tracks continue from the entry and meet the turn in
  // front of the waiting room. The former end fence was in the aisle.
  for(let j=0;j<4;j++)strip((j-1.5)*.083,.016,.038,.013,0xd3b65f)
}

// Meet the existing triangulated pavement at both doorways. The same height
// function is used by foot contact, including the slopes at the outer edges.
function approach(root:T.Group,atlas:Atlas,u0:number,u1:number,v0:number,v1:number){
  const xSteps=Math.ceil((u1-u0)*2),zSteps=Math.ceil((v1-v0)*3)
  const slab=new T.PlaneGeometry(u1-u0,v1-v0,xSteps,zSteps)
  slab.rotateX(-Math.PI/2).translate((u0+u1)/2,0,(v0+v1)/2)
  const p=slab.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const u=Math.min(u1-.0001,Math.max(u0+.0001,p.getX(i)))
    const {x,z}=pierWorld(u,Math.max(v0+.0001,p.getZ(i)))
    const y=atlas.ground(x,z)
    p.setY(i,(pierFloor(x,z,y)??y)-pierLevel+.011)
  }
  slab.computeVertexNormals()
  make(root,slab,pierMaterial(atlas)??0xbab3a2)
}

export function pierInterior(group:T.Group,atlas:Atlas){
  terminalInterior(group,1)
  const root=joint(group,121.8,pierLevel,58.3)
  root.rotation.y=pierYaw
  const k=new Kit(root),finish=pierMaterial(atlas)
  const room=(west:number,east:number,back:number,front:number)=>{
    const x=(east+west)/2,z=(back+front)/2
    k.block(finish??0xb6ae99,x,-.208,z,east-west,.42,front-back)
    k.block(finish??ivory,x,height+.09,z,east-west,.18,front-back)
  }
  room(-5.68,3.13,-8.84,.01)
  room(-41.75,-36.39,-6.72,1.23)
  room(-47.4,-41.75,-6.72,-3)
  room(-36.39,-32.08,-6.72,-3.68)
  approach(root,atlas,-10.4,10.4,0,pierApron)
  approach(root,atlas,-41.68,-36.47,1.23,2.8)
  const wall=(u:number,v:number,w:number,d:number)=>{
    k.block(ivory,u,height*.5,v,w,height,d)
    k.block(enamel,u,.57,v,w+.012,1.14,d+.012)
    for(const y of [.08,1.12])k.block(green,u,y,v,w+.02,y===.08?.16:.06,d+.02)
  }
  for(const u of [-5.68,3.13])wall(u,-4.4,.16,8.8)
  const left=gangway(-8.8)-pierWidth,right=left+pierWidth*2
  wall((left-5.6)/2,-8.86,left+5.6,.12)
  wall((right+3.05)/2,-8.86,3.05-right,.12)
  wall(-41.76,-.915,.16,4.29)
  wall(-44.54,-2.98,5.72,.16)
  wall(-36.39,-1.26,.16,4.98)
  wall(-39.74,-6.73,15.32,.16)
  wall(-34.275,-3.67,4.39,.16)
  // The chequered gate sill bridges the old survey threshold. A short
  // tactile strip continues the interior route out onto the level apron.
  k.block(0x688177,0,.014,.016,6.07,.018,.176)
  for(const d of [-.042,.002,.046])k.block(0xb0b9ac,0,.026,d,6.041,.006,.014)
  for(const u of [-.096,0,.096])k.block(0xd5a441,u,.016,2.092,.056,.008,3.944)
  for(const v of [.356,4.16]){
    k.block(0xc59b4e,0,.017,v,.478,.012,.456)
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
      k.block(0xe9c46b,i*.089,.0245,v+j*.086,.041,.007,.041)
  }
  for(const u of [-.096,0,.096])k.block(0xe0b44b,-.803+u,.013,-4.4,.057,.012,8.89,[0,.18,0])
  upperEntrance(k)
  boardingGallery(k,finish)
  canopy(k,finish)
  pierRoof(k,atlas)
  k.end()
}
