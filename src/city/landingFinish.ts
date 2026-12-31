import {museaPaving} from './museaPaving.ts'
import {kf124Finish} from './kf124Finish.ts'
import * as T from 'three'
import { shadeShader } from './shade.ts'
import { eastDeckFinish } from './eastDeckFinish.ts'
import type { Light } from './weather.ts'

// Structural landings and imported horizontal faces overlap at the ends of
// bridges. Project both from a common survey origin. A joint must continue
// even where the next triangle belongs to a different instanced box.
// FPF KF124 frames a/d, the East Waterfront Podium Garden and the Stair at
// HKMoA guide pattern and colour. The joints and tile dimensions are estimates.
export const landingFinish=`
float landingZone(vec3 p){
  if(p.x> -725.&&p.x< -659.&&p.z>245.&&p.z<305.&&p.y>11.69&&p.y<15.05){
    vec2 k=p.xz-vec2(-703.,256.7);
    float s=dot(k,vec2(.7656,.6434)),t=dot(k,vec2(-.6434,.7656));
    if((s>=-2.4&&s<=49.82&&abs(t)<6.1&&abs(p.y-12.38)<.45)||
       (s< -2.4&&s> -18.8&&p.y<12.27&&t>2.1&&t<11.)||
       (s>47.5&&p.z>=287.&&p.x< -660.&&p.y>12.54))return 11.;
  }
  if(p.x< -565.&&p.x> -700.&&p.z>232.&&p.z<366.&&abs(p.y-15.1)<.67)return 1.;
  if(p.x< -620.&&p.x> -1045.&&p.z>219.&&p.z<660.&&abs(p.y-10.1)<1.24)return 2.;
  if(p.x< -600.&&p.x> -622.&&p.z>240.&&p.z<255.&&abs(p.y-6.36)<.24)return 3.;
  if(p.x< -248.&&p.x> -283.&&p.z< -18.&&p.z> -35.&&p.y>3.95&&p.y<9.45)return 4.;
  if(p.x< -330.&&p.x> -351.&&p.z> -1.&&p.z<18.&&p.y>5.4&&p.y<6.3)return 5.;
  if(p.x> -451.&&p.x< -434.&&p.z>120.&&p.z<128.&&abs(p.y-4.7)<.38)return 6.;
  if(p.x> -36.5&&p.x< -1.5&&p.z>123.&&p.z<158.&&p.y>8.1&&p.y<15.1)return 7.;
  if(p.x> -225.&&p.x< -115.&&p.z> -6.&&p.z<62.&&abs(p.y-7.3)<.1)return 8.;
  if(p.x>41.&&p.x<54.&&p.z>151.&&p.z<158.&&abs(p.y-6.7)<.1)return 9.;
  if(p.x>99.7&&p.x<107.1&&p.z>139.3&&p.z<145.1&&p.y>4.4&&p.y<5.5)return 10.;
  return 0.;
}
float stoneJoin(float d,float size,float aa){
  float w=max(.00065,aa*.62);
  return (1.-smoothstep(max(0.,size-w),size+w,abs(d)))*min(1.,size/w);
}
float slabTone(vec2 tile){
  vec3 h=fract(tile.xyx*vec3(.1181,.11369,.13787));
  h+=dot(h,h.zxy+19.37);
  return fract((h.x+h.z)*h.y);
}
${eastDeckFinish}
${kf124Finish}
vec3 laidStone(vec3 p,float zone,float aa,float noise){
  if(zone==11.)return stationPaving(p,aa,noise);
  vec2 q=p.xz;
  vec2 pitch=vec2(.46,.46);
  vec3 stone=vec3(.618,.629,.618);
  float band=0.,drain=0.,stud=0.;
  if(zone==1.){
    vec2 r=q-vec2(-659.2,299.);
    q=vec2(dot(r,vec2(.979,-.204)),dot(r,vec2(.204,.979)));
    pitch=vec2(.48);
    stone=vec3(.743,.736,.695);
    // Pale fields, with a through-course of medium grey pavers.
    band=step(7.,mod(floor(q.x/.48),8.));
  }else if(zone==2.){
    vec3 finish;
    if(eastDeckSurface(p,aa,noise,finish))return finish;
    vec2 r=q-vec2(-703.,256.7);
    bool main=r.x> -43.&&r.y<78.;
    vec2 axis=main?vec2(.76654,.64220):vec2(.66644,.74556);
    q=vec2(dot(r,vec2(axis.y,-axis.x)),dot(r,axis));
    pitch=vec2(.30);
    stone=vec3(.592,.607,.594);
    if(main&&q.y>0.&&q.y<49.){
      float edge=abs(q.x);
      band=smoothstep(1.21,1.23,edge);
      drain=stoneJoin(edge-1.366,.063,aa);
    }
  }else if(zone==3.){
    vec2 r=q-vec2(-604.986,244.59);
    q=vec2(dot(r,vec2(.43684,.89957)),dot(r,vec2(-.89957,.43684)));
    pitch=vec2(.200,.10);
    stone=vec3(.646,.531,.467);
    drain=stoneJoin(q.x+.96,.053,aa);
    stud=1.-step(.6,abs(q.y));
  }else if(zone==4.){
    vec2 r=q-vec2(-257.,-26.2);
    q=vec2(dot(r,vec2(.07930,.99685)),dot(r,vec2(.99685,-.07930)));
    pitch=vec2(.46,.30);
    stone=vec3(.463,.497,.518);
    // The tactile bars are in the flat landings at both ends of each run.
    float marks=min(min(abs(q.y-.58),abs(q.y+2.80)),min(abs(q.y+4.41),abs(q.y+7.94)));
    marks=min(marks,min(abs(q.y+9.49),min(abs(q.y+12.82),abs(q.y+14.18))));
    marks=min(marks,abs(q.y+16.83));
    stud=(1.-step(.964,abs(q.x)))*(1.-step(.176,marks));
    band=max(band,stud);
  }else if(zone==5.){
    vec2 r=q-vec2(-337.1,3.2);
    q=vec2(dot(r,vec2(.73936,.67331)),dot(r,vec2(-.67331,.73936)));
    pitch=vec2(.29,.145);
    stone=mix(vec3(.753,.729,.685),vec3(.628,.485,.375),1.-step(.89,q.y));
    band=step(1.12,abs(q.x));
  }else if(zone==6.){
    vec2 r=q-vec2(-444.,124.4);
    q=vec2(dot(r,vec2(.24254,.97014)),dot(r,vec2(-.97014,.24254)));
    pitch=vec2(.30);
    stud=(1.-step(1.01,abs(q.x)))*(1.-step(.21,abs(q.y-.55)));
  }else if(zone==7.){
    // Survey the same narrow radial panes across deck/landing seams.
    // FPF 01546g and j show the glass apron, two lawns, door and path.
    vec2 d=q-vec2(-17.357,135.726);
    float radius=length(d);
    if(abs(p.y-14.9)<.157&&radius<10.48){
      vec2 t=vec2(dot(d,vec2(.9954,-.09585)),dot(d,vec2(.09585,.9954)));
      if(radius<7.265&&(t.y<0.||abs(t.x)>2.44)){
        float sector=atan(t.x,t.y)*5.092958;
        float seamArc=abs(fract(sector+.5)-.5)*radius*.19635;
        float rib=max(stoneJoin(seamArc,.026,aa),stoneJoin(radius-7.185,.049,aa));
        float screw=stoneJoin(length(vec2(seamArc-.086,radius-7.064)),.038,aa);
        vec3 pane=vec3(.476,.662,.631)*(.94+.11*slabTone(vec2(floor(sector),0.))+.042*noise);
        return mix(mix(pane,vec3(.199,.282,.282),rib),vec3(.911,.868,.793),screw);
      }
      if(t.y<5.89&&t.x<.6&&radius>=7.265)
        return vec3(.292,.401,.159)*(.678+noise*.612+.168*slabTone(floor(q*29.)));
      if(t.y>5.89&&abs(t.x)<1.64)
        return vec3(.751,.704,.632)*(.97+.056*noise-.32*stoneJoin(mod(t.y+.025,1.75)-.025,.024,aa));
    }
    // FPF 01546g/i. Rose squares laid diagonally with darker crossbands.
    vec2 r=q-vec2(-16.3,142.7);
    q=vec2(r.x+r.y,r.y-r.x)*.70710678;
    pitch=vec2(.345);
    stone=vec3(.711,.548,.454);
    band=max(step(11.,mod(floor(q.x/.345),12.)),step(11.,mod(floor(q.y/.345),12.)));
  }else if(zone==8.){
    // Carry the Cultural Centre's 48 cm joints onto the side galleries.
    q=vec2(dot(q,vec2(.99681,-.0798)),dot(q,vec2(.0798,.99681)));
    pitch=vec2(.48);
    stone=vec3(.601,.498,.414);
  }else if(zone==9.){
    vec2 r=q-vec2(47.8,154.8);
    q=vec2(dot(r,vec2(-.9758,.2187)),dot(r,vec2(.2187,.9758)));
    pitch=vec2(.60,.30);
    stone=vec3(.59,.575,.548);
    band=step(1.05,abs(q.y));
  }else if(zone==10.){
    vec2 r=q-vec2(106.5,141.7),along=normalize(vec2(-6.1,1.3));
    q=vec2(dot(r,along),dot(r,vec2(along.y,-along.x))+.14);
    pitch=vec2(length(vec2(6.1,1.3))/8.,.872);
    stone=vec3(.781,.747,.677);
  }else if(p.y<2.58){
    pitch=vec2(.245,.245);
    stone=vec3(.723,.726,.693);
  }
  vec2 grid=q/pitch;
  if(zone==3.||zone==5.)grid.x+=.5*mod(floor(grid.y),2.);
  vec2 d=(fract(grid+.5)-.5)*pitch;
  float grout=max(stoneJoin(d.x,.0035,aa),stoneJoin(d.y,.0035,aa));
  float lip=max(stoneJoin(d.x+.006,.0021,aa),stoneJoin(d.y-.006,.0021,aa));
  float fade=1.-smoothstep(.032,.15,aa);
  float expansion=stoneJoin(mod(q.y+.036,pitch.y*12.)-.036,.009,aa);
  float stipple=(slabTone(floor(grid))-.5)*.10*fade;
  vec3 rgb=stone*(.967+stipple+.076*noise+.066*lip-.364*grout-.18*expansion);
  rgb*=1.-.268*band;
  float grate=stoneJoin(mod(q.y+.019,.038)-.019,.011,aa);
  rgb=mix(rgb,vec3(.347,.382,.391)*(.54+.58*grate),drain);
  vec2 dotSpace=mod(q+.029,.058)-.029;
  rgb=mix(rgb,vec3(.704,.733,.746)+dotSpace.x*8.,stud*stoneJoin(length(dotSpace),.014,aa));
  return rgb;
}
`

