import * as T from 'three'
import { Kit, joint } from '../model.ts'

const bone=0xd9d8be,brass=0xb9a374,iron=0x3b5550

// A local frame for each harbour gable. z runs from the waterside face
// (zero) back towards the concourse. The two halls share neither a wall
// thickness nor a ridge level.
function hall(root:T.Group,eight:boolean){
  const centre=eight?joint(root,762.48,0,-720.02):joint(root,851.61,0,-680.27)
  centre.rotation.y=-Math.PI/8
  const k=new Kit(centre),paint=eight?0x2f5961:0x235748
  const top=eight?20.61:20.83,lip=eight?15.35:15.28
  const start=eight?-6.25:-6.47
  const front=eight?.57:.36
  const width=eight?27.82:27.8
  // Shadow line, sill and lower drip. The deep first-storey cornice
  // passes below the upper boarding path, not through the transfer hall.
  for(const side of [-1,1]){
    const outer=side<0?(eight?14.11:13.66):(eight?13.7:14.16)
    const wall=side<0?(eight?13.19:12.59):(eight?12.68:11.91)
    const lower=side<0?(eight?13.31:11.84):12.42
    const run=eight?69.48:69.77,end=eight?-1.27:-1.51
    const ledge=(c:number,y:number,h:number,inner:number,depth:number)=>{
      const span=(from:number,to:number)=>k.block(c,side*(inner+depth/2),y,(from+to)/2,depth,h,to-from)
      // The Pier 7 arrival and departure ramps descend through the
      // waterside apron here. Terminate the low trim on the two posts.
      if(!eight&&side===1&&y<8){
        span(end-run,-35.69)
        span(-6.42,end)
      }else span(end-run,end)
    }
    ledge(paint,7.224,.235,lower-.77,1.358)
    ledge(0xa8b1a7,7.375,.071,lower-.71,1.389)
    ledge(0x344a45,10.986,.141,wall-.304,.866)
    ledge(bone,11.137,.177,wall-.277,.936)
    ledge(brass,11.041,.052,wall+.535,.162)
    ledge(paint,14.296,.214,wall-.22,outer-wall+.107)
    ledge(bone,14.431,.106,wall-.221,outer-wall+.187)
    k.block(paint,side*outer,lip-.131,-35.173,.206,.274,70.426)
    k.block(0x73948a,side*outer,lip+.036,-35.173,.292,.088,70.455)
    // Match the actual 5.85 m structural rhythm, including the stepped
    // west wall. Leave the boarding windows free of vertical trim.
    for(let i=0;i<12;i++){
      const z=start-i*5.85
      const d=eight?(side<0?13.313:(z< -35?12.94:12.59)):
        (side<0?12.614:11.785-.0037*z)
      k.block(bone,side*(d+.06),12.752,z,.519,3.144,.381)
      k.block(iron,side*(d+.201),11.36,z,.518,.258,.573)
      k.block(0xbcc4b2,side*(d+.11),14.094,z,.729,.308,.614)
      if(i<11){
        // Raking brace from the column head into the overhang.
        const base=d+.096,reach=outer-.096
        const length=Math.hypot(reach-base,.756)
        k.block(iron,side*(base+reach)/2,14.534,z,length,.127,.124,
          [0,0,side*Math.atan2(.756,reach-base)])
      }
    }
    // Raised weather barge on each sloping edge of the gable.
    const half=eight?(side<0?13.36:13.22):(side<0?13.11:13.58)
    const fall=top-(eight?16.06:16.02)
    k.block(paint,side*half/2,top-fall/2,.048,Math.hypot(half,fall)+.065,.22,.27,
      [0,0,-side*Math.atan2(fall,half)])
    const x=side*(eight?3.883:4.001)
    k.block(iron,x,16.611,.068,3.518,1.289,.168)
    for(let i=0;i<7;i++)k.block(0x83988a,x,16.081+i*.173,.181,3.436,.079,.164,[.31,0,0])
    // Glazed ridge ventilators sit in the measured roof step.
    const riser=eight?(side<0?5.75:5.72):(side<0?5.74:6.52)
    k.block(iron,side*riser,18.316,-38.46,.431,.592,63.64)
    for(let j=0;j<=18;j++)k.block(0xbfccba,side*riser,18.32,-6.79-j*3.52,.483,.826,.116)
  }
  const offset=eight?-.205:.248
  k.block(paint,offset,lip-.088,front,width,.214,.296)
  k.block(bone,offset,lip+.037,front,width+.025,.073,.322)
  // A ventilated roundel with a raised brass rim rather than a decal.
  const round=new T.CylinderGeometry(1,1,1,32).rotateX(Math.PI/2)
  k.form(round,brass,[0,17.744,.134],[1.67,1.67,.28])
  k.form(round,paint,[0,17.744,.301],[1.538,1.538,.086])
  for(let i=-6;i<=6;i++){
    const y=i*.212
    k.block(0x6d8a80,0,17.744+y,.377,2*Math.sqrt(2.1-y*y),.079,.108,[.326,0,0])
  }
  k.block(iron,0,17.744,.452,.086,3.112,.097)
  // The seam follows the sloping roof's apex between the two end caps.
  k.block(0x628677,eight?-.075:.151,eight?20.797:20.879,-38.42,.329,.172,64.22,
    [eight?.0014:0,eight?-.0035:-.0041,0])
  k.end()
}

export function pierTrim(root:T.Group){
  hall(root,false)
  hall(root,true)
}
