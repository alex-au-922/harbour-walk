import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { windscreen } from './windscreens'
import { Kit, metal, shade } from '../model'
import type { Atlas } from './atlas'
import { carriageway,timetable } from './circuits'
import { bay } from './coverage'
import { random, type Person } from '../world'
import { TrafficSafety } from './trafficSafety'
import { gridCanvas } from './surface'
import type { Light } from './weather'
import { busDetails,miniDetails } from './routeBoards'
import { displaySpace } from './colours'
import { lampGlows } from './lamps'
import { car, coat, distantGeometry, numberPlates, patterns, probe, variation, wheelSet, type Style, type Studio } from './coachwork'

const black=0x151a20
function display(zh:string,en:string,kind:'bus'|'taxi'){
  const c=gridCanvas(512,128)
  c.fillStyle=kind==='bus'?'#100e0a':'#fbf6e9'
  c.fillRect(0,0,512,128)
  c.fillStyle=kind==='bus'?'#ffb747':'#be2828'
  c.font=kind==='bus'?'bold 68px sans-serif':'bold 108px sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  c.fillText(zh,256,kind==='bus'?42:66,490)
  if(kind==='bus'){
    c.font='bold 34px sans-serif'
    c.fillText(en,256,102,470)
    c.fillStyle='rgba(0,0,0,.46)'
    for(let i=0;i<512;i+=4)c.fillRect(i,0,1,128)
    for(let i=0;i<128;i+=4)c.fillRect(0,i,512,1)
  }
  const t=new T.CanvasTexture(c.canvas);t.anisotropy=4;t.colorSpace=T.SRGBColorSpace
  return new T.MeshBasicMaterial({map:t})
}

function bus(studio:Studio,body:number,destination:string,en:string){
  const root=new T.Group(),k=new Kit(root)
  k.form(new RoundedBoxGeometry(11.356,3.94,2.48,5,.212),body,[-.292,2.322,0])
  k.form(new RoundedBoxGeometry(11.27,1.32,2.489,4,.184),black,[-.335,3.477,0])
  k.form(new RoundedBoxGeometry(11.314,1.21,2.49,3,.157),black,[-.321,1.594,0])
  k.form(new RoundedBoxGeometry(11.411,.58,2.508,3,.138),body,[-.306,.629,0])
  k.block(0xd4d4ce,-3.18,4.312,0,4.63,.128,1.75)
  k.block(0x46474c,-3.17,4.384,0,4.12,.034,1.314)
  for(let j=0;j<12;j++)k.block(0x74767a,-5.04+.33*j,4.413,0,.07,.025,1.13)
  for(const s of [-1,1]){
    const z=s*1.248
    k.block(0x565459,0,.38,z,11.52,.063,.035)
    k.block(body===0xe4ba37?0x135285:body===0xb63328?0xf0eee2:0x753424,0,2.49,z,11.53,.103,.03)
    for(const h of [1.61,3.47])for(let j=0;j<9;j++){
      const x=-5.118+j*1.249
      k.block(metal,x,h,z,1.215,1.075,.019)
      k.lit(h===1.61?0xc9bb94:0xffe7b3,x,h+.399,z*1.011,1.127,.043,.018)
      k.block(0x58514a,x-.467,h+.033,z*1.012,.023,.84,.017)
      k.block(0x272c32,x,h-.209,z*1.011,1.214,.026,.016)
      for(const j of [-1,1]){
        k.block(0x29292e,x+.263*j,h-.317,z*1.014,.307,.288,.015)
      }
    }
    // Wide double doors, window rails, turning signals and folding mirrors.
    if(s<0)for(const x of [4.81,.42]){
      k.block(black,x,1.278,z*1.023,1.49,2.002,.03)
      for(const dx of [-.33,.33]){
        k.block(metal,x+dx,1.32,z*1.043,.575,1.76,.026)
        k.block(0xe8b735,x+dx*.34,1.303,z*1.055,.024,1.58,.024)
      }
    }
    for(const x of [-5.548,-1.867,1.227,5.42])k.lit(0xf2a540,x,.77,z*1.05,.143,.065,.026)
    k.lit(0xff2121,-6.022,.849,s*1.03,.037,.369,.162)
    k.glow(-6.089,.882,s*1.02,0xff2615,.537,.381)
  }
  windscreen(root,k,body,display(destination,en,'bus'))
  k.block(black,-5.989,1.946,0,.056,1.986,2.028)
  for(let j=0;j<21;j++)k.block(0x565359,-6.023,1.109+j*.081,0,.061,.023,1.876)
  k.block(black,-6.035,.555,0,.02,.145,.55)
  

  busDetails(root,k,body,destination,en)
  shade(root,0,0,15.04,3.978,.89,.047)
  coat(root,k,studio)
  const wheel=wheelSet(studio,2.56,.51,3)
  for(const x of [-4.03,-2.58,3.46]){
    const a=wheel.clone()
    a.position.set(x,.51,0);root.add(a)
  }
  root.name='double'
  root.userData.length=12
  return root
}


