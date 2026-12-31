import { fitArtWalk } from './artSite.ts'
import { fitModyWalks } from './modyWalks.ts'
import { fitDomeWalk } from './domeWalk.ts'
import { fitSubway } from './subway.ts'
import { fitEntranceApproaches } from './entranceSite.ts'
import { terminalFrame, terminalPath } from './terminal.ts'
import { gangway, pierWorld } from './pierPassage.ts'
import { bridgePoint } from './pierBridge.ts'
import type { P } from './atlas.ts'
import { bay } from './coverage.ts'
import { busBays } from './fixtures.ts'
import { eastApproaches } from './eastApproaches.ts'

// Survey vertices are packed in decimetres. Correct every occurrence of a
// shared node, including the endpoints used when projecting a custom map pin.
type Point=[number,number]
const key=(x:number,z:number)=>Math.round(x*10)+Math.round(z*10)*65536
const nodes=new Map<number,Point>()
const bends=new Map<number,Map<number,Point[]>>()
function shift(x:number,z:number,to:Point){nodes.set(key(x,z),to)}
function via(x:number,z:number,u:number,v:number,...points:Point[]){
  const from=key(x,z),to=key(u,v)
  if(!bends.has(from))bends.set(from,new Map())
  bends.get(from)!.set(to,points)
}

// Keep each TST departure route in the corresponding ticket lane. The
// surveyed upper gallery (354848) follows the outer façade, about 4.5 m
// outside the passage. Keep its depth and the stair connection at the bend.
const plan=(p:P):Point=>[p.x,p.z]
const lower=terminalPath(1,'lower'),upper=terminalPath(1,'upper'),tst=terminalFrame(1)
const toe=pierWorld(gangway(-42.6),-42.6)
via(122.1,57.6,toe.x,toe.z,...lower.slice(2,4).map(plan))
shift(123.3,49.3,plan(upper[5]))
via(123.3,49.3,151.6,14,...upper.slice(6,10).map(plan))
shift(151.6,14,plan(tst.world(tst.local(upper[9].x,upper[9].z).x,0,tst.local(151.6,14).z)))

