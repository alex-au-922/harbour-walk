// Scale the drawing buffer, never the DOM overlay. The viewport and
// material budgets remain independent, including on Retina displays.
type Display={ratio:number;pixels:number;rate:number}
export function liveRatio(w:number,h:number,dpr:number,screen:Display,scale:number,maxTexture:number){
  return Math.min(Math.max(1,dpr),screen.ratio,
    Math.sqrt(screen.pixels/Math.max(1,w*h)),maxTexture/Math.max(1,w,h))*scale
}

// Only run this at the end of a sustained full-rate sample. A dip while
// compiling a new material must not send the view straight to half size.
export function nextScale(current:number,fps:number,rate:number){
  if(fps<rate*.77)return Math.max(rate===30?.7:.62,current-(fps<rate*.56?.14:.085))
  if(fps>rate*.95)return Math.min(1,current+.065)
  return current
}
