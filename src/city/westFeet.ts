import type { Atlas } from './atlas.ts'
import type { Barriers } from './barriers.ts'

// Two eccentric shafts on the small roof by the ticket office. The
// original stone bases are wider on the seaward side of the posts.
// Plan centre, yaw, widths, top of stone, and centre of the shaft.
export const ticketBases=[
  [40.340,5.480,.756,.808,.813,4.605,40.61,5.49],
  [39.001,7.180,.712,.784,.792,4.618,39.24,7.10],
] as const

// Measured plan centres, radius, bottom and first soffit. Do not extend
// the separate B35606 inclined piers. cultureWalk already adds their feet.
type Ring=[number,number,number,number,number]
const round:Record<string,Ring[]>={
  B356011726701063A0:[[-114.150,91.357,.597,4.327,7.341]],
  B356701722402063A0:[
    [-156.983,13.288,.5,4.332,7.046],[-150.983,8.204,.5,4.332,7.046],
    [-144.879,2.960,.5,4.332,7.046],[-138.769,-2.325,.5,4.332,7.046],
    [-135.272,39.746,.5,4.332,7.046],
  ],
  B356751722601063A0:[
    [-154.661,41.368,.5,4.332,10.766],[-153.528,55.509,.5,4.332,10.766],
    [-139.105,73.223,.5,4.332,10.766],
  ],
  B357421737102063A0:[
    [-259.913,150.580,.321,3.956,8.621],[-256.165,150.580,.321,3.874,8.621],
  ],
}

// Ocean Terminal. The three paired posts have different widths and
// follow a rising pavement. Their sloped foot rings are not coplanar.
const ocean=[
  [124,144.951,.884,.998,4.482,4.490],
  [115.636,146.692,.895,1.004,4.482,4.490],
  [124.966,149.690,.870,.833,4.343,4.398],
  [116.760,151.509,.689,.801,4.343,4.398],
  [125.985,154.562,.840,.828,4.267,4.381],
]

// The four projecting fins and recessed glazing behind them form a
// continuous north elevation. Centre lines stop at the measured glass.
const fins=[
  [-253.282,19.688,-253.188,21.187,.219],
  [-249.188,19.438,-249.031,20.907,.221],
  [-240.157,18.844,-240.062,20.312,.219],
  [-230.157,18.188,-230.063,19.657,.219],
]

export function fitWestFeet(key:string,p:Float32Array,atlas:Pick<Atlas,'ground'>){
  const id=key.slice(-18),rings=round[id]
  const terminal=id==='B353581737001063A0',wing=id==='B357691717702063A1'
  if(!rings&&!terminal&&!wing)return
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    if(y<3.86||y>4.61)continue
    const foot=terminal?ocean.some(([u,v,w,d,lo,hi])=>y>lo-.002&&y<hi+.002&&
      Math.abs(x-u)<w/2+.003&&Math.abs(z-v)<d/2+.003):
      wing?x> -253.51&&x< -229.87&&z>18.18&&z<21.20&&y>4.35&&y<4.59:
      rings.some(([u,v,r,low])=>Math.abs(y-low)<.002&&Math.abs(Math.hypot(x-u,z-v)-r)<.003)
    // Broad rectangular pier beside the separate cylindrical support.
    const cheek=id==='B356011726701063A0'&&Math.abs(y-4.246)<.002&&
      x> -114.68&&x< -111.14&&z>97.24&&z<98.15
    if(foot||cheek)p[i+1]=Math.min(y,atlas.ground(x,z)-.035)
  }
}

export function westFootBarriers(atlas:Pick<Atlas,'ground'>,m:Barriers){
  for(const sites of Object.values(round))for(const [x,z,r,,top]of sites)
    m.span(x,z,0,x,z,0,r,atlas.ground(x,z)-.10,top)
  // The opposite three uprights already have measured threshold barriers.
  m.box(115.636,146.692,.207,.723,.879,4.01,14.556)
  m.box(116.760,151.509,.205,.576,.697,4.01,14.556)
  m.box(117.763,156.318,.194,.572,.696,4.22,14.556)
  for(const [x,z,u,v,r]of fins)m.span(x,z,0,u,v,0,r,3.98,14.247,true)
  for(let i=1;i<fins.length;i++){
    const [x,z]=fins[i-1],[u,v]=fins[i]
    m.span(x,z,0,u,v,0,.025,3.98,14.247)
  }
}
