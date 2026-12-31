import * as T from 'three'
import type {Atlas} from './atlas.ts'
import { ticketBases } from './westFeet.ts'
import { type Kit, make, type V } from '../model.ts'
import { pierLevel, pierLocal, pierYaw } from './pierPassage.ts'

// The two neighbouring tiles meet at a change of roof level. Follow the
// surveyed corners of both sheets, including the recessed ticket-office
// corner, the curved bus forecourt and the return behind the ferry sign.
const eaves=[
  [35.03,15.08],[43.79,3.82],[46.23,1.46],[52.78,6.64],[59.04,-1.24],[62.16,-5.42],
  [65.66,-2.73],[66.09,-3.28],[80.75,8],[82.31,9.31],[83.79,10.73],[85.15,12.26],
  [86.42,13.82],[90.11,18.4],[125.86,62.67],[125.32,63.10],[128.75,67.34],[119.2,75.07],
  [76.98,22.88],[73.65,19.48],[71.81,18.05],[69.82,16.75],[67.69,15.6],[65.43,14.61],
  [63.08,13.81],[60.65,13.22],[58.16,12.84],[55.65,12.67],[53.14,12.72],[50.67,12.99],
  [48.26,13.46],[45.93,14.12],[43.7,14.96],[41.6,15.96],[39.63,17.09],[38.97,17.33],
  [38.24,17.38],[37.88,17.33],[37.21,17.07],[36.92,16.88]
]
const annex=[...eaves.slice(2,6),[68,-12.96],[67.75,-13.21],[57.73,-11.95],[57.06,-12.4]]
const ivory=0xe0dec8,green=0x225f54,brass=0xbc9c60

// Keep the original soffits and vents. Cap the full outline with a shallow
// weathering layer. Clip each standing seam to the same polygon, so none
// extend across the curved opening or under the adjoining wall.
function sheet(k:Kit,path:number[][],y:number,depth:number,color:number,seam:number){
  const points=path.map(([x,z])=>{
    const {u,v}=pierLocal(x,z)
    return new T.Vector2(u,v)
  })
  const shape=new T.Shape(points)
  const surface=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
  surface.rotateX(Math.PI/2)
  make(k.root,surface,color,0,y-pierLevel)
  const {min,max}=new T.Box2().setFromPoints(points)
  for(let u=min.x+.44;u<max.x;u+=.91){
    const cuts:number[]=[]
    let a=points[points.length-1]
    for(const b of points){
      if((a.x>u)!==(b.x>u))cuts.push(a.y+(b.y-a.y)*(u-a.x)/(b.x-a.x))
      a=b
    }
    cuts.sort((a,b)=>a-b)
    for(let j=1;j<cuts.length;j+=2){
      const d=cuts[j]-cuts[j-1]
      if(d>.14)k.block(seam,u,y-pierLevel+.011,(cuts[j]+cuts[j-1])/2,.033,.028,d-.08)
    }
  }
}

// Horizontal distance along a measured edge and offset towards its outside.
function edge(k:Kit,[x,z]:number[],[a,b]:number[]){
  const length=Math.hypot(a-x,b-z),dx=(a-x)/length,dz=(b-z)/length
  const yaw=-Math.atan2(dz,dx)-pierYaw
  const at=(s:number,y:number,d:number):V=>{
    const {u,v}=pierLocal(x+s*dx-d*dz,z+s*dz+d*dx)
    return [u,y-pierLevel,v]
  }
  const block=(c:number,s:number,y:number,d:number,w:number,h:number,t:number)=>
    k.block(c,...at(s,y,d),w,h,t,[0,yaw,0])
  const band=(c:number,y:number,h:number,d:number,t:number)=>block(c,length/2,y,d,length+.038,h,t)
  return {length,block,band,at,yaw}
}