function shuttle(studio:Studio,top:number){
  const root=new T.Group(),k=new Kit(root)
  const cream=0xe2d6b0
  k.form(new RoundedBoxGeometry(6.424,1.978,2.005,4,.216),cream,[-.257,1.31,0])
  k.form(new RoundedBoxGeometry(6.394,1.02,2.023,4,.171),0x1e2326,[-.268,1.815,0])
  k.form(new RoundedBoxGeometry(6.443,.527,1.976,4,.221),top,[-.247,2.392,0])
  k.block(cream,-.741,2.668,0,2.45,.109,1.59)
  for(const s of [-1,1]){
    const z=s*1.022
    k.block(top,-.073,1.223,z,6.254,.096,.023)
    k.block(0x464644,0,.409,z,6.487,.076,.017)
    for(let j=0;j<6;j++){
      const x=-2.733+j*1.055
      k.block(metal,x,1.828,z,1.021,.821,.022)
      k.lit(0xf2e3c5,x,2.162,z*1.013,.956,.027,.009)
      k.block(0x515045,x-.118,1.824,z*1.021,.02,.819,.015)
      k.block(0x393a36,x,1.731,z*1.021,1.014,.022,.017)
    }
    if(s<0){
      k.block(black,.959,1.28,z*1.04,.913,1.879,.037)
      for(const a of [.756,1.164]){
        k.block(metal,a,1.32,z*1.066,.353,1.706,.021)
        k.block(0xf1d941,a+.118,1.34,z*1.083,.025,.839,.016)
        k.block(0x453f39,a,1.175,z*1.087,.374,.054,.018)
      }
      k.block(0x938c85,.959,.356,z*1.046,.897,.044,.284)
      k.block(0xecac28,.959,.375,z*1.178,.898,.024,.027)
    }
    k.line(black,[3.097,2.083,s*.87],[3.441,1.934,s*1.248],.029)
    k.form(new RoundedBoxGeometry(.104,.308,.182,3,.046),black,[3.451,1.808,s*1.235])
    k.block(metal,3.394,1.808,s*1.235,.01,.267,.138)
    k.lit(0xf1261a,-3.482,.859,s*.841,.023,.397,.13)
    k.glow(-3.531,.841,s*.851,0xff3218,.46,.259)
  }
  windscreen(root,k,top,display(top===0x297250?'中環碼頭　8':'尖沙咀','PUBLIC LIGHT BUS','bus'),true)
  k.block(metal,-3.461,1.798,0,.033,.807,1.711)
  miniDetails(root,k,top)
  shade(root,0,0,8.73,2.9,.86,.046)
  coat(root,k,studio)
  const axle=wheelSet(studio,2.092,.377,3)
  for(const x of [-1.974,1.963]){
    const a=axle.clone();a.position.set(x,.377,0);root.add(a)
  }
  root.name='shuttle'
  return root
}

