import * as T from 'three'
import {type Kit,type V,box,metal} from '../model.ts'
import {lanePoint,laneYaw} from './eastLane.ts'
import {toe,sections,divide,court,opening,bedEdge,low,high,flightStart,flightMid,flightTop,
  outerStart,outerEnd,inner,back,returnLevel,flightPitch,rise,risers,landing,returns} from './stationRamp.ts'

type Foot=[number,number]
type Site=[number,number,number]
function at(s:number,t:number,y:number):V{
  const [x,z]=lanePoint(s,t)
  return [x,y,z]
}

// The lower and upper walks have the same world-space bond as the street.
// Use the existing terrain material so the grit, lighting and joints meet.
export function stationGround(){
  const vertices:number[]=[],uv:number[]=[],ix:number[]=[]
  function face(a:Site,b:Site,c:Site,d:Site,stone=1){
    const k=vertices.length/3
    // Extend the flush join 0.1 mm to absorb world Float32 rounding.
    for(const [s,t,y] of [a,b,c,d]){vertices.push(...at(s===toe?s-.0001:s,t,y));uv.push(stone,0)}
    ix.push(k,k+2,k+1,k+2,k+3,k+1)
  }
  for(const {a:[s,l,r],b:[e,L,R]} of sections){
    const lower=s>=divide&&s<28.18
    face([s,l,low(s)],[e,L,low(e)],[s,lower?flightStart:r,low(s)],[e,lower?flightStart:R,low(e)])
    if(s>=divide)continue
    const link=s>=opening[0]&&e<=opening[1]
    if(link){
      // Limit the height error of the crossfall to under 3 mm per facet.
      const n=Math.ceil((e-s)*12)
      for(let j=0;j<n;j++){
        const x=s+(e-s)*j/n,X=s+(e-s)*(j+1)/n
        face([x,r,low(x)],[X,R,low(X)],[x,bedEdge,high(x)],[X,bedEdge,high(X)])
      }
    }
    face([s,link?bedEdge:r,high(s)],[e,link?bedEdge:R,high(e)],[s,inner,high(s)],[e,inner,high(e)])
  }
  function strip(s:number,e:number,t:number,T:number,y:number,Y=y,stone=1){
    face([s,t,y],[e,t,y],[s,T,Y],[e,T,Y],stone)
  }
  strip(outerStart,divide,inner,flightTop,returnLevel(inner),4.4)
  strip(outerStart,outerEnd,flightTop,back,4.4)
  strip(divide,outerEnd,flightMid,flightMid+landing,court+risers*rise,undefined,2)
  for(const start of [flightStart,flightMid+landing])for(let i=0;i<risers;i++){
    const t=start+flightPitch*i,y=court+(i+(start===flightStart?0:risers))*rise
    strip(divide,outerEnd,t,t,y,y+rise,2)
    strip(divide,outerEnd,t-.0001,t+flightPitch,y+rise,y+rise,2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  return g
}

function wallTile(){
  const p=new Uint8Array(128*64*4)
  for(let i=0;i<128;i++)for(let j=0;j<64;j++){
    const g=Math.min(i,j,127-i,63-j),l=(g<1?.73:g<2?.9:1)+.016*Math.sin(55*i+72*j)
    p.set([209*l,202*l,181*l,255],(j*128+i)*4)
  }
  const map=new T.DataTexture(p,128,64)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  map.needsUpdate=true
  return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.72})
}
let glaze:T.MeshStandardMaterial|undefined
export function stationLining(k:Kit){
  const vertices:number[]=[],uv:number[]=[],ix:number[]=[]
  function wall(a:Foot,b:Foot,top:number,base=1.28){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    const s=dx*.108/l,t=dz*.108/l,yaw=laneYaw-Math.atan2(dz,dx)
    for(const f of [-1,1]){
      const n=vertices.length/3
      for(const y of [base,top])for(const [i,[x,z]] of [a,b].entries()){
        vertices.push(...at(x-f*t,z+f*s,y));uv.push(i*l/.38,y/.19)
      }
      ix.push(n,n+1,n+2,n+2,n+1,n+3)
    }
    k.form(box,0xc5bdac,at((a[0]+b[0])/2,(a[1]+b[1])/2,top),[l+.025,.055,.25],[0,yaw,0])
    for(const [x,z] of [a,b])k.form(box,0xcfc5b3,at(x,z,(base+top)/2),
      [.018,top-base,.214],[0,yaw,0])
  }
  function grip(a:Foot,b:Foot,y:number,Y:number,side:number){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    const point=(t:number,d:number)=>at(a[0]+dx*t-d*dz*side/l,a[1]+dz*t+d*dx*side/l,y+(Y-y)*t+.886)
    k.line(metal,point(0,.202),point(1,.202),.025)
    const n=Math.ceil(l/1.65)
    for(let j=0;j<n;j++)k.line(0x77776d,point((j+.5)/n,.097),point((j+.5)/n,.203),.017)
  }
  for(const {a:[s,l,r],b:[e,L,R]} of sections){
    wall([s,l],[e,L],s>=14?5.29:5.13)
    if(e<=22)grip([s,l],[e,L],low(s),low(e),1)
    if(e<=divide&&(e<=opening[0]||s>=opening[1])){
      wall([s,r],[e,R],s>=10.7?4.81:4.413)
      grip([s,r],[e,R],low(s),low(e),-1)
    }
  }
  for(const [i,[a,b]] of returns.entries()){
    if(i===8){wall(a,b,4.429,3.52);continue}
    wall(a,b,i===0?5.36:i===5?4.93:i===6||i===7?4.62:5.62)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  g.computeVertexNormals()
  k.form(g,glaze??=wallTile(),[0,0,0])
  for(const s of [divide,outerEnd]){
    const side=s===divide?-1:1
    for(const [a,b,y,Y] of [[flightStart,flightMid,court,court+risers*rise],
      [flightMid,flightMid+landing,court+risers*rise,court+risers*rise],[flightMid+landing,flightTop,court+risers*rise,4.4]])
      grip([s,a],[s,b],y,Y,side)
  }
  grip([divide,inner],[divide,flightTop],high(0),4.4,1)
  for(const start of [flightStart,flightMid+landing])for(let i=0;i<risers;i++){
    const y=court+(i+(start===flightStart?1:risers+1))*rise
    k.form(box,0x4c5151,at((divide+outerEnd)/2,start+flightPitch*i+.047,y+.001),[outerEnd-divide-.22,.004,.045],[0,laneYaw,0])
  }
  // A curved trench across the lower court and an inset strip at the
  // stair foot. The low utility doors face the turn, outside the route.
  function slot(s:number,t:number,y:number,w:number,turn=0){
    const a=laneYaw+turn
    k.form(box,0x3e3934,at(s,t,y+.002),[w,.004,.181],[0,a,0])
    for(let j=-w*.5+.033;j<w*.5;j+=.051)
      k.form(box,0x7d7970,at(s+j*Math.cos(turn),t-j*Math.sin(turn),y+.005),[.017,.004,.178],[0,a,0])
  }
  slot(25.57,8.51,court,2.97)
  slot(25.72,2.25,court,6.34,-1.51)
  for(const t of [4.84,6.89]){
    k.form(box,0x383c39,at(28.049,t,court+1.009),[.049,2.094,1.01],[0,laneYaw,0])
    k.form(box,0x9f9b8c,at(28.025,t,court+1.013),[.046,2.032,.963],[0,laneYaw,0])
    k.form(box,0x5b5a53,at(27.984,t+.345,court+1),[.062,.146,.035],[0,laneYaw,0])
    for(let j=0;j<6;j++)k.form(box,0x414840,at(27.991,t,court+.21+j*.034),[.022,.019,.415],[0,laneYaw,0])
  }
  for(let j=0;j<15;j++)k.form(box,0x41474a,at(27.96,6.1,court+2.17+j*.052),[.15,.032,3.78],[0,laneYaw,0])
}