// One shared material for all construction sectors. Match the light and
// self-shadow term of the surveyed decks rather than painting flat grey.
export function landingMaterial(light?:Light){
  return new T.ShaderMaterial({
    name:'Walkways / stone modules',
    uniforms:light?{...light}:{},
    vertexShader:`
      varying vec3 P,E,N;
      void main(){
        mat4 model=modelMatrix*instanceMatrix;
        P=(model*vec4(position,1.)).xyz;
        E=P-cameraPosition;
        N=normalize(mat3(model)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:shadeShader+landingFinish+museaPaving+`
      uniform sampler2D noiseTex;
      uniform float sun,flash;
      uniform vec4 solarDisc;
      uniform vec3 twilight;
      varying vec3 P,E,N;
      void main(){
        float shadow=coverAt(P+N*.11);
        float direct=max(0.,dot(N,solarDisc.xyz))*twilight.z*(1.-shadow);
        float aa=max(.001,length(fwidth(E))*.42);
        float noise=texture2D(noiseTex,P.xz*.42).r*.66+texture2D(noiseTex,P.xz*2.53).r*.34;
        float zone=landingZone(P);
        vec3 color=P.x< -526.&&P.x> -584.&&P.z>24.&&P.z<43.&&abs(P.y-5.41)<.16?
          museaStone(P.xz,aa,noise):laidStone(P,zone,aa,noise);
        if(N.y<.62)color=(zone==10.?vec3(.743,.709,.652):vec3(.50,.493,.469))*(.88+.21*noise);
        vec3 day=color*(vec3(.745,.785,.837)*(.843+.157*N.y)+
                 mix(vec3(.435,.403,.319),vec3(.644,.367,.24),twilight.x)*direct);
        day*=1.-.12*shadow;
        vec3 night=color*(vec3(.261,.332,.457)*(.82+.3*N.y)+.044*dot(N,solarRay));
        night*=1.-.107*shadow;
        vec3 col=mix(night,day,sun)+flash*vec3(.143,.104,.069);
        float fog=1.-exp(-mix(.000224,.000105,sun)*length(E));
        gl_FragColor=vec4(mix(col,mix(vec3(.146,.219,.333),vec3(.691,.746,.793),sun),fog),1.);
      }`,
  })
}