const palette:number[][]=[
  [0xd5ba8a],[0xb63328],[0xc32219,0xb7261d,0xc92922],[0x8f999d,0x173548,0x37373c,0xede9e3,0x71323c],
  [0xdededa,0x1d2429,0x473c38,0x56555d],[0xe4ba37],[0xb91d17,0xc32519],
  [0x8f2033,0x244f66,0xe5e3e1,0xa6adaf,0x354353],[0xe6e4e1,0x342e2f,0x74858b,0x272d33],
  [0x1e2f40,0xefe5ce,0x742924,0x8a8b82,0x317578],[0x297250],[0xb12b26],
]
type Trim={mesh:T.Mesh;near:T.BufferGeometry;far:T.BufferGeometry;wheel:boolean}
type Vehicle={
  body:T.Group; axles:T.Group[]; brake:{value:number}; paint:T.Color
  label:(code:string)=>void; plateId:number; trim:Trim[]
  plates:T.Object3D[]; shadows:T.Object3D[]; flares:T.Object3D[]
}
type Road=ReturnType<typeof carriageway>
type Car={id:number;kind:number;x:number;z:number;yaw:number;distance:number;brake:number;object?:Vehicle}
type Moving=Car&{line:Road;bias:number;rate:number;windows:T.Box3[]
  delay:number;previous:number;pace:number;leader:number;spacing:number;yielding:boolean}
export type Beams=number[][]

// Local solid volumes, excluding the ground shadow and light sprites. Keep
// the mirrors separate so walking alongside a bus doesn't hide the whole bus.
function vehicleHull(name:string,half:number){
  const box=(rear:number,nose:number,bottom:number,top:number,width:number,inner=0)=>
    new T.Box3(new T.Vector3(rear,bottom,inner),new T.Vector3(nose,top,width))
  if(name==='double')return [box(-6.13,6.09,0,4.43,1.35),box(5.72,6.28,1.92,2.56,1.59,1.05)]
  if(name==='shuttle')return [box(-3.57,3.57,0,2.73,1.12),box(3.06,3.51,1.65,2.12,1.33,.84)]
  const {width,roof,belt,deck,glass}=patterns[name as Style]
  const w=width/2,mirror=name==='hybrid'?half-.685:glass[3]-(name==='classic'?.312:.451)
  const hull=[
    box(-half-.08,half+.08,0,Math.max(deck,belt)+.06,w+.03),
    box(glass[0]-.08,glass[3]+.08,belt-.1,roof,w),
    box(mirror-.1,mirror+.1,belt-.08,belt+.24,w+.24,w-.14)
  ]
  if(name==='classic'||name==='hybrid'){
    const sign=name==='classic'?-.277:-.632
    hull.push(box(sign-.17,sign+.17,roof,roof+.22,.36))
  }
  return hull
}

