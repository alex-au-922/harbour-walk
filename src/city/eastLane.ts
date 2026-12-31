import type { Barriers } from './barriers.ts'

// Salisbury Road, outside East TST station. Origin is the street end of
// the 8.488 m cross path (#711). t points from the road towards the wall.
// LandsD Streetscape 360, 2023-02-27, E836166 N817447 and E836179 N817450.
// Both paths drop towards the subway. The two beds retain level coping.
const l=Math.hypot(7,4.8),u=7/l,v=-4.8/l
export const laneYaw=-Math.atan2(v,u)
export const lanePoint=(s:number,t:number):[number,number]=>[-649.4+u*s-v*t,264.3+v*s+u*t]
export const laneBeds=[
  [-9.54,-1.44,1.62,6.44],
  [1.9,11.37,2.13,6.24],
] as const
export const laneSoil=5.019
export const laneStem=lanePoint(-2.70,5.10)
export const laneTrees=[
  [...lanePoint(-7.30,3.68),7.85],[...lanePoint(4.18,4.22),8.75],[...lanePoint(9.04,4.21),9.12],
] as const
// Ray fits to B361601749602063A0, including the slight bend towards #627.
export const laneWall=(s:number)=>9.97-.0247*s-.009*Math.max(0,-s-8)
// Station on the wall, opening width, leaves (0 = ventilated panel).
export const lanePanels=[
  [-17.17,2.56,0],[-13.94,1.02,1],[-6.07,1.98,2],[.93,2.10,2],
  [7.32,1.07,1],[10.76,1.04,1],
] as const
export function laneBarriers(m:Barriers){
  for(const [a,b,c,d] of laneBeds){
    m.box(...lanePoint((a+b)/2,(c+d)/2),laneYaw,b-a,d-c,2.18,5.43)
    // The stainless handrail returns against the outer face of the coping.
    m.box(...lanePoint((a+b)/2,c-.056),laneYaw,b-a-.24,.116,5.03,5.2)
  }
  for(const [s,w,n] of lanePanels)
    m.box(...lanePoint(s,laneWall(s)-.058),laneYaw+.0247,w+(n?1.8:.14),.17,3.54,6.83)
}

export const laneCoords=`
vec2 laneST(vec2 p){
 vec2 r=p-vec2(-649.4,264.3);
 return vec2(dot(r,vec2(${u},${v})),dot(r,vec2(${-v},${u})));
}`
// Narrow slate warning band with a terminating row of grey bricks.
// The light, slotted channels alongside the beds are separate from it.
export const laneFloor=`
 if(id==22&&abs(p.y-266.)<21.&&abs(p.x+649.)<22.){
   vec2 st=laneST(p);
   float s=st.x,t=st.y;
   vec2 cut=vec2(s-.965,t-1.63);
   if(abs(cut.x)<.30&&cut.y<.0){
     vec2 cap=mod(cut,.06)-.03;
     float joints=max(rhythm(cut.x,.30,.003,aa),rhythm(cut.y,.30,.003,aa));
     float bump=lineM(length(cap),.013,aa);
     color=vec3(.39,.398,.38)*(1.-.29*joints+bump*(.066+cap.y*18.));
   }else if(abs(cut.x)<.60&&cut.y>=0.&&cut.y<.20){
     color=vec3(.516,.488,.433)*(1.-.31*rhythm(cut.x,.10,.003,aa));
   }
   float wall=9.97-.0247*s-.009*max(0.,-s-8.);
   float channel=abs(t-wall+.196);
   if(t<2.1)channel=min(channel,abs(s+1.675));
   if(t>6.1)channel=min(channel,abs(s-2.302));
   if(channel<.104){
     float pitch=abs(t-wall+.196)<.104?s:t;
     color=vec3(.638,.614,.552)*(1.-.24*rhythm(pitch,.414,.004,aa)
            -.78*lineM(channel,.051,aa)*rhythm(pitch,.104,.016,aa));
   }
 }`
export const laneWallStone=`
   vec2 lane=laneST(P.xz);
   if(mode==21.&&lane.x> -19.4&&lane.x<15.54&&abs(lane.y+.0247*lane.x-9.97)<.24&&P.y<12.){
     float a=lane.x+11.47,h=P.y-4.40;
     float plinth=mod(floor(a/4.),2.)>.5?.99:1.32;
     vec3 limestone=modules(vec2(a,h),vec2(1.,.33),vec3(.775,.735,.646),px,grain);
     vec3 slate=modules(vec2(a,h),vec2(1.,.33),vec3(.458,.46,.457),px,grain);
     color=mix(slate,limestone,smoothstep(plinth-px,plinth+px,h))*
           (1.-.53*seam(a,4.,.04,px)-.19*stoneJoin(h-plinth,.009,px));
     color*=.78+.22*smoothstep(.01,.39,h);
   }`
