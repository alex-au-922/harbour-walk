// Surface dimensions are in metres. The compact layer contains survey shape
// and numbered primitives, never wall images. Reflections and interior depth
// are evaluated from the current eye, including the ferry and water cameras.
export const streetFinish=`
float seam(float pos,float pitch,float width,float px){
  return (1.-smoothstep(max(0.,width-.43*px),width+.68*px,abs(mod(pos+pitch*.5,pitch)-pitch*.5)))
    *(1.-smoothstep(.21*pitch,.89*pitch,px));
}
vec3 modules(vec2 face,vec2 pitch,vec3 paint,float px,float grain){
  vec2 d=mod(face,pitch);
  float cut=max(seam(d.x,pitch.x,.006,px),seam(d.y,pitch.y,.005,px));
  float arris=max(seam(d.x-.012,pitch.x,.003,px),seam(d.y+.011,pitch.y,.004,px));
  float tint=randomAt(floor(face/pitch));
  return paint*(.905+.12*tint+.093*grain-.38*cut+.064*arris);
}
// Tsim Sha Tsui railway tower. Glass is recessed into wooden sashes,
// with stone reveals and a projecting lintel on the tall windows.
vec3 railway(vec3 p,vec3 n,float px,float grain,out float lighted){
  vec2 axis=towerAxes(p.xz);
  float y=towerCourse(p.y);
  bool lateral=abs(axis.x)>abs(axis.y);
  vec2 q=vec2(lateral?axis.y:axis.x,y);
  float u=abs(q.x);
  float course=floor(y/.084);
  float w=mix(.23,.115,mod(course,2.));
  float head=q.x+.0575*mod(course,2.);
  float shade=randomAt(vec2(floor(head/w),course));
  float blend=1.-smoothstep(.037,.136,px);
  float joint=max(seam(y,.084,.005,px),seam(head,w,.005,px));
  vec3 brick=mix(vec3(.595,.291,.201),mix(vec3(.428,.196,.137),vec3(.725,.354,.221),shade),blend);
  brick=mix(brick,vec3(.752,.641,.512),joint*.91)*(.905+.175*grain);
  vec3 stone=modules(q,vec2(.86,.318),vec3(.861,.818,.742),px,grain);
  lighted=0.;
  if(y>45.62)return vec3(.278,.307,.312)*(.74+.36*grain);
  // Eight bays of diamond leadwork surround the drum beneath the concrete dome.
  float angle=atan(axis.x,axis.y)*1.27323954;
  float oct=(fract(angle+.5)-.5)*1.83;
  if(y>40.49){
    float rib=seam(angle,.5,.011,px*.63);
    float joint=seam(y-41.17,.51,.008,px)*step(y,42.33);
    return vec3(.907,.851,.752)*(.945+.10*grain-.105*joint+.052*rib);
  }
  if(y>37.18&&y<39.43&&abs(n.y)<.54){
    float frame=step(.716,abs(oct));
    float diamond=max(seam(oct+y*.71,.38,.018,px),seam(oct-y*.71,.38,.018,px));
    float rail=max(frame,seam(oct,1.83,.038,px));
    float glint=smoothstep(.06,.55,abs(oct));
    lighted=(1.-rail)*(.77-.41*diamond);
    return mix(mix(vec3(.366,.494,.532)+.173*glint,vec3(.176,.192,.197),diamond),stone,rail);
  }
  if(y>30.08){
    float edge=abs(oct);
    float rim=seam(edge,.82,.032,px);
    if(abs(n.y)>.35||y>37.03||y<30.93||abs(y-33.52)<.27||abs(y-35.82)<.16)
      return stone*(.91+.09*n.y+.055*grain);
    // White cornices, pilasters and the scrolls beside the brick belfry.
    float drum=abs(oct)*2.26;
    float column=smoothstep(1.03,1.26,drum);
    float fluting=seam(oct,.081,.012,px);
    return mix(brick,stone*(.974-.098*fluting-.16*rim),column);
  }
  float radial=length(q-towerPlate(axis));
  if(abs(n.y)>.34||y<5.4||abs(radial-1.61)<.098)return stone;
  vec4 opening=towerOpening(axis,y);
  vec2 uv=vec2(q.x-opening.x,y-opening.z);
  float high=opening.w-opening.z;
  float gap=clockFrame(uv,0.,high,opening.y);
  if(gap<0.){
    vec2 frame=vec2(opening.y-abs(uv.x),min(uv.y,high-uv.y));
    vec3 eye=normalize(cameraPosition-p);
    vec3 slope=n-eye/max(dot(n,eye),.16);
    float slide=dot(slope.xz,lateral?vec2(.756,.655):vec2(.655,-.756));
    vec2 back=uv+.105*vec2(slide,slope.y);
    float inset=clockFrame(back,0.,high,opening.y);
    // Window heads are broader above the dial, with three fitted casements.
    bool attic=opening.z>27.;
    float pitch=opening.y*(attic?2./9.:.5);
    float jamb=seam(uv.x+opening.y,attic?pitch*3.:pitch*2.,.051,px);
    float stile=seam(uv.x+opening.y,pitch,.018,px);
    float sash=max(seam(uv.y,high*.5,.038,px),seam(uv.y,high*.25,.019,px));
    float frameMask=max(max(stile,jamb),max(sash,1.-smoothstep(.045-px,.081+px,-gap)));
    float reveal=smoothstep(-.066-px,.009+px,inset);
    float tint=randomAt(floor(vec2((uv.x+opening.y)/pitch,y/(high*.25))));
    float shine=clamp(.42+.29*reflect(-eye,n).y+.21*tint,.12,.96);
    vec3 glass=mix(vec3(.158,.273,.299),vec3(.659,.769,.802),shine);
    float shade=smoothstep(.0,.31,min(frame.x,high-uv.y));
    glass*=.74+.31*shade;
    vec3 wood=mix(vec3(.31,.176,.092),vec3(.493,.302,.173),grain);
    wood*=.88+.12*cos(uv.x*121.+grain*3.4);
    vec3 timber=mix(wood,vec3(.204,.149,.108),.31*jamb);
    lighted=(.67+.42*tint)*(.76+.24*shade)*(1.-frameMask*.96)*(1.-reveal*.85);
    return mix(mix(glass,wood*.76,reveal),timber,frameMask);
  }
  float rise=uv.y-high;
  float pediment=.232*(1.-abs(uv.x)/(opening.y+.27));
  if(gap<.148||gap<.246&&uv.y<0.||rise>0.&&rise<pediment+.11&&abs(uv.x)<opening.y+.22){
    float arris=seam(gap,.136,.017,px);
    return stone*(.95+.15*arris-.22*step(uv.y,-.163));
  }
  if(u>2.35){
    float setback=seam(u-2.42,.79,.024,px);
    return mix(stone*.897,brick,.32+.41*step(2.62,u))*(1.-.19*setback);
  }
  return brick;
}
vec3 awning(vec2 q,float px,float grain,vec3 tint){
  float rib=seam(q.x,.31,.016,px);
  float lip=seam(q.x-.017,.31,.006,px);
  return modules(q,vec2(1.55,3.72),tint,px,grain)*(.97-.25*rib+.22*lip);
}
// Lights behind glass recede with the view. Thin street-front framing stays
// attached to the wall while the counter, shelving and transoms shift.
vec3 shopBay(vec2 q,vec2 ray,vec3 R,float fresnel,float px,float grain,vec3 stone){
  vec2 size=vec2(3.94,4.35);
  vec2 face=mod(q,size);
  vec2 grid=floor(q/size);
  float roll=randomAt(vec2(grid.x,building));
  float w=abs(face.x-1.97);
  float y=face.y;
  float glass=(1.-smoothstep(1.72-px,1.73+px,w))*
    smoothstep(.21-px,.27+px,y)*(1.-smoothstep(3.37-px,3.41+px,y));
  vec3 bronze=mix(vec3(.35,.295,.234),vec3(.16,.184,.218),roll);
  if(glass<.01){
    float lintel=smoothstep(3.34,3.52,y)*(1.-smoothstep(4.03,4.13,y));
    float strip=seam(y-3.43,4.35,.018,px)*.38;
    return mix(stone,bronze*(.49+.52*sun),lintel)+vec3(1.,.748,.39)*strip;
  }
  vec2 back=face+ray*min(1.78,.8+.79*roll);
  vec2 nearPane=face+ray*.11;
  float shade=clamp((back.y-.35)*.31,0.,1.);
  vec3 bulb=mix(vec3(1.,.705,.414),vec3(.812,.917,.982),step(.75,roll));
  float ceiling=step(3.08,back.y);
  float shelves=seam(back.y,.46,.06,px)*step(back.y,2.58);
  float panels=seam(back.x,.74,.039,px);
  vec3 room=bulb*((.14+.345*shade+.17*ceiling)*(1.-.38*max(shelves,panels)));
  room+=bulb*.74*seam(back.x+back.y*.055,1.37,.056,px)*ceiling;
  float desk=1.-smoothstep(.94,1.02,face.y+ray.y*.697);
  room=mix(room,vec3(.263,.163,.095)*(.808+.315*grain),desk);
  room*=1.-.66*sun;
  vec3 glassColor=mix(vec3(.039,.091,.139),vec3(.444,.574,.653),sun);
  glassColor*=.67+.31*R.y+.11*cos(R.x*12.);
  vec3 paneColor=mix(room,glassColor,.24+.62*fresnel);
  float stile=seam(nearPane.x-1.97,1.165,.034,px);
  float transom=seam(nearPane.y-2.61,4.35,.044,px);
  float frame=max(max(stile,transom),smoothstep(1.642,1.71,abs(nearPane.x-1.97)));
  paneColor=mix(paneColor,bronze*(.56+.49*sun+.27*grain),frame);
  return mix(stone,paneColor,glass);
}
`
