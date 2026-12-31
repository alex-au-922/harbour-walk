import {seatAddress} from './ferryDeck.ts'

// Hong Kong's UTC offset is a whole number of twenty-minute cycles.
// Minute    :00       :05       :10       :15       :20
// Sailing   TST → C   C → TST   TST → C   C → TST   TST → C
// Berth     left      right     right     left      left
// A hull always comes back from the pier and the gate it sailed into.
export const departureInterval=300_000
export const crossingMs=85_000
export type BerthSide='left'|'right'
function berthFor(slot:number):BerthSide{
  const n=slot%4
  return n===1||n===2?'right':'left'
}

// Retain the existing wire IDs. The unused half-slot encodes the right
// hull, never a second clock. All timers use sailingTime, not abs(sail).
export const berthSide=(sail:number):BerthSide=>Math.abs(sail)%departureInterval===departureInterval/2?'right':'left'
export const sailingTime=(sail:number)=>Math.abs(sail)-(berthSide(sail)==='right'?departureInterval/2:0)
export const signedDeparture=(slot:number)=>(slot%2===0?1:-1)*
  (slot+(berthFor(slot)==='right'?.5:0))*departureInterval
export const arriveTime=(sail:number)=>sailingTime(sail)+crossingMs
// The previous trip by this hull left one slot before a TST departure
// or three before a Central departure. Boarding begins on its arrival.
export const dockTime=(sail:number)=>sailingTime(sail)-(sail>0?1:3)*departureInterval+crossingMs

export function nextDeparture(now:number,sign:number,side?:BerthSide){
  let slot=Math.floor(now/departureInterval)+1
  if((slot%2===0)!==(sign>0))slot++
  if(side&&berthFor(slot)!==side)slot+=2
  return signedDeparture(slot)
}

// With no side, return the ship in transit or the next departure. A
// particular hull stays at its own berth until its turn, even tab-hidden.
export function liveSailing(now:number,side?:BerthSide){
  let slot=Math.floor((now-crossingMs)/departureInterval)+1
  if(side&&berthFor(slot)!==side)slot+=berthFor(slot+1)===side?1:2
  return signedDeparture(slot)
}
export function boardingOpen(now:number,sign:number,side?:BerthSide){
  // The next ship at this pier may already be alongside while its twin
  // is crossing. An explicit side always means that physical doorway.
  return now>=dockTime(nextDeparture(now,sign,side))
}

export function validTicket(sail:number,now:number,aboard:boolean){
  if(!Number.isSafeInteger(sail)||!sail)return false
  const time=sailingTime(sail)
  if(!time||time%departureInterval!==0||signedDeparture(time/departureInterval)!==sail)return false
  // From one departure until the next at this gate a seat can be
  // reserved on shore, then occupied on the actual arrival. Allow one
  // delayed movement packet at either transition.
  return aboard?now>=dockTime(sail)-1200&&now<=arriveTime(sail)+2500:
    now>=time-4*departureInterval-1200&&now<=dockTime(sail)+2500
}

export function cabinLabel(id:number){
  const {end,row,lane}=seatAddress(id)
  return (end<0?'船尾 ':'')+String(row+1)+'ABEFDCHG'[lane]
}
export function ferryTime(sail:number){
  const minutes=Math.floor(sailingTime(sail)/60000)+480
  return String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
}
export function countdown(ms:number){
  const s=Math.max(0,Math.ceil(ms/1000))
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}

// Cross the cue once. A late join, tab resume or clock correction must not
// replay an old horn. Attenuation uses the departure pier, not the camera.
export function departureCue(){
  let previous:number|undefined,played=0
  return (now:number)=>{
    const slot=Math.floor(now/departureInterval),at=slot*departureInterval
    const fire=previous!==undefined&&previous<at&&now-at<1200&&at>played
    previous=now
    if(!fire)return 0
    played=at
    return signedDeparture(slot)
  }
}