// The timetable is indexed by absolute room time. A window covers at most
// 16 m of travel, including the 1.018 maximum speed multiplier in circuits.
// The 5 m terrain grid bounds the road height, even on the sloping routes.
function timeWindows(line:Road,cruise:number,atlas:Atlas){
  const count=Math.ceil(line.period*cruise*1.02/16)
  return Array.from({length:count},(_,i)=>{
    const {x,z}=line.at((i+.5)*line.period/count)
    let lo=Infinity,hi=-Infinity
    for(let a=Math.floor((x-8)/5);a<=Math.ceil((x+8)/5);a++)
      for(let b=Math.floor((z-8)/5);b<=Math.ceil((z+8)/5);b++){
        const h=atlas.ground(a*5,b*5)
        lo=Math.min(lo,h);hi=Math.max(hi,h)
      }
    // 8 m to either side of the midpoint, plus the bus and its headlight cone.
    return new T.Box3(new T.Vector3(x-22,lo-12,z-22),new T.Vector3(x+22,hi+14,z+22))
  })
}
export function streetTraffic(scene:T.Scene,atlas:Atlas,light:Light,renderer:T.WebGLRenderer){
  const safety=new TrafficSafety(atlas)
  const {studio,refresh}=probe(scene,renderer,light)
  const pool=[
    bus(studio,0xd5ba8a,'尖沙咀碼頭　6','STAR FERRY'),
    bus(studio,0xb63328,'九龍公園　1','KOWLOON PARK'),
    car(studio,'classic'),car(studio,'coupe'),car(studio,'people'),
    bus(studio,0xe4ba37,'中環碼頭　15','CENTRAL FERRY PIERS'),
    car(studio,'hybrid'),car(studio,'small'),car(studio,'cargo'),car(studio,'suv'),
    shuttle(studio,0x297250),shuttle(studio,0xb12b26)
  ]
  lampGlows(light,...pool)
  // Representative static materials for the car, bus and minibus. These
  // prototypes stay outside the scene. Their geometry is never drawn here.
  const prototypes=new T.Group()
  prototypes.add(pool[0],pool[2],pool[10])
  displaySpace(prototypes)
  const chassis=pool.map(root=>{
    const pattern=patterns[root.name as Style]
    const half=pattern?pattern.length/2:root.name==='double'?6:3.47
    const axles=root.children.filter(o=>o.name==='Axle')
    const hull=vehicleHull(root.name,half),base=hull[0]
    const footprint={front:base.max.x,rear:-base.min.x,width:base.max.z,top:Math.max(...hull.map(h=>h.max.y))}
    return {half,radius:pattern?.r??(half>4?.51:.377),track:pattern?pattern.width*.411:half>4?1.08:.876,
      back:axles[0].position.x,front:axles.at(-1)!.position.x,
      bound:half>4?8.4:half>3?5.26:4.02,hull,footprint}
  })
  let sequence=0
  const idle=pool.map(()=>[] as Vehicle[])
  function build(kind:number):Vehicle{
    const m=pool[kind].clone(),brake=variation(m,palette[kind][0])
    const pattern=patterns[m.name as Style]
    const {half}=chassis[kind]
    const rear=half>4?.554:half>3?.66:pattern.deck-(m.name==='hybrid'?.326:m.name==='coupe'?.351:m.name==='cargo'?.297:.275)
    const label=numberPlates(m,half+(pattern?.059:half>4?.069:.097),-half-(pattern?.031:.073),half>4?.545:.46,rear)
    const axles=m.children.filter(o=>o.name==='Axle') as T.Group[]
    const paint=(m.getObjectByName('Body') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>).material.uniforms.respray.value as T.Color
    const trim:Trim[]=[],shadows:T.Object3D[]=[],plates:T.Object3D[]=[],flares:T.Object3D[]=[]
    m.traverse(o=>{
      o.layers.enable(1)
      if(o instanceof T.Points){o.name='Flares';flares.push(o)}
      if(!(o instanceof T.Mesh))return
      const far=distantGeometry.get(o.geometry)
      if(far)trim.push({mesh:o,near:o.geometry,far,wheel:o.parent?.name==='Axle'})
      if(o.name==='Plate')plates.push(o)
      if(o.geometry instanceof T.PlaneGeometry&&o.rotation.x===-Math.PI/2)shadows.push(o)
    })
    displaySpace(m)
    // Retain the broad ground contact at all distances.
    return {body:m,axles,brake,label,paint,trim,plates,plateId:0,flares,shadows:shadows.slice(1)}
  }
  function acquire(kind:number,id:number){
    const free=idle[kind]
    const prior=free.findIndex(m=>m.plateId===id)
    const m=prior>=0?free.splice(prior,1)[0]:free.pop()??build(kind)
    const options=palette[kind],seed=(id*283+kind*157)%7741
    m.paint.setHex(options[seed%options.length]).convertLinearToSRGB()
    scene.add(m.body)
    return m
  }
  function entry(kind:number,x=0,z=0,yaw=0):Car{
    return {kind,id:++sequence,x,z,yaw,distance:0,brake:0}
  }
  const parked:Car[]=[]
  for(const [kind,x,z,angle] of [[0,68.44,59.13,-2.213],[1,58.18,62.65,-2.213],[0,70.46,65.56,-2.213],
    [2,49.88,30.61,.185],[6,55.297,30.991,-.408],[2,45.116,33.042,.806],[2,42.296,37.73,1.204],
    [5,890.1,-801.51,-.384]])parked.push(entry(kind,x,z,angle))
  const vehicles:Moving[]=[]
  // The time spacing is irregular, but all vehicles on a particular course
  // follow the same acceleration envelope. Continuous loops avoid respawning
  // a car in mid-view at a junction. Allocate GPU data on arrival in town.
  const dice=random(28129)
  function run(circuit:string,speed:number,headway:number,mix:number[]){
    const points=atlas.shore.drives[circuit]
    if(!points?.length)return
    const line=carriageway(circuit,points,speed)
    const windows=timeWindows(line,speed,atlas)
    const {count,rate,offset}=timetable(circuit,line.period,headway)
    const phase=dice()
    const first=vehicles.length
    let prev=-1
    for(let i=0;i<count;i++){
      const bias=offset(i,phase,dice())
      let k=mix[Math.floor(dice()*mix.length)]
      if(k===prev)k=mix[Math.floor(dice()*mix.length)]
      prev=k
      vehicles.push({...entry(k),line,bias,rate,windows,delay:0,previous:0,pace:1,
        leader:first+(i+1)%count,spacing:0,yielding:false})
    }
    for(let i=first;i<vehicles.length;i++){
      const c=vehicles[i]
      c.spacing=(vehicles[c.leader].bias-c.bias+line.period)%line.period
    }
  }
  run('kowloon',10.34,6.19,[1,0,2,8,6,4,9,10,7,2,0,4,6,3,1,2,9,8])
  run('terminal',9.56,5.67,[3,6,4,9,2,7,4,2,3,8,6,3,2])
  run('piers',6.72,7.12,[2,4,6,4,10,7,8,9,2])
  // Chater comes within the 217 m draw range. Keep all four complete loops
  // and their original seeding, even where a circuit runs beyond the map.
  run('chater',8.47,5.91,[5,2,3,7,8,9,4,6,9,2,4])
  if(!bay){
    run('market',6.46,11.2,[6,9,3,8,2,7,9,2,6,4,9,8,2])
    run('robinson',6.18,12.67,[6,2,3,10,7,4,8,9,7,4])
    run('conduit',5.79,13.35,[2,8,3,6,7,9,4,7,3])
  }
  const beams:Beams=[],rays:Beams=[]
  const sphere=new T.Sphere(),shown=new Set<Car>(),active=new Set<Car>()
  const facing=new T.Euler(),inverse=new T.Quaternion(),eye=new T.Vector3()
  let needProbe=false,pending=false
  function intersects(view:T.Frustum|undefined,x:number,y:number,z:number,r:number){
    if(!view)return true
    sphere.center.set(x,y,z);sphere.radius=r
    return view.intersectsSphere(sphere)
  }
  // A vehicle may be just outside the frame while its lights still reach
  // visible pavement. Light volumes never require a model or a cube probe.
  function beam(view:T.Frustum|undefined,x:number,y:number,z:number,r:number,red:number,g:number,b:number){
    if(!intersects(view,x,y,z,r))return
    const row=rays[beams.length]??=[]
    row[0]=x;row[1]=y;row[2]=z;row[3]=r;row[4]=red;row[5]=g;row[6]=b
    beams.push(row)
  }
  function heading(line:Road,distance:number,half:number){
    const a=line.sample(distance-half*.75),b=line.sample(distance+half*.75)
    return Math.atan2(a.z-b.z,b.x-a.x)
  }
  function windowAt(c:Moving,time:number){
    const phase=(time%c.line.period+c.line.period)%c.line.period
    return c.windows[Math.floor(phase*c.windows.length/c.line.period)]
  }
  let lastTime=NaN
  // A yielding vehicle loses time on its normal curve. Following vehicles
  // see the previous frame's delay and queue behind it in lane order. No
  // brake intervention means the pose still comes directly from room time.
  function prepare(ms:number,reduced:boolean,me:Person,others:ReadonlyMap<number,Person>,toast?:(message:string)=>void){
    safety.begin(ms,me,others,toast)
    for(const c of parked)safety.occupy(c.id,c.x,c.z,Math.cos(c.yaw),-Math.sin(c.yaw),chassis[c.kind].footprint)
    const t=reduced?0:ms/1000,elapsed=t-lastTime
    const dt=elapsed>=0&&elapsed<.42?elapsed:0
    lastTime=t
    for(const c of vehicles){
      if(!dt&&elapsed!==0){c.delay=0;c.pace=1;c.yielding=false}
      c.previous=c.delay
    }
    for(const c of vehicles){
      const {line,rate,bias}=c,leader=vehicles[c.leader]
      const time=t*rate+bias-c.delay
      const near=safety.relevant(windowAt(c,time))
      const queue=leader.previous>0&&c.spacing+c.delay-leader.previous<6.8*rate
      if(!near&&!queue&&c.delay===0)continue
      const {half,footprint}=chassis[c.kind]
      const start=time-dt*rate,old=line.at(start)
      let yaw=heading(line,old.distance,half)
      let next=old
      if(dt>0){
        const target=line.at(time),period=line.length
        const speed=Math.max(.001,((target.distance-old.distance+period)%period)/dt)
        const u=Math.cos(yaw),v=-Math.sin(yaw)
        let free=near?safety.ahead(old.x,old.z,u,v,footprint,speed):Infinity
        if(queue){
          const lead=line.at(start+c.spacing+c.delay-leader.previous)
          const gap=(lead.distance-old.distance+period)%period
          free=Math.min(free,Math.max(0,gap-footprint.front-chassis[leader.kind].footprint.rear-1.85))
        }
        // Stopping distance v²/2a, with a short emergency bound for a dash.
        // Recover the scheduled phase gradually once the crossing is clear.
        const maximum=Math.min(1.14,1+c.delay/(dt*rate))
        const limit=Math.sqrt(2*3.85*free)
        let pace=Math.min(maximum,c.pace+dt*2.32/speed,limit/speed,free/(speed*dt))
        next=pace===1?target:pace===0?old:line.at(start+pace*rate*dt)
        const newYaw=heading(line,next.distance,half)
        if(near&&pace>0&&safety.overlaps(next.x,next.z,Math.cos(newYaw),-Math.sin(newYaw),footprint)){
          // A bus can pivot its nose over a kerb during a tight turn.
          next=old;pace=0
        }else yaw=newYaw
        c.delay=Math.max(0,c.delay+(1-pace)*rate*dt)
        if(c.delay<.00001)c.delay=0
        c.yielding=limit<speed||pace===0
        c.pace=pace
      }
      if(near)safety.occupy(c.id,next.x,next.z,Math.cos(yaw),-Math.sin(yaw),footprint)
    }
    safety.settle()
  }
  function present(c:Car,p:T.Vector3,view?:T.Frustum,line?:Road){
    const {x,z,id,kind}=c
    const {half,bound,track,back,front,radius}=chassis[kind]
    const d=(x-p.x)**2+(z-p.z)**2
    if(d>217**2)return false
    const h=atlas.ground(x,z)
    if(line&&Math.abs(h-p.y)>114)return false
    const visible=intersects(view,x,h+1,z,bound)
    // The optics pass scales all pavement lights by the remaining darkness.
    const lamps=light.sun.value<1&&d<58**2
    if(!visible&&(!lamps||!intersects(view,x,h+.7,z,half+7)))return false
    if(line)c.yaw=heading(line,c.distance,half)
    // Fit the road at all four tyre contacts, including on a banked turn.
    const u=Math.cos(c.yaw),v=-Math.sin(c.yaw)
    const height=(a:number,b:number)=>atlas.ground(x+a*u-b*v,z+a*v+b*u)
    const la=height(back,-track),ra=height(back,track),lb=height(front,-track),rb=height(front,track)
    const rise=(lb+rb-la-ra)/2/(front-back)
    const roll=(ra+rb-la-lb)/(4*track)
    const y=(la+ra+lb+rb)/4-(back+front)*rise/2+.007
    const dist=d+(y-p.y)**2
    if(!line&&dist>=214**2)return false
    if(visible)facing.set(-Math.atan(roll),c.yaw,Math.atan(rise),'YXZ')
    if(visible&&dist<bound*bound){
      // Test the eye and near-plane corners against the actual road tilt.
      // Keep the moving clock active but omit this model and its beams.
      eye.set(p.x-x,p.y-y,p.z-z).applyQuaternion(inverse.setFromEuler(facing).invert())
      eye.z=Math.abs(eye.z)
      for(const box of chassis[kind].hull)if(box.distanceToPoint(eye)<.21)return true
    }
    if(lamps&&(line||dist<58**2)){
      const ff=half+1.482,bb=-half-.164
      for(const side of [-.667,.667]){
        beam(view,x+u*ff-side*v,y+.616,z+v*ff+side*u,4.87,.476,.45,.371)
        beam(view,x+u*bb-side*v,y+.712,z+v*bb+side*u,2.2,.59+.44*c.brake,.026,.009)
      }
    }
    if(!visible)return false
    shown.add(c)
    const m=c.object??=acquire(kind,id)
    m.body.position.set(x,y,z)
    m.body.rotation.copy(facing)
    m.brake.value=c.brake
    const wheels=dist<36**2,detail=dist<54**2
    for(const item of m.trim)item.mesh.geometry=(item.wheel?wheels:detail)?item.near:item.far
    for(const axle of m.axles)axle.rotation.z=wheels?-c.distance/radius:0
    for(const shadow of m.shadows)shadow.visible=wheels
    for(const flare of m.flares)flare.visible=light.sun.value<1
    for(const plate of m.plates)plate.visible=detail
    if(detail&&m.plateId!==id){
      const seed=(id*283+kind*157)%7741
      m.label(String.fromCharCode(65+seed%23,65+Math.floor(seed/31)%23)+' '+(seed+1128))
      m.plateId=id
    }
    if(dist<(54+bound)**2)needProbe=true
    return true
  }
  function move(ms:number,p:T.Vector3,reduced:boolean,view?:T.Frustum){
    beams.length=0;needProbe=false
    let moving=false
    for(const c of parked)present(c,p,view)
    const t=reduced?0:ms/1000
    for(const c of vehicles){
      const time=t*c.rate+c.bias-c.delay
      const box=windowAt(c,time)
      if(p.x<box.min.x-217||p.x>box.max.x+217||p.z<box.min.z-217||p.z>box.max.z+217||
        view&&!view.intersectsBox(box))continue
      const q=c.line.at(time)
      c.x=q.x;c.z=q.z;c.distance=q.distance;c.brake=c.yielding?1:q.brakes
      if(present(c,p,view,c.line))moving=true
    }
    // Retire unseen instances without destroying their geometry or plates.
    // The next visible pose is evaluated from time alone, never extrapolated.
    for(const c of active){
      if(shown.has(c))continue
      c.object!.body.removeFromParent()
      idle[c.kind].push(c.object!)
      c.object=undefined
    }
    active.clear()
    for(const c of shown)active.add(c)
    shown.clear()
    return moving&&!reduced
  }
  return {prepare,move,beams,prototypes,refresh:(p:T.Vector3,t:number,dirty:boolean)=>{
    pending||=dirty
    if(!needProbe)return
    refresh(p,t,pending);pending=false
  }}
}
