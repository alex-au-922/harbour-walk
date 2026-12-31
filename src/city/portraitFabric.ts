// Bind-space millimetres keep the yarn on a twisting sleeve. All levels
// use the same broad folds. As a thread recedes, integrate its contrast
// out, then skip the entire weave beyond the last visible stitch.
export const textilePars=`
uniform float quilted,winterWeave;
uniform vec2 clothCut;
// The same material hosts skin, hair and trim. Select the finish before
// the physical light pass so a matte sleeve never inherits leather gloss.
float clothRoughness(float kind,vec3 p,float base){
  if(kind<.5||kind>5.5)return base;
  if(kind<2.5&&winterWeave>.5&&p.y< -98.&&p.y> -1060.)return .958;
  if(kind<1.5)return clothCut.x<.5?.887:clothCut.x<1.5?.758:.816;
  if(kind<3.5)return .971;
  if(kind<4.5)return .721;
  return clothCut.y<.5?.908:.966;
}

// Integrated, paired light and shadow at a pressed seam. Widths
// are millimetres, and subpixel stitching conserves its contrast.
float pressedSeam(float d,float px){
  float w=1.34+.53*px,t=d/w;
  return (1.34/w)*(.168*exp(-(t-1.54)*(t-1.54))-.39*exp(-t*t));
}
uniform sampler2D clothAtlas;
uniform float clothReady;
uniform sampler2D weaveAtlas;
uniform float weaveReady;
uniform sampler2D badgeAtlas;
uniform vec4 badgeMark;
float badgeCover=0.;

// Bind-space millimetres keep a 55 mm woven badge flush with the chest.
// Apply the dye before lighting so the badge shares cloth folds and shade.
vec3 embroider(vec3 dye,vec3 p){
  if(badgeMark.z==0.)return dye;
  float footprint=length(fwidth(p.xy));
  vec2 st=(badgeMark.xy-p.xy)*vec2(1.12,1.)/61.;
  if(p.z> -62.||max(abs(st.x),abs(st.y))>.5||footprint>=30.)return dye;
  float mip=clamp(log2(max(1.,1.6*footprint)),0.,4.);
  vec4 threadMark=textureLod(badgeAtlas,badgeMark.zw+.5*st,mip);
  badgeCover=threadMark.a*(1.-smoothstep(13.,30.,footprint));
  return mix(dye,threadMark.rgb,badgeCover);
}

// The atlas is raw grey data with its origin at the top left. Each
// pattern repeats in millimetres on the undeformed garment. Keep the
// V stitches upright and wrap on complete rows of rib and ripstop.
float clothRelief(sampler2D atlas,float kind,vec2 uv,vec3 p,float px){
  vec2 tile=vec2(0.),first=vec2(.09),extent=vec2(.82);
  vec2 span=vec2(246.); // wool nap
  float depth=4.05;
  if(kind>7.5){
    tile=vec2(1.); // fine-wale corduroy
    span=vec2(146.);
    depth=3.47;
  }else if(kind>6.5){
    tile.y=1.; // shearling trim
    span=vec2(126.);
    depth=4.32;
  }else if(kind>5.5){
    tile.x=1.; // herringbone
    span=vec2(185.);
    depth=3.81;
  }else if(kind>4.5){
    // Three whole cables across and five crossings down. Align the
    // centre braid to the sternum and project the side onto each arm.
    first=vec2(.125,.134);
    extent=vec2(.75,.732);
    span=vec2(222.,217.);
    depth=2.84;
  }else if(kind<1.5){
    tile.y=1.; // nylon, 21 ripstop checks across
    first=vec2(.139,.080);
    extent=vec2(.781,.805);
    span=vec2(156.,161.);
    depth=6.7;
  }else if(kind>3.5){
    tile=vec2(1.); // pebbled leather
    span=vec2(163.);
    depth=3.86;
  }else if(kind>2.5){
    tile.x=1.; // knit, 14 ribs across and 30 rows down
    first=vec2(.1,.121);
    extent=vec2(.787,.758);
    span=vec2(138.,133.);
    depth=2.36;
  }
  // A shallow projection keeps the front ribs straight. Fade to
  // the side panel where a sleeve or collar curves out of view.
  // Both coordinates follow the bind pose during an arm swing.
  vec2 face=vec2(uv.x-.31*p.z,-uv.y+.055*p.z);
  if(kind>4.5&&kind<5.5)face.x=p.x+.06*p.z+37.;
  float sleeve=smoothstep(115.,177.,abs(p.x));
  float radius=mix(104.,52.,sleeve);
  float side=1.-smoothstep(.22,.76,abs(p.z)/radius);
  // Carry the leather grain over the vamp and down the toe.
  if(p.y< -1350.)face.y-=.74*p.z;
  vec2 swatch=fract(face/span+.5);
  vec2 st=.5*(tile+first+extent*swatch);
  // Derivatives across a wrap jump the full width of a tile. Choose
  // the mip from the smooth footprint passed by both camera shaders.
  // Leave at least eight texels per swatch to avoid bleeding at the edge.
  float width=.5*float(textureSize(atlas,0).x);
  float coarse=max(0.,floor(log2(width/8.)));
  float lod=clamp(log2(max(1.,.91*px*width*extent.x/span.x)),0.,coarse);
  float value=textureLod(atlas,st,lod).r;
  float mean=textureLod(atlas,st,coarse).r;
  vec2 fromEdge=min(swatch,1.-swatch);
  float rolloff=smoothstep(.0,.041,min(fromEdge.x,fromEdge.y));
  value=(value-mean)*rolloff;
  if(side>.0){
    vec2 edge=vec2(p.z,face.y);
    vec2 sideTile=fract(edge/span+.5);
    vec2 across=.5*(tile+first+extent*sideTile);
    vec2 gap=min(sideTile,1.-sideTile);
    float adjacent=textureLod(atlas,across,lod).r-textureLod(atlas,across,coarse).r;
    value=mix(value,adjacent*smoothstep(.0,.041,min(gap.x,gap.y)),side);
  }
  return clamp(value*depth,-.54,.51);
}
float millGrain(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float nap(vec2 uv){
  vec2 s=fract(uv),p=floor(uv);
  s=s*s*(3.-2.*s);
  return mix(mix(millGrain(p),millGrain(p+vec2(1.,0.)),s.x),
    mix(millGrain(p+vec2(0.,1.)),millGrain(p+1.),s.x),s.y)-.5;
}
vec3 textile(vec3 lit,vec3 dye,float kind,vec3 p,vec3 n,vec3 view,vec3 sun,float shade,float px){
  if(px>=26.)return lit;
  float visible=1.-smoothstep(9.,26.,px);
  float stitch=1.-smoothstep(1.1,4.1,px);
  float thread=1.-smoothstep(.38,1.5,px);
  float facing=clamp(dot(n,view),0.,1.);
  float rim=pow(max(1.-facing,0.),2.4);
  float key=.23+.77*max(dot(n,sun),0.);
  float shine=clamp(dot(n,normalize(sun+view)),0.,1.);
  float edge=0.,gloss=0.;
  // Each yarn uses two directions. A soft wave at the elbow and waist
  // breaks the weave across pressure folds rather than across the screen.
  vec2 uv=p.xy+vec2(.36,.111)*p.z;
  float sleeve=smoothstep(150.,215.,abs(p.x));
  float flex=mix(exp(-pow(abs(p.y+606.)*.008,2.)),exp(-pow(abs(p.y+506.)*.012,2.)),sleeve);
  float fold=.72*sin(uv.y*.077+1.3*sin(uv.x*.032)+p.z*.019)+.28*sin(.138*uv.y-.032*p.x);
  // The elbow, belt and lower hem compress the cloth. Keep individual
  // folds oblique, asymmetric and attached to the undeformed garment.
  float elbow=(p.y+515.)/92.;
  float waist=(p.y+626.)/105.;
  float crease=sin(.022*uv.x+.027*p.z+.014*p.y);
  float bias=.064*p.y+.025*abs(p.x)+1.2*crease+.008*p.z;
  float gathering=mix(exp(-waist*waist),exp(-elbow*elbow),sleeve);
  float tuck=sin(bias)+.41*sin(1.74*bias+1.97);
  float ripple=.72*fold*flex+.79*tuck*gathering;
  float grainFade=1.-smoothstep(3.3,9.6,px);
  uv.y+=ripple*2.7;
  // The atlas supplies the thread detail. Keep the macro folds,
  // diamond stitching and denim independent of its availability.
  float relief=0.,needle=stitch;
  // The new cuts use the same two shell regions as the classic coats.
  // Keep leather tabs, ribbing, shoes and hats on the original atlas.
  bool winter=winterWeave>.5&&kind<2.5&&p.y< -98.&&p.y> -1060.;
  if(winter){
    float yarn=winterWeave<1.5?5.:winterWeave<2.5?6.:kind<1.5?8.:7.;
    kind=yarn==5.?3.:2.;
    if(weaveReady>.5&&px<12.){
      float amount=1.-smoothstep(4.,12.,px);
      relief=amount*clothRelief(weaveAtlas,yarn,uv,p,px);
      stitch*=1.-amount;
      thread*=1.-amount;
    }
  }else if(clothReady>.5&&kind<4.5&&px<13.){
    float amount=1.-smoothstep(5.,13.,px);
    relief=amount*clothRelief(clothAtlas,kind,uv,p,px);
    stitch*=1.-amount;
    thread*=1.-amount;
  }
  float large=nap(uv*vec2(.038,.056))*(1.-smoothstep(7.,18.,px));
  float marl=0.;
  if(grainFade>0.)marl=grainFade*nap(vec2(.061*uv.x,.112*uv.y+.022*uv.x+.79*large));
  float slub=0.,fiber=0.,twist=0.;
  if(stitch>.0){
    slub=nap(uv*vec2(.28,.183));
    if(thread>.0){
      fiber=nap(uv*1.21);
      twist=nap(vec2(uv.x-.62*uv.y,uv.y)*vec2(.77,.078));
    }
  }
  float gain=1.;
  if(kind<1.5){
    // Nylon. Two bias lines meet at each stitch. Keep the diamond
    // trough, quilt crown and the tiny catch of thread light separate.
    float pillow=1.;
    if(quilted>.5){
      vec2 w=vec2((uv.x-.18*p.z)/76.,(p.y+2.2*ripple+181.)/94.);
      vec2 diag=vec2(w.x+w.y,w.x-w.y);
      vec2 d=abs(fract(diag+.5)-.5)*59.1;
      float joint=min(d.x,d.y);
      float trough=exp(-pow(joint/(1.24+.36*px),2.))*1.24/(1.24+.36*px);
      float pad=sin(3.14159*d.x/59.1)*sin(3.14159*d.y/59.1);
      float dome=cos(diag.x*6.28318)+cos(diag.y*6.28318);
      float side=(sin(diag.x*6.28318)-sin(diag.y*6.28318))*sun.y;
      float dashed=needle*max(.0,cos(uv.y*1.67));
      gain+=(-.58+.42*dashed)*trough+(.129*(pad-.41)-.094*dome+.14*side)*visible;
      pillow+=.61*side-.28*dome-.55*trough;
    }else{
      float seam=sin(.46*uv.x)*sin(.61*uv.y);
      gain+=.041*stitch*seam;
    }
    if(clothCut.x<.5){
      // Hooded windbreaker. A stitched back yoke, a seam down the hood
      // and diagonal compression around the shoulder and drawstring hem.
      float back=smoothstep(35.,96.,p.z);
      float line=p.y+376.-.0016*p.x*p.x;
      float shoulder=p.y+295.+.46*(abs(p.x)-173.);
      float hood=smoothstep(-364.,-240.,p.y)*back;
      gain+=back*(1.-sleeve)*pressedSeam(line,px)+hood*pressedSeam(p.x,px);
      gain+=sleeve*pressedSeam(shoulder,px);
      float pulls=sin(.142*uv.x+1.22*crease+.051*uv.y);
      float cuff=(p.y+727.)/65.;
      float biasSeam=p.z-9.-6.*crease;
      gain+=sleeve*(.87*pressedSeam(biasSeam,px)+.13*exp(-cuff*cuff)*pulls);
      gain+=.103*pulls*(1.-sleeve)*exp(-waist*waist)+.124*marl;
      gloss=.009*pow(shine,9.)*max(.14,1.+.55*ripple+.76*large);
    }else{
      // A broad waxed shell reflection breaks along the padded channels.
      float loft=clothCut.x<1.5?1.:0.;
      float roll=cos((p.y+681.)*.07854+.52*crease);
      float soft=clamp(1.+.65*ripple+.53*large-.36*roll*loft,.24,1.76);
      gain+=.061*marl-.057*loft*roll*(1.-quilted);
      gloss=(.014+.006*loft)*pow(shine,14.)*soft*max(.12,pillow);
    }
    gain+=.159*ripple+.157*large+.135*stitch*slub+.161*thread*fiber;
    edge=.021;
  }else if(kind<2.5){
    // Brushed melton wool, coarse diagonal nap and soft grazing fibres.
    float warp=sin(uv.x*1.16-.631*uv.y+1.83*large);
    gain+=.108*ripple+.186*large+.157*marl+stitch*(.155*slub+.051*warp)+thread*(.33*fiber+.13*twist);
    edge=.069*(1.+stitch*.62*slub+thread*.72*fiber);
    gloss=.004*shine;
  }else if(kind<3.5){
    // Raised ribs with alternating diagonal V stitches at close range.
    float x=uv.x*1.057+.23*sin(uv.y*.163);
    float rib=cos(x);
    float yarn=cos(1.81*uv.y+2.84*abs(sin(.5*x)));
    float loop=.5+.5*cos(uv.x*.539);
    // Broad ridges preserve the direction of the ribs on a scarf when
    // the individual yarn loops fall below one screen pixel.
    float course=.316*uv.x+.26*sin(.053*uv.y);
    float cord=cos(course);
    float ridges=(winter?.026:.093)*cord*(1.-smoothstep(2.7,7.6,px));
    gain+=ridges+.101*ripple+.131*large+.125*marl+stitch*(.173*rib+.155*slub+.049*loop)+thread*(.218*yarn+.33*fiber);
    edge=.077*(1.+.42*stitch*rib);
    gloss=.006*pow(shine,8.);
  }else if(kind<4.5){
    gain+=.065*ripple+.097*large+.122*slub*stitch+.22*fiber*thread;
    gloss=.048*pow(shine,29.)*max(.15,1.+.51*ripple+.98*large+.77*slub*stitch+.53*fiber*thread);
    edge=.023;
  }else{
    float knee=(p.y+1114.)/86.,ankle=(p.y+1393.)/63.;
    float pressure=exp(-knee*knee)+.65*exp(-ankle*ankle);
    float crush=sin(.111*p.y+.042*p.x+.031*p.z+1.91*crease);
    float back=smoothstep(12.,73.,p.z);
    float tuckFold=pressure*(.37*fold+.86*crush)*(.78+.41*back);
    float fade=1.-smoothstep(-1020.,-861.,p.y);
    if(clothCut.y<.5){
      // Indigo twill, washed thigh fronts, pale cross threads, double
      // stitch line on the outer leg. Keep the blue dye in the weft.
      float twill=grainFade>0.?nap(vec2(.168*(uv.x-.64*uv.y)+.54*large,.049*uv.y))*grainFade:0.;
      float diagonal=sin(.94*uv.x-.73*uv.y+large);
      float worn=exp(-knee*knee)+.41*smoothstep(21.,106.,-p.z);
      float seam=p.z+11.+6.*sin(.012*p.y);
      float stripe=smoothstep(101.,133.,abs(p.x))*fade;
      gain+=stripe*(pressedSeam(seam,px)+.73*pressedSeam(seam-6.,px));
      gain+=.149*large+.193*marl+.154*twill+.156*tuckFold+.115*worn;
      gain+=stitch*(.192*slub+.082*diagonal)+thread*(.39*twist+.232*fiber);
      lit+=vec3(.013,.014,.015)*worn*(.48+.52*key);
      edge=.043;
    }else{
      // Cotton drill and brushed sweatpants have a softer break,
      // less directional wear and no pale denim cross threads.
      float sweat=step(1.5,clothCut.y);
      float grain=sin(.61*uv.x)*cos(.68*uv.y);
      gain+=.127*large+.103*marl+(.135+.026*sweat)*tuckFold;
      gain+=stitch*(.136*slub+.055*grain)+thread*.198*fiber;
      edge=.052+.016*sweat;
    }
  }
  gain+=relief;
  // Twill thread covers the ripstop grid and quilt seam beneath the patch.
  if(badgeCover>0.){
    float yarn=sin(uv.x*3.56-uv.y*4.13+large);
    float twill=1.+.072*large+.22*relief+.108*yarn*(1.-smoothstep(.24,.92,px));
    gain=mix(gain,twill,badgeCover);
    gloss*=1.-.86*badgeCover;
  }
  edge*=1.+.82*relief;
  gloss*=1.+1.26*relief;
  float response=.31+.69*smoothstep(.02,.46,length(dye));
  vec3 fibreTint=mix(vec3(.46),sqrt(max(dye,vec3(0.))),.62);
  vec3 glint=(edge*rim*key*fibreTint+gloss*shade)*vec3(.91,.955,1.)*response;
  return mix(lit,lit*clamp(gain,.34,1.86)+glint,visible);
}
`

