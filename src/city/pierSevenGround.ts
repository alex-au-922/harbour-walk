import {pierTowers} from './pierTowers.ts'
import {terminalFrame} from './terminal.ts'

// Lands Department Streetscape 360, 22 September 2023. The pale hall,
// red brick walk and grey approach meet between the two sets of posts.
// The two branches are staggered, with a drain across the street side.
// The surveyed opening has already been graded into the path. Re-use its
// local frame for the outdoor ground and for the sloping tile instances.
const frame=terminalFrame(-1),zero=frame.world(0,0,0)
const gl=(n:number)=>n.toFixed(9)
export const sevenBands={door:13.7,approach:15.36,cross:53.04,drain:54.68,threshold:51.32} as const
const {door,approach,cross,drain,threshold}=sevenBands

export const sevenGroundShader=`
float sevenLine(float d,float halfWidth,float aa){
  return (1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(d)))*min(1.,halfWidth/aa);
}
float sevenJoint(float x,float pitch,float w,float aa){
  return sevenLine(mod(x+pitch*.5,pitch)-pitch*.5,w,aa);
}
vec3 sevenTile(vec2 p,vec2 size,vec3 tint,float aa){
  vec2 cell=floor(p/size);
  float seam=max(sevenJoint(p.x,size.x,.0025,aa),sevenJoint(p.y,size.y,.0025,aa));
  float mottling=fract(dot(fract(cell*vec2(.1365,.9526)),vec2(43.17,71.91)))-.5;
  return tint*(1.+.104*mottling*(1.-smoothstep(.015,.095,aa))-.31*seam);
}
vec3 sevenEntry(vec2 f,float aa,vec3 under){
  float u=f.x,v=f.y;
  float door=u-${door},approach=u-${approach};
  float across=v-${cross},drain=v-${drain};
  if(v<${threshold}){
    if(v<45.||u<9.76||u>17.64)return under;
    vec3 stone=sevenTile(f,vec2(.12),vec3(.676,.643,.557),aa);
    bool dark=abs(door)<.176||v>50.88||(u<13.7&&abs(v-49.43)<.153);
    if(max(abs(door),abs(v-49.43))<.297)dark=true;
    return dark?stone*vec3(.46,.437,.418):stone;
  }
  vec3 paint=under;
  if(drain>0.){
    if(u<9.76||u>17.64||v>73.60)return under;
    paint=sevenTile(f,vec2(.538,.653),vec3(.409,.417,.407),aa);
  }else if(abs(door)<6.05){
    vec2 q=vec2(u+v,v-u)*6.73435;
    vec2 pair=mod(floor(q.x)+floor(q.y),4.)<2.?
      vec2(q.x+floor(q.y),q.y):vec2(q.y+floor(q.x),q.x);
    paint=sevenTile(pair*.105,vec2(.21,.105),vec3(.552,.345,.268),aa);
  }
  if(abs(drain)<.105){
    return vec3(.212,.221,.204)*(.71+.74*sevenJoint(u,.039,.008,aa)+.4*sevenJoint(u,.61,.012,aa));
  }
  if(v<51.48&&abs(door)<5.72)return vec3(.362,.359,.333);
  bool acrossWalk=u>10.92&&u<25.12&&abs(across)<.149;
  bool toSea=abs(door)<.149&&v<${cross};
  bool toStreet=abs(approach)<.149&&v>${cross};
  bool dots=(abs(door)<.91&&abs(v-51.793)<.30)||
    (abs(approach)<.91&&abs(abs(drain)-.44)<.30)||
    (abs(across)<.295&&min(abs(door),abs(approach))<.295);
  if(acrossWalk||toSea||toStreet||dots){
    vec2 tile=acrossWalk?vec2(u,across):vec2(v,toStreet?approach:door);
    float ridges=sevenJoint(tile.y+.0375,.075,.019,aa);
    vec2 nub=mod(tile+.03,.06)-.03;
    if(dots)ridges=sevenLine(length(nub),.015,aa)*(.89+12.*nub.y);
    float seam=max(sevenJoint(tile.x,.30,.0038,aa),sevenJoint(tile.y+.15,.30,.0038,aa));
    paint=vec3(.779,.619,.255)*(.849+.23*ridges-.24*seam);
  }else if(abs(v-52.493)<.072&&u>=9.76&&u<=24.98)paint=vec3(.398,.381,.329)*(1.-.31*sevenJoint(u,1.5,.007,aa));
  return paint;
}
`
// E834654 N816422 at the eastern stair, E834621 N816430 facing the
// western one. Stop the warning pad just before the existing first riser.
const feet=pierTowers.slice(0,2).map((t,i)=>`
   vec2 toe${i}=axisOn(p-vec2(${gl(t.ox)},${gl(t.oz)}),vec2(${gl(t.c)},${gl(t.s)}));
   if(toe${i}.x<.01&&toe${i}.x> -1.548&&abs(toe${i}.y)<1.084){
     vec2 q=toe${i};
     color=sevenTile(q,vec2(.108),vec3(.637,.616,.539),aa);
     if(q.x< -1.363)color=vec3(.365,.361,.321);
     if(q.x> -.773&&q.x< -.219&&abs(q.y)<.985){
       vec2 stud=mod(q+.03,.06)-.03;
       color=vec3(.331,.355,.327)*(.94+.35*sevenLine(length(stud),.013,aa)*(1.+15.*stud.y));
     }
   }`).join('')
// The tile instances use pier coordinates. Convert the street shader only.
export const sevenApproach=`
 if((id==0||id==11||id==13)&&abs(p.x-883.)<23.&&abs(p.y+755.)<13.){
   vec2 site=axisOn(p-vec2(${gl(zero.x)},${gl(zero.z)}),vec2(${gl(Math.cos(frame.yaw))},${gl(-Math.sin(frame.yaw))}));
   if(site.y>=51.32&&site.y<=54.78&&site.x> -2.33&&site.x<34.95)
     color=sevenEntry(site,aa,color);
${feet}
 }
`
