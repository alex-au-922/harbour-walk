import type {Atlas} from './atlas.ts'
import type {Barriers} from './barriers.ts'

type Site=[x:number,z:number,top:number]
// Cross sections through the forecourt and exhibition gallery. The circular
// supports are 18-sided. Their exposed lower rings are at 4.332 m and the
// smaller square supports start at 4.793 m, above the rendered paving.
const forecourt:Site[]=[
  [-199.547,49.862,7.046],[-193.397,44.526,7.046],[-187.429,39.368,7.046],
  [-181.28,34.031,7.046],[-175.281,28.948,7.046],[-169.176,23.703,7.046],
  [-163.132,18.625,7.046],[-189.9,48.976,7.046],[-180.196,48.271,7.046],
  [-174.047,42.935,7.046]
]
const gallery:Site[]=[
  [-168.047,37.852,13.666],[-161.896,32.515,13.666],[-160.811,46.704,10.766]
]
const posts:Site[]=[
  [-265.104,36.010,8.180],[-264.861,39.111,8.180],[-264.543,42.781,7.130],
  [-258.587,35.489,8.180],[-258.344,38.591,8.180],[-258.027,42.261,7.130],
  [-252.221,34.999,8.180],[-251.980,38.101,8.180],[-251.661,41.770,7.130],
  [-245.612,34.503,8.180],[-245.369,37.604,8.180],[-245.051,41.273,7.130],
  [-239.180,33.995,8.180],[-238.937,37.096,8.180],[-238.621,40.765,7.130],
  [-232.697,33.468,8.180],[-232.454,36.570,8.180],[-232.137,40.240,7.130],
  [-225.999,32.946,8.180],[-225.756,36.047,8.180],[-225.438,39.716,7.130],
  [-219.392,35.623,7.124],[-219.073,39.250,7.123],[-212.931,35.121,7.107],
  [-212.615,38.737,7.106],
  [-206.33,34.539,7.09],[-206.012,38.208,7.089],[-199.911,33.983,7.079],
  [-199.594,37.652,7.079],[-193.386,33.453,7.079],[-193.068,37.122,7.079],
  [-186.935,32.827,7.079],[-186.635,36.589,7.079]
]

export function fitArcadeFootings(key:string,p:Float32Array,atlas:Atlas){
  const court=key.endsWith('B356701722402063A0')
  if(!court&&!key.endsWith('B356751722601063A0'))return
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    const square=court&&Math.abs(y-4.793)<.003
    if(!square&&Math.abs(y-4.332)>.003)continue
    const sites=square?posts:court?forecourt:gallery
    if(sites.some(([u,v])=>Math.abs(Math.hypot(x-u,z-v)-(square?.141:.5))<.004))
      p[i+1]=Math.min(y,atlas.ground(x,z)-.028)
  }
}

// The north apron already covers the first 156 mm riser. Seat the
// adjacent treads at the walking strip's grade. Preserve the upper
// landing, other stonework and the 4.212 m substrate under the stairs.
export function northApron(x:number,y:number,z:number){
  if(x< -170||x> -152.7||z<58||z>67.24)return y
  const toe=Math.abs(y-4.212)<.002&&(
    Math.abs(z-65.945)<.003||Math.abs(z-65.99)<.003||
    Math.abs(z-67.207)<.003||Math.abs(z-67.14)<.003)
  if(toe)return y-.1564
  return y>4.36&&y<7.06?y-.1564*Math.min(1,(7.06-y)/2.06):y
}

export function arcadeBarriers(atlas:Atlas,m:Barriers){
  for(const [x,z,top] of [...forecourt,...gallery])
    m.span(x,z,0,x,z,0,.5,atlas.ground(x,z)-.08,top)
  for(const [x,z,top] of posts)m.box(x,z,.09,.2,.2,atlas.ground(x,z)-.04,top)

  // Upper gallery screen turns back along the diagonal. Its measured
  // bottom edge clears the open path between the columns downstairs.
  m.span(-201.503,49.701,7.303,-199.387,49.53,7.303,.023,0,1)
  m.span(-199.387,49.53,7.303,-174.62,28.13,7.324,.023,0,1)
  // Three visible aluminium returns at the bends in the upper arcade.
  m.span(-174.624,28.134,7.32,-174.403,28.437,7.32,.024,0,.99)
  m.span(-163.44,17.464,7.32,-163.219,19.014,7.32,.082,0,.97)
  m.span(-162.79,22.026,7.32,-162.567,23.592,7.32,.083,0,.97)
  // Masonry either side of the western stair, beyond the last tread.
  m.span(-161.554,29.736,4.33,-161.427,31.143,4.33,.18,0,2.7)
  m.span(-159.154,29.45,4.33,-158.985,31.581,4.33,.055,0,2.7)
  // Tapered stone cheeks flanking the broad northern stairs. The first
  // metre of the low tips is buried in, or flush with, the approach.
  m.span(-169.62,57.252,8.383,-168.944,65.97,4.724,.239,-4.18,0,true)
  m.span(-153.887,56.031,8.383,-153.21,64.748,4.724,.296,-4.18,0,true)
  // Short solid return at the low end of the ramp, opposite a thin screen.
  m.span(-198.195,46.762,4.45,-197.63,46.714,4.45,.206,0,1.15,true)
  m.span(-198.209,46.557,4.45,-202,46.86,4.77,.018,0,1.15)
  m.span(-197.463,48.469,4.451,-218.429,50.289,6.20,.018,0,1.13)
  // The solid divider rises from the upper run. Both screen ends stop
  // short of the turning bay, leaving room for the full return.
  m.span(-207.55,50.106,7.30,-214.82,50.692,7.30,.018,-.79,.01)
  m.span(-214.82,50.692,6.64,-220.812,51.137,6.34,.018,-.23,1)
  m.span(-218.429,50.289,6.20,-220.861,50.50,6.28,.018,0,1)
  // Corner of the exhibition gallery facing the ground level walk.
  m.span(-177.039,51.874,4.21,-172.585,57.355,4.21,.022,0,6.55)
  m.span(-172.585,57.355,4.21,-177.87,57.75,4.21,.022,0,6.55)
}
