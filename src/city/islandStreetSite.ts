import type {Atlas} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// Local metres. For carriageways measure outwards from the edge of the
// surveyed asphalt. Quays use negative offsets inland from shoreRails.
// Stations are estimates from street views, with gaps for doors, taxi
// queues, bus bays, road crossings and the five promenade stair flights.
type Site={x:number,z:number,yaw:number}
type Fitting='streetlight'|'lantern'|'lowLight'|'bin'|'seat'|'planter'
export const islandFittings:{site:Site,kind:Fitting}[]=[]
export const islandRuns:{a:Site,b:Site,kind:'guard'|'drain'|'guide'}[]=[]
export const islandAlerts:Site[]=[]
export const fittingSizes:Record<Fitting,[width:number,depth:number,height:number]>={
  streetlight:[.31,.31,8.52],lantern:[.26,.26,4.54],lowLight:[.26,.26,.83],
  bin:[.58,.58,1.06],seat:[2.32,.64,.89],planter:[3.52,1.02,.86]
}

function alignment(x:number,z:number,X:number,Z:number,r=0){
  const length=Math.hypot(X-x,Z-z),u=(X-x)/length,v=(Z-z)/length,yaw=-Math.atan2(v,u)
  function at(s:number,t:number){
    const d=t+Math.sign(t)*r
    return {x:x+u*s-v*d,z:z+v*s+u*d,yaw}
  }
  function place(kind:Fitting,t:number,...stations:number[]){
    for(const s of stations)islandFittings.push({site:at(s,t),kind})
  }
  function run(kind:'guard'|'drain'|'guide',t:number,from:number,to:number){
    islandRuns.push({kind,a:at(from,t),b:at(to,t)})
  }
  return {at,place,run,length}
}

// Looking west from the Museum towards the outlying-island ferry piers.
for(const [a,b,x,z,starts,lit] of [
  [1035,-730.9,1135.2,-698.7,[[6,15],[19,24],[32,42],[74,85],[93,99]],[17,50,89]],
  [983.1,-748.2,1035,-730.9,[[9,17],[37,49]],[29]],
  [935.2,-766,983.1,-748.2,[[5,11],[19,28],[39,48]],[33]]
] as const){
  const street=alignment(a,b,x,z,1.8)
  for(const [start,end] of starts)street.run('guard',.48,start,end)
  street.place('streetlight',1.21,...lit)
}
const westRoad=alignment(1114.2,-729.8,1178.8,-706.2,3.5)
westRoad.run('guard',.48,3,17)
westRoad.run('guard',.48,43,60)
westRoad.place('streetlight',1.21,28,62)
const backRoad=alignment(1036.7,-755,1089.5,-738.3,3.5)
backRoad.run('guard',.48,12,21)
backRoad.run('guard',.48,34,47)
backRoad.place('streetlight',1.21,26)

// Short dividers at the back of the bus interchange, away from the
// diagonal passenger crossings. The inner bays themselves stay open.
const terminal=alignment(1031,-775.4,1129.8,-742.6,3.5)
terminal.place('streetlight',1.21,8,38,71,98)
terminal.run('guard',.48,16,28)
terminal.run('guard',.48,83,94)
const busLane=alignment(992.3,-787.7,1031,-775.4,3.5)
busLane.place('streetlight',1.21,21)
busLane.run('guard',-.48,27,36)
const roundabout=alignment(959.8,-801.6,992.3,-787.7,3.5)
roundabout.place('streetlight',-1.21,15)
roundabout.run('guard',-.48,4,14)
roundabout.run('guard',-.48,25,33)
const service=alignment(1010.8,-816.4,1041.2,-796.1,1.8)
service.place('streetlight',1.21,8,27)
service.run('guard',.48,15,25)

// Two carriageways by the Star Ferry, then the curve into Man Yiu Street.
// Leave the central section open for passengers and all four zebra exits.
const museum=alignment(813.8,-839,853.9,-820.1,3.5)
museum.run('guard',.48,3,13)
museum.run('guard',.48,34,43)
museum.place('streetlight',1.21,19)
const star=alignment(853.9,-820.1,902.7,-799.9,3.5)
star.run('guard',.48,1,7)
// Stop short of the stationary double-decker at (890.1, -801.51).
star.run('guard',.48,28,31.8)
star.run('guard',-.48,17,28)
star.place('streetlight',-1.21,34)
const inland=alignment(826.3,-855.3,859.2,-839.4,3.5)
inland.run('guard',-.48,4,13)
inland.run('guard',-.48,27,35)
inland.place('streetlight',1.21,7,32)
inland.place('planter',-1.21,18,22)
const manYiu=alignment(957.6,-871.5,972.5,-899.3,6.55)
manYiu.place('planter',-1.21,6,10,14,18,22)
manYiu.place('streetlight',-1.21,26)
const junction=alignment(941,-838.3,950.3,-856.2,6.55)
junction.run('guard',-.48,2,17)
junction.place('streetlight',1.21,9)
const bend=alignment(923.6,-818.7,937.4,-833.2,3.5)
bend.run('guard',-.48,1,15)
const yiuSing=alignment(882.4,-956.4,956.5,-911,5.05)
yiuSing.place('planter',1.21,8,12,16,20,31,35,39,43,58,62,66,70)
yiuSing.place('streetlight',1.21,25,55,81)
yiuSing.run('guard',.48,74,84)
const eventRoad=alignment(868.2,-965,849.8,-971.5,1.8)
eventRoad.place('planter',-1.21,13,17)

