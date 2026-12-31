import { inland, station } from './salisbury.ts'

// FB1 crosses the Bay cut at z=452. Its LandsD centreline (353067)
// continues to a junction outside the map, so the clipped path pack
// omits the entire edge. I362621755103063A0 already carries its deck.
// Follow the surveyed panels, leaving room for posts and shoulders on
// both sides. stepTarget enforces the map boundary before this lookup.
export function modyBridgeFloor(x:number,z:number,previous:number){
  if(previous<9.55||previous>10.36||x< -821||x> -769||z<398||z>452)return
  const d=inland(x,z)-50.31
  if(d<0||Math.abs(station(x,z)-(114.334+.0032*d))>1.98)return
  // 1.4 cm of contact clearance, as on the adjoining #669/#884 slabs.
  const y=9.955+.0004*Math.min(25,Math.max(0,d-5))+
    .014*Math.max(0,Math.min(1,d-56))+.002*Math.max(0,d-57)
  if(Math.abs(previous-y)<.36)return y
}