// Follow the open side of the queue barriers, with space to walk around
// the bus stop post. Each pair of links shares one measured queue mouth.
const rows=[
  [75.2,45.3,72.8,48.6,42.3,89.5],
  [78.8,49.6,76.3,52.9,50.2,87.7],
  [82,53.4,79.4,56.8,58.1,85.9]
]
for(const [i,[x,z]] of busBays.entries()){
  const [a,b,c,d,e,f]=rows[i]
  shift(c,d,i===1?[x+1.31,z+.96]:[x+.96,z+.72])
  if(i===1){
    via(c,d,a,b,[x+1.68,z-.24])
    via(e,f,c,d,[x-15.84,z+23.18])
  }else{
    via(a,b,c,d,[x+1.68,z-.24])
    if(bay&&i===0)via(c,d,e,f,[x-15.84,z+23.18],[44.86,86.67])
    else via(c,d,e,f,[x-15.84,z+23.18])
  }
}
// Leave the actual 64 cm columns on the aisle side of each queue.
via(90,34.8,111,60.5,[93.02,37.62])
via(68.1,42.6,70.4,39.5,[69.5,41.64])
via(83,61.3,85.6,57.8,[84.61,60.76])
via(89.5,69.5,92.3,65.8,[91.22,69.11])
// Walk between the blue rail, bollards and information boards, and skirt
// the painted columns on the taxi side of the roof.
via(25.8,24.6,30.7,19.3,[27.05,24.83],[28.4,24.8],[28.65,23.56],[29.17,20.71])
shift(38.2,16,[38.91,16.79])
via(57.8,10.3,64.8,11.6,[61.9,10.19])
shift(52.3,25.7,[52.3,24.98])
shift(55.7,25.8,[55.55,26.69])
shift(64.6,30.7,[64.6,31.05])
shift(64.9,30.1,[65.62,30.2])
via(71.2,17.2,72.2,15.1,[72.73,16.3])
shift(52.3,12.6,[52.86,12.6])
shift(52.3,13.6,[52.86,13.6])
via(52.3,12.6,52.3,10.6,[53.42,11.47],[53.22,10.39])
via(66.6,26.5,67.5,24.7,[67.84,25.53])
// Skirt the bridge piers. The short forks at the east escalators now
// meet outside the divider, on the centreline of each approach lane.
shift(909.9,-781.2,[910.55,-781.65])
// Keep the through promenade outside the three solid pier façades.
// Short destination spurs end at the public side of each door.
shift(972.9,-716.8,[973.81,-719.48])
shift(962,-721.2,[962.44,-723.17])
shift(982.2,-713.7,[982.76,-716.33])
shift(1066.2,-685.5,[1066.76,-687.28])
shift(1161.3,-658.5,[1161.48,-659.24])
shift(794.6,-789,[795.03,-790.37])
shift(850.4,-806.2,[850.72,-806.97])
// Skirt the round bollard on the east shoulder of Pier 7.
shift(904.4,-787.9,[904.69,-788.64])
function approach(x:number,z:number,u:number,v:number){
  const p=bridgePoint(u,v)
  shift(x,z,[p.x,p.z])
}
approach(798.6,-808.6,-49.25,10.27)
approach(804.9,-824.2,-49.7,-9.55)
approach(791.5,-826.7,-65.5,-5.85)
approach(791.3,-826.2,-64.88,-4.83)
approach(791.6,-826.1,-64.45,-4.83)
approach(791.7,-827,-64.88,-6.89)
approach(791.9,-827,-64.45,-6.89)
// The lower quay passes in front of the bottom riser of the switchback.
via(-1.1,-64.6,-123,-55.5,[-61.5,-60.1],[-63.55,-56.62],[-66.38,-56.57],[-69.25,-59.48])
if(bay){
  // Several rows of 45 cm posts sit on the centrelines of the
  // bus queue aisles. Follow the continuous footway on one side of each
  // row, preserving the crossing mouths and the transverse links.
  via(64.8,11.6,68.3,13.2,[67.12,12.17])
  via(68.3,13.2,71.7,14.8,[69.68,13.08])
  via(35.6,86.6,68.1,42.6,[37.44,82.74],[52.29,62.88],[64.12,46.75],[67,42.79])
  shift(86.2,65.4,[85.97,64.98])
  via(86.2,65.4,73.8,82.3,[85.56,65.11],[83.94,67.34],[78.79,74.1],[74.15,80.65])
  shift(83,61.3,[83.48,61.41])
  via(65.9,84.1,83,61.3,[67.26,83],[79.56,66.85],[83.456,61.69])
  shift(89.5,69.5,[89.17,69.28])
  via(81.9,79.7,89.5,69.5,[82.21,78.06],[86.42,71.97])

  // Stop before the door and the bridge wall, clear of the reveals.
  shift(-68.6,156.3,[-68.12,156.25])
  shift(-121.7,43.4,[-122.14,43.43])

  // Follow the outside of the inclined Cultural Centre supports. At
  // the southwest corner the through walk turns before the first pier,
  // leaving the perpendicular entrance through the gap between piers.
  shift(-52.6,13.6,[-52.99,13.83])
  via(-52.6,13.6,-50.8,11.7,[-51.48,12.13])
  via(-52.6,13.6,-45,20.2,[-52.5,15.30],[-49.62,17.49])
  via(-45,20.2,-27.6,27.4,[-37.25,23.65])
  via(-27.6,27.4,3.3,35.2,[1.96,35.21])
  shift(5.4,37.5,[5.14,37.52])
  shift(8.1,69.8,[7.81,69.82])
  shift(-130.7,-33.1,[-130.62,-33.11])
  shift(-126.8,16.5,[-126.6,16.48])
  shift(-126.7,16.9,[-126.5,16.88])
  shift(-126.2,23.3,[-126.02,23.29])
  shift(-125.5,31.8,[-125.32,31.79])
  shift(-124.8,40.6,[-124.62,40.59])
  shift(-124.3,46.5,[-124.1,46.48])
  shift(-123.5,56.9,[-123.15,57.19])
  via(-131.1,63.2,-123.5,56.9,[-124.27,58.51])
  shift(-66.2,-4.7,[-66.61,-4.49])
  shift(-65,-2.3,[-65.4,-2.1])
  shift(-60,7.2,[-60.33,7.44])
  shift(-56.3,10.4,[-56.61,10.74])
  via(-56.3,10.4,-52.6,13.6,[-54.1,13.21])

  // At the Avenue, keep the through walk inland of the low stone
  // seats. Keep the original junctions at both ends of the boardwalk.
  via(-326.9,-28.9,-369.5,-64,[-333.32,-32.75],[-352.92,-49.22],[-360.1,-55.44])
  via(-378.8,-66.9,-525.7,-56.2,[-408.7,-64.48],[-512.39,-56.45],[-519.38,-55.95])
  // The Grand Stanford pier slopes into the shoulder at head height.
  via(-982.7,589.4,-978.3,585.9,[-981.94,589.26],[-981.4,588.8])

  // The Cultural Centre forecourt and the covered passage underneath
  // the exhibition building. Keep each shared survey node connected.
  // Skirt the five palm beds along the seaward edge of the reflecting pool.
  via(-19,-25.5,-48,-50.4,[-22.2,-29.45],[-41.17,-45.73])

  // End the two spurs outside the solid west and north faces of B35606.
  shift(-55.4,16.6,[-54.51,15.65])
  shift(-78.5,76.8,[-78.45,77.76])

  // Follow the 2.7 m arcade between the three pier groups and the rear
  // wall of B35644. The first bend clears the corner post of B35601.
  shift(-113.1,93.8,[-115.48,96.6])
  via(-113.1,93.8,-135.4,66.7,[-133.57,74.6])

  // The footprint and the VHM post near B35675 differ slightly in plan.
  // The north side leaves clearance for both.
  via(-135.4,66.7,-150.4,65.8,[-145.4,68.03])

  via(-198.4,47.6,-182.4,34.1,[-196.96,47.5],[-192.28,40.71],[-187.32,36.16])
  via(-160,32.6,-173.9,33.5,[-159.32,33.48],[-159.84,34.52],[-161.35,34.98],[-163.3,33.84])
  via(-178.8,33.8,-182.4,34.1,[-180.75,35.23],[-181.8,35.19])

  // B35675 has two triangular walls at walking height. Pass the tip of
  // the northern one between the wall and the next building. Both links
  // at the northern junction must stop before the surveyed wall.
  shift(-174.1,57.4,[-174.1,58.3])
  via(-174.1,57.4,-174,48.2,[-172.37,58.12],[-171.62,57.05],[-171.89,55.22])
  via(-174,48.2,-173.9,33.5,[-172.45,43.6],[-172.45,42.6])

  // Round the southern wall and the adjacent support. Keep the two
  // short links outside its long face, meeting the original exit.
  via(-173.9,29.7,-173.8,21.1,[-170.38,26.35],[-167.53,23.65],[-166.99,22.05],[-167.02,20.71],[-168.2,19.99])
  shift(-173.8,21.1,[-173,20.31])
  shift(-173.8,20.9,[-173.2,20.34])

  // End both spurs outside the north arc of B358651726301063A0.
  shift(-337.4,89.2,[-337.36,89.84])
  shift(-351.9,89.8,[-351.86,90.44])
  // Only the dead ends move. Stop in front of the enclosed structure on
  // Salisbury Road (B35947) and on the public side of K11's projection.
  shift(-427.4,118.7,[-425.3,118.46])
  shift(-538.1,39.3,[-538.15,38.65])
  shift(-460.3,104.9,[-459.99,105.28])
  shift(-552.4,123,[-552.35,123.34])

  // The Star House threshold was surveyed just inside the closed leaf.
  // End its short branch on the paving, clear of the projecting pulls.
  shift(46.8,108.6,[46.631,108.022])

  // P1 is a closed lift shaft in this model. End the short approach on
  // the public side of the doors, clear of the two overlapping walls.
  shift(-661.1,377.1,[-661.16,377.52])
  // The ground link at Mody Road (353446) intersects both splayed
  // supports of FB1. Pass on their seaward side, retaining both ends.
  via(-783.5,443.5,-778.9,439.4,[-783.85,442.50],[-780.17,439.22])
  // The P1 junction stays outside the doorway. The short spur goes
  // into the covered lobby and the south arm skirts the return wall.
  shift(-665.7,374.5,[-666.89,374.45])
  shift(-665.4,374.5,[-666.59,374.45])
  via(-665.4,374.5,-663.3,359.3,[-666.25,371.72])

  // Keep the shop approaches and the crossing at the arcade on the
  // pavement. The long approach follows B363651765102063A0's facade.
  shift(-852.8,550.1,[-853.19,549.645])
  shift(-813,607.1,[-813.33,606.725])
  shift(-816.2,609.9,[-816.53,609.525])
  shift(-680,320.8,[-680.62,321.16])
  via(-880.3,464.3,-833.8,422.8,[-874.72,458.54],[-861.29,446.55])
  // Take the corner outside the escalator return wall, shared by both links.
  shift(-445.6,124.8,[-445.94,124.86])
  // The garden-side frame flares towards the pavement at shoulder
  // height. Pass outside its southern foot, keeping both junctions.
  via(-982.7,589.4,-978.3,585.9,[-982.21,589.46],[-981.16,588.60])
  // The Stanford overpass pier occupies the inside of the turn.
  shift(-960.6,605.7,[-959.86,605.92])
  via(-960.6,605.7,-961.6,608.9,[-960.32,607.50])
  for(const [x,z,u,v] of eastApproaches)shift(x,z,[u,v])
}
export function walkSurvey(line:P[]){
  for(let i=line.length-1;i>=0;i--){
    const p=line[i],id=key(p.x,p.z),node=nodes.get(id)
    if(node){p.x=node[0];p.z=node[1]}
    if(!i)continue
    const a=line[i-1],turns=bends.get(key(a.x,a.z))?.get(id)
    if(!turns)continue
    const dx=p.x-a.x,dz=p.z-a.z
    line.splice(i,0,...turns.map(([x,z])=>{
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
      return {x,z,y:a.y+(p.y-a.y)*t}
    }))
  }
  fitSubway(line)
  if(bay){fitDomeWalk(line);fitModyWalks(line);fitArtWalk(line)}
  fitEntranceApproaches(line)
}
