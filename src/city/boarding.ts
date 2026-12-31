import { sailingTime,type BerthSide } from './ferryClock.ts'
import { Journey, project, distance, lerp, type P } from './atlas.ts'
import { boardingRow, rampDivider, rampInside, rampLevel, sideX, terminalAt, terminalFrame, terminalPath, terminalPoint, type TerminalSign } from './terminal.ts'
import { ferryGate, ferrySeat, ferryLengthUnit, ferryBeamUnit, type FerryDeck } from './ferryDeck.ts'
import { clamp, angular, type Person } from '../world.ts'
import { defaultHair, heightOf, stature, styleOf } from '../avatar.ts'
import { avatarOf } from './city.ts'

// F starts at the waiting-room gate unless we are already on the corresponding
// approach. E always uses the local landing. Project in 3D so the ramp above
// our head cannot take the place of the one underfoot.
export function walkToFerry(sign:TerminalSign,deck:FerryDeck,from:P,fromStreet=false,slot=0,
  side:BerthSide=(!fromStreet&&terminalAt(from.x,from.y,from.z)?.side)||'left'){
  // Resume down the same side of the yellow rail. A projection straight
  // onto the red lane would walk through the divider along its whole run.
  const local=terminalFrame(sign).local(from.x,from.z)
  local.x=sideX(sign,side,local.x)
  const narrow=!fromStreet&&local.x>=rampInside&&local.x<rampDivider&&local.z>=boardingRow-1.1&&local.z<=1.1&&
    Math.abs(from.y-rampLevel(sign,deck,local.z))<.82
  const points=terminalPath(sign,deck,narrow,side)
  let gap=Infinity,near=0,foot=points[0]
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],t=project(from.x,from.z,a.x,a.z,b.x,b.z)
    const p={x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)}
    if(Math.abs(from.y-p.y)>.82)continue
    const d=distance(p,from)
    if(d<gap){gap=d;near=i;foot=p}
  }
  const gate=terminalPoint(sign,deck,'gate',side)
  const first=fromStreet?0:points.findIndex(p=>distance(p,gate)<.01)
  const resume=gap<2.05&&!fromStreet
  const steps=resume?[from,foot,...points.slice(near)]:points.slice(Math.max(0,first))
  // Start a group in single file without skipping any part of the walk.
  // At the street, queue along the pavement rather than into the road.
  if(!resume&&slot>0){
    let remaining=slot*1.04
    if(fromStreet){
      const [a,b]=steps,scale=remaining/Math.hypot(b.x-a.x,b.z-a.z)
      steps.unshift({x:a.x+scale*(a.z-b.z),y:a.y,z:a.z+scale*(b.x-a.x)})
    }else for(let i=first;i>0&&remaining>0;i--){
      const a=points[i],b=points[i-1],length=distance(a,b)
      steps.unshift(lerp(a,b,Math.min(1,remaining/length)))
      remaining-=length
    }
  }
  return new Journey(steps.filter((p,i)=>i===0||distance(p,steps[i-1])>.005))
}