export const fabricVertexPars=`
attribute float fabricType;
varying float vFabric;
`
export const fabricVertex=`
vFabric=fabricType;
`
export const fabricFragmentPars=`
varying float vFabric;
`
export const fabricFragment=`
float textileSize=max(.12,length(fwidth(vSkin))*.61);
if(vFabric>.5&&vFabric<5.5){
  outgoingLight=textile(outgoingLight,diffuseColor.rgb,floor(vFabric+.5),vSkin,
    normal,normalize(vViewPosition),portraitKey,visibility,textileSize);
  float edgeLight=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  outgoingLight+=(1.-portraitSun)*edgeLight*edgeLight*vec3(.085,.051,.029)*smoothstep(.1,.78,normal.x+.46*normal.y);
}else if(vFabric>=5.5){
  // Use the cheek's wrapped key, skylight and complexion fill. Keep the
  // vertex shading around the webbing and nails in both colour passes.
  float night=1.-portraitSun;
  float wrap=clamp(.55+.45*cosine,0.,1.);
  wrap*=mix(1.,.81+.19*smoothstep(-.32,.82,cosine),night);
  vec3 sky=mix(vec3(.184,.225,.335),vec3(.449,.462,.491),portraitSun);
  vec3 key=mix(vec3(.522,.39,.32),vec3(.692,.659,.65),portraitSun);
  float through=.72*night*(1.-smoothstep(-.4,.67,cosine));
  vec3 diffuseWrap=vec3(wrap)+vec3(.091,.017,-.021)*through;
  vec3 light=sky*(.967+.181*normal.y)+key*diffuseWrap*(.476+.524*visibility);
  float fill=1.-smoothstep(.032,.25,dot(faceTint,vec3(.21,.72,.07)));
  vec3 pigment=diffuseColor.rgb*mix(vec3(.96,1.071,1.26),vec3(1.147,1.331,1.65),fineSkin);
  outgoingLight=pigment*(light+fill*(vec3(.098,.087,.102)+.18*wrap));
  float tint=cosine*.78+.17*normal.y+.11*visibility;
  float band=smoothstep(-.37+.19*portraitStyle,.57-.16*portraitStyle,tint);
  vec3 shadow=mix(vec3(.346,.35,.414),vec3(.61,.495,.565),portraitSun);
  vec3 lamp=mix(vec3(.695,.641,.712),vec3(1.069,1.061,1.024),portraitSun);
  vec3 hand=diffuseColor.rgb*mix(vec3(.985,1.016,1.045),vec3(1.028,1.098,1.186),fineSkin);
  float style=.58*portraitStyle*(.48+.52*portraitStyle)*(1.-.38*night);
  outgoingLight=mix(outgoingLight,hand*mix(shadow,lamp,.62*band+.38*wrap),style);
  // The face atlas contributes a broad falloff as well as local colour.
  // Match that diffuse level without projecting the face onto the hands.
  outgoingLight*=mix(vec3(.93),vec3(.697,.684,.731),night);
  float knuckle=exp(-pow(abs(vSkin.y+862.)*.095,2.));
  outgoingLight*=vec3(1.,1.-.072*knuckle,1.-.043*knuckle);
  outgoingLight*=1.+.066*nap(vSkin.xy)*(1.-smoothstep(.5,1.88,textileSize));
}
`
