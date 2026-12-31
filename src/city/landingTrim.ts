import * as T from 'three'
import {box,Kit,joint,make} from '../model.ts'
import {upperLift} from './stationTurn.ts'
import {entranceMaterials} from './entranceKit.ts'
import {liftApron as f,liftDatum,liftLevel,liftToe,liftTop,liftTread,liftWidth} from './subway.ts'
import {bridgePoint,bridgeYaw} from './pierBridge.ts'
import type {Light} from './weather.ts'

type Add=(x:number,z:number,r:number,build:(g:T.Group)=>void)=>void
type Board=(zh:string,en:string,bg:string,ink:string)=>T.Material
const pane=new T.PlaneGeometry(),rim=0xbfcac8,seal=0x243439,green=0x206966

// These are closed elevations at the ends of surveyed pedestrian links.
// Keep the shafts and walls solid. The notices describe the playable area.
export function landingTrim(add:Add,light:Light,board:Board){
  const {metal,glass}=entranceMaterials(light)
  function frame(root:T.Group,yaw:number){
    root.rotation.y=yaw
    const k=new Kit(root)
    const panel=(color:number,x:number,y:number,z:number,w:number,h:number,d:number)=>
      k.form(box,metal,[x,y,z],[w,h,d],undefined,color)
    const window=(x:number,y:number,z:number,w:number,h:number)=>
      k.form(pane,glass,[x,y,z],[w,h,1],undefined,0x478088)
    const notice=(zh:string,en:string,x:number,y:number,z:number,w:number)=>{
      const h=w*.242
      panel(seal,x,y,z-.011,w+.026,h+.026,.018)
      make(root,new T.PlaneGeometry(w,h),board(zh,en,'#26454b','#fff4d4'),x,y,z)
    }
    return {k,panel,window,notice}
  }

  function liftDoors(root:T.Group,yaw:number,y:number){
    const {k,panel,window,notice}=frame(root,yaw)
    panel(seal,0,y+1.59,-.029,3.24,3.207,.084)
    panel(0x54777b,0,y+1.256,.018,3.17,2.425,.009)
    for(let i=-4;i<=4;i++)panel(0x435d60,i*.361,y+1.26,.025,.018,2.34,.008)
    for(const side of [-1,1]){
      const u=.345*side
      window(u,y+1.197,.042,.533,1.592)
      for(const dx of [-.303,.303])panel(rim,u+dx,y+1.166,.048,.074,2.266,.024)
      panel(0x929fa2,u,y+.223,.044,.669,.372,.033)
      panel(0xa3b3b3,u,y+2.131,.044,.669,.303,.033)
      for(const h of [.86,.908])panel(green,u,y+h,.049,.531,.018,.006)
      panel(0x17272a,side*.007,y+1.165,.055,.012,2.27,.015)
      panel(seal,side*.78,y+1.167,.041,.172,2.34,.069)
      panel(rim,side*.78,y+1.173,.076,.138,2.341,.013)
      panel(0x7d969c,side*1.559,y+1.566,.029,.089,3.173,.061)
      window(side*1.187,y+1.45,.04,.642,2.00)
      panel(0x647c80,side*1.187,y+.237,.038,.658,.448,.04)
      for(const h of [.49,1.077])panel(green,side*1.187,y+h,.047,.653,.059,.028)
    }
    // Recessed indicator, sill track and a flush, inactive call panel.
    panel(rim,0,y+.024,.045,1.724,.049,.071)
    panel(seal,0,y+.044,.08,1.366,.009,.005)
    panel(rim,0,y+2.35,.051,1.731,.134,.058)
    panel(green,0,y+2.553,.029,3.209,.272,.059)
    panel(0x112127,0,y+2.553,.063,.448,.151,.018)
    k.lit(0xffbd61,0,y+2.553,.075,.099,.017,.009)
    k.lit(0xffedcb,0,y+2.391,.081,1.307,.018,.008)
    window(0,y+2.907,.041,3.04,.408)
    panel(rim,0,y+3.123,.027,3.238,.091,.07)
    panel(rim,-1.17,y+1.147,.055,.183,.437,.039)
    for(let i=0;i<4;i++)panel(seal,-1.17,y+1.246+i*.018,.076,.092,.007,.006)
    for(const [r,z,c] of [[.052,.072,seal],[.039,.078,0x97a3a8]])
      k.line(c,[-1.17,y+1.095,z],[-1.17,y+1.095,z+.006],r)
    panel(0x5e7174,-1.17,y+1.551,.046,.527,.127,.024)
    notice('升降機未開放','LIFT CLOSED',-1.17,y+1.551,.076,.563)
    return {k,panel}
  }

  // The same closed shaft faces the upper approach from across the road.
  add(upperLift.x,upperLift.z,125,g=>{
    liftDoors(joint(g,upperLift.x,0,upperLift.z),upperLift.yaw,11.81).k.end()
  })

  // KF124. The measured front of B362421743601063A0 is 3.35 m wide,
  // s=2.22 at the sill, leaning back 5 cm by the soffit. Recess the
  // glazed leaves between the jambs and stop behind the s=2.13 barrier.
  const lift=f.at(2.216,0,1)
  add(lift.x,lift.z,125,g=>{
    const root=joint(g,lift.x,0,lift.z)
    const {k,panel}=liftDoors(root,-Math.atan2(f.u,-f.v),liftLevel)
    const y=liftLevel
    // The two low parapets on I361821741303063A0 stop 14 and 10 cm
    // above the pavement at the toes. Inset one stone footing under
    // both sides and the L-shaped platform, leaving the four steps clear.
    const footprint=[
      [-.978,-2.677],[-.933,-2.271],[.958,-2.45],[.958,2.363],
      [-.925,2.398],[-.938,2.725],[5.095,2.66],[5.095,-.934],
      [8.549,-.934],[8.549,-3.503]
    ].map(([s,w])=>new T.Vector2(w-1,2.216-s))
    const footing=new T.ExtrudeGeometry(new T.Shape(footprint),{depth:.66,bevelEnabled:false})
    k.form(footing.rotateX(Math.PI/2),0x515c5c,[0,4.526,0])
    // Follow the two side guards already present in subway.ts. A post
    // bears on the first and fourth treads and on the level apron.
    for(const side of [-1,1]){
      const x=side*liftWidth-1
      let prev=0
      for(const [s,base] of [[liftToe+.092,liftDatum+liftTread],[liftTop-.079,y],[1.936,y]]){
        const z=2.216-s
        panel(0x677a7b,x,base+.446,z,.055,.932,.056)
        panel(rim,x,base+.017,z,.097,.056,.112)
        if(prev)for(const h of [.674,.924])
          k.line(metal,[x,(s<liftTop?liftDatum+liftTread:y)+h,prev],[x,y+h,z],.023)
        prev=z
      }
    }
    k.end()
  })

  // HKCC, B356061722201063A0 faces 798/799. The dark upper window
  // band is about 5.1 m wide and starts above the end of the bridge.
  // Leave a solid masonry sill below it. No doorway at this height.
  add(-121.73,43.42,110,g=>{
    const {k,panel,window}=frame(joint(g,-121.733,0,43.423),-Math.atan2(.997,.0772))
    const bronze=0x876956
    panel(0x273337,0,9,-.001,5.20,1.91,.032)
    for(let i=-2;i<=2;i++){
      const x=i*1.02
      panel(0x31434a,x,9,.019,.967,1.758,.013)
      window(x,9,.032,.966,1.76)
    }
    for(let i=0;i<=5;i++){
      const x=(i-2.5)*1.02
      panel(0x443b35,x,9,.024,.069,1.845,.055)
      panel(bronze,x,9,.052,.041,1.846,.013)
    }
    for(const y of [8.09,9.91])panel(bronze,0,y,.035,5.22,.104,.062)
    panel(0xaf9079,0,8.002,.019,5.283,.08,.102)
    k.end()
  })

  const edge=bridgePoint(23.2,-8.15)
  add(edge.x,edge.z,78,g=>{
    const {k,panel,notice}=frame(joint(g,edge.x,0,edge.z),bridgeYaw)
    for(const side of [-1,1])panel(0x496b64,.37*side,11.589,.002,.038,.487,.032)
    notice('前路不通','NO THROUGH ROUTE',0,11.588,.031,1.03)
    k.end()
  })
}
