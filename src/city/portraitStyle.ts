// Viewer-specific rendering, never sent with the player's look. The
// wardrobe, normal walk, group shots and portrait all read this uniform.
export const portraitStyle={value:0}

// Preserve head proportions at every draw distance. Both meshes are
// skinned in millimetres relative to the same orbital centre. The face
// controls and the viewer's grade therefore have the same meaning.
export const faceFit=`
// A swept arc through outer corners reads better than making the entire
// eyeball rounder. Use the same local millimetre space for the eyelid,
// ball, lash roots, lips and nearby cheek. No change to the saved look.
if(portraitStyle>0. && vSkin.y> -153. && vSkin.y<44. && vSkin.z< -12.){
  float a=abs(vSkin.x);
  float y=vSkin.y;
  float side=sign(vSkin.x);
  float front=smoothstep(48.,82.,-vSkin.z);
  float across=1.-smoothstep(50.,68.,a);
  float gain=portraitStyle*(1.52-.52*portraitStyle);
  float fade=smoothstep(-153.,-119.,y)*(1.-smoothstep(20.,44.,y));
  vec2 p=vec2(a-31.,y+1.);
  float orbit=front*(1.-smoothstep(15.,26.,abs(p.x)))*(1.-smoothstep(7.,17.,abs(p.y)));
  float high=smoothstep(12.,18.,faceShape.x-faceShape.y);
  float open=mix(.068,.026,fineSkin)-.039*high-.047*portraitMatch*fineSkin;
  // Clear the upper lid from the pupil, leaving the corners and
  // eyeball in place. Wide aperture presets need less extra lift.
  float lift=mix(.155,.217,fineSkin)*portraitMatch*(1.-.69*high);
  float aperture=lift*(p.y+.25)*(1.-smoothstep(7.,14.7,abs(p.x)));
  aperture*=1.-smoothstep(6.,13.,abs(p.y));
  float relaxed=1.-portraitMatch;
  float sweep=relaxed*smoothstep(5.,15.,p.x)*(.43+.16*fineSkin);
  float roundInner=relaxed*.65*(1.-smoothstep(0.,8.,abs(p.x+7.)))*smoothstep(.75,4.,-p.y);
  vec3 change=vec3(orbit*p.x*mix(.064,mix(.19,.127,fineSkin),portraitMatch),orbit*(aperture+open*p.y+(.026-.005*fineSkin-.02*portraitMatch*fineSkin)*p.x+sweep-roundInner),0.);
  // Slightly shorter lower third, eased through the cheek and jaw.
  float lower=smoothstep(38.,83.,-y);
  float arch=1.-smoothstep(0.,35.,abs(y+81.));
  float edge=smoothstep(27.,56.,a)*smoothstep(12.,46.,-vSkin.z);
  // Rounded sculpts retain the width the player selected at the jaw.
  change.x-=edge*(arch*5.28+2.5*lower)*(1.-.44*fineSkin)*(1.-.79*roundJaw);
  change.y+=lower*smoothstep(19.,68.,-vSkin.z)*(2.5-1.07*fineSkin+portraitMatch*2.6);
  // Keep a small amount of natural volume at the nose tip.
  vec2 q=vec2(a/16.,(y+38.)/14.);
  float tip=exp(-dot(q,q))*front;
  change+=tip*vec3(-.092*a,-.94,1.05);
  vec2 band=vec2(max(0.,a-22.)/18.,(y+faceShape.w)/15.);
  float lips=front*exp(-dot(band,band));
  float smirk=1.-smoothstep(.32,4.24,faceShape.z);
  float corner=smoothstep(10.,27.,a);
  float rest=1.-smoothstep(4.55,6.5,faceShape.z);
  // The soft oval's own lip line already rises towards both ends.
  float gentle=fineSkin*portraitMatch*rest*(1.-smirk);
  change.y+=lips*((1.68+1.53*fineSkin+.98*smirk-1.28*gentle)*(1.-.79*relaxed)*corner+1.52+.34*fineSkin);
  // Shrink the over-wide lip fan while leaving room for a grin.
  change.x-=lips*a*(.047+.031*fineSkin)*max(rest,.64*relaxed);
  transformed+=.001*gain*fade*vec3(change.x*side,change.yz);
}
`

export const liveVertexPars=`
attribute float walkRegion;
uniform float portraitStyle,portraitMatch,fineSkin,roundJaw;
uniform vec4 faceShape;
varying float vRegion;
`
export const liveVertex=`
vRegion=walkRegion;
${faceFit}
`
export const liveFragmentPars=`
uniform float portraitStyle,portraitSun;
uniform vec3 faceTint,irisTint;
uniform vec4 faceShape;
varying float vRegion;
`

