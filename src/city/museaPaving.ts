// Proportions from the public overhead view and the two 18 April 2023
// panoramas on the K11 forecourt. Procedural stone, no photographic input.
export const museaPaving=`
vec3 museaStone(vec2 p,float aa,float grain){
  vec2 d=p+vec2(539.4,-22.4);
  vec2 q=vec2(dot(d,vec2(-13.,1.)),dot(d,vec2(1.,13.)))*.076696499;
  vec2 polar=q-vec2(.04,16.17);
  float r=length(polar);
  if(r<6.51){
    // Stagger the triangular pieces by half a sector between courses.
    float course=(r-.81)/.462;
    float sector=atan(polar.y,polar.x+.00001)*5.729578+.5*floor(course);
    float cut=(abs(2.*fract(sector)-1.)-fract(course))*min(.33,.087*r);
    float cream=smoothstep(-aa,aa,cut);
    if(r<.81||r>4.506)cream=1.-smoothstep(.38-aa,.38+aa,abs(r-5.435));
    if(r>4.506)cream=1.-cream;
    vec3 stone=mix(vec3(.434,.377,.353),vec3(.855,.824,.754),cream);
    float seam=r>.81&&r<4.506?min(abs(cut),.462*abs(fract(course+.5)-.5)):abs(fract(sector*2.)-.5)*r*.084;
    return stone*(.932+.13*grain-.17*(1.-smoothstep(.002,.006+aa,seam))*min(1.,.006/aa));
  }
  // Follow both arms of the coping through the lifebuoy corner.
  vec2 corner=p+vec2(522.,-19.3);
  float along=dot(corner,vec2(.083,.99655)),side=dot(corner,vec2(.99778,-.06663));
  float edge=max(along,side);
  bool upper=q.y>4.165;
  vec2 uv=side>along?vec2(along,edge):vec2(q.x,edge);
  bool trim=edge<1.13;
  vec2 pitch=upper?vec2(1.08,.53):trim?vec2(.109):vec2(.69,.194);
  vec2 grid=uv/pitch;
  grid.x+=.5*mod(floor(grid.y),2.);
  vec2 cell=floor(grid);
  float seed=fract(dot(cell,vec2(.34971,.62187)));
  vec2 joint=(.5-abs(fract(grid)-.5))*pitch;
  float gap=1.-smoothstep(.001,.004+aa,min(joint.x,joint.y));
  vec3 rgb=upper?vec3(.546,.456,.421):vec3(.484,.454,.432);
  if(trim)rgb=edge<.71?vec3(.589,.53,.46):vec3(.276,.226,.206);
  else if(!upper&&seed>.82&&fract(grid.y)<.36)rgb*=.62;
  return rgb*(.902+.114*grain+.089*seed-.282*gap*min(1.,.006/aa));
}
`
