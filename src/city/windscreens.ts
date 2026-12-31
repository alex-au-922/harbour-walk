import * as T from 'three'
import { Kit, make, metal, type Surface, type V } from '../model'
import { cloth } from './coachwork'

const seal=0x161a20
const lamp = new T.MeshBasicMaterial()
const linear=T.MathUtils.lerp
const samples=(n:number)=>Array.from({length:n+1},(_,i)=>i/n)
type Section=[number,number,number,number] // height, crown, width, depth of wrap

// The front is lofted from sections at the sill, bumper, waist, windscreen
// and roof. A cutout follows the curved screen right around the front pillar.
// The LED blind and linework use the same surface and hence stay flush.
export function windscreen(root:T.Group,k:Kit,hue:number,led:T.Material,mini=false){
  const sections:Section[]=mini?[
    [.321,3.348,.803,.19],[.358,3.453,.934,.238],[.417,3.508,.962,.281],
    [.553,3.524,.991,.364],[.608,3.493,1.001,.311],[.673,3.504,.996,.325],
    [.971,3.477,1.002,.317],[1.052,3.453,1.011,.31],[1.137,3.479,1.013,.312],
    [1.684,3.409,1.014,.324],[2.151,3.295,1.006,.302],[2.244,3.267,1.002,.306],
    [2.459,3.226,.974,.294],[2.556,3.188,.932,.289],[2.608,3.118,.889,.226],
    [2.642,3.045,.834,.202],[2.655,2.926,.736,.155]
  ]:[
    [.333,5.915,1.021,.257],[.389,5.998,1.162,.36],[.526,6.015,1.237,.417],
    [.722,6.001,1.253,.428],[.888,5.97,1.257,.429],[.972,5.982,1.255,.452],
    [1.117,6.025,1.254,.45],[1.619,6.05,1.254,.456],[2.241,6.038,1.252,.467],
    [2.305,6.018,1.253,.505],[2.358,6.03,1.254,.52],[2.81,5.989,1.251,.507],
    [3.285,5.919,1.245,.495],[3.914,5.784,1.24,.5],[4.011,5.757,1.229,.481],
    [4.143,5.684,1.187,.426],[4.208,5.598,1.139,.374],[4.262,5.5,1.043,.328],
    [4.292,5.382,.966,.233]
  ]
  function point(u:number,y:number,lift=0):V{
    const i=Math.max(1,sections.findIndex(q=>y<=q[0]+1e-6))
    const [lo,a,b,c]=sections[i-1], [hi,x,w,r]=sections[i]
    const t=Math.min(1,Math.max(0,(y-lo)/(hi-lo)))
    const q=Math.min(1,Math.abs(u)),wrap=linear(c,r,t)
    const bend=.36*q*q+.64*(1-Math.sqrt(Math.max(0,1-q**5)))
    return [linear(a,x,t)-wrap*bend+lift*Math.sqrt(Math.max(0,1-q**6)),y,(linear(b,w,t)+lift*q**5)*u]
  }
  function rows(lo:number,hi:number){
    return [lo,...sections.filter(q=>q[0]>lo&&q[0]<hi).map(q=>q[0]),hi]
  }
  function span(a:number,b:number,n=40){
    return samples(n).map(t=>Math.sin(linear(Math.asin(a),Math.asin(b),t)))
  }
  function patch(m:Surface,a:number,b:number,lo:number,hi:number,lift=0){
    k.form(cloth(rows(lo,hi).map(y=>span(a,b,b-a>1?38:11).map(u=>point(u,y,lift)))),m,[0,0,0])
  }
  function ribbon(m:Surface,fn:(s:number)=>V,radius:number,n=24){
    const path=new T.CatmullRomCurve3(samples(n).map(u=>new T.Vector3(...fn(u))))
    k.form(new T.TubeGeometry(path,n,radius,7,false),m,[0,0,0])
  }
  const x0=mini?2.676:5.095
  const finish=mini?0xe2d6b0:hue
  // Short return onto the body, and rolled top edge.
  for(const s of [-1,1]){
    const runs=mini?[[.321,1.269,finish],[1.269,2.267,seal],[2.267,2.655,hue]]:
      [[.333,.968,hue],[.968,2.343,seal],[2.343,2.747,hue],[2.747,4.107,seal],[4.107,4.292,hue]]
    for(const [lo,hi,mat] of runs){
      const edges=rows(lo,hi).map(y=>{
        const p=point(s,y)
        return [[x0,y,p[2]],p] as V[]
      })
      k.form(cloth(edges),mat,[0,0,0])
    }
  }
  const roof=sections.at(-1)![0]
  const edge=span(-1,1).map(u=>point(u,roof))
  k.form(cloth([edge,edge.map(p=>[x0-.32,roof,p[2]])]),hue,[0,0,0])
  const low=mini?1.084:.987, high=mini?2.237:2.298
  patch(finish,-1,1,sections[0][0],low)
  patch(0x2c2f34,-1,1,mini?.533:.455,mini?.593:.508,.007)
  const ramp=mini?.956:.969
  const glass=(bottom:number,top:number)=>{
    // Colour continues over the A-pillars. The screen gasket shares the
    // glass outline including the radii in all four corners.
    const corner=mini?.074:.098
    const sections=[bottom,bottom+corner*.095,bottom+corner*.28,bottom+corner*.56,
      ...rows(bottom+corner,top-corner),top-corner*.56,top-corner*.28,top-corner*.095,top]
    const width=(h:number)=>{
      const v=1-Math.min(1,(h-bottom)/corner,(top-h)/corner)
      return ramp-.081*(1-Math.sqrt(Math.max(0,1-v*v)))
    }
    k.form(cloth(sections.map(y=>span(-width(y),width(y)).map(u=>point(u,y,.003)))),metal,[0,0,0])
    for(const s of [-1,1]){
      const offset=sections.map(y=>span(.999,width(y),7).map(u=>point(s*u,y)))
      k.form(cloth(offset),bottom>2?hue:finish,[0,0,0])
      ribbon(seal,t=>{const y=linear(bottom,top,t);return point(s*width(y),y,.008)},.023)
    }
    for(const y of [bottom,top]){
      ribbon(seal,t=>point((2*t-1)*width(y),y,.009),.027)
    }
    // Recessed cabin, not a second flat window.
    const x=mini?3.003:bottom>2?5.428:5.619
    const w=mini?1.694:2.133
    k.block(0x171d24,x,(bottom+top)*.5,0,.032,top-bottom,w)
    k.lit(0xe8d4ab,x+.043,top-.121,0,.036,.031,w*.923)
    k.block(0x35363a,x+.1,bottom+.075,0,.283,.177,w*.95)
    for(const s of [-1,1]){
      if(s<0&&bottom<2)continue
      const y=bottom>2?bottom+.534:bottom+.655
      k.orb(0x262b31,x+.077,y-.233,s*w*.238,.128,.216,.207)
      k.orb(0xad8369,x+.146,y,s*w*.239,.081,.116,.093)
      k.orb(0x1a1d22,x+.118,y+.057,s*w*.239,.095,.08,.103)
    }
  }
  glass(low,high)
  const top=mini?2.594:2.852
  patch(mini?hue:seal,-1,1,high,top)
  if(mini)patch(hue,-1,1,top,roof)
  else{
    glass(top,4.073)
    patch(hue,-1,1,4.073,roof)
    patch(0x282b2c,-.737,.737,4.082,4.129,.008)
    for(const s of [-1,1])patch(0xebe2d1,s*.838,s*.894,4.071,4.123,.021)
    ribbon(seal,t=>point(0,linear(low,high,t),.017),.022,11)
  }
  const bottom=high+.052,limit=top-.054
  const edgeU=mini?.736:.812
  const geom=cloth(samples(6).map(v=>samples(28).map(u=>point((1-2*u)*edgeU,linear(bottom,limit,v),.022))))
  geom.setAttribute('uv',new T.Float32BufferAttribute(samples(6).flatMap(v=>samples(28).flatMap(u=>[u,v])),2))
  patch(0x15171a,-edgeU-.039,edgeU+.039,bottom-.033,limit+.033,.009)
  led.side=T.DoubleSide
  make(root,geom,led)
  // Wipers park above the deep edge of the mask.
  for(const s of [-1,1]){
    const h=low+.09
    ribbon(seal,v=>point(.428*s-.331+.683*v,h+.041*v,.039),.013,14)
    ribbon(seal,v=>point(.411*s-.287*v,h+.009-.091*v,.037),.013,9)
    const y=mini?.812:.713
    const slot=(a:number,b:number,c:number,d:number,m:Surface,lift=.007)=>patch(m,s*a,s*b,y+c,y+d,lift)
    slot(.411,.937,-.159,.179,0x1b2025)
    slot(.436,.902,-.127,.135,0xa7a9a2,.013)
    slot(.852,.937,-.098,.149,0xf5a641,.028)
    if(mini){
      slot(.459,.815,-.082,.098,lamp,.023)
      for(let j=0;j<6;j++)slot(.477+.059*j,.485+.059*j,-.082,.09,0xb7b8af,.03)
    }else{
      slot(.443,.824,-.114,.102,0x292b2e,.022)
      for(const u of [.533,.74]){
        const [x,y0,z]=point(u*s,y,.025)
        k.orb(0xc2c3be,x,y0,z,.04,.092,.092)
        k.form(new T.SphereGeometry(1,16,10),lamp,[x+.021,y0,z],[.021,.065,.069])
      }
      slot(.494,.905,.127,.15,lamp,.031)
    }
    const p=point(.666*s,y,.064)
    k.glow(...p,0xffe4b2,.648,.284)
  }
  patch(0x23272b,-.41,.41,mini?.678:.582,mini?.972:.876,.008)
  for(let j=0;j<5;j++){
    const y=(mini?.698:.601)+.056*j
    patch(0x8c8982,-.401,.401,y,y+.012,.019)
  }
  k.block(0x151718,mini?3.523:6.035,mini?.46:.545,0,.061,.149,.52)
}

