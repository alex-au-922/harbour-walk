import {stalls} from './carnivalSite.ts'
import {footLevel} from './districtSpace.ts'
export {footLevel} from './districtSpace.ts'
import {addWestVisitors} from './westVisitors.ts'
import {addEastVisitors} from './eastVisitors.ts'
import {freeWalkers} from './visitorWander.ts'
import {random} from '../world.ts'
import {type Atlas,type P} from './atlas.ts'
import {barriers} from './barriers.ts'
import {clearDeck,CrowdRoute,plazaRoutes} from './crowdRoutes.ts'
import {pierEdge,switchback,upper} from './deck.ts'
import {gangway,pierWorld} from './pierPassage.ts'
import {publicPierSites,type PublicPier} from './publicPierSite.ts'
import {hallLevel,terminalFrame} from './terminal.ts'
import {centralFloor} from './terminalFloor.ts'

type Point=[number,number]
type Floor=number|((x:number,z:number)=>number)
export type Visitor=P & {a:number;path?:CrowdRoute;guide?:CrowdRoute;pace:number;phase:number;leeway?:number;wander?:boolean;neighbourhood?:boolean;pier?:PublicPier;talk?:boolean;photo?:'camera'|'pose'|'friend'}

// Surveyed spaces between fixed objects, in local metres. The two sides
// of each closed walk are separate lanes. Nobody has to reverse through
// the next person, even on a long absence or a jump in the room clock.
export function waterfrontCrowd(atlas:Atlas){
  const list:Visitor[]=[],parties:Visitor[][]=[]
  const rng=random(81775),guards=barriers(atlas)
  const floor=(x:number,z:number)=>footLevel(atlas,x,z)
  const occupied=new Map<number,P[]>()
  const key=(x:number,z:number)=>Math.floor(x/2)+4096*Math.floor(z/2)
  function reserve(p:P){
    const k=key(p.x,p.z),bin=occupied.get(k)
    if(bin)bin.push(p)
    else occupied.set(k,[p])
  }
  function clear(x:number,y:number,z:number){
    if(y===upper?!clearDeck(x,z):atlas.walls.test(x,z,.64)||atlas.streets.distance(x,z)<.58||atlas.submerged(x,z))return false
    if(guards.hit(x,y,z,.43))return false
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=occupied.get(key(x,z)+i+j*4096)
      if(group)for(const p of group)if(Math.abs(p.y-y)<1.8&&(p.x-x)**2+(p.z-z)**2<.93**2)return false
    }
    return true
  }
  const extra:Visitor[]=[]
  function fill(path:CrowdRoute,n:number){
    const pace=1.07+.43*rng(),start=rng()
    for(const p of path.points)reserve(p)
    const phases:number[]=[]
    for(let i=0;i<n;i++){
      const phase=(start+(i+.66*(rng()-.5))/n+1)%1
      const {x,z,y}=path.at(phase*path.length)
      list.push({x,y,z,a:0,path,pace,phase})
      phases.push(phase)
    }
    // Keep the original winding paths, pace and people. Friends can join
    // in an open stretch without tightening the turns at either end.
    // Final individual stopping distances use both neighbouring gaps.
    if(!path.loop||path.length<25)return
    const separation=path.length>310?3.63:path.length<58?3.03:2.83
    for(let i=0;i<n;i++){
      const gap=(phases[(i+1)%n]-phases[i]+1)%1*path.length
      const slots=Math.min(5,Math.floor(gap/separation))
      for(let j=1;j<slots;j++){
        const step=gap*j/slots+(j<=slots/2?-.36:.36)+.12*Math.sin(5.16*i+1.74*j)
        const phase=(phases[i]+step/path.length)%1
        const {x,z,y}=path.at(phase*path.length)
        extra.push({x,y,z,a:0,path,pace,phase})
      }
    }
  }
  function loop(points:Point[],n:number,level?:Floor){
    const [a,b]=points[0],[c,d]=points.at(-1)!
    const seam:Point=[(a+c)/2,(b+d)/2]
    fill(new CrowdRoute(atlas,[seam,...points,seam],level??floor,true),n)
  }
  function stroll([x,z]:Point,[u,v]:Point,n:number,half=1.1,level?:Floor){
    const k=half/Math.hypot(u-x,v-z),a=(z-v)*k,b=(u-x)*k
    loop([[x+a,z+b],[x-a,z-b],[u-a,v-b],[u+a,v+b]],n,level)
  }
  function stop([x,z]:Point,a:number,level?:number){
    const y=level??floor(x,z),phase=rng()*50
    if(!clear(x,y,z))return
    const p={x,y,z,a,pace:0,phase}
    reserve(p);list.push(p)
  }
  function group([x,z]:Point,a:number,level?:number,n=2,depth=0){
    const start=list.length
    const glance=rng(),angle=glance<.37?1.82+.62*glance:.23+.48*glance
    for(let j=0;j<n;j++){
      // In a trio the middle person can step back to see both friends.
      const d=(j-(n-1)/2)*1.12,k=(rng()-.5)*.4-(n===3&&j===1?depth:0)
      stop([x+d*Math.cos(a)+k*Math.sin(a),z-d*Math.sin(a)+k*Math.cos(a)],a-d*angle+.15*(rng()-.5),level)
    }
    const party=list.slice(start)
    if(party.length){
      if(angle>1.5&&party.length===2)for(const p of party)p.talk=true
      parties.push(party)
    }
  }
  // Lookout. Turn inland before both ends of the U-shaped stair opening.
  const rim=(x:number,d:number):Point=>[x,pierEdge(x)+d]
  loop([rim(-119,2.36),rim(-119,3.37),rim(-77,3.37),switchback(-3.87,-2.24),
    switchback(5.1,-2.24),rim(-56.8,3.37),rim(-10.6,3.37),rim(-10.6,2.36),
    rim(-58.4,2.36),switchback(5.05,-1.1),switchback(-3.5,-1.1),rim(-76,2.36)],34,upper)
  stroll([9.82,-54],[21.66,-14.1],13,1.07,upper)
  for(const x of [-116,-104,-93,-82,-76,-58,-52,-42,-38,-29,-24,-19,-12,-5,1])
    group(rim(x,1.05),3.08+(rng()-.5)*.61,upper,1+Math.floor(3*rng()))
  for(const x of [-107,-88,-55,-44,-39,-27,-18,-11])
    group(rim(x,7.26),2.76,upper)
  for(const p of [[1,-61],[5,-45],[15,-39],[19,-29],[11,-22],[21,-15]] as Point[])group(p,2.42,upper)

  // Clock Tower, in the axes of the twin reflecting pools.
  const court=(u:number,v:number):Point=>[-9.95+.758*u-.652*v,-9.29+.652*u+.758*v]
  stroll(court(-49,-9.65),court(22,-9.65),25,1.31)
  stroll(court(20,9.68),court(-48,9.68),24,1.24)
  stroll(court(-15.9,-6.35),court(-15.9,3.28),5,.86)
  for(const side of [-1,1]){
    for(const u of [-48.5,-43.1,-37.7,-32.5,-27.3,-22,-13.1,-7.82,-2.61,2.61,7.83,13.05])
      // Both poolside walks now follow the graded plaza, including the north side.
      group(court(u,side*5.53),side<0?-.71:2.43,undefined,rng()<.38?1:2)
    for(const u of [-44,-33,-23,-13,1,12,23])
      group(court(u,side*(12.94+rng()*1.86)),side<0?-.71:2.43,undefined,2+Math.floor(rng()*2))
  }

  // Ferry forecourt. These walks stop before the blue rails and bus lanes.
  // Follow the arcade's local frame all the way to the lower-deck gangway.
  const pier=(u:number,v:number):Point=>{const p=pierWorld(u,v);return [p.x,p.z]}
  stroll([18,30.6],[15.5,2.8],11,1.23)
  stroll([24.36,13.67],[34.5,5.69],6,.93)
  // Curve around the two blue kiosks, the angled shopfront and the
  // three columns only present when the high-detail pier has loaded.
  loop([[36.6,8.45],[36.6,3.82],[40.6,3.94],[43.49,4.54],[47.96,5.75],
    [50.35,6.42],[52.88,7.06],[55.52,5.73],[58.03,5.91],[58.03,8.29],
    [52.72,8.07],[47.9,7.68],[42.07,7.43],[39.3,8.87]],9)
  stroll(pier(-42,9.52),pier(6.2,9.52),17,.91)
  // Leave the marked arrival spot free even when somebody stops
  // to take in the view outside the entrance.
  stroll(pier(-11.48,2.8),pier(9.42,2.8),8,.87)
  // Turn inside the paid area, beyond the ticket machines.
  stroll(pier(gangway(-15.4),-15.4),pier(gangway(-38.2),-38.2),11,1.21)
  // Single-file gaps between the posts use the short turning walks.
  fill(plazaRoutes(atlas)[2],1)
  for(const p of [[19.7,25.4],[23.1,26.9],[20.38,19.77],[25.3,9.12],[29.4,15.3],
    [31.64,18.4],[33.47,21.19],[38.3,13.14],[40.85,10.94],[45.3,9.12],[50.1,10.4],
    [55.82,11.83],[59.2,7.25],[63.41,9.54],[68.36,11.19],[74.1,15.2]] as Point[])group(p,2.34)
  for(const u of [-45,-40,-35.3,-30,-23,-18,-13.4,-6.3,1.18,5.3])group(pier(u,6.23),2.16)
  for(const u of [-8.4,-6,-2.7,3.8,6,8.9])group(pier(u,1.04),2.25)
  for(const v of [-1.4,-3.1,-4.9,-6.1,-7.5])stop(pier(-1.84,v),2.34)

  // Avenue of Stars, its eastern extension and the lower seafront.
  // The boardwalk sits above water, not on the terrain height grid.
  const stars=(x:number,d:number):Point=>[x,-70.71-(x+380.08)*.0782+d]
  // The six seating islands project up to 3.55 m inland. The two
  // streams curve independently around groups at the rail and shelters.
  const avenue=[[-377,4.73,7.82],[-385,5.41,6.86],[-394,4.53,7.51],[-401,5.68,8.68],
    [-411,3.95,7.27],[-417,5.91,7.44],[-425,5.09,8.64],[-431,5.24,7.06],
    [-437,5.8,8.58],[-444,4.4,8.09],[-453,5.96,7.34],[-463,4.58,8.7],
    [-468,5.29,7.81],[-477,4.02,6.93],[-486,5.94,8.12],[-493,4.42,7.48],
    [-500,5.78,7.16],[-509,4.45,8.66],[-516,5.89,7.52],[-523,4.79,7.8]]
  loop([...avenue.map(([x,d])=>stars(x,d)),...avenue.reverse().map(([x,,d])=>stars(x,d))],45)
  stroll([-331.39,-28.03],[-358.76,-51.92],13,1.16)
  // Keep the bend's seating and planter strip clear at 7.5–10.3 m.
  const bend=(s:number,d:number):Point=>[-541.07-.64868*s+.76077*d,-52.79+.76077*s+.64868*d]
  stroll(bend(-1.1,4.67),bend(99.2,4.67),26,1.28)
  stroll([-604.92,32.65],[-653.6,87.23],16,1.08)
  stroll([-663.29,102.4],[-709.44,224.75],25,1.24)
  // Leave space right by the rail for one or two looking out, with
  // others talking further back between benches and taking pictures.
  for(const [x,d,a] of [[-379,1.63,3.51],[-384,2.95,2.76],[-401,2.24,2.58],
    [-407,1.62,3.59],[-425,3.26,2.62],[-430,1.49,3.45],[-448,1.57,3.38],
    [-453,3.62,2.35],[-457,2.02,3.56],[-473,2.61,2.34],[-480,1.43,3.52],
    [-497,1.62,2.85],[-500,3.39,3.66],[-505,1.88,3.34],[-522,2.23,2.55]]){
    group(stars(x,d+(rng()-.5)*.24),a,undefined,rng()<.4?3:2,.87)
    if(rng()<.56)group(stars(x-1.47,9.9),2.38)
  }
  const quay=(x:number,d:number):Point=>[x,-32.1-(x+326.8)*.083+d]
  stroll(quay(-322,1.74),quay(-143,1.74),36,.48)
  for(let x=-285;x< -144;x+=10+7*rng())group(quay(x,7.85),3.14)
  const east=(x:number,d:number):Point=>[x,286.1-(x+766.8)*.8935+d]
  stroll(east(-773,4.13),east(-1071,4.13),81,1.05)
  for(let x=-782;x> -1065;x-=7+10*rng())group(east(x,1.58),-2.39)

  // Central. The lit tree, ticket windows and lamps have separate footprints.
  stroll([733.5,-932.18],[792.8,-949.14],20,1.43)
  stroll([741.3,-915.21],[763.3,-852.29],17,1.12)
  stroll([714.14,-976.6],[727,-940.57],9,1.01)
  stroll([747.47,-926.46],[780.04,-935.76],12,1.18)
  stroll([751.88,-917.79],[763.66,-888.31],12,1.17)
  stroll([771.8,-847.24],[784,-829.46],7,1)
  // Leave the junction clear for the ramp from the upper approach.
  loop([[827,-821.84],[827,-823.27],[852.1,-811.24],[859.45,-808.16],
    [859.45,-806.76],[852.1,-809.76]],13)
  loop([[865.19,-804.07],[865.19,-805.54],[874,-801.14],[895,-792.46],
    [895,-791.01],[874,-799.66]],11)
  stroll([818.1,-785.37],[859.3,-767.18],15,1.06)
  for(const [x,z] of [[758,-932],[766,-936],[775,-937],[738,-924],[742,-936],[750,-937],
    [760,-922],[773,-923],[781,-921],[788,-913],[786,-909],[778,-900],[768,-895],[755,-903],
    [778,-887],[754,-866],[766,-844],[784,-840],[802,-830.5],[813,-824],[827,-818],[847,-817],
    [857,-815],[861,-812],[868,-814],[855,-802.37],[872,-805],[883,-800],[887,-788],[892,-785],
    [903.4,-780.4],[885.6,-776.4],[881,-763],[874,-760],[878,-758],[891,-756],[906,-753],[922,-747]])
    group([x,z],x<796?Math.atan2(775-x,-911-z):.74,undefined,2+Math.floor(rng()*2))
  // Small groups taking pictures from the inner edge of the Avenue,
  // and queues by the covered waiting area and ticket office.
  for(const [x,d,a] of [[-388,9.55,3.62],[-392,10.48,2.68],[-416,9.51,2.21],
    [-431,9.65,3.55],[-451,10.33,2.85],[-458.68,10.16,3.37],[-469,9.76,2.46],
    [-486,9.67,2.91],[-516,10.39,3.81]])
    group(stars(x,d),a,undefined,2+Math.floor(2*rng()),.66)
  for(const u of [-39.1,-37.88])for(let j=0;j<4;j++)stop(pier(u+.08*rng(),1.71+j*1.11),2.25)
  for(const u of [-29,-27.87,-26.76,-25.63,-24.46])stop(pier(u,7.93),-.57)
  for(const s of [5,13,26,41,49,56,68,83,92])group(bend(s,1.57),-2.27)

  // The open apron between the Cultural Centre and the lower promenade,
  // and the path behind the reflecting pools. Leave the ramp mouths free.
  stroll([-137,-43.75],[-84.25,-44.88],19,1.02)
  stroll([-62,-30.5],[-28.45,4.37],15,1.12)
  // Pass through the gap between the two groups of surveyed trees.
  stroll([-36.5,7.55],[-18.34,24.6],10,1.06)
  stroll([3.62,28.83],[11.53,13.62],7,1.24)
  // Finish on the landward side of the short spur from the Avenue.
  stroll([-563.45,33.40],[-534.36,29.85],10,1.12)
  stroll([-523.02,-25.24],[-520.48,16.71],12,.78)
  for(const [x,z,a] of [[-128,-41.15,2.41],[-115,-47.02,3.21],[-107,-47.3,2.41],
    [-96,-47.21,2.98],[-80.17,-39.74,1.5],[-78,-43.57,.98],
    [-73.8,-46,.21],[-65.2,-37.4,-1.91],[-67.4,-34.02,-2.44],
    [-54.71,-30.2,.33],[-48.2,-9.67,2.55],[-34.01,-6.82,2.62],[-25.37,10.21,2.1],
    [-15.82,8.1,2.39],[-9.75,21.13,1.91],[.74,25.93,2.93],[6.13,13.06,3.15],
    [11.95,21.72,2.28],[11.66,29.44,1.55],[20.3,7.08,2.91],[22.6,22.54,.15],
    [-558,24.48,2.89],[-546.81,34.63,2.14],[-542,24,3.06],[-536.7,34.44,1.68],
    [-531,31.27,1.36],[-528.20,26.85,.55],[-522.73,26.12,-.32]])
    group([x,z],a,undefined,2+Math.floor(1.31*rng()),.59)
  // A friend with a phone frames the other two against the backdrop.
  // Commit the entire group together, including a shared gesture clock.
  function photo([x,z]:Point,[u,v]:Point,level?:number){
    const a=Math.atan2(u-x,v-z),phase=50*rng()
    const cast:Visitor[]=[{x,z,y:level??floor(x,z),a,phase,pace:0,photo:'camera'}]
    for(const d of [-.51,.51]){
      const x=u+d*Math.cos(a),z=v-d*Math.sin(a)
      cast.push({x,z,y:level??floor(x,z),a:a+Math.PI+d*.36,phase,pace:0,photo:d<0?'pose':'friend'})
    }
    if(!cast.every(p=>clear(p.x,p.y,p.z)))return
    parties.push(cast)
    for(const p of cast){reserve(p);list.push(p)}
  }
  photo([-69.12,-28.4],[-70.35,-32.76])
  photo([-60.18,-42.72],[-64.82,-41.29])
  photo([-36.21,2.84],[-32.84,-.37])
  photo([3.47,20.58],[4.55,15.14])
  photo([22.6,10.1],[23.18,5.3])
  photo([-534.66,27.31],[-529.8,28.17])
  photo([-525.7,21.95],[-525.52,26.31])
  for(const sign of [1,-1]){
    const f=terminalFrame(sign)
    for(const deck of ['lower','upper'] as const){
      const y=hallLevel(sign,deck),shift=deck==='upper'?2.1:-1.5
      for(const [x,z,a] of [[8.18,3.3+shift,1.05],[12.14,-9.8+shift,-.3],[11.87,-11.1+shift,2.96]]){
        const p=f.world(x,y,z)
        stop([p.x,p.z],a+f.yaw,y)
      }
    }
  }
  // Pier 7. Walk on the level section of the lower concourse and the
  // ramp, leaving the staircase, ticket line and transverse aisle clear.
  const central=terminalFrame(-1)
  const aisle=(u:number,v:number):Point=>{const p=central.world(u,0,v);return [p.x,p.z]}
  const low=(x:number,z:number)=>centralFloor('lower',central.local(x,z).z)
  stroll(aisle(13.43,86.18),aisle(13.43,56.8),12,.97,low)
  for(const [u,v,a] of [[16.5,83.18,1.37],[16.57,84.47,1.79],[11.08,88.35,-.48],[9.96,88.67,1.98],
    [16.84,89.31,-1.32],[15.64,89.16,1.26],[11.61,69.25,2.92],[11.49,67.89,2.67]]){
    const [x,z]=aisle(u,v)
    stop([x,z],central.yaw+a,low(x,z))
  }
  // Friends face into a small open triangle or toward one another.
  // Reserve them together. A missing spot should never leave someone
  // talking to a railing or looking through the back of a bench.
  function chat([x,z]:Point,a:number,level?:number,n=2){
    const cast:Visitor[]=[]
    for(let i=0;i<n;i++){
      const angle=a+i*2*Math.PI/n+.061*Math.sin(x+z*2+i)
      const r=(n===2?.69:.85)+.06*Math.sin(x*2-z+i)
      const u=x-r*Math.sin(angle),v=z-r*Math.cos(angle),y=level??floor(u,v)
      if(!clear(u,y,v))return
      cast.push({x:u,y,z:v,a:angle+.43*(rng()-.5),talk:true,pace:0,phase:rng()*50})
    }
    parties.push(cast)
    for(const p of cast){reserve(p);list.push(p)}
  }
  // On the upper terrace, keep the centre of the harbour view, the
  // whole starting group and the two staircase landings open.
  for(const x of [-112,-98,-92,-81,-57,-49,-41,-21,-14])chat(rim(x,7.13),1.33,upper)
  for(const [x,z,a] of [[-22,-54,.31],[-11,-50,1.36],[3,-58,1.21],[6.3,-53,.26],[6,-42.8,1.67],
    [8.3,-33,.65],[12.8,-27,.84],[17.24,-18,.16],[20.7,-12.6,1.25]])
    chat([x,z],a,upper,3)
  photo([-18.65,-52.54],[-16.32,-56.95],upper)
  photo([-12.6,-48.23],[-10.86,-52.24],upper)
  photo([4.2,-57.8],[7.3,-60.8],upper)
  // Pairs on the approach to the ferry and in the covered waiting
  // areas. Leave the centre aisle and the turns into the gates open.
  for(const sign of [1,-1]){
    const f=terminalFrame(sign)
    for(const deck of ['lower','upper'] as const){
      const y=hallLevel(sign,deck),shift=deck==='upper'?1.2:-.8
      for(const [u,v,a] of [[8.27,-10.35,0],[8.37,-2.43,3.09],[12.17,2.38,.07],[12.28,8.15,3.01]]){
        if(sign>0&&u>11)continue
        const p=f.world(u,y,v+shift)
        chat([p.x,p.z],f.yaw+a,y)
      }
    }
  }
  for(const [u,v] of [[11.36,42.12],[11.46,43.27],[11.36,44.44],[16.19,43.76],[16.15,44.9],[16.31,46.02]]){
    const [x,z]=aisle(u,v)
    stop([x,z],central.yaw+Math.PI+.26*(rng()-.5),low(x,z))
  }
  for(const [x,z,a] of [[21.3,30.5,.27],[26.6,28.66,1.14],[31.64,23.45,1.61],[35.85,16.7,.5],
    [44.92,9.54,1.73],[51.78,9.63,2.02],[64.85,12.7,1.3],
    [-58.48,-32.06,2.2],[-47.72,-15.06,.83],[-29.42,6.64,.58],[-18.67,16.54,1.03],
    [-5.56,13.27,.42],[6.74,14.12,1.72],[10.58,26.68,2.06]])
    chat([x,z],a,undefined,3)
  for(const u of [-34,-31.86,-28.44,-18.94,-12.73,-9.62,-4.13,3.71,7.68])chat(pier(u,5.86),.88)
  // Groups in the gaps between the island seats and near the bend.
  for(const x of [-381.7,-411,-484.6])
    chat(stars(x,2.23),1.52)
  for(const x of [-391,-405.4,-420.2,-426.2,-440,-447.9,-454.4,-462.1,-478,-491,-503.8,-511.9])
    chat(stars(x,10.46),1.47)
  for(const s of [2.1,9.6,19.4,32,37,43.5,52.2,63.7,73.5,77.4,89,97])
    chat(bend(s,1.56),-.74)
  // The longer eastern walk has side roads behind it. Alternate
  // conversations and pairs taking in the view, with gaps to the rail.
  for(let x=-779;x> -1068;x-=7.3+8.2*rng()){
    if(Math.abs(x+974)<3.8)continue
    chat(east(x,1.61),-.89)
    if(rng()<.68)chat(east(x-2.2,8.51),-.81,undefined,rng()<.5?2:3)
  }
  // Central waterfront. Frame the wheel and the Christmas tree from
  // outside the circular planting bed, away from either ticket window.
  for(const [x,z,a] of [[726,-970,.17],[723,-967,1.2],[729,-947,.88],[734,-941,1.07],[740,-929,.38],
    [748,-930,1.5],[757,-934.5,.44],[763,-930,2.72],[774,-933,.53],[781,-929,2.09],
    [768,-920,1.47],[771,-919.55,.98],[783,-918,1.16],[765,-913,.53],[782,-906,.75],
    [768,-905,.91],[776,-901.55,1.23],[763,-899,2.23],[782,-882,.9],[768,-875,1.17],
    [772,-857,2.01],[762,-847,.93],[787,-842,.17],[793,-836,.57],
    [842,-812,2.1],[878,-794,.66],[888,-791,2.34]])
    chat([x,z],a,undefined,3)
  photo([752,-934],[756.18,-931.98])
  photo([760,-926.35],[764.61,-925.5])
  photo([764.5,-908],[767.96,-911.63])
  photo([786,-916],[782.5,-914.82])
  photo([770.83,-897.2],[773.61,-900.35])
  list.push(...extra)
  // Extra visitors have room to wander around the broad harbour-facing
  // terrace. Their final positions use the same clearance as every guest.
  for(let i=0;i<15;i++){
    const x=-40+32*rng(),z=pierEdge(x)+2+rng()*4
    list.push({x,z,y:upper,phase:rng(),pace:1,a:0,wander:true})
  }
  // Keep existing guest IDs stable. Visitors stop at the counters, take a
  // photo together or explore the gaps between rides in their own time.
  for(const {x,z,yaw} of stalls)
    group([x+2.85*Math.sin(yaw),z+2.85*Math.cos(yaw)],yaw+Math.PI)
  photo([755,-958],[754.3,-961.6])
  photo([749,-1011],[745.4,-1010])
  chat([769,-1009],.32,undefined,3)
  chat([744,-1004],1.36)
  for(let i=0;i<39;i++){
    const x=754+rng()*12,z=-965-rng()*58
    list.push({x,z,y:floor(x,z),phase:rng(),pace:1,a:0,wander:true})
  }
  freeWalkers(atlas,list,parties)
  addWestVisitors(atlas,list)
  addEastVisitors(atlas,list)
  // Keep the original identities. Signed distances mark loose groups on
  // either side of the aisle, with a pair of outlooks at the round nose.
  // Each visitor takes independent trips around their own stopping place.
  const outlooks=[4.8,-7.8,12.5,16.6,-17.8,24.8,-28.4,-33.4,35.2,-41.4,46.7,-48.9,53.2,57.8,-58.4,63.8,-66.6,72.4,-73.5]
  for(const pier of publicPierSites(atlas.shore)){
    const draw=random(72539+817*pier.id)
    for(const mark of outlooks){
      const side=Math.sign(mark)*(pier.id===9?1:-1)
      const u=side*(1.66+1.51*draw()),v=Math.abs(mark)+2*draw()-1
      const [x,z]=pier.at(u,v),y=atlas.ground(x,z)
      if(!clear(x,y,z))continue
      const a=pier.yaw+(v>68?0:draw()<.55?side*1.08:Math.PI)+.88*(draw()-.5)
      list.push({x,y,z,a,phase:48*draw(),pace:1,pier})
    }
  }
  return list
}
