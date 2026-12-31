// The East TST Waterfront Podium Garden outline is a plan view. At its
// western edge, ground level actually passes under the garden. Follow the
// 9.372 m soffit of B361601749602063A0 to the P1 return. The treed bed
// above is on the continuous 15.313 m slab. Do not clear other polygons.
const inside=[-685.48,315.38,-646.01,350.98,-658.32,373.73]
export function stationBeds(g:number[]){
  // B361901759901063A0. The P2 retaining cheeks enclose a paved
  // recess. Clear the visible P2 side path to its back planter and
  // the grille. The wider garden beyond stays planted.
  if(g.length===100&&g[0]===-681.7&&g[1]===738.2&&g[20]===-686.4&&g[21]===413.8)
    return [...g.slice(0,16),-657.8,416.43,-659.17,426.54,-663.86,425.83,-662.28,415.70,
      ...g.slice(16,20),-675.85,415.03,-676.68,420.85,-680,420.36,
      -686.24,419.58,...g.slice(20)]
  if(g.length!==36||g[0]!==-617.8||g[1]!==355.1||g[18]!==-692||g[28]!==-663.3)return g
  // The opposite corner follows the curved Chatham Road South station
  // wall. Keep the exterior pavement clear, up to the planting at the bend.
  return [...g.slice(0,4),-615.54,293.82,-614.53,288.45,-612.77,285.45,
    -609.92,278.45,-607.1,272.94,-603.58,270.19,-602.08,267.41,
    // At the southern portal the outline crosses the forecourt of
    // the station. Return it to the two sides of the surveyed grille.
    ...g.slice(8,16),-617.50,262.46,-622.68,266.73,...g.slice(16,20),
    ...inside,...g.slice(28)]
}

// Only the two surveyed stems in the planted strip have both a level
// upper bed and a through passage below. Preserve their original top
// elevation. The adjacent garden and the pavement trees stay at grade.
export function stationTreeBase(x:number,z:number,ground:number){
  if(x===-671&&z===331||x===-661&&z===348)return 15.313
  return ground
}
