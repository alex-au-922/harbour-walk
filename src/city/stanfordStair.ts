import {inland,station} from './salisbury.ts'

// FB2, LandsD 353084. Only the stairhead is in the bay. The survey
// centre line starts below the visible deck, so follow the fitted upper
// faces of I364481767703063A0, including the short landing at the turn.
export function stanfordStair(x:number,z:number,previous:number):number|null|undefined{
  if(previous<7.5||z<630||z>635||x< -944||x> -935)return
  const side=Math.abs(station(x,z)-360.41),v=inland(x,z)
  // The fitted deck ends at v=143.03 on its shorter edge. Overlap the
  // two support intervals on the flat landing, within the existing posts.
  if(v<143||v>147.45||side>2.05)return
  // A loose hit on the end cap of the upper walkway would otherwise
  // extend its flat level over the descending flight and past the posts.
  if(side>.96)return null
  const t=Math.min(1,Math.max(0,(v-143.24)/2.613))
  const y=9.7925-1.4185*t+.014
  return Math.abs(y-previous)<=.4?y:null
}
