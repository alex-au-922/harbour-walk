import {neutralSculpt,type Body,type Sculpt} from '../avatar.ts'

// A front view can constrain proportions in the image plane. Bridge height
// is deliberately left to the profile slider. Neither sex nor colour nor
// identity is inferred. Both bases are picked explicitly in the wardrobe.
type Point={x:number,y:number}
type Spans=Pick<Sculpt,'cheeks'|'jaw'|'chin'|'eyes'|'aperture'|'nose'|'mouth'>
export type FitFailure='empty'|'two'|'angle'|'small'|'expression'|'decode'|'load'
export type FitResult={shape:Spans}|{error:FitFailure}

// Distances from the two authored portraits scaled to an inter-pupil
// distance of 62 drawing units. Using ratios removes camera magnification.
const templates:Spans[]=[
  {cheeks:139.1,jaw:118.95,chin:117.4,eyes:62,aperture:8.04,nose:34.55,mouth:50.9},
  {cheeks:136.4,jaw:113.45,chin:111.3,eyes:62,aperture:9.30,nose:32.10,mouth:48},
]
// Mesh displacement per slider step, measured across both sides of the
// face. Positions are regularised toward neutral for noisy 2D estimates.
const step:Spans={cheeks:2.02,jaw:2.6,chin:1.50,eyes:1.2,aperture:.396,nose:1.2,mouth:2}
const confidence:Spans={cheeks:.85,jaw:.83,chin:.76,eyes:.84,aperture:.72,nose:.85,mouth:.79}

export function solveSpans(measured:Spans,body:Body):FitResult{
  const base=templates[body===2?1:0]
  const keys=Object.keys(step) as (keyof Spans)[]
  if(keys.some(k=>!(measured[k]>0&&Number.isFinite(measured[k]))))return {error:'angle'}
  // Estimate the shared scale over multiple stable distances. Scaling only
  // with the eyes would eliminate the very eye-spacing control we want.
  const ratios=[measured.cheeks/base.cheeks,measured.jaw/base.jaw,
    measured.chin/base.chin,measured.eyes/base.eyes,measured.nose/base.nose]
  ratios.sort((a,b)=>a-b)
  const scale=.6*ratios[2]+.2*(ratios[1]+ratios[3])
  const shape=neutralSculpt()
  for(const k of keys){
    const delta=(measured[k]/scale-base[k])*confidence[k]/step[k]
    shape[k]=Math.max(-4,Math.min(4,Math.round(delta)))||0
  }
  const {bridge:_,...controls}=shape
  return {shape:controls}
}

export function fitPhoto(points:Point[],width:number,height:number,body:Body,pose?:number[]):FitResult{
  if(points.length!==478)return {error:'empty'}
  for(const p of points){
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return {error:'empty'}
  }
  if(pose!==undefined){
    if(pose.length!==16)return {error:'angle'}
    for(const entry of pose)if(!Number.isFinite(entry))return {error:'angle'}
  }
  const dx=(i:number,j:number)=>(points[j].x-points[i].x)*width
  const dy=(i:number,j:number)=>(points[j].y-points[i].y)*height
  const px=dx(468,473),py=dy(468,473)
  const span=Math.hypot(px,py)
  if(!(span>=48))return {error:'small'}
  const across=(i:number,j:number)=>(dx(i,j)*px+dy(i,j)*py)/span
  const down=(i:number,j:number)=>(dy(i,j)*px-dx(i,j)*py)/span
  // Deskew in-plane roll with the iris axis. Reject large yaw/pitch
  // instead of treating a foreshortened cheek as an anatomical feature.
  if((pose&&(Math.abs(pose[2])>.295||Math.abs(pose[6])>.37||pose[10]<.86))
    ||Math.abs(across(468,1)-across(1,473))>.43*span
    ||[234,454,152].some(i=>points[i].x<.006||points[i].x>.994||points[i].y>.995))return {error:'angle'}
  const eye=(down(159,145)+down(386,374))*.5
  if(eye<span*.057||down(13,14)>span*.14)return {error:'expression'}
  return solveSpans({
    cheeks:(across(234,454)+across(93,323))*.5,
    jaw:(across(58,288)+across(172,397))*.5,
    chin:(down(468,152)+down(473,152))*.5,
    eyes:span,aperture:eye,
    nose:(across(98,327)+across(64,294))*.5,
    mouth:across(61,291),
  },body)
}
