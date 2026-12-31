import {eastSides} from './eastSides.ts'
import type {Barriers} from './barriers.ts'

// Ground-level sections of the fitted Salisbury bridge models. Coordinates
// along each flight are in metres from its head, then across the flight.
// Keep the four individual legs of each frame separate from the crosshead.
export function eastFootings(walls:Barriers){
  eastSides(walls)
  function frame(x:number,z:number,dx:number,dz:number){
    const a=Math.atan2(dz,dx),u=Math.cos(a),v=Math.sin(a)
    return (start:number,end:number,left:number,right:number,bottom:number,top:number)=>{
      const t=(start+end)/2,s=(left+right)/2
      walls.box(x+u*t-v*s,z+v*t+u*s,-a,end-start,right-left,bottom,top)
    }
  }
  // I361821741303063A0. The underside starts below both parallel
  // flights. Its inclined upper limit stays below the traversable treads.
  // Reserve .25 m for a tall walker and .15 m for the downhill edge.
  walls.span(-714.377,246.923,5.14,-712.18,248.739,6.55,2.18,-.4,.1,true)
  // The station's outer plinth is shared with B362421743601063A0.
  // Follow its tapered side and keep clear of the central return steps.
  const gate=frame(-721.6,254.6,3.5,-4.6)
  gate(-7.54,.08,-3.52,-1.63,4.08,4.57)
  gate(-7.22,-3.33,-1.63,2.02,4.08,4.57)
  gate(-9.52,-7.54,-3.49,-3.03,4.08,4.57)
  const side=frame(-729,258.5,4.01,-6.55)
  side(0,7.68,0,.8,4.08,4.57)

  // I362621755103063A0 and I364481767703063A0. The actual stair cheeks
  // extend beyond the stairs in crossings.ts. Their low portions and
  // short intermediate landings obstruct side entry at pavement height.
  const b1=frame(-841.5,378.5,-11.9,10.5)
  const b2=frame(-820.6,402,-11.8,11)
  const b3=frame(-997.5,503.2,-13.4,12)
  const b4=frame(-965.2,540,-13.6,12.3)
  function cheeks(box:ReturnType<typeof frame>,start:number,end:number,left:number,right:number,base:number){
    box(start,end,left,-1.2,base,base+2.35)
    box(start,end,1.2,right,base,base+2.35)
  }
  cheeks(b1,9.3,15.76,-2.08,2.53,3.83)
  cheeks(b2,9.38,16.03,-2.22,2.42,4.3)
  cheeks(b3,11.32,18.2,-2.16,2.47,3.96)
  cheeks(b4,11.85,19.45,-2.12,2.53,3.96)

  // Envelopes of the raking piers up to their first crossheads.
  b1(-5.04,-4.2,1.88,2.78,4.78,6.09)
  b2(-5.07,-4.23,1.26,2.16,4.66,6.43)
  b2(-4.99,-4.15,-2.72,-1.78,4.66,6.43)
  const bearing=Math.atan2(.66644,.74556)
  walls.box(-800.55,417.64,bearing,.96,.96,4.69,6.46)
  walls.box(-782.59,437.59,bearing,.96,.96,4.72,6.49)
  b3(-5.53,-4.49,1.76,2.45,5.07,6.33)
  b3(-5.4,-4.47,-2.36,-1.46,5.07,6.33)
  b4(-5.78,-4.72,6.38,7.32,4.62,6.33)
  b4(-.88,.02,6.51,7.41,4.61,6.33)
  b4(-5.7,-4.69,2.16,3.21,4.62,6.33)
  b4(-.81,.12,2.24,3.19,4.62,6.33)

  const garden=frame(-1000,566,-10,9)
  for(const [a,b] of [[-2.54,-1.64],[1.72,2.62]]){
    garden(a,b,-1.61,-.69,5.04,6.33)
    garden(a,b,2.84,3.72,5.04,6.33)
  }
  const mody=frame(-982,586,-10,9)
  for(const [a,b] of [[-2.26,-1.09],[1.27,2.32]]){
    mody(a,b,-1.96,-.6,4.5,6.38)
    mody(a,b,1.63,3.03,4.5,6.38)
  }
  const east=frame(-964,606,-10,9)
  east(-2.13,-.99,1.02,2.34,4.43,6.31)
  east(1.4,2.39,1.05,2.41,4.43,6.31)
  east(1.37,2.42,-2.58,-1.31,4.43,6.31)
  const head=frame(-941,631,-10,9)
  // Low 6.21 m lintels around the perimeter of the end frame.
  head(-1.03,2.23,2.42,3.35,6.20,6.4)
  head(-1.03,2.19,-1.64,-.74,6.21,6.4)
  for(const [a,b] of [[-1.68,-.94],[2.18,2.87]]){
    head(a,b,-.77,2.47,6.21,6.4)
    head(a,b,-1.64,-.28,4.43,6.21)
    head(a,b,1.95,3.35,4.43,6.21)
  }
}
