// Local metres. Keep this JSON array as the single input to tools/city/waterside.py.
// The eastern promenade turns north, and the Central piers step out into the bay.
export const waterfront = [
  [-690,-155,205,158],
  [-814,2,-565,305],
  [-566,156,-547,166],
  [-937,140,-656,452],
  [-1086,291,-802,635],
  [515,-1100,842,-655],
  [768,-994,967,-598],
  [907,-813,1190,-574],
  [118,158,127,164]
] as const

export function coastArea(x:number,z:number){
  for(const b of waterfront)if(x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3])return true
  return false
}


export const aerialArea = {
  minX:Math.min(...waterfront.map(b=>b[0])), maxX:Math.max(...waterfront.map(b=>b[2])),
  minZ:Math.min(...waterfront.map(b=>b[1])), maxZ:Math.max(...waterfront.map(b=>b[3]))
}
