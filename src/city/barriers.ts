import {alleyFlight,alleyBarriers} from './starAlley.ts'
import {artBarriers,artFlight} from './artSite.ts'
import { wanChaiBarriers } from './wanChai.ts'
import { subwayBarriers } from './subway.ts'
import { bay } from './coverage.ts'
import { SurveyWalls } from './surveyWalls.ts'
import { culturePiers } from './culturePiers.ts'
import { westFootBarriers } from './westFeet.ts'
import { domeFlight, domeRails } from './domeWalk.ts'
import { salisburyBarriers } from './salisbury.ts'
import { gardenFlight, gardenRail } from './gardenSteps.ts'
import { thresholdBarriers } from './publicThresholds.ts'
import { streetBarriers } from './fixtures.ts'
import { westFlight, returnRun } from './cultureStairs.ts'
import {westGalleryBarriers} from './westGallery.ts'
import { towerBarriers } from './pierTowers.ts'
import { bridgeBarriers } from './pierBridge.ts'
import { pierSupportBarriers } from './manKwong.ts'
import { cultureSwitchback, railSpan, typeWidth, mainStair, eastStair } from './spans.ts'
import { quaySoffits } from './quayClearance.ts'
import { deckRails, landingRails, deckLamps, quayPosts, quayRadius, upper } from './deck.ts'
import {laneBarriers} from './eastLane.ts'
import { podiumBarriers, podiumRampRails, stationStair } from './eastPodium.ts'
import { cityBenches } from './city.ts'
import type { Atlas, Edge } from './atlas.ts'
type Rail={x:number,z:number,dx:number,dz:number,h:number,dh:number,length2:number,w:number,bottom:number,top:number,rect:boolean}

