import type {Edge,P} from './atlas.ts'

// KF124 at the East TST podium. The 9.8 m network elevation follows
// the *underside* of I361821741303063A0. Its open deck rises from
// 12.165 to 12.654, 1.15 m below the two glass parapet tops. At the
// lift the side gallery pitches down again to a flat 11.81 m sill.
export const seaDeck=12.165,gardenDeck=12.654,liftSill=11.81
export function galleryHeight(s:number){
  return liftSill+(seaDeck-liftSill)*Math.min(1,Math.max(0,(s-.78)/12.74))
}
// Sloped legs and level returns in B361601749602063A0, in network order.
// The first and last turns cross the parapet tips in the coarse survey.
export const rampLevels=[gardenDeck,12.997,13.643,13.643,13.643,13.643,14.127,14.127,14.597,15.1]
const ties=[
  [-721.6,254.6,liftSill],[-718.1,250,liftSill],[-710.9,255.5,galleryHeight(9.06)],
  [-708.4,257.4,galleryHeight(12.20)],[-705.5,259.7,seaDeck],[-703.8,257.7,seaDeck],
  [-705.6,256.2,seaDeck],[-706.4,255.6,11.71],[-708.7,253.6,10.391],
  [-704,254.2,seaDeck],[-702.2,255.8,seaDeck],[-703,256.7,seaDeck],
  [-691.1,266.7,12.361],[-665.6,288,12.654],[-665.4,288.2,gardenDeck],
  [-664.7,289,gardenDeck],[-663.5,290.4,gardenDeck],
]
export function fitKF124(line:P[],kind:number){
  const start=line[0]
  if(start.x< -724||start.x> -658||start.z<239||start.z>306)return
  if(kind===23&&line.length===rampLevels.length&&
    Math.abs(start.x+664.7)<.01&&Math.abs(start.z-289)<.01){
    line.forEach((p,i)=>p.y=rampLevels[i])
    return
  }
  for(const p of line){
    if(p.y<8.49||p.y>9.81)continue
    const tie=ties.find(([x,z])=>Math.abs(p.x-x)<.01&&Math.abs(p.z-z)<.01)
    if(tie)p.y=tie[2]
  }
}
export function openSpan(e:Edge){
  const first=e.line[0]
  return e.kind===2&&Math.abs(first.x+703)<.01&&Math.abs(first.z-256.7)<.01&&
    e.line.length===4&&Math.abs(first.y-seaDeck)<.01
}

// Handrail centrelines taper independently. Measured in stationPlates[0]
// coordinates on the inner face of the angled glass. Keep a narrow
// stainless drain outside the walking line on each side.
export const spanEdges=[
  [1.22,-5.64,5.08,seaDeck],
  [15.54,-5.02,4.40,12.361],
  [34,-4.08,3.15,12.527],
  [47.75,-3.32,2.24,gardenDeck],
  [49.06,-3.26,2.16,gardenDeck],
]
export function spanTop(s:number,w:number){
  if(s<1.2||s>49.08)return
  for(let i=1;i<spanEdges.length;i++){
    const [a,left,right,h]=spanEdges[i-1],[b,l,r,y]=spanEdges[i]
    if(s>b+.021)continue
    const t=(s-a)/(b-a)
    if(w<left+(l-left)*t-.06||w>right+(r-right)*t+.06)return
    return h+(y-h)*t
  }
}
