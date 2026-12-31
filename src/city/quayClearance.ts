import type { Atlas, P } from './atlas.ts'
import type { Barriers } from './barriers.ts'
import { junctionStair, mainStair, splitStair, typeWidth, raisedPath, raisedSlab } from './spans.ts'
import { quayStreet } from './quayTerrain.ts'
import { pierLanding } from './pierPassage.ts'
import { pierTowerEdge } from './pierTowers.ts'
import { bridgeMouth } from './bridgeStairs.ts'
import { domeFlight } from './domeWalk.ts'
import { artFlight, artTurn } from './artSite.ts'
import { alleyFlight } from './starAlley.ts'

// A terrain triangle survives beneath a low flight or landing. Intersect
// the standing body with the sloping slab before allowing a lower start.
// A walker on the treads is already above this band. Retain high underpasses.
function lowSlabs(atlas:Atlas,m:Barriers){
  for(const e of atlas.paths.edges){
    if(e.closed||pierTowerEdge(e))continue
    const flight=e.kind===12||e.kind===8||e.kind===9
    if(flight?(mainStair(e)||splitStair(e)||junctionStair(e)||bridgeMouth(e)||
      domeFlight(e)||artFlight(e)||alleyFlight(e)):!raisedPath(e)||quayStreet(e)||artTurn(e))continue
    for(let i=1;i<e.line.length;i++){
      const a=e.line[i-1],b=e.line[i],dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y
      const run=Math.hypot(dx,dz)
      if(run<=.62)continue
      const mid=(a.y+b.y)/2-atlas.ground((a.x+b.x)/2,(a.z+b.z)/2)
      const ga=a.y-atlas.ground(a.x,a.z),gb=b.y-atlas.ground(b.x,b.z)
      // A shallow approach can share its ground contact. Only add a
      // second layer above the ordinary 69 cm non-stair contact range.
      if(flight?Math.abs(dy)<.35:Math.max(ga,gb,mid)<=.69||pierLanding(a,b)||!raisedSlab(atlas,a,b,mid))continue
      const scale=Math.hypot(1,dy/run)
      const underside=flight?-.24-.15*scale:-.111-.10*scale
      if(Math.min(mid,ga,gb)>1.7-underside)continue
      // Barriers.hit expands by the body radius. Keep this additional
      // check inside the footprint, including the 16 cm landing overlap.
      const inset=(flight?.31:.15)/run,w=(flight?typeWidth(e)/2:1.375)-.31
      m.span(a.x+dx*inset,a.z+dz*inset,a.y+dy*inset,
        b.x-dx*inset,b.z-dz*inset,b.y-dy*inset,w,underside,-.20,true)
    }
  }
}

// The three lower flights off the observation deck have enough room to
// walk under their high ends. The side rails alone cannot stop a visitor
// walking down the underside of the slab, then snapping onto a low tread.
export function quaySoffits(atlas:Atlas,m:Barriers){
  lowSlabs(atlas,m)
  for(const e of atlas.paths.edges){
    if(!(mainStair(e)||splitStair(e)||junctionStair(e)))continue
    for(let i=1;i<e.line.length;i++){
      const a=e.line[i-1],b=e.line[i]
      if(Math.min(a.y,b.y)>4.2)continue
      const run=Math.hypot(b.x-a.x,b.z-a.z),slope=(b.y-a.y)/run
      // crossings.construct tilts a 30 cm slab centred 24 cm below the
      // stair line. Project its normal thickness onto the vertical ray.
      const underside=-.24-.15*Math.hypot(1,slope)
      // Start just past the toe. The barrier expands by the body radius,
      // otherwise a visitor would stop on the pavement before reaching it.
      const [foot,head]=a.y<b.y?[a,b]:[b,a],r=.31/run
      m.span(foot.x+(head.x-foot.x)*r,foot.z+(head.z-foot.z)*r,foot.y+(head.y-foot.y)*r,
        head.x,head.z,head.y,typeWidth(e)/2,underside-.02,-.19,true)
    }
  }
}

// The gallery crossing both 1881 stair heads is made of overlapping strips.
// Stop their down-flight edges at the top tread, retaining the opposite
// edge and the entire turn behind the two entrances. Values are metres in
// the strip's own frame, positive side towards (dz, -dx).
export function heritageStrip(a:P,b:P){
  // End the upper stair landing inside the diagonal court wall while
  // retaining its full width on the open side.
  if(a.y===10.8&&b.y===10.8&&Math.abs(a.x+26.7)<.01&&Math.abs(a.z-144.9)<.01&&
    Math.abs(b.x+25.9)<.01&&Math.abs(b.z-145.7)<.01)
    return {start:.16,end:.16,width:2.475,offset:.1375}
  // Both short turns off the lower lift have a gap at their outside
  // corner. Carry the incoming strip to the mitre (half width times
  // tan of half the change of bearing) plus one centimetre of lap.
  if(a.y===8.3&&b.y===8.3&&a.x>=-33.01&&a.x< -30&&a.z>147&&a.z<150){
    if(Math.abs(a.x+33)<.01&&Math.abs(a.z-147.2)<.01&&Math.abs(b.x+32.2)<.01&&Math.abs(b.z-147.2)<.01)
      return {start:.16,end:.606,width:2.75,offset:0}
    if(Math.abs(a.x+30.3)<.01&&Math.abs(a.z-149.2)<.01&&Math.abs(b.x+30)<.01&&Math.abs(b.z-149.6)<.01)
      return {start:.16,end:.335,width:2.75,offset:0}
  }
  // Match both physical and walkable ends of the tower landings to
  // the first nosing. A full 16 cm overhang swallows the first step.
  if(a.y===b.y&&(b.y===14.9&&Math.hypot(b.x+11.8,b.z-129.2)<.01||
    a.y===12.85&&Math.hypot(a.x+7.3,a.z-127)<.01))
    return {start:a.y===12.85?.025:.16,end:b.y===14.9?.025:.16,width:2.75,offset:0}
  if(a.y!==8.3||b.y!==8.3||a.x< -31||a.x> -28||a.z<129||a.z>135)return
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  if(len<.09)return
  // Use the surveyed top and descent direction of the fixed stair. The
  // neighbouring escalator crest is within three centimetres of this line.
  const h=Math.hypot(6.6,4.5),ux=-6.6/h,uz=-4.5/h
  const along=(ux*dx+uz*dz)/len,side=(ux*dz-uz*dx)/len
  const projection=ux*(a.x+29)+uz*(a.z-129.6)
  // 20 cm of overlap is less than one tread and avoids an open seam.
  const excess=projection+Math.max(0,len*along)+.16*Math.abs(along)+1.375*Math.abs(side)-.2
  if(excess<=0)return
  const endwise=Math.abs(along)>Math.abs(side)
  const trim=endwise?excess/Math.abs(along):excess/Math.abs(side)
  return {
    start:.16-(endwise&&along<0?trim:0),end:.16-(endwise&&along>0?trim:0),
    width:2.75-(endwise?0:trim),offset:endwise?0:-Math.sign(side)*trim/2
  }
}