// Only standalone flights with continuous side rails in crossings.ts.
// The switchbacks and cross-landings have open turns at their ends.
function apronRail(e:Edge){
  // All three runs of the 1881 stair have continuous teal rails,
  // including the posts at the lip of the 10.8 m return landing.
  if(bay&&e.kind===12&&e.line.length===4&&e.name==='１８８１平台樓梯'&&
    Math.abs(e.line[0].x+26.7)<.01&&Math.abs(e.line[0].z-144.9)<.01)return true
  if(!bay||e.line.length!==2)return false
  const {x,z}=e.line[0]
  if(e.kind===8)return e.name==='１８８１扶手電梯'&&x===-30&&z>130
  if(e.kind!==12)return false
  if(stationStair(e))return true
  if(e.name==='香港文化中心樓梯')return x< -140
  if(e.name==='香港文化中心平台樓梯')return x< -155&&x> -165&&z>60&&z<65
  if(e.name==='梳士巴利花園樓梯')return z<0
  if(e.name==='香港太空館樓梯')return x< -215&&z>100
  if(e.name==='１８８１樓梯')return z>129&&x===-29
  return e.name==='樓梯'&&x===56&&z===153
}
const cell=(x:number,z:number)=>x+z*2048
// Capsule sweeps for a vertical body. The same x/z can hold a path under a
// landing or a bridge, so every segment also has a sloping height interval.
export class Barriers {
  constructor(private survey?:SurveyWalls){}
  private grid=new Map<number,Rail[]>()
  span(x:number,z:number,h:number,u:number,v:number,k:number,w:number,bottom:number,top:number,rect=false){
    const dx=u-x,dz=v-z,dh=k-h,margin=w+.72
    const rail={x,z,h,dx,dz,dh,length2:dx*dx+dz*dz,w,bottom,top,rect}
    for(let a=Math.floor((Math.min(x,u)-margin)/8);a<=Math.floor((Math.max(x,u)+margin)/8);a++)
      for(let b=Math.floor((Math.min(z,v)-margin)/8);b<=Math.floor((Math.max(z,v)+margin)/8);b++){
        const id=cell(a,b)
        const list=this.grid.get(id)
        if(list)list.push(rail)
        else this.grid.set(id,[rail])
      }
  }
  box(x:number,z:number,yaw:number,width:number,depth:number,bottom:number,top:number){
    const u=.5*width*Math.cos(yaw),v=-.5*width*Math.sin(yaw)
    this.span(x-u,z-v,0,x+u,z+v,0,.5*depth,bottom,top,true)
  }
  hit(x:number,y:number,z:number,r=.306,height?:number){
    // The 1.71 m standing model also moves up slightly during a stride.
    if(this.survey?.hit(x,y,z,r,height??1.76))return true
    height??=1.7
    const list=this.grid.get(cell(Math.floor(x/8),Math.floor(z/8)))
    if(!list)return false
    for(const a of list){
      const u=x-a.x,v=z-a.z
      const t=a.length2?Math.min(1,Math.max(0,(u*a.dx+v*a.dz)/a.length2)):0
      const h=a.h+t*a.dh
      if(y>h+a.top||y+height<h+a.bottom)continue
      if(a.rect){
        // Closest point of an oriented rectangle, including the four corners.
        const side=Math.abs(u*a.dz-v*a.dx)/Math.sqrt(a.length2)
        const end=(u*a.dx+v*a.dz-t*a.length2)**2/a.length2
        if(end+Math.max(0,side-a.w)**2<r*r)return true
        continue
      }
      if((u-t*a.dx)**2+(v-t*a.dz)**2<(r+a.w)**2)return true
    }
    return false
  }
}
const indexes=new WeakMap<Atlas,Barriers>()
export function barriers(atlas:Atlas){
  let m=indexes.get(atlas)
  if(!m){
    m=new Barriers(atlas.shore?.walkWalls?new SurveyWalls(atlas.shore.walkWalls):undefined)
    if(bay){
      podiumBarriers(m)
      laneBarriers(m)
      quaySoffits(atlas,m)
      pierSupportBarriers(m)
      culturePiers(m)
      westFootBarriers(atlas,m)
      thresholdBarriers(m)
      artBarriers(m)
    }
    subwayBarriers(m)
    wanChaiBarriers(m)
    bridgeBarriers(m)
    salisburyBarriers(atlas,m)
    towerBarriers(atlas,m)
    for(const {a,b} of deckRails)m.span(...a,upper,...b,upper,.091,-.06,1.12)
    for(const {a,b,y} of landingRails)m.span(...a,y,...b,y,.063,-.12,1.07)
    for(const [x,z] of deckLamps)m.span(x,z,upper,x,z,upper,.118,0,4)
    for(const [x,z] of quayPosts)m.span(x,z,0,x,z,0,quayRadius,1.7,8.24)
    for(const [x,z,angle] of cityBenches){
      const a=Math.cos(angle)*1.17,b=-Math.sin(angle)*1.17
      m.span(x-a,z-b,upper,x+a,z+b,upper,.48,-.05,1.05)
    }
    // Build once per atlas. Walks query only the 8 m cell underfoot.
    // Keep previously unmodelled subway and multi-route escalators separate.
    for(const e of atlas.paths.edges){
      if(bay&&e.kind===23)
        for(const [a,b] of podiumRampRails(e))m.span(a.x,a.z,a.y,b.x,b.z,b.y,.027,-.15,1.081)
      if(bay&&domeFlight(e)){
        for(const [x,z,y,u,v,h] of domeRails)m.span(x,z,y,u,v,h,.035,-.055,1)
        continue
      }
      const star=bay?alleyFlight(e):0
      if(star){
        if(star===1)alleyBarriers(atlas,m)
        continue
      }
      const west=westFlight(e)
      const garden=bay&&gardenFlight(e)
      const standalone=west==='turn'||west==='west'||apronRail(e)||garden
      const ramp=cultureSwitchback(e)
      if(bay&&artFlight(e))continue
      if(e.kind!==12&&!standalone&&!ramp)continue
      for(let i=1;i<e.line.length;i++){
        const turn=returnRun(e,e.line[i-1],e.line[i])
        const a=turn?.a??e.line[i-1],b=turn?.b??e.line[i],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
        if(l<.15||!turn&&Math.abs(a.y-b.y)<=.083)continue
        // The Cultural Centre switchback rises out of
        // open paving. Clip the body against the inclined soffit, leaving
        // the upper walking surface and tall underpasses independent.
        if(ramp){
          const scale=Math.hypot(1,(b.y-a.y)/l)
          const bottom=-.14-.13*scale
          m.span(a.x,a.z,a.y,b.x,b.z,b.y,typeWidth(e)*.5,bottom,-.18,true)
        }
        if(ramp&&i!==3)continue
        if(!ramp&&!standalone&&(a.x< -139||a.x>32||a.z>14||a.z< -72)&&e.name!=='中環碼頭海濱長廊樓梯')continue
        const w=(turn?.w??typeWidth(e))*.5
        // A stair box is 30 cm thick, centred 24 cm below the flight.
        // Reserve its actual underside, leaving the high approach open
        // below. Account for the body radius at the lowest riser.
        if(west){
          const dy=b.y-a.y,soffit=.24+.15*Math.hypot(1,dy/l)
          const lo=dy>0?.306/l:0,hi=dy>0?1:1-.306/l
          m.span(a.x+dx*lo,a.z+dz*lo,a.y+dy*lo,a.x+dx*hi,a.z+dz*hi,a.y+dy*hi,
            w,-soffit,turn?-.39:-.19,true)
        }
        const cheek=mainStair(e)||eastStair(e)
        for(const side of [-1,1]){
          if(turn&&i===2&&side<0)continue
          const u=side*(w-(cheek?.35:.05))/l,x=u*dz,z=-u*dx
          if(garden){
            const r=gardenRail.returnLength/l,half=gardenRail.footing/2
            m.span(a.x+x,a.z+z,a.y,b.x+x,b.z+z,b.y,half,-.38,1.07)
            for(const [p,t] of [[a,-r],[b,r]] as const)
              m.span(p.x+x,p.z+z,p.y,p.x+x+dx*t,p.z+z+dz*t,p.y,half,-.36,1.07)
            continue
          }
          const [lo,hi]=railSpan(e,a.y,l,side),dy=b.y-a.y
          m.span(a.x+x+dx*lo,a.z+z+dz*lo,a.y+dy*lo,a.x+x+dx*hi,a.z+z+dz*hi,a.y+dy*hi,turn?.09:.06,mainStair(e)?-.41:cheek?-1.84:-.115,1.057)
        }
      }
    }
    if(atlas.shore){streetBarriers(atlas,m);westGalleryBarriers(atlas,m)}
    indexes.set(atlas,m)
  }
  return m
}
