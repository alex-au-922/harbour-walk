// All dimensions in world metres. A short sitter needs to slide towards
// the rounded lip of the bench so the calf can clear the front slat.
// The shore boards rise towards that lip. The plywood ferry seat is flat.
export function seatFit(size:number,aboard:boolean,rise=.442){
  const short=Math.max(0,1-size),tall=Math.max(0,size-1)
  const floor=aboard?.273:0
  const board=floor+(aboard?.454:rise+.13*short-.055*tall)
  const forward=aboard?.067+.63*short:.107+.68*short-.32*tall+.32*Math.max(0,.39-rise)
  const knee=.571-.31*short+.19*tall
  const hips=board+.108*size
  return {forward,hipY:hips/size,drop:(hips-floor-knee)/size,kneeY:knee/size,eyes:board+.809*size}
}
