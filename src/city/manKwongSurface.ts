// Streetscape 360, 25 Sep 2023. The path between the stone beds (#9)
// meets the last covered walk at right angles. Retain the established
// axis through the two earlier shelter rows and turn just before the pier.
export const coveredEnd=[1166.93,-680.719,1190.12,-674.487] as const
export const manKwongRuns=[
  ['tactile',...coveredEnd,2.47],
  ['brick',1180.12,-678.146,1186.56,-697.985,1.98],
] as const

// E834616 N816356. At the south side of the fluted support (#1229)
// the running bond at the service wall meets a lighter herringbone
// apron and a narrow reddish cross-band. Keep the original paths.
export const bridgeApron=`
   if(id==19&&abs(p.x-907.4)<8.5&&abs(p.y+821.7)<5.2){
     vec2 deck=axisOn(p-vec2(907.392,-820.335),vec2(.98221,.18776));
     if(abs(deck.x)<6.42&&deck.y> -5.64&&deck.y<1.37){
       float strip=lineM(deck.x-2.29,.29,aa);
       color=mix(vec3(.632,.524,.399),vec3(.532,.372,.287),strip);
       variation=.145;
       uv=deck;
       if(deck.x<2.&&deck.y<.93){
         vec2 q=axisOn(deck,vec2(.70710678,.70710678))/.104;
         uv=.104*(mod(floor(q.x)+floor(q.y),4.)<2.?
           vec2(q.x+floor(q.y),q.y):vec2(q.y+floor(q.x),q.x));
         bond=0.;
       }
     }
   }
`

// E834341 N816502. A short seaward jog in the guide crosses the
// courses. Only the guide turns, leaving the bricks aligned.
export const guideTurn=19.28
export const guideShift=.60
export const westWalkDetail=`
 if(id==14&&p.x>1184.){
   vec2 turn=uv-vec2(${guideTurn},0.);
   if(turn.x>0.)uv.y-=${guideShift};
   if(abs(turn.x)<.149&&turn.y>0.&&turn.y<${guideShift}){
     uv=turn.yx;
   }
 }
 // Metal grating along the stone bed and the inset rectangular hatch
 // at the junction. The joints run with the path between the beds.
 if(id==1&&p.x>1178.&&p.y< -678.){
   if(abs(uv.y+1.745)<.115&&uv.x<2.94)
     color=vec3(.204,.198,.18)*(.83+.64*rhythm(uv.x,.034,.006,aa));
   vec2 lid=uv-vec2(2.22,0.);
   if(abs(lid.x)<.604&&abs(lid.y)<1.092){
     float joint=max(rhythm(lid.x,.158,.004,aa),rhythm(lid.y,.158,.004,aa));
     float rim=min(.491-abs(lid.x),.966-abs(lid.y));
     color=vec3(.558,.514,.458)*(1.-.52*lineM(rim,.014,aa));
     if(rim>0.)color*=1.-.46*max(joint,lineM(abs(lid.y)-.318,.009,aa));
   }
 }
`
