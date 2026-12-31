// Shared by the scene, route and passenger cameras. All positions are in the
// unscaled hull frame. The ferry travels along +X and both sides can berth.
export type FerryDeck = 'upper' | 'lower'
// Northern Star's overall length and extreme breadth include the outer
// rubbing strake. Keep vertical clearances independent of the plan scale.
export const ferryLengthUnit = 35.63 / (2 * 6.23 * 1.006)
export const ferryBeamUnit = 8.57 / (2 * 1.24 * 1.027)
export const ferryHeightUnit = 2.61
export const deckFloor = {upper: 1.78, lower: .86} as const
// Still water is at world y=1.25 m. The landing thresholds are estimated
// from broadside views at 1.04 m and 3.44 m above the waterline.
export const ferryBaseY = 1.25 + 1.04 - deckFloor.lower * ferryHeightUnit
export const ferryRowPitch = .43
export const ferryFrontRow = 4.84
// The onboard rig has its seat contact .727 m above its origin. Lower
// that origin by .273 m to sit on a .454 m bench with shoes on the floor.
const sittingDrop = .273 / ferryHeightUnit
const seatZ = [-.966, -.728, .728, .966] as const

// Keep the original eight ticket numbers for the quick picker. Each of
// the eight physical rows also has four places nearer the centre aisle.
export const berthCount=64
export function seatAddress(id:number){
  const end=id<32?1:-1,slot=id%32,inner=slot>=16
  const row=Math.floor(slot%16/4),col=slot%4
  const lane=(inner?2:0)+(col<2?col:7-col)
  return {end,row,lane}
}
export function ferrySeat(id:number, deck:FerryDeck='upper') {
  const {end,row,lane}=seatAddress(id)
  const x = end*(ferryFrontRow-row*ferryRowPitch)
  const z = Math.sign(lane-3.5)*(-seatZ[0]-(lane%4)*(seatZ[1]-seatZ[0]))
  return {x,y:deckFloor[deck]-sittingDrop,z,a:-end*Math.PI/2}
}
// The last row in the forward saloon also has fixed local passengers.
export function assignedToVisitor(id:number,deck:FerryDeck){
  const {end,row,lane}=seatAddress(id)
  return end>0&&row===3&&(lane===3||lane===(deck==='upper'?4:7))
}
export function canSit(id:number,deck:FerryDeck){
  return Number.isInteger(id)&&id>=0&&id<berthCount&&!assignedToVisitor(id,deck)
}

export function ferryGate(end:number, side:number, deck:FerryDeck) {
  return {x:Math.sign(end)*2.35, y:deckFloor[deck], z:Math.sign(side)*1.24}
}
