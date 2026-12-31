import type {Atlas} from './atlas.ts'
import type {Barriers} from './barriers.ts'

// Lowest masonry courses only. Heights are from the quantised VHM
// facades, below the adjacent windows and independent of the roof.
const bases=new Map([
  ['B358341727001063A0',4.78],['B358471720201063A0',6.1],
  ['B358871721101063A0',5.67],['B358881721801063A0',5.39],
  ['B358961726701063A0',5.73],['B360521726202063A0',5.8]
])
// The two subway canopies sit on parapets at 5.910 and 5.580 metres.
// Only these six square posts span a slight dip in the second coping.
// Seat the bottom vertices through the cap, leaving the street and
// the passage beneath it separate.
const seats=[
  [-555.009,156.265],[-550.913,154.357],[-546.785,152.412],
  [-544.777,156.864],[-540.710,155.114],[-536.494,153.327]
]

export function fitModyFootings(key:string,p:Float32Array,atlas:Atlas){
  const id=key.slice(-18)
  if(id==='I360411732304063A0'){
    for(let i=0;i<p.length;i+=3){
      if(Math.abs(p[i+1]-5.58)>.001)continue
      if(seats.some(([x,z])=>Math.abs((x-p[i])**2+(z-p[i+2])**2-.0225)<.001))
        p[i+1]=5.557
    }
    return
  }
  const limit=bases.get(id)
  if(limit===undefined)return
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    if(y>limit)continue
    // Preserve the stepped entrance on the north end and K11's other
    // façades. The southern recess runs back between two tall wings.
    if(id==='B358341727001063A0'&&(z>93.8||z>89&&x> -307&&y>4.16))continue
    if(id==='B360521726202063A0'&&(x< -556||x> -531||z>81))continue
    // The K11 returns span a 91 mm dip between adjacent grid posts.
    const inset=id==='B360521726202063A0'?.11:.045
    p[i+1]=Math.min(y,atlas.ground(x,z)-inset)
  }
}

type Line=number[][]
export function modyFootingBarriers(atlas:Atlas,m:Barriers){
  function trace(points:Line,w=.012,top=8.3){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i]
      const bottom=Math.min(atlas.ground(x,z),atlas.ground(u,v))-.08
      m.span(x,z,0,u,v,0,w,bottom,top)
    }
  }
  // Missing continuation of the two J2 cheeks and the curved street
  // parapets on the long ramp. Keep the open ends and subway floor.
  trace([[-433.11,121.2],[-439.57,122.14]],.192,5.91)
  trace([[-432.78,124.24],[-439.16,125.16],[-440,125.29]],.168,5.91)
  trace([[-548.26,153.11],[-552.5,155.04],[-567.47,162.25]],.265,5.58)
  trace([[-567.47,162.25],[-565.29,166.71]],.27,5.58)
  trace([[-565.02,166.68],[-549.76,159.42],[-539.65,154.82],[-534,152.48],
    [-529.12,150.53],[-524.58,148.91]],.345,5.58)
  // The road-side face is in eastSides. Its inner coping edge
  // follows a different curve from the straight playable ramp.
  trace([[-548.26,153.40],[-546.82,152.73],[-541.27,150.30],[-538.93,149.32],[-526.27,144.26]],.025,5.58)
  // On the opposite side the cap overhangs the wall at the open end.
  trace([[-539.64,155.26],[-533.81,152.87],[-528.95,150.98],[-524.42,149.30]],.012,5.58)
  // Street-height sections through the garden structures. Keep every
  // doorway and setback at its scanned position.
  trace([[-321,83.5],[-321.34,83.87],[-321.87,84.67],[-321.9,84.98],[-321.39,93.77],[-321.75,93.77]])
  trace([[-306.12,89.05],[-309.23,89.22],[-309.43,83.5],[-309.05,83.49],
    [-309.27,79.28],[-321.2,79.91],[-321,83.6]])
  trace([[-323.33,35.31],[-323.74,35.33],[-323.93,31.76],[-323.61,31.74],
    [-323.68,30.37],[-322,30.28],[-322.42,22.18],[-324.01,22.27],[-324.5,13.27],
    [-327.21,13.35],[-329.59,16.19],[-332.1,18.75],[-332.42,18.77],[-332.19,23.01],
    [-329.76,22.89],[-329.34,30.45],[-326.42,30.29],[-326.11,35.88],[-323.31,35.72],[-323.33,35.31]])
  trace([[-370.22,28.74],[-365.14,28.4],[-364.36,40.45],[-372.47,40.97]])
  trace([[-368.05,34.66],[-367.75,39.20],[-364.46,38.99]])
  trace([[-378.54,98.51],[-379.02,88.22],[-380.11,88.28],[-380.84,75.29],
    [-372.87,74.84],[-372.14,87.83],[-374.28,87.95],[-373.8,98.29]])
  // Solid returns of B35896 and B35834 beside the garden stairs.
  // Their walls stop a walker but leave isolated terrain cells inside
  // for a map pin. Fill only these wings, short of the north steps.
  const fill=(x:number,z:number,u:number,v:number,w:number)=>
    m.span(x,z,0,u,v,0,w,Math.min(atlas.ground(x,z),atlas.ground(u,v))-.35,8.3,true)
  fill(-376.65,88.09,-376.17,98.39,2.36)
  fill(-376.85,75.08,-376.13,88.04,3.97)
  fill(-315.23,79.61,-315.04,83.24,5.95)
  fill(-315.14,83.06,-314.93,88.94,5.65)
  trace([[-533.89,67.69],[-534.95,54.81],[-533.4,42.33],[-533.23,41.55],[-532.19,39.61],[-531.74,38.6]])
  trace([[-533.63,46.06],[-541.07,46.59],[-541.74,41.94],[-544.04,39.92],[-555.24,40.68]])
  trace([[-553.01,77.03],[-552.45,70.91]])
  trace([[-552.02,71.71],[-549.34,57.05],[-548.94,52.95],[-549.93,49.37],
    [-550.43,47.91],[-550.95,46.62],[-549.19,46.4],[-541.18,45.85]])
}
