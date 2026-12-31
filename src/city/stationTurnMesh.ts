import {seaDeck,liftSill,galleryHeight} from './kf124.ts'
import {openSpanMesh} from './kf124Mesh.ts'
import type {Material} from 'three'
import {box,Kit,metal,type V} from '../model.ts'
import {stationPlates,stationGuards,upperLift,guardHeight} from './stationTurn.ts'

export function stationTurnMesh(k:Kit,stone:Material){
  openSpanMesh(k,stone)
  stairCover(k)
  for(const {axis,s0,s1,t0,t1,rise} of stationPlates){
    const p=axis.at((s0+s1)/2,(t0+t1)/2)
    const h=(s:number)=>axis===stationPlates[0].axis?seaDeck:galleryHeight(s)
    const dy=h(s1)-h(s0)
    k.form(box,stone,[p.x,(h(s1)+h(s0))/2-.14+rise,p.z],[Math.hypot(s1-s0,dy)+.006,.26,t1-t0],
      [0,axis.yaw,Math.atan2(dy,s1-s0)],0xacaba1)
  }
  // Same handrail, posts and stone as the attached long span.
  for(const path of stationGuards)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,lo=guardHeight(a),hi=guardHeight(b),y=(lo+hi)/2
    const rot:V=[0,-Math.atan2(dz,dx),Math.atan2(hi-lo,length)]
    const along=Math.hypot(hi-lo,length)+.04
    k.block(0x357579,x,y+.12,z,along,.24,.12,rot)
    k.block(0xadbec0,x,y+.59,z,along,.039,.043,rot)
    k.block(metal,x,y+1.022,z,along,.092,.116,rot)
    const n=Math.ceil(length/1.7)
    for(let j=0;j<n;j++)k.block(0x357579,a.x+dx*j/n,lo+(hi-lo)*j/n+.53,a.z+dz*j/n,.065,1.045,.064,rot)
  }
  // Clearing the survey cap also opened the entire shaft. Keep a solid
  // backing behind the detailed upper doors, including at distance.
  const {x,z,yaw}=upperLift
  k.block(0x435b61,x-Math.sin(yaw)*.10,(liftSill+17.546)/2,z-Math.cos(yaw)*.10,3.58,18.154-liftSill,.10,[0,yaw,0])
}

// KF124. The flights share a portal at the promenade but their top
// landing turns slightly with respect to its lintel. Fit each bay to
// the actual glass footings in the lift-approach frame, in metres.
function stairCover(k:Kit){
  const {at}=stationPlates[1].axis
  const a=at(-6.87,-.77),b=at(-6.09,-8.93)
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,rot:V=[0,Math.atan2(a.x-b.x,a.z-b.z),0]
  const span=Math.hypot(a.x-b.x,a.z-b.z)
  k.block(0xc0c6c4,x,9.79,z,.23,2.25,span,rot)
  k.block(0x54757a,x,8.695,z,.26,.14,span+.04,rot)
  k.block(0xb4bfbb,x,8.61,z,.275,.05,span+.06,rot)
  // Fold the two sheet edges over the ends of the surveyed side walls.
  for(const [s,w,foot] of [[-6.918,-.748,4.52],[-6.135,-8.944,4.65]]){
    const end=at(s,w)
    k.block(0x627775,end.x,(8.69+foot)/2,end.z,.176,8.69-foot,.115,rot)
  }
  for(let i=1;i<8;i++)
    k.block(0x828e8e,a.x+(b.x-a.x)*i/8,9.78,a.z+(b.z-a.z)*i/8,.236,2.11,.013,rot)

  // Inclined aluminium lid under the three remaining sloped panes.
  // The shadows below the fascia and the flush light housings follow
  // its pitch, clear of heads on the steeper escalator as well.
  const bays=[[-2.26,-2.65,10.856],[8.375,-2.269,13.412],[9.683,-2.222,13.813],
    [12.833,-2.107,14.717],[13.8,-2.075,14.717]]
  for(let i=1;i<bays.length;i++){
    const [s,w,h]=bays[i-1],[t,v,H]=bays[i]
    const p=at(s,w),q=at(t,v),dx=q.x-p.x,dz=q.z-p.z,run=Math.hypot(dx,dz)
    const slope=Math.atan2(H-h,run),angle:V=[0,-Math.atan2(dz,dx),slope]
    const length=Math.hypot(run,H-h)
    const part=(color:number,across:number,drop:number,depth:number,height:number,
        along=.5,len=length+.045,lit=false)=>{
      const x=p.x+dx*along-dz*across/run,z=p.z+dz*along+dx*across/run
      k.form(box,color,[x,h+(H-h)*along-drop,z],[len,height,depth],angle,0xffffff,lit)
    }
    part(0x9ba9a8,-2.22,.077,4.48,.145)
    // Standing seams are visible from the adjacent lift deck.
    for(let j=1;j<=7;j++)part(0x6b8384,-.555*j,.002,.03,.035)
    // Cover the former partition slot in the landing's transverse
    // strip. Its underside must stay above the topmost moving step.
    if(i===bays.length-1){
      part(0x859695,-2.22,.245,4.47,.21,.56,1.76)
      part(0xb0bfbc,-2.22,.353,4.48,.032,-.34,.052)
    }
    for(const edge of [0,-4.44]){
      part(0x53777b,edge,.106,.105,.217)
      part(0xb5c6c5,edge,.183,.122,.043)
    }
    part(0x748b8e,-2.24,.155,.16,.054)
    const n=Math.ceil(run/1.6)
    for(let j=0;j<n;j++){
      part(0x758788,-2.22,.146,4.36,.027,j/n,.022)
      if(j%3===1)for(const mid of [-.81,-3.36]){
        part(0x596b6d,mid,.158,.181,.044,(j+.5)/n,.96)
        part(0xfff0d0,mid,.18,.112,.019,(j+.5)/n,.89,true)
      }
    }
  }
}
