// The Greening, Landscape and Tree Management Section's TST gallery
// (CHY5906, CHY6267, ANI0260, ANI0296) shows the interlocking pavers,
// two-tone wave, dark border and metal joints. Dimensions are estimates.
// The 2025 rectangular EcoBrick extension is beyond the elevated deck.
export const deckPaving=`
varying vec3 w,run;
varying vec2 p;
uniform sampler2D noiseTex;
uniform float sun,flash;

float paverSeed(vec2 id){
  vec3 q=fract(id.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float stroke(float d,float radius,float aa){
  return (1.-smoothstep(abs(radius-aa),radius+aa,d))*min(1.,radius/aa);
}
void main(){
  bool avenue=run.z>.5;
  bool coping=avenue&&run.z<1.5&&p.y<.43;
  bool border=avenue&&run.z<1.5&&p.y<.77&&!coping;
  bool wave=avenue&&!border&&!coping;
  // FPF 00945j/k/l and LandsD aerials 20/856830-4/457651:
  // brown transverse bands with a pale centre fan around the stairwell.
  float body=texture2D(noiseTex,w.xz*.008).r-.5;
  vec2 st=p;
  bool band=false;
  if(!avenue){
    vec2 strip=vec2(mod(p.x+38.16+3.28,6.56)-3.28,p.y);
    if(p.x> -34.88){
      vec2 r=vec2(w.x+39.7,-w.z-.52);
      float radius=length(r);
      strip=vec2((mod(atan(r.x,r.y)-.049+.06283,.12566)-.06283)*radius,radius);
    }
    band=abs(strip.x)<.85;
    // Small grey setts undulate in their courses, but the brown tiles
    // and the three pale rows at the centre of each strip are square.
    vec2 bend=vec2(.10*body,.068*(texture2D(noiseTex,w.zx*.011).r-.5));
    st=band?strip+vec2(.05,0.):p+bend+.039*sin(p.yx*5.74+p*2.85+bend*27.);
  }
  vec2 pitch=band?vec2(.1):vec2(.114);
  if(avenue)pitch=wave?vec2(.34,.27):border?vec2(.117,.102):vec2(.61,.317);
  vec2 cell=st/pitch;
  // The alternating points and notches fit together on a half bond.
  // Filter from unbroken metre coordinates, before the row offset.
  vec2 aa=max(.55*fwidth(p),vec2(.0004));
  float pixel=max(aa.x,aa.y);
  if(wave){
    float tooth=abs(2.*fract(cell.x)-1.);
    cell.y+=.40*clamp((tooth-.18)/.64,0.,1.);
    aa.y+=aa.x*step(.18,tooth)*step(tooth,.82);
  }
  if(!band)cell.x+=.5*mod(floor(cell.y),2.);
  vec2 id=floor(cell);
  float seed=paverSeed(id);
  vec2 local=fract(cell)-.5;
  vec2 d=(.5-abs(local))*pitch;
  float width=avenue?.0024:band?.0018:.005;
  float seam=max(stroke(d.x,width,aa.x),stroke(d.y,width,aa.y));
  float bevel=stroke(d.x,.006,aa.x)*sign(local.x)+stroke(d.y,.006,aa.y)*sign(local.y);
  float nearTile=1.-smoothstep(.09,.48,max(aa.x/pitch.x,aa.y/pitch.y));

  // The room's mipmapped, seeded random field gives mineral colour,
  // exposed aggregate and small flecks without loading a stone photograph.
  float chips=texture2D(noiseTex,w.xz*.086).r-.5;
  float grit=texture2D(noiseTex,w.xz*.68).r-.5;
  vec3 base;
  if(avenue){
    float station=mix(p.x,id.x*pitch.x,nearTile);
    float coast=5.45+1.12*sin(.16*station)+.52*sin(.42*station);
    float inland=smoothstep(coast-.65,coast+.65,p.y);
    float tone=step(coast,(id.y+.5)*pitch.y);
    // Occasional contrasting units break up the two fields of pavers.
    if(paverSeed(floor(id*vec2(.63,.78))+.41)>.919)tone=1.-tone;
    inland=mix(inland,tone,nearTile);
    base=mix(vec3(.598,.588,.59),vec3(.497,.48,.472),inland);
    if(border)base=vec3(.238,.217,.201);
    if(coping)base=vec3(.441,.428,.415);
  }else{
    if(band){
      float pale=stroke(abs(st.x-.05),.15,pixel);
      base=mix(vec3(.34,.311,.302),vec3(.58,.523,.492),pale);
    }else{
      float lightStone=smoothstep(.18,.84,seed);
      base=mix(vec3(.35,.354,.365),vec3(.549,.545,.563),mix(.5+.84*chips,lightStone,nearTile));
    }
  }
  base*=1.+.075*body+.12*chips+.25*grit+(.1*seed-.05)*nearTile;
  if(avenue)base*=1.-.51*seam;
  else base=mix(base,vec3(.37,.343,.321),.82*seam);
  base*=1.+.085*bevel*nearTile;

  // Stainless expansion joint with fine parallel flutes and a dark gasket.
  float across=abs(fract(run.x+.5)-.5)*run.y;
  float jointAA=max(.0004,.55*fwidth(run.x)*run.y);
  float joint=stroke(across,.085,jointAA);
  float ribs=stroke(abs(mod(across+.008,.016)-.008),.0016,jointAA);
  if(avenue){
    base*=1.-.48*stroke(across,.094,jointAA);
    base=mix(base,vec3(.365,.391,.415)*(.99+.07*grit-.25*ribs),joint);
  }

  float lamp=max(0.,1.-length(vec2(mod(p.x+7.,14.)-7.,p.y-7.5))/8.);
  float edge=run.z>1.5?min(p.y,7.37-p.y):p.y;
  float rim=1.-smoothstep(.12,1.54,abs(edge-.65));
  float occlusion=avenue?.75+.25*smoothstep(.24,.7,edge):clamp((edge-.16)*1.24,.3,1.);
  vec3 lit=mix(vec3(.62,.75,.94)+lamp*vec3(.94,.53,.203)+rim*vec3(.34,.237,.122),vec3(1.41,1.4,1.28),sun);
  vec3 view=normalize(cameraPosition-w);
  float grazing=pow(clamp(1.-abs(view.y),0.,1.),3.);
  lit+=grazing*(avenue?.086+.48*joint:.19);
  base*=lit*occlusion*(1.-mix(.29,.415,sun)*coverAt(w));
  base+=vec3(.073,.053,.039)*(1.-sun)*lamp*grazing*(.5+chips);
  gl_FragColor=vec4(base+vec3(.13,.088,.059)*flash,1.);
}
`
