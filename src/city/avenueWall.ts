// The long, stepped return east of the K11 bridge belongs to the promenade
// shell, not to the hotel behind it. A fixed pair of axes crosses the bend
// without reorienting the stone courses at individual triangle boundaries.
export const avenueWall=`
vec3 avenueReturn(vec3 p,vec3 normal,float px,float grain,float direct){
  vec2 q=p.xz-vec2(-600.87,36.72);
  float s=dot(q,vec2(-.60,.80)),v=dot(q,vec2(.80,.60));
  float y=p.y-7.60;
  vec3 warm=vec3(1.,.77,.49);
  float shade=.80-.13*normal.x-.07*normal.z;
  float day=shade*(.72+.33*direct);
  float off=1.-sun;
  vec3 wash=off*vec3(.277,.304,.39)+sun*vec3(day);
  // Small silver reveals, pale stone and darker granite skirting.
  float course=(y+.24)/.42;
  vec2 cell=vec2(s/1.36+mod(floor(course),2.)*.5,course);
  float seam=max(band(cell.x,.0045,px/1.36),band(cell.y,.013,px/.42));
  float lip=band(cell.y+.022,.010,px/.42);
  vec3 stone=vec3(.827,.758,.657)*(.91+.073*rnd(floor(cell))+.112*grain);
  stone*=1.-.40*seam+.138*lip;
  float plinth=1.-smoothstep(-2.20,-2.18,y);
  stone=mix(stone,vec3(.375,.37,.373)*(.74+.36*grain-.18*seam),plinth);
  float bay=abs(fract((s+.2)/5.44)-.5)*5.44;
  float lit=bar(bay-2.29,.046,px);
  vec3 face=stone*wash;
  if(y<-.18){
    // Recessed bronze blades in the backing wall and grazing wall lights.
    float recess=bar(bay,1.91,px)*bar(y+1.14,.75,px);
    float blade=band(s/.095,.19,px/.095);
    vec3 bronze=vec3(.646,.474,.326)*(.61+.24*grain+.11*cos(4.5*s));
    face=mix(face,bronze*wash*(.53+.62*blade),recess);
    face+=off*warm*(.09+.14*lit)*exp(-.68*abs(y+.32));
    face+=off*warm*(bar(y+.71,.32,px)*.53*lit+.13*exp(-3.3*length(vec2(y+.71,bay-2.29))));
  }else{
    // Keep the fold continuous across the real cantilever and its soffit.
    float soffit=step(.82,abs(normal.y))*bar(y,.032,.005);
    float fins=band(v/.128,.088,px/.128);
    vec3 oak=vec3(.66,.45,.3)*(.97-.37*fins+.1*grain);
    face=mix(face,oak*(wash+.11*warm*off),soffit);
    float fascia=bar(y-.116,.135,px)*(1.-soffit);
    face=mix(face,vec3(.39,.304,.237)*wash,fascia);
    face+=warm*off*(.73*bar(y-.107,.024,px)+.21*exp(-4.8*abs(y-.107)))*(1.-soffit);
    // Staggered slats and climbing foliage on the higher part of the wall.
    float rise=1.07+.24*sin(.46*s)+.106*cos(.9*s);
    float panel=bar(y-rise,.57,px);
    float fin=band(s/.119,.17,px/.119);
    vec2 seed=vec2(s*14.,p.y*17.);
    seed+=vec2(1.78*sin(seed.y*.32)+.56*sin(seed.y*.18+s),1.04*cos(seed.x*.4));
    float tilt=rnd(floor(seed));
    vec2 leaf=fract(seed)-.5;
    leaf.y+=leaf.x*(tilt-.5)*1.37;
    leaf.x+=.14*(tilt-.5);
    float fleck=1.-smoothstep(.16,.5,length(leaf*vec2(.82,1.25)));
    float canopy=.36+.22*sin(2.3*s)+.155*sin(.9*s+.64*y)+.109*sin(9.*s-2.*y);
    float foliage=smoothstep(.02,.25,canopy+.078*tilt+.03*grain-abs(y-rise+.095));
    float moss=.94+(.49*fleck+.5*tilt-.35)*(1.-smoothstep(.02,.085,px));
    vec3 leaves=mix(vec3(.119,.239,.12),vec3(.363,.476,.187),.5+.5*sin(.86*s+.98*y));
    vec3 screen=mix(vec3(.52,.398,.277)*(.5+.61*fin),leaves*moss,foliage);
    face=mix(face,screen*(wash+.083*off),panel);
    face+=warm*off*.041*exp(-.6*y)*(1.-soffit);
  }
  return face;
}
`