// A common clock and a fixed row per room colour let clients reconstruct
// the walk down the aisle without sending per-frame positions. Coordinates
// are in the boat's local frame. Walk in, round the corner, enter the row.
const entry=ferryGate(-1,1,'upper')
const doorway={x:entry.x*ferryLengthUnit,z:entry.z*ferryBeamUnit}
const pace=2.18
export function inCabin(id:number,deck:FerryDeck,elapsed:number){
  const seat=ferrySeat(id,deck)
  const floor=ferryGate(-1,1,deck).y
  // Plan the path in metres so the turns and foot speed remain isotropic.
  const side=Math.sign(seat.z),aisle=(seat.x+.214)*ferryLengthUnit
  const d=Math.max(0,elapsed)*.001*pace
  const turn=doorway.z, row=turn+aisle-doorway.x
  const end=row+Math.abs(seat.z)*ferryBeamUnit
  if(d>=end){
    // Feet stay in the gap until the whole turn is complete. Settle back
    // onto the bench as the seated pose takes over, without a position snap.
    const t=clamp((d-end)/(pace*.34),0,1),s=t*t*(3-2*t)
    return {...seat,x:seat.x+.214*(1-s),y:floor+(seat.y-floor)*s,walking:false,sit:s}
  }
  const along=(m:number)=>{
    const f=clamp(m,0,end)
    // Tangent circular fillets replace the two right-angle corners.
    const r=.565
    if(f<turn-r)return {x:doorway.x,z:turn-f}
    if(f<turn+r){
      const a=(f-turn+r)*Math.PI/(4*r)
      return {x:doorway.x+r*(1-Math.cos(a)),z:r*(1-Math.sin(a))}
    }
    if(f<row-r)return {x:doorway.x+f-turn,z:0}
    if(f<row+r){
      const a=(f-row+r)*Math.PI/(4*r)
      return {x:aisle-r+r*Math.sin(a),z:side*r*(1-Math.cos(a))}
    }
    return {x:aisle,z:side*(f-row)}
  }
  const p=along(d),a=along(d-.29),b=along(d+.29)
  const sit=clamp((d-end+.82)/.82,0,1)
  // Turn to face the bow before lowering onto the seat.
  const heading=Math.atan2(a.x-b.x,a.z-b.z)
  return {x:p.x/ferryLengthUnit,y:floor,z:p.z/ferryBeamUnit,
    a:heading+angular(seat.a-heading)*sit,walking:true,sit:0}
}

const ramps=[1,-1].flatMap(sign=>(['upper','lower'] as const).flatMap(deck=>
  (['left','right'] as const).map(side=>terminalPoint(sign,deck,'ramp',side))))
const ease=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t)}

// A common envelope for both head meshes, measured from the sole plane.
// Use the same clock as inCabin, so switching detail, turning the camera
// and watching a peer never restart a duck or feed gait bob into the lens.
export function boardingPosture(p:Person,now:number){
  if(p.seat>=0||p.avatar==='penguin')return
  let gate=0,arch=0,row=0,low=false,sit=0
  if(p.sail&&p.walkIn){
    const deck=p.deck??'upper'
    const foot=inCabin(p.id,deck,now-sailingTime(p.sail))
    if(foot.sit>=1)return
    sit=foot.sit
    low=deck==='lower'
    // Hold through the two lights behind the gate. The upper arch is
    // 1.93 m on centre. Low pipes cross the turn into the lower rows.
    gate=1-ease((doorway.z-foot.z*ferryBeamUnit-2.45)/1.44)
    if(foot.x>0){
      gate=0
      if(!low)arch=1-ease((Math.abs(foot.x-3.05)*ferryLengthUnit-.67)/1.46)
      row=ease((Math.abs(foot.z)*ferryBeamUnit-.05)/1.28)
    }
  }else{
    if(p.aboard||p.y===undefined)return
    // Start on the pontoon, before the route switches to the moving hull.
    const y=p.y
    const ramp=ramps.find(r=>Math.abs(r.x-p.x)<2&&Math.abs(r.z-p.z)<2&&Math.abs(r.y-y)<.5)
    if(!ramp)return
    gate=1-ease((Math.hypot(ramp.x-p.x,ramp.z-p.z)-.52)/1.42)
    if(!gate)return
  }
  const hair=p.hair??defaultHair(avatarOf(p)),festive=styleOf(p.style,p.avatar).festive
  const cap=hair==='beanie'
  const crown=festive===2?(cap?1.897:1.877):festive===3?(cap?1.870:1.850):
    festive===1?1.826:hair==='bun'?1.778:cap?1.766:1.763
  const top=crown*heightOf(p.style)/stature.base
  const need=(clearance:number)=>Math.max(0,top-clearance)
  const aisle=need(low?2.012:2.157)
  const duck=aisle*(1-gate-arch-row)+gate*need(1.928)+arch*need(1.887)+row*need(low?1.89:2.022)
  return {duck,sit}
}