// The path west of the event space is offset from the road alignment.
// Follow its bends and avoid the carnival's movable installations.
alignment(808.1,-962.5,806.7,-992.2).place('lantern',2.2,3,23)
alignment(808,-1003.2,825.6,-1023.5).place('lantern',2.2,8,26)
alignment(832.2,-1036.2,841.2,-1078.4).place('lantern',-2.2,8,27,42)

// Sheltered bays between the ferry buildings. Seats face the water.
// Keep the through promenade in front, uninterrupted at each landing.
for(const [a,b,x,z,first,last] of [
  [1086.5,-680.8,1140.4,-665.4,12,42],
  [1006.88,-706.69,1045.3,-693.8,7,32],
  [902.8,-745.3,954.3,-725,10,42],
  [810.3,-784.7,861.9,-762,12,42]
]){
  const bay=alignment(a,b,x,z),offset=a===810.3?-6.6:-4.7
  for(const t of [first,last]){
    bay.place('seat',offset,t)
    bay.place('planter',offset,t+3.3)
    bay.place('lantern',offset,t-2)
  }
}

// At Pier 10 the guide turns towards the landing before the slot drain.
// https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1649
const publicQuay=alignment(727.8,-926.5,769.6,-804.5)
publicQuay.place('lantern',-5,24,49,76,114)
publicQuay.place('bin',-5,26,78,116)
publicQuay.place('seat',-5,33,60,68)
publicQuay.run('drain',-7.8,2,122)
publicQuay.run('guide',-5.95,9,92)
for(const t of [9,92]){
  const a=publicQuay.at(t,-5.95)
  islandAlerts.push(a)
  islandRuns.push({a:publicQuay.at(t,-5.65),b:publicQuay.at(t,-.32),kind:'guide'})
}

// Beyond the wheel the promenade kinks away from the road. Keep the
// open views. Low lamps mark the inland margin of the final two walks.
const wheel=alignment(710.1,-978.3,727.8,-926.5)
wheel.place('lantern',-5.5,8,30,47)
wheel.place('bin',-5.5,45)
const corner=alignment(667.7,-1004.8,710.1,-978.3)
corner.place('lantern',-5.5,12,37)
corner.place('seat',-5.5,18,31)
const east=alignment(515,-1076,658.5,-1018)
east.place('lowLight',-5.2,89,101,113,135,147)
const lawn=alignment(540.4,-1095.3,612.2,-1065.8)
lawn.place('lowLight',-3,8,20,32,44,56,68)

// Only short warning fields are fitted at the four ends of the pair
// of busy Man Kwong crossings. The carriageway shader draws the bilingual paint.
for(const [x,z,X,Z] of [[862.8,-807.9,866.8,-818.5],[870.4,-823.6,878.1,-831.3]]){
  const lane=alignment(x,z,X,Z)
  islandAlerts.push(lane.at(x===862.8?3.42:1.18,0),lane.at(lane.length+(x===862.8?.68:-1.08),0))
}

// Paired tactile fields along the Lamma, Cheung Chau and inter-island
// bus islands. The crossing is sometimes diagonal. Fit the tiles normal
// to each local kerb and leave 38 cm of stone between studs and traffic.
for(const [x,z,yaw] of [
  [1036.976,-801.91,0.982],[1034.729,-797.428,-2.1596],
  [1035.823,-779.565,-0.4571],[1031.149,-781.345,2.6845],
  [1037.187,-727.583,-1.8817],[1038.63,-732.339,1.2599],
  [1039.063,-746.528,-2.583],[1045.139,-745.996,0.3805],
  [1032.439,-793.418,1.0075],[1029.47,-789.415,-2.1341],
  [1132.603,-696.926,-1.8817],[1134.372,-701.578,1.2599],
  [1065.304,-728.628,-1.8785],[1067.109,-733.265,1.2631],
  [1038.915,-806.251,-2.2404],[1041.638,-810.434,0.9012],
  [1060.931,-719.953,-1.8817],[1062.509,-724.666,1.2599],
  [948.71,-758.333,-1.9266],[951.069,-762.754,1.215],
  [987.772,-744.022,-1.8925],[989.399,-748.718,1.249],
  [990.915,-752.911,-1.8893],[992.496,-757.623,1.2523],
  [1014.106,-794.121,1.4758],[1014.833,-789.061,-1.6657],
])islandAlerts.push({x,z,yaw})

export function islandStreetBarriers(m:Barriers,atlas:Pick<Atlas,'ground'>){
  for(const {kind,site:{x,z,yaw}} of islandFittings){
    const [w,d,h]=fittingSizes[kind],y=atlas.ground(x,z)
    if(w===d)m.span(x,z,y,x,z,y,w/2,-.1,h)
    else m.box(x,z,yaw,w,d,y-.15,y+h)
  }
  for(const {a,b,kind} of islandRuns){
    if(kind!=='guard')continue
    m.span(a.x,a.z,atlas.ground(a.x,a.z),b.x,b.z,atlas.ground(b.x,b.z),.065,-.08,1.045)
  }
}
