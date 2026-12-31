// July 2023 Streetscape 360: E836198 N817457 faces the open bridge;
// E836240 N817432 shows the dark gallery into the lift. The blue grid
// and boards are generated here, with no copied illustration or signage.
export const kf124Finish=`
vec3 stationPaving(vec3 p,float aa,float n){
  vec2 d=p.xz-vec2(-703.,256.7);
  vec2 a=normalize(vec2(11.9,10.));
  vec2 r=vec2(dot(d,a),dot(d,vec2(-a.y,a.x)));
  if(p.y>12.80||r.x>47.82){
    vec2 g=vec2(r.x,r.y)/vec2(.48,.36);
    vec2 f=abs(fract(g+.5)-.5)*vec2(.48,.36);
    return vec3(.735,.709,.654)*(.887+.17*n+.066*slabTone(floor(g))-
      .42*stoneJoin(min(f.x,f.y),.0026,aa));
  }
  float s=r.x,t=r.y+.015*s;
  bool gallery=s<.42;
  vec2 g=gallery?(p.xz-vec2(-718.1,250.))*mat2(.7924,.6100,-.6100,.7924):r;
  vec2 pitch=gallery?vec2(.6,.46):vec2(.62);
  vec2 f=abs(fract(g/pitch+.5)-.5)*pitch;
  float joint=stoneJoin(min(f.x,f.y),.0035,aa);
  float tone=slabTone(floor(g/pitch));
  if(gallery){
    vec3 stone=mix(vec3(.211,.305,.380),vec3(.334,.418,.460),tone*.53+n*.66);
    if(g.y>4.97&&abs(g.x)<1.46)stone=vec3(.51,.529,.54);
    return stone*(.92+.13*n-.37*joint);
  }
  // A weathered blue field with narrow crossing strokes and broken
  // highlights. Keep the two side channels clear of the centre boards.
  vec3 blue=mix(vec3(.276,.475,.616),vec3(.569,.743,.812),.13+.70*n+.22*tone);
  float streak=abs(fract(s*2.4+.65*sin(t*4.5+s*.7)+n*.6)-.5);
  float fleck=stoneJoin(streak,.026,aa*2.6)*smoothstep(.52,.83,n);
  blue+=vec3(.126,.139,.127)*fleck;
  vec2 u=vec2(s/1.43,(t+.648)/.162);
  u.x+=.487*mod(floor(u.y),2.);
  vec2 j=abs(fract(u+.5)-.5)*vec2(1.43,.162);
  float seam=stoneJoin(min(j.x,j.y),.003,aa);
  float grain=.026*sin(t*180.+sin(s*2.8)+n*3.4)*(1.-smoothstep(.009,.027,aa));
  vec3 ochre=vec3(.751,.609,.394)*(.89+.12*slabTone(floor(u))+.11*n+grain-.43*seam);
  float board=1.-smoothstep(.648-aa,.648+aa,abs(t));
  return mix(blue,ochre,board)*(.94+.091*n-.26*joint);
}
`
