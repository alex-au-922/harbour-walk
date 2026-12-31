// All waterfront buildings are already decoded on entry. These limits control
// the geometry assembled around the camera and the distance of fine finishes.
// Keep phone draw buffers bounded even on a high-DPI display.
export function viewRange(phone:boolean){
  const shops=phone?164:208
  return {
    phone,shops,shopCells:Math.ceil(shops/54),shopLimit:phone?108:252,
    counters:phone?66:82,goods:phone?45:56,
    furniture:phone?1.16:1.42,facades:phone?1.18:1.52,
    terrain:phone?720:900,trees:phone?445:545,crowns:phone?39:64,
    closeTrees:phone?9:19,farTrees:phone?63:136,
    stoneStart:phone?298:380,stoneEnd:phone?570:720,
    windowStart:phone?250:305,windowEnd:phone?680:820,
    bridgeRadius:3,prebuildRadius:phone?3:4
  }
}
export const drawRange=viewRange(
  typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches||
  typeof innerWidth==='number'&&innerWidth<760)

// The grid key is shared with the offline clearance audit. Build the centre
// first. A buffered ring can be shown immediately across a sector boundary.
export function bridgeWindow(range:ReturnType<typeof viewRange>){
  const parts:{key:number,visible:boolean}[]=[]
  for(let r=0;r<=range.prebuildRadius;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
    if(Math.max(Math.abs(i),Math.abs(j))===r)parts.push({key:10000*i+j,visible:r<=range.bridgeRadius})
  }
  return parts
}
