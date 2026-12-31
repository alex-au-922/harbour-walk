import { wanChaiFloor } from './wanChai.ts'
import { galleryNear, galleryFar, sevenGallery, sevenGalleryLevel, sevenTip } from './pierBridge.ts'
import type {Atlas} from './atlas.ts'
import {gangway,pierEnd,pierLevel,pierLocal,pierUpper,pierWidth} from './pierPassage.ts'
import {centralStreet, streetKerb, streetEdge, kerbLevel, centralLobby, centralLink, centralFlightTop, centralFlightFoot, centralRampFoot,
  promenadeStart,promenadeEnd,promenadeDrop,galleryStart,galleryEnd,boardingGate, boardingRow, rightDoor, rightGate, bridgeLevel, foldedGate, hallLevel, rampStart, rampEnd, rampDivider, rampInside, rampOutside, rampLevel,
  terminalFrame, type TerminalDeck, type TerminalSign} from './terminal.ts'

// The concourse is at street level. Both floors change height only along
// their own walkway, so the ferry entrance below the bridge stays open.
const slope=(a:number,b:number,t:number)=>a+(b-a)*Math.max(0,Math.min(1,t))
export const centralStair=(z:number)=>slope(centralLobby,centralLink,(85.6-z)/12)
export function centralFloor(deck:TerminalDeck,z:number){
  if(z>streetEdge)return slope(centralStreet,kerbLevel,(z-streetEdge)/(streetKerb-streetEdge))
  if(z>87.1)return slope(centralLobby,centralStreet,(z-87.1)/4.728)
  const y=hallLevel(-1,deck)
  return deck==='upper'?
    slope(y,centralLink,(z-centralFlightFoot)/(centralFlightTop-centralFlightFoot)):
    slope(y,centralLobby,(z-centralRampFoot)/(73.6-centralRampFoot))
}
// The existing central tiles end at the sides of the 9.387 m entrance.
// Grade each shoulder into the terrain without changing the road beneath it.
export const apronLeft=8.5375,apronRight=17.9245,apronSide=3,apronBack=85.1
export function centralApronFloor(atlas:Atlas,X:number,Z:number){
  if(X<889||X>911||Z< -799||Z> -780)return
  const {x,z}=terminalFrame(-1).local(X,Z)
  const out=Math.max(apronLeft-x,x-apronRight)
  if(z<apronBack||z>streetKerb||out>apronSide)return
  if(out<=0)return z>=87.1?centralFloor('lower',z):undefined
  const ground=atlas.ground(X,Z)
  const weight=(1-out/apronSide)*Math.min(1,(z-apronBack)/(87.1-apronBack))
  return ground+Math.max(0,centralFloor('lower',z)-ground)*weight
}

export const centralAxis=(z:number)=>slope(9.6,13.7,(z-19.38)/8.62)
const centralTickets={x:13.7,z:40.55,side:3.08}
const tstTickets={upper:{x:9.46,z:41.58,side:2.3},lower:{x:9.62,z:47.46,side:2.3}}
export function ticketLine(sign:TerminalSign,deck:TerminalDeck){
  return sign<0?centralTickets:tstTickets[deck]
}

// The middle turnstiles are one metre off axis, with a .357 m plinth.
// Include the projecting collection tray on the token machine.
function ticketBlocked(sign:TerminalSign,deck:TerminalDeck,x:number,z:number,gap:number){
  const t=ticketLine(sign,deck),dx=x-t.x,dz=z-t.z
  return Math.abs(dz)<.66+gap&&Math.abs(dx)>.82-gap||
    Math.abs(dx-(t.side-.51))<.4+gap&&dz>1.77-gap&&dz<2.43+gap
}