// A two-pixel iris loses most of its colour if the vertex highlights are
// sampled literally. Integrate the pupil and catchlight over a pixel and
// keep the pen line darker than the whites. Stay in linear light.
export const liveFragment=`
if(portraitStyle>0.){
  vec3 viewRay=normalize(vViewPosition);
  float forward=clamp(dot(normal,viewRay),0.,1.);
  float turn=1.-smoothstep(.016,.41,forward);
  vec3 light=normalize(vec3(-.42,.66,.59));
  float level=dot(normal,light);
  float band=smoothstep(.025,.345,level);
  vec3 dusk=mix(vec3(.44,.42,.61),vec3(.86,.88,.96),portraitSun);
  vec3 glow=mix(vec3(.82,.69,.72),vec3(1.18,1.12,1.06),portraitSun);
  vec3 ink=vec3(.022,.014,.03);
  vec3 paint=outgoingLight;
  if(vRegion>.5&&vRegion<1.5||vRegion>5.5&&vRegion<6.5){
    float x=abs(vSkin.x),y=vSkin.y;
    float front=smoothstep(28.,84.,-vSkin.z);
    float cheek=front*exp(-dot((vec2(x,y)-vec2(41.,-25.))/vec2(23.,16.),(vec2(x,y)-vec2(41.,-25.))/vec2(23.,16.)));
    float lipAxis=y+faceShape.w+.83-.63*faceShape.z*smoothstep(11.,26.,x);
    float lips=front*(1.-smoothstep(.5,1.25,length(vec2(x/25.,lipAxis/8.2))));
    float hairline=front*smoothstep(9.,57.,y);
    float neck=smoothstep(80.,144.,-y)*(1.-step(5.5,vRegion));
    float eyelid=front*(1.-smoothstep(4.,12.,abs(y-2.)))*smoothstep(10.,23.,x)*(1.-smoothstep(43.,54.,x));
    vec3 skin=faceTint*vec3(1.044,1.171,1.338);
    vec3 fill=mix(dusk*vec3(.8,.66,.66),glow,.19+.65*smoothstep(-.39,.54,level));
    vec3 drawn=skin*fill*(1.-.113*hairline-.13*eyelid-.29*neck);
    drawn*=vec3(1.)+vec3(.086,-.15,-.111)*cheek*mix(.36,1.,portraitSun);
    drawn*=mix(vec3(1.),vec3(.86,.4,.49),lips);
    float shade=dot(diffuseColor.rgb,vec3(.22,.72,.06))/max(.026,dot(faceTint,vec3(.22,.72,.06)));
    float focus=1.-smoothstep(.15,.76,shade);
    paint=mix(drawn,outgoingLight,.19+.53*max(lips,focus));
    paint*=1.-vec3(.22,.31,.28)*turn;
    paint*=mix(vec3(.668,.839,.868),vec3(1.),portraitSun);
  }else if(vRegion>1.5&&vRegion<2.5){
    vec2 iris=(vSkinUV-.5)*vec2(5.45,5.79);
    float radius=length(iris);
    float aa=clamp(.44*fwidth(radius),.02,.61);
    float white=smoothstep(.984-aa,1.054+aa,radius);
    float lower=1.-smoothstep(-.73,.22,iris.y);
    float pupil=1.-smoothstep(.36-aa,.44+aa,radius);
    vec3 dyed=mix(irisTint*(1.05+1.71*lower)+vec3(.015,.009,.019),ink,max(pupil,smoothstep(.72,.955,radius)));
    float glint=1.-smoothstep(.14-aa,.177+aa,length(iris-vec2(.25,.17)));
    paint=mix(dyed,vec3(.75,.702,.682),white)+vec3(.85,.901,1.)*glint;
    paint*=mix(dusk,glow,.62)*(1.-.26*smoothstep(.24,.91,iris.y));
  }else if(vRegion>2.5&&vRegion<4.5){
    paint=mix(ink,outgoingLight,.43);
  }else if(vRegion>4.5&&vRegion<5.5){
    float streak=1.-smoothstep(.01,.25,abs(level-.57));
    paint=mix(outgoingLight,diffuseColor.rgb*mix(dusk*.63,glow,band),.43);
    paint+=vec3(.055,.048,.068)*streak*(1.-turn)+vec3(.006,.004,.009);
    paint*=1.-.49*turn;
  }else{
    // Clear planes in the folds and a thin silhouette from the view angle.
    vec3 folded=diffuseColor.rgb*mix(dusk*.64,glow*.95,band);
    paint=mix(outgoingLight,folded,.49)+.009*pow(max(level,0.),12.);
    paint*=1.-.44*turn;
  }
  outgoingLight=mix(outgoingLight,paint,portraitStyle);
}
float clothSize=max(.12,length(fwidth(vSkin))*.61);
if(vRegion>6.5){
  vec3 keyDirection=normalize(vec3(-.42,.66,.59));
  outgoingLight=textile(outgoingLight,diffuseColor.rgb,floor(vRegion-5.5),vSkin,
    normal,normalize(vViewPosition),keyDirection,.79,clothSize);
}
`