function frontage(k:Kit,a:number[],b:number[],bays:number,emblem=false){
  const {length,band,block,at,yaw}=edge(k,a,b)
  // The low-resolution photograph on this return included a stretched
  // advertisement. Stand the new framed panels outside the survey plane.
  const bottom=emblem?6.92:7.42
  band(0xd2cfbc,(bottom+11.48)/2,11.48-bottom,.016,.156)
  band(0x264d48,7.638,.246,.121,.122)
  band(ivory,7.84,.152,.16,.18)
  band(0x284c48,11.21,.199,.137,.188)
  band(ivory,11.407,.202,.136,.275)
  band(brass,11.092,.044,.165,.134)
  const mid=length/2,pitch=(length-.29)/bays
  for(let j=0;j<bays;j++){
    const x=.145+(j+.5)*pitch
    if(emblem&&Math.abs(x-mid)<1.55)continue
    block(0x314446,x,9.463,.113,pitch,3.09,.057)
    const glass=[0x365663,0x435d69,0x344e58,0x4a666e][j%4]
    block(glass,x,9.112,.149,pitch-.109,2.024,.035)
    block(0x223943,x,10.584,.149,pitch-.109,.707,.035)
    block(0xacae9f,x,10.171,.18,pitch,.074,.087)
    block(ivory,x-pitch/2+.022,9.457,.171,.081,3.113,.134)
    block(0x82928d,x,8.065,.185,pitch,.076,.085)
    if(j%4===2)block(0xb29d72,x,10.83,.175,pitch*.78,.045,.025)
  }
  for(const x of [.026,length-.026])block(ivory,x,9.46,.143,.245,3.25,.225)
  if(!emblem)return
  // Raised enamel roundel. The face and its rim have real thickness at
  // the shallow angle from the elevated promenade.
  block(ivory,mid,9.46,.138,3.206,3.21,.13)
  for(const side of [-1,1])block(green,mid+side*1.55,9.46,.217,.068,3.17,.122)
  const disc=new T.CylinderGeometry(1,1,1,40).rotateX(Math.PI/2)
  for(const [c,d,r] of [[brass,.247,1.236],[green,.304,1.158]]){
    k.form(disc,c,at(mid,9.473,d),[r,r,.074],[0,yaw,0])
  }
  const star=new T.Shape()
  for(let j=0;j<10;j++){
    const r=j%2?.419:.984,angle=j*Math.PI/5
    const x=r*Math.sin(angle),y=r*Math.cos(angle)
    if(!j)star.moveTo(x,y)
    else star.lineTo(x,y)
  }
  star.closePath()
  const badge=new T.ExtrudeGeometry(star,{depth:.043,bevelEnabled:false})
  make(k.root,badge,0xfff4d7,...at(mid,9.473,.339)).rotation.y=yaw
}


// The taxi and bus queues are covered by two independent concrete roofs.
// Their measured levels differ by 9 cm. Keep the recesses and the daylight
// between them instead of joining the outermost corners with a rectangle.
const taxiHood=[[53,25.61],[56.12,19.18],[56.68,19.45],[61.51,9.48],[73,15.04],
  [68.18,25],[68.8,25.3],[65.68,31.75]]
const busHood=[[66.11,40.44],[71.58,36],[73.41,38.24],[85.35,28.54],[93.31,38.11],
  [81.33,48.09],[93.71,63.44],[107.55,59.5],[112.43,65.47],[98.72,69.38],[94.34,75.17]]
function hood(k:Kit,path:number[][],y:number){
  sheet(k,path,y,.101,0x6c8285,0x95a5a5)
  for(let i=0;i<path.length;i++){
    const {band,block,length}=edge(k,path[i],path[(i+1)%path.length])
    // Galvanised coping, rain channel and scuppers along the exposed lip.
    band(0x455c59,y+.017,.067,-.016,.204)
    band(0xc3c9bb,y+.054,.044,-.019,.213)
    if(length>3){
      const n=Math.ceil(length/6)
      for(let j=0;j<n;j++){
        const s=length*(j+.5)/n
        block(0x384b49,s,y-.049,-.088,.283,.126,.134)
        block(0x94a39b,s,y-.12,-.116,.341,.043,.225)
      }
    }
  }
}

// Follow both legs of the perforated rooftop screen. Its top and bottom
// rails now meet at a corner, and the feet bear directly on the roof.
function screen(k:Kit,a:number[],b:number[]){
  const {band,block,length}=edge(k,a,b),count=Math.round(length/2.9)
  band(0x415855,11.597,.162,0,.213)
  band(0xbac5b6,13.193,.103,0,.214)
  for(let j=0;j<=count;j++){
    const x=length*j/count
    block(0x859791,x,11.56,0,.364,.181,.52)
    block(0x3d5651,x,12.377,0,.092,1.63,.159)
    if(j<count)block(0x80928b,x+length/(2*count),12.39,0,.039,1.504,.123)
  }
  for(let i=0;i<8;i++){
    const y=11.738+i*.182
    band(0x6c8880,y,.075,-.02,.102)
    band(0xc4cdbe,y+.034,.038,.022,.097)
  }
}

