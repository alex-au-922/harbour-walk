// A head is roughly 24 cm tall. Pyy is the focal length in half-frame
// units, so walking closer, zooming and changing render resolution all
// yield the same decision for a given projected height. Only change rigs
// in the tiny, sub-iris range. Hysteresis avoids churn at the boundary.
export function detailedPlayer(depth:number,frameHeight:number,pyy:number,alreadyDetailed:boolean){
  return depth<=0 || .12*frameHeight*pyy >= (alreadyDetailed?10:16)*depth
}