function ferryHall(sign:TerminalSign,x:number,z:number,previous:number,lens:boolean){
  const gap=lens?.1:.32
  const landing=bridgeLevel('lower'),level=hallLevel(sign,'lower')
  const deck:TerminalDeck=previous>(level+hallLevel(sign,'upper'))/2?'upper':'lower'
  const row=Math.abs(z-boardingRow)
  // Keep the central seats, gallery and notice board in the surveyed
  // frame. Reflect just the gate, hinged ramps and outer planks. Pier 7
  // has a further 9.1 m of guarded transverse deck on the right.
  if(x>=rightGate-1.15-gap){
    if(x<=rightGate+.07+gap&&Math.abs(row-foldedGate)<.068+gap)return null
    if(x>=rightGate-.48&&x<=rightDoor(sign)-boardingGate+.48&&row<=1.34-gap)return hallLevel(sign,deck)
    if(x>=rightGate-.02-gap){
      x=rightDoor(sign)-x
      if(x>boardingGate+.02+gap)return null
    }
  }
  // The two mesh leaves stand folded against the sides of the open gate.
  if(x>=boardingGate-.07-gap&&x<=boardingGate+1.15+gap&&Math.abs(row-foldedGate)<.068+gap)return null
  if(row<=1.34-gap&&x>=rampInside+.05+gap&&x<=boardingGate+.48)return hallLevel(sign,deck)
  if(x<boardingGate+.02+gap){
    // The gate opens into the ramp only at its head. The steel centre
    // handrail separates the broad departure lane from the narrower return.
    if(z<boardingRow-1.34+gap||z>1.42-gap||x<-.01)return null
    if(x<=rampInside+.05+gap&&Math.abs(z)>.868-gap)return null
    if(x>rampOutside-.05-gap)return null
    if(z<rampEnd+gap&&z>rampStart-gap&&Math.abs(x-rampDivider)<gap+.037)return null
    const upper=rampLevel(sign,'upper',z),lower=z>=rampEnd?landing:rampLevel(sign,'lower',z)
    return previous>(upper+lower)/2?upper:lower
  }
  if(x>14.14-gap||z<boardingRow-4.14+gap)return null
  if(sign>0&&z<boardingRow-1.88&&Math.abs(x-10.35)>3.5-(boardingRow-1.88-z)*.91)return null
  if(sign>0&&z<boardingRow-1.35&&Math.abs(x-10.35)<.86+gap)return null
  // A seated camera starts above a slat, between the aisle and the
  // backrest. Keep walkers out of the whole chair. Stop the lens short
  // of the backs, posts and glazing on either side of the gallery.
  if(z>boardingRow+3.2&&z<16.6&&(x<(lens?7.00:7.52)+gap||x>(lens?13.70:13.2)-gap))return null
  if(sign>0&&deck==='lower')return slope(level,pierLevel,(z-galleryEnd)/(galleryStart-galleryEnd))
  return hallLevel(sign,deck)
}