function officeRoof(k:Kit){
  const a=[84.48,11.48],b=[125.87,62.67]
  const office=[eaves[5],eaves[6],...eaves.slice(7,11),a,b,[125.34,63.1],[128.56,67.09],
    [135.78,61.24],[131.01,55.35],[120.37,41.74],[111.57,30.88],[96.92,12.8],
    [86.96,.61],[68.64,-12.47],[68,-12.96]]
  sheet(k,office,11.537,.102,0x9aaba7,0xb1bdb7)
  screen(k,[67.89,-2.4],[84.54,11.15])
  screen(k,[84.54,11.15],[124.83,60.91])
  // The 65.8 m office elevation is divided into seventeen groups of three
  // casements. The recessed glass itself belongs to the survey wall.
  const {band,block,length,at,yaw}=edge(k,a,b)
  band(0x30594f,7.71,.324,.093,.276)
  band(ivory,7.932,.14,.135,.384)
  band(0x244843,11.182,.304,.153,.373)
  band(ivory,11.392,.192,.286,.898)
  band(0xb6b8a8,11.511,.083,.326,.865)
  band(brass,11.059,.048,.326,.085)
  for(let i=0;i<=17;i++){
    const x=length*i/17
    block(0xbfc3b4,x,9.506,.075,.124,3.106,.211)
    if(i===0||i===17||i%4===1){
      block(0xe6e1c9,x,9.503,.161,.193,3.128,.325)
      block(0x58776c,x,10.916,.242,.275,.228,.414)
    }
  }
  // Mount extraction boxes clear of the existing surveyed plant room at
  // x=17.6..24.7. Each has a downstand, louvres and inset fan cowl.
  for(const x of [7.2,10.05,38.52,41.37,54.41]){
    block(0x5a6b68,x,11.623,-5.85,2.37,.216,1.853)
    block(0xaab3a8,x,12.165,-5.85,2.074,.905,1.537)
    block(0x586b68,x,12.146,-5.055,1.723,.603,.099)
    for(let j=0;j<5;j++)block(0x94a59f,x,11.883+j*.125,-5,1.736,.054,.082)
    block(0xd1d4c6,x,12.636,-5.85,2.147,.086,1.631)
    for(const s of [-.485,.485]){
      const p=at(x+s,12.708,-5.85)
      k.line(0x334744,[p[0],p[1]-.043,p[2]],[p[0],p[1]+.035,p[2]],.377)
      for(let j=-2;j<=2;j++)block(0x869790,x+s+j*.124,12.759,-5.85,.022,.033,.731-.072*j*j)
    }
  }
  // Conduit brackets and a raised cable chase, all below the screen.
  for(const x of [8.625,39.945,54.41])block(0x6e8580,x,11.626,-4.215,.195,.192,1.804)
  block(0x77918c,31.512,11.616,-3.398,46.011,.183,.325)
  for(let j=0;j<15;j++)k.block(0xb6bfb6,...at(9+j*3.19,11.67,-3.398),.075,.131,.385,[0,yaw,0])
}

export function pierRoof(k:Kit,atlas?:Pick<Atlas,'ground'>){
  hood(k,taxiHood,9.668)
  hood(k,busHood,9.578)
  officeRoof(k)
  sheet(k,eaves,7.516,.174,0x588979,0x7fa495)
  sheet(k,annex,7.004,.105,0x66787e,0x91a3a5)
  for(let i=0;i<eaves.length;i++){
    if(i>4&&i<16)continue
    const {band}=edge(k,eaves[i],eaves[(i+1)%eaves.length])
    const bottom=i<5?6.91:7.33
    band(green,(7.508+bottom)/2,7.508-bottom,.024,.091)
    band(ivory,7.495,.075,.052,.113)
    if(i<5)band(0xa5b6a7,bottom+.074,.081,.074,.056)
  }
  // Continue the drip edge across the lower ticket-office roof.
  for(let i=4;i<annex.length;i++){
    const {band}=edge(k,annex[i],annex[(i+1)%annex.length])
    band(0x43575b,6.901,.164,-.015,.102)
    band(0xb4bdaf,7.002,.054,-.025,.131)
  }
  frontage(k,[68,-12.96],eaves[5],9,true)
  frontage(k,eaves[5],eaves[6],4)
  frontage(k,eaves[7],eaves[8],16)
  // A small independent cover sits on the two posts beside the ticket
  // office. It stays level even where the main canopy changes height.
  const {u,v}=pierLocal(39.66,6.41),angle=.8-pierYaw
  for(const [y,w,h,d,c] of [[6.105,4.323,.079,2.434,ivory],[6.221,4.36,.172,2.46,green],
    [6.324,4.409,.057,2.503,0x779b8d]]){
    k.block(c,u,y-pierLevel,v,w,h,d,[0,angle,0])
  }
  for(let i=-3;i<=3;i++){
    k.block(0x91ad9f,u+i*.56*Math.cos(angle),6.359-pierLevel,v-i*.56*Math.sin(angle),.036,.027,2.42,[0,angle,0])
  }
  // The apron below the two small ticket-office posts is sloping.
  // Seat each concrete base on its own paving, retaining the roof datum.
  for(const [x,z,yaw,w,d,top,px,pz] of ticketBases){
    const {u,v}=pierLocal(px,pz),foot=pierLocal(x,z)
    const base=atlas?atlas.ground(x,z)-.045:3.899
    const h=Math.min(.712,top-base)
    k.line(0x4d645f,[u,base+h-.05-pierLevel,v],[u,6.121-pierLevel,v],.084)
    k.block(green,foot.u,base+h/2-pierLevel,foot.v,w,h,d,[0,yaw-pierYaw,0])
  }
}
