import {bridgePoint,bridgeYaw} from './pierBridge.ts'

// Map the ground in the surveyed bridge frame. This keeps the yellow
// approach on the clear side of the round post (−49.17, 8.95).
const zero=bridgePoint(0,0),gl=(n:number)=>n.toFixed(9)
export const eightBands={approach:-47.95,drain:20.82,door:-45.64,cross:24.81,threshold:25.56} as const
const {approach,drain,door,cross,threshold}=eightBands

// E834726 N816385 and E834717 N816389, 19 Dec 2023. There is a public
// walk across the lower landing, not a continuous field of grey slabs.
// All measurements inside the two existing door edges are estimates.
export const museumPaving=`
 if(abs(p.x-793.)<20.&&abs(p.y+795.)<25.){
   vec2 f=axisOn(p-vec2(${gl(zero.x)},${gl(zero.z)}),vec2(${gl(Math.cos(bridgeYaw))},${gl(-Math.sin(bridgeYaw))}));
   float u=f.x,v=f.y;
   if(u> -60.18&&u< -35.29&&v>8.12&&v<35.22){
     float lead=u+${-approach},drain=v-${drain},door=u+${-door},side=v-${cross};
     if(drain>0.&&v<${threshold}){
       // Keep the herringbone on the same phase across the two old
       // stone and apron materials, right up to the metal sill.
       vec2 q=vec2(u+v,v-u)*6.73435;
       vec2 pair=mod(floor(q.x)+floor(q.y),4.)<2.?
         vec2(q.x+floor(q.y),q.y):vec2(q.y+floor(q.x),q.x);
       color=sevenTile(pair*.105,vec2(.21,.105),vec3(.551,.341,.264),aa);
     }else if(v>=${threshold}){
       color=sevenTile(f,vec2(.105),vec3(.622,.611,.546),aa);
       if(abs(door)<.154||abs(u+38.77)<.154)color*=.53;
       if(v<${threshold}+.22)color=vec3(.393,.401,.392);
     }else if(u> -55.71&&u< -42.82){
       vec2 grid=axisOn(f,vec2(.70710678,.70710678));
       if(drain> -1.17||abs(u+49.18)<.65)
         color=sevenTile(f,vec2(.383,.416),vec3(.402,.405,.394),aa);
       else color=sevenTile(grid,vec2(.631),vec3(.501,.51,.512),aa);
     }
     bool along=abs(side)<.15&&u> -55.48&&u< -38.77;
     bool toRoad=abs(lead)<.15&&side<0.;
     bool entry=(abs(door)<.15||abs(u+38.77)<.15)&&side>0.&&v<${threshold};
     bool pad=(abs(lead)<.898&&abs(abs(drain)-.471)<.299)||
       (abs(side)<.30&&min(min(abs(lead),abs(door)),abs(u+38.77))<.301);
     if(drain<0.&&v<8.38)toRoad=false;
     if(along||toRoad||entry||pad){
       vec2 q=along?vec2(u,side):vec2(v,lead);
       float ridge=sevenJoint(q.y+.0375,.075,.019,aa);
       if(pad){
         vec2 d=mod(q+.03,.06)-.03;
         ridge=sevenLine(length(d),.015,aa)*(.9+d.y*13.);
       }
       float seam=max(sevenJoint(q.x,.30,.0038,aa),sevenJoint(q.y+.15,.30,.0038,aa));
       vec3 amber=drain<0.?vec3(.799,.654,.306):vec3(.748,.592,.267);
       color=amber*(.851+.226*ridge-.279*seam);
     }
     if(abs(drain)<.133)color=vec3(.227,.219,.208)*(.725+.84*sevenJoint(u,.034,.008,aa)
         +.52*sevenJoint(u,.948,.024,aa)+.73*sevenLine(abs(drain)-.113,.019,aa));
   }
 }
`

// E834731 N816382, museum direction and reverse. The paired thin bands
// cross the small square tiles between dark edge borders on the gallery.
// Keep every panel in the same local frame and leave the soffit alone.
export const museumGallery=`
        if(face>.5&&face<1.5){
          vec2 centre=abs(cell+.5)-.5;
          float x=centre.x,z=centre.y;
          bool border=x>=56.||abs(x-30.)<=1.;
          bool end=z>=56.&&z<59.;
          bool pair=z==21.||z==24.;
          bool bar=z==64.;
          if(border||end||pair||bar)colour*=vec3(.485,.467,.452);
        }
`