// undefined hands control back to the survey. null is a real barrier on a
// modelled floor, independent of the underlying 2D building footprint.
export function terminalFloor(X:number,Z:number,previous:number,lens=false,atlas?:Atlas):number|null|undefined{
  if(previous<2||previous>12.24)return
  if(X>69&&X<105&&Z> -35&&Z<6)return wanChaiFloor(X,Z,previous,lens)
  const north=X>115&&X<184&&Z> -22&&Z<57
  if(!north&&!(X>838&&X<911&&Z> -799&&Z< -671))return
  const frame=terminalFrame(north?1:-1),{x,z}=frame.local(X,Z)
  const gap=lens?.08:.31
  if(!north&&previous>10.36&&previous<=11.54){
    const g=sevenGallery,margin=gap+.048,across=Math.abs(z-g.entry)
    if(x>=g.left+margin&&x<=g.finish&&across<=g.half-margin)return sevenGalleryLevel(x)
    if(x>=g.left+margin&&x<=g.right-margin&&z>=g.stop+margin&&z<=g.entry+g.half-margin)return g.level
    // Keep both rails solid up to the ends of the returns. Do not let
    // the wall of the parallel flight snap the walker off the side ramp.
    if(x>=g.left-gap&&x<g.right+gap&&z>=g.stop-gap&&z<=g.entry+g.half+gap||
      x>=g.right&&x<sevenTip+margin&&Math.abs(across-(g.half+.053))<margin)return null
  }
  // The public bridge crosses above the low end of the stair. Preserve
  // the lower flight and the lobby underneath the new side openings.
  if(!north&&previous>10.36&&x>8.3&&x<18.2&&z>galleryNear+gap&&z<galleryFar-gap)return centralLink
  if(!north&&z>69.72-gap&&z<87.14+gap){
    // The lobby walls project past the first outdoor tile. Keep the
    // exterior open beside the stair, including its upper landing.
    if(x>=8.8-gap&&x<=17.81+gap&&(x<9.01+gap||x>17.60-gap))return null
    if(x>17.38-gap&&x<=17.81+gap&&z>74.23-gap&&z<85.84+gap)return null
    for(const post of [70.25,75.675,81.1,86.525]){
      if((z-post)**2+Math.min((x-8.912)**2,(x-17.705)**2)<(.29+gap)**2)return null
    }
  }
  if(!north&&previous<6.9&&z>=apronBack){
    if((x-8.012)**2+(z-91.32)**2<(.554+gap)**2)return null
    if(!lens&&atlas){
      const floor=centralApronFloor(atlas,X,Z)
      if(floor!==undefined)return floor
    }
  }
  // Only the street-level opening is continuous with the promenade.
  // Keep the bridge above it enclosed and follow the short side slopes.
  if(!north&&previous<6.2&&z>promenadeStart+gap&&z<promenadeEnd-gap&&Math.abs(x-13.7)<5.9)
    return centralFloor('lower',z)-promenadeDrop*Math.max(0,Math.abs(x-13.7)-3.9)/2
  if(z>=boardingRow-2&&z<=1.99&&x>=rightGate-1.75&&x<=rightDoor(frame.sign)+.46)
    return ferryHall(frame.sign,x,z,previous,lens)
  if(z<boardingRow-4.7||z>streetKerb||x<-.46||x>18.34)return
  // The front of each TST gallery overlaps the wider waiting room.
  // Its upper wall is straight, while the lower balustrade follows the
  // older skewed pier and its last post stands inside the threshold.
  if(north&&z>15&&z<52.5&&x>5.9&&x<13.7){
    if(previous<6.85){
      const {u,v}=pierLocal(X,Z)
      if(v>=pierEnd-.13-gap&&v<=-8.8&&Math.abs(u-gangway(v))>pierWidth-(.12+gap)*1.036)return null
    }else if(z>16.49-gap&&z<51.25&&(x<6.63+gap||x>12.36-gap))return null
  }
  if(!north&&z>16.4-gap&&z<=28.04+gap){
    // Project shoulder clearance onto the angled wall and keep the end
    // of the last panel solid into the wider straight corridor.
    if(Math.abs(x-centralAxis(z))>3.15-(.102+gap)*Math.hypot(1,4.1/8.62))return null
  }
  if(z<=16.6&&x<14.7)return ferryHall(frame.sign,x,z,previous,lens)
  if(north){
    if(z<16.6||z>54.09||x<2.95||x>13.15)return
    if(previous<6.85){
      if(z<17.18&&(x<6.89||x>11.13))return null
      // The original ground-level corridor follows the skewed survey.
      if(x>7.2&&x<12.32&&ticketBlocked(1,'lower',x,z,gap))return null
      return
    }
    if(z>51.22+gap&&z<53.76-gap&&x<12.5-gap)return pierUpper
    if(x<6.51+gap||x>12.5-gap||z>=53.76-gap)return null
    if(ticketBlocked(1,'upper',x,z,gap))return null
    return pierUpper
  }
  if(z<16.6)return
  if(z<=28){
    if(Math.abs(x-centralAxis(z))>3.18-gap)return null
    return hallLevel(-1,previous>6.6?'upper':'lower')
  }
  if(z<69.5||z<73.6&&previous<6.2){
    if(Math.abs(x-13.7)>3.58-gap){
      if(x<9.72||x>17.88)return
      return null
    }
    const deck=previous>7.15?'upper':'lower'
    if(ticketBlocked(-1,deck,x,z,gap))return null
    return centralFloor(deck,z)
  }
  if(z>=87.1){
    // The descending pavement is outdoors. A camera looking back at the
    // street can clear the kerb without inheriting the lobby ceiling.
    if(x<8.6||x>17.87||lens&&z>streetEdge)return
    return centralFloor('lower',z)
  }
  if(x<8.9||x>17.75)return
  if(x<8.95+gap||x>17.65-gap)return null
  // The elevated floor stops at the green stairwell guard, even beyond
  // the foot of the flight where the lower entrance remains full width.
  if(previous>8&&z>85.6&&x<11.84+gap)return null
  if(z<=85.6&&z>=73.6&&x<11.84+gap){
    if(Math.abs(x-10.35)>1.36-gap)return null
    return centralStair(z)
  }
  return centralFloor(previous>8?'upper':'lower',z)
}
