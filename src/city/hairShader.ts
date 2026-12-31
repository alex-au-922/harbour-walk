// Portrait-only coordinates run across the fibres in millimetres, along
// the lock from root to tip and along its tangent. Zero marks non-hair.
// Each continuous strip lives within a single u range. Alongside the
// regular fibres, 2500 marks hanging ends, 3000 layered tips, 8000 a translucent hairline,
// 9000 side sections, 10000 baby hairs, 12000 loose temple strands
// and a 14000 offset on combed guide strips. Short forelocks start at 22000.
// Loose waves use 25000 for layered locks and 27000 for fine strands.
// Broad ribbons use 30000 for locks, 32200 for the continuous section
// underneath, and 33000 for the loose hairs at the edges.
export const hairVertexPars=`
attribute vec3 hairFlow;
varying vec3 vHairFlow;
varying vec3 vHairTangent;
`
export const hairVertex=`
vHairFlow=vec3(hairFlow.xy,step(.5,hairFlow.z)+floor(hairFlow.z/2097152.));
vec3 fibre=mod(floor(hairFlow.z*vec3(1.,1./128.,1./16384.)),128.)-64.;
#ifdef USE_SKINNING
  fibre=mat3(skinMatrix)*fibre;
#endif
vHairTangent=normalMatrix*fibre;
`
export const hairFragmentPars=`
uniform sampler2D strandAtlas;
uniform float strandReady;
varying vec3 vHairFlow;
varying vec3 vHairTangent;
float fibreGrain(float x, float footprint){
  vec2 cell=floor(x)+vec2(0.,1.);
  vec2 h=fract(cell*vec2(.1031));
  h*=h+33.33;
  h=fract(h*(h+h))-.5;
  float f=fract(x);
  return mix(h.x,h.y,f*f*(3.-2.*f))/(1.+footprint*footprint);
}
`
export const hairFragment=`
vec2 span=max(vec2(.045),fwidth(vHairFlow.xy*vec2(1.,174.)));
float fibrePixel=span.x;
if(vHairFlow.x>=30000.){
  // Retain a full, opaque centre. Break the silhouette only along outer
  // fibres, where a tint from the skin softens the gaps between strands.
  bool single=vHairFlow.x>=33000.;
  bool bandRoot=!single&&vHairFlow.x>=32200.;
  float strip=floor((vHairFlow.x-30000.)/64.);
  float q=single||bandRoot?0.:(vHairFlow.x-30032.-64.*strip)/24.;
  float t=vHairFlow.y;
  bool fringe=!single&&strip>=16.&&strip<24.;
  float seed=bandRoot?.37:fract(strip*.61803);
  float u=vHairFlow.x-30000.;
  float bend=.66*sin(6.5*t+13.*seed)+.23*sin(10.6*t+.03*u);
  float bundle=fibreGrain(.116*u+.23*bend,.103*fibrePixel);
  float strand=fibreGrain(.78*u+.48*bend,.57*fibrePixel);
  float fine=fibreGrain(1.7*u+bend,1.34*fibrePixel);
  float grain=0.;
  if(!single&&!bandRoot&&strandReady>.5){
    float dir=mod(strip,2.)>.5?1.:-1.;
    vec2 coord=vec2(.25+(.089*(seed-.5)+q*.089)*dir,.06+.335*t);
    if(fringe)coord=vec2(.75+q*.091*dir,.04+.369*t);
    float sampleHair=texture2D(strandAtlas,coord).r;
    float mean=fringe?.44-.299*t:.51-.178*t;
    grain=clamp((sampleHair-mean)*2.34,-1.,1.);
  }
  float tip=smoothstep(.49,.97,t);
  float edge=smoothstep(.37,1.,abs(q));
  float cut=.47*bundle+.57*strand+.41*fine+.54*grain;
  float see=0.;
  if(single){
    // Unit-width cards turn into disconnected dots below half a pixel.
    // Ease the contrast down first where the hair lies over the brow.
    if(fibrePixel>1.82)discard;
    see=.07+.20*smoothstep(.45,.89,t)+.39*smoothstep(.72,1.82,fibrePixel);
  }else if(!bandRoot){
    float density=1.-.88*edge-.71*tip+cut;
    if(fringe){
      float split=fibreGrain(.2*u+.22*bend,.135*fibrePixel);
      density=.47-.47*edge-.34*tip+.82*split+.78*cut;
    }
    if(density<.23)discard;
    see=(fringe?.075:.0)+.24*(1.-smoothstep(.18,.83,density));
    see+=.26*(1.-smoothstep(.23,.49,density));
  }
  vec3 axis=vHairTangent*inversesqrt(max(dot(vHairTangent,vHairTangent),.0001));
  vec3 eye=normalize(vViewPosition);
  float facing=clamp(dot(normal,eye),0.,1.);
  float light=smoothstep(-.34,.94,dot(normal,portraitKey))*(.32+.68*visibility);
  float tilt=dot(axis,normalize(eye+portraitKey))+.044*bundle+.018*strand;
  float lobe=exp2(-25.*(tilt+.038)*(tilt+.038));
  float scatter=exp2(-10.*(tilt-.25)*(tilt-.25));
  float roots=.45+.55*smoothstep(.025,.27,t);
  if(bandRoot)roots*=.73+.16*smoothstep(.02,.32,t);
  float band=1.-.47*q*q;
  float textureWeight=1.-.17*portraitStyle;
  float pattern=.52*bundle+.49*strand+.72*fine+.38*grain;
  float sheen=max(.08,1.+textureWeight*(.91*bundle+1.1*strand+1.6*fine+.93*grain));
  vec3 body=mix(outgoingLight,diffuseColor.rgb*vec3(.69,.7,.79)*(.71+.63*light),.51);
  body*=vec3(.75,.76,.88)*max(.28,1.+textureWeight*pattern);
  float gloss=(.002+.051*lobe+.012*scatter)*(.27+.73*light);
  float rim=(1.-facing)*(1.-facing)*(.25+.75*visibility);
  gloss+=rim*(.019+.088*light);
  float bright=smoothstep(.133,.38,strand+.37*grain+.22*fine);
  gloss+=(.015+.043*lobe+.015*light)*bright;
  if(single)gloss=(gloss+.009+.012*light)*(1.-.48*smoothstep(.73,1.82,fibrePixel));
  gloss*=1.-.36*smoothstep(10.,61.,vSkin.z);
  outgoingLight=roots*band*(body+vec3(.95,.88,1.04)*gloss*sheen);
  float brow=(1.-smoothstep(37.,71.,vSkin.y))*smoothstep(69.,98.,-vSkin.z);
  float skin=brow*(1.-smoothstep(49.,74.,abs(vSkin.x)));
  outgoingLight=mix(outgoingLight,faceTint*vec3(.84,.9,1.04)*(.51+.24*light),skin*see);
}else if(vHairFlow.z>.5){
  bool brushed=vHairFlow.x>=14000.;
  bool waveLock=vHairFlow.x>=25000.;
  bool flyaway=vHairFlow.x>=27000.;
  bool forelock=vHairFlow.x>=22000.&&!waveLock;
  float u=vHairFlow.x-(flyaway?15000.:waveLock?22000.:forelock?19000.:brushed?14000.:0.), t=vHairFlow.y;
  float wave=.69*sin(8.2*t+.087*u)+.19*sin(19.4*t-.124*u);
  float group=fibreGrain(.104*u+.14*wave,fibrePixel*.104);
  float strand=fibreGrain(.56*u+wave,fibrePixel*.48);
  float fine=fibreGrain(1.76*u+1.39*wave,fibrePixel*1.41);
  float variation=max(.21,1.+.52*group+.89*strand+1.2*fine);
  // Map one continuous lock to a crop of the density atlas. The
  // split fringe and side tendrils have naturally spaced, tapering ends.
  float fibreLight=0., ridge=0.;
  if(waveLock&&vHairFlow.z>2.5&&strandReady>.5){
    float strip=floor((vHairFlow.x-25000.)/64.);
    float across=(vHairFlow.x-25032.-64.*strip)/48.;
    float seed=fract(strip*.61803);
    float direction=mod(strip,2.)>.5?1.:-1.;
    vec2 coord=vec2(.25+(.106*(seed-.5)+across*.144)*direction,.053+.361*t);
    if(strip>=16.)coord=vec2(.75+across*.204*direction,.032+.373*t);
    if(strip>=24.)coord=vec2(.75+across*.113*direction,.541+.382*t);
    float density=texture2D(strandAtlas,coord,-.12).r;
    float mean=strip<16.?.53-.226*t:strip<24.?.455-.313*t:.273-.1*t;
    fibreLight=clamp(2.66*(density-mean),-.86,1.19);
    ridge=1.-4.*across*across;
    variation*=max(.25,.86+.42*fibreLight+.18*ridge);
  }
  float rootTint=0.;
  if(vHairFlow.z>2.5){
    float coverage=(vHairFlow.z-3.)*.2;
    float breakup=.12*group+.27*strand+.18*fine+.054*sin(37.*t+.73*u);
    if(u>=8000.&&u<10000.){
      // The first few millimetres let skin show between fine, uneven
      // roots. The coverage is stored on each row of the fitted scalp.
      float split=fibreGrain(.37*u+.77*wave,.32*fibrePixel);
      breakup+=.25*split+.14*strand+.12*fine;
      if(u<9000.&&t<.51){
        // At the edge of a fitted scalp a hard cutoff would leave a row
        // of broad teeth. Keep the tapered ends subpixel and let the
        // shadowed skin colour show through the finest part of each one.
        float tip=fibreGrain(.77*u+.19*wave,.58*fibrePixel);
        float strandEnd=.16*strand+.65*fine+.41*tip+.113*group+.081*split;
        float density=coverage+strandEnd*smoothstep(.07,.49,coverage);
        density*=.77+.23*smoothstep(.06,.28,abs(dot(normal,normalize(vViewPosition))));
        rootTint=.884*smoothstep(.105,.94,density);
        breakup=density-coverage-.035;
      }else if(u<9000.){
        // On a short nape the lower return rolls into the neck. Avoid
        // clipping long, horizontal marks into those foreshortened roots.
        float nape=smoothstep(-7.,9.,vSkin.z)*(1.-smoothstep(-7.,6.,vSkin.y));
        coverage-=.143*nape*smoothstep(22.,46.,-vSkin.y);
        breakup*=1.-.94*nape;
        if(vSkin.z< -24.){
          // Let the roots overlap under the temple, thinning at the lobe.
          float roots=smoothstep(59.,65.,abs(vSkin.x))*smoothstep(-33.,-14.,vSkin.y);
          coverage-=.21*roots;
          breakup*=1.-.35*roots;
          float taper=smoothstep(4.,23.,-vSkin.y);
          breakup+=taper*(.68*fine+.43*strand+.38*split);
        }
        float density=max(0.,coverage+.84*breakup+.09*group);
        rootTint=min(.66,.72*density*density);
      }
      variation=max(.38,1.+.11*group+.12*split+.44*strand+.82*fine);
    }else if(u>=2400.&&u<3000.){
      float split=fibreGrain(1.12*u+.86*wave,.74*fibrePixel);
      breakup=(.12*group+.34*strand+.63*split+.71*fine)*smoothstep(.0,.62,coverage);
    }else if(u>=3000.){
      // Softer edges on the free-hanging layers. Low-frequency separation
      // survives even when several strands fall inside the same pixel.
      float split=fibreGrain(.29*u-.38*wave,.25*fibrePixel);
      breakup+=.31*split+.21*strand+.16*fine+.063*sin(.48*u+7.*t);
      coverage+=.151*smoothstep(.42,.97,t)+.22*(1.-smoothstep(.12,.39,t));
      variation*=1.+.49*split;
      if(brushed)breakup+=.31*fine+.22*strand+.071*sin(.64*u+3.4*t);
      if(waveLock){
        float comb=fibreGrain(.41*u+.095*wave,.32*fibrePixel);
        float taper=smoothstep(.42,.89,t);
        float overBrow=(1.-smoothstep(11.,62.,vSkin.y))*smoothstep(66.,91.,-vSkin.z);
        float tendril=smoothstep(60.,79.,abs(vSkin.x))*(1.-smoothstep(-17.,7.,vSkin.y));
        breakup=breakup*.34+comb*(.45+.22*taper)+.072*strand-.38*fibreLight;
        coverage-=.075-.028*taper+.21*tendril;
        breakup*=1.-.68*tendril;
        rootTint=.41*overBrow*smoothstep(.31,.79,coverage+breakup);
        if(vHairFlow.x>=26024.&&vHairFlow.x<26536.)
          rootTint+=.15*overBrow*max(.21,.75-fibreLight);
      }
      if(forelock){
        float wisps=fibreGrain(.71*u+.09*wave,.38*fibrePixel);
        breakup+=.43*wisps+.34*strand;
        // Keep a continuous taper on the long strands beside the cheek.
        float lock=smoothstep(50.,60.,abs(vSkin.x))*(1.-smoothstep(-17.,22.,vSkin.y));
        breakup*=1.-.81*lock;
        coverage-=.16*lock;
        rootTint=.32*smoothstep(.15,.81,coverage+breakup)*smoothstep(.32,.8,t)
          *(1.-smoothstep(41.,60.,abs(vSkin.x))*smoothstep(4.,24.,vSkin.y));
        rootTint+=.59*lock*smoothstep(.53,.93,t);
      }
    }
    if(coverage+breakup>.79)discard;
  }else if(vHairFlow.z>1.5){
    // Stagger individual tips. The mass underneath stays opaque so we can
    // cover the silhouette with the same depth pass as the body.
    float end=u>=12000. ? .975 : .81+.3*group+.42*strand+.26*fine;
    if(t>end) discard;
    variation*=.87+strand*.41;
  }
  if(u>=10000.){
    float pixels=1./fibrePixel;
    // Fine roots against the forehead break into dots before longer
    // temple strands do. Fade each at its own projected width.
    float profile=smoothstep(48.,61.,abs(vSkin.x))*(1.-smoothstep(11.,36.,vSkin.y));
    if(pixels<(flyaway?.55:mix(u<12000. ? .59 : .46,.98,profile)))discard;
    // A strand narrower than a pixel should blend with its local scalp.
    // Vary the skin contribution along it to avoid hard, isolated dots.
    if(u<12000.)rootTint=.012+.72*(1.-smoothstep(.34,.81,t));
    else{
      // The upper wisps rest on dark hair. Fade fine tips against
      // the brow and cheeks without brightening the hair over the ear.
      float loose=smoothstep(-7.,27.,-vSkin.y);
      float brow=smoothstep(73.,97.,-vSkin.z)*(1.-smoothstep(49.,73.,vSkin.y));
      float temple=smoothstep(43.,58.,-vSkin.z)*(1.-smoothstep(2.,27.,vSkin.y));
      rootTint=.012+.012*strand+loose*(.045+.16*smoothstep(.38,.91,t))+.133*brow;
      rootTint+=temple*(.135+.22*smoothstep(.5,.95,t));
      float thin=1.-smoothstep(.42,1.46,pixels);
      rootTint=mix(rootTint,.74,thin*max(max(.81*brow,temple),smoothstep(-16.,5.,-vSkin.y)));
      rootTint=mix(rootTint,.9,profile*(1.-smoothstep(.93,1.74,pixels)));
      if(flyaway)rootTint*=.78*smoothstep(1.,26.,61.-vSkin.y)*smoothstep(51.,94.,-vSkin.z);
    }
  }
  vec3 dye=mix(vec3(.61,.61,.65),vec3(1.08,1.01,.94),smoothstep(0.,.68,t));
  // Anisotropic highlights turn with the skinned lock and its moving tip.
  vec3 axis=vHairTangent*inversesqrt(max(dot(vHairTangent,vHairTangent),.0001));
  vec3 eye=normalize(vViewPosition);
  vec3 key=portraitKey;
  float facing=max(0.,dot(normal,key))*(.21+.79*visibility);
  float tilt=dot(axis,normalize(eye+key))+.122*group+.076*strand+.053*fine;
  float lobe=exp2(-82.*(tilt+.042)*(tilt+.042));
  float scattering=exp2(-23.*(tilt-.12)*(tilt-.12));
  float shimmer=(.001+.028*lobe+.016*scattering)*facing*max(.04,1.+1.21*strand+.92*fine);
  if(u>=3000.&&u<8000.){
    // Light scatters through the thinnest locks, giving a warm highlight
    // along the separated tips. Limit it on dark and back-facing roots.
    float taper=smoothstep(.42,.96,t);
    float fringe=u>=5400.?1.:max(0.,vHairFlow.z-3.)*.2;
    float lift=(.32+.68*visibility)*(.68+.32*facing);
    float scatteringStrength=lift*(.35+.65*taper)*fringe;
    if(brushed)scatteringStrength*=.27+.45*taper;
    shimmer+=scatteringStrength*(.008+.021*scattering);
    variation=mix(variation,1.21,.36*scatteringStrength);
  }
  if(u>=8000.)shimmer*=max(.16,.49+.3*strand+.73*fine+.13*group);
  if(brushed||(u>=8000.&&u<10000.)){
    // Offset the fine highlights across the lock. Preserve the broad
    // specular lobe when neighbouring fibres are narrower than a pixel.
    float thread=fibreGrain(1.16*u+.81*wave+.24*sin(17.*t+.107*u),.72*fibrePixel);
    float glint=smoothstep(.01,.33,thread+.15*strand);
    variation*=max(.26,.88+.91*thread+.29*fine);
    shimmer+=(.0049+.012*scattering+.004*facing)*glint;
  }
  if(u<0.){
    // Clipped hair breaks into short marks, especially close to the ear.
    float grain=fibreGrain(.91*u+floor(t*86.)*7.41,fibrePixel*.91);
    float stubble=fibreGrain(91.*t+3.56*floor(u),span.y*.52);
    variation=max(.16,.84+1.07*grain+.94*stubble+.21*group);
    shimmer*=.17;
  }
  vec3 inkLight=outgoingLight*dye*(1.+.4*group+.23*strand);
  float stroke=smoothstep(.56,.83,lobe+.31*group)*smoothstep(.03,.55,facing);
  inkLight+=vec3(.011,.009,.015)+vec3(.044,.039,.056)*stroke+vec3(.011,.012,.017)*scattering*facing;
  outgoingLight=mix(outgoingLight*dye*variation+vec3(1.,.945,.907)*shimmer,inkLight,.76*portraitStyle);
  if(waveLock){
    float sheen=.44*strand+.27*fine+.22*group+.79*fibreLight;
    float crest=smoothstep(.015,.31,t)*(.49+.51*ridge);
    float side=1.-smoothstep(.16,.79,dot(normal,eye));
    float glimmer=max(0.,sheen+.33)*(.38+.62*facing)*(.36+scattering);
    outgoingLight*=max(.27,.83+.58*sheen)*(.45+.69*crest);
    outgoingLight+=vec3(.052,.046,.058)*glimmer*(.48+.74*crest);
    outgoingLight+=vec3(.097,.087,.096)*side*side*(.12+max(0.,sheen))*(.5+.5*visibility);
    float glint=smoothstep(.087,.35,fibreGrain(.91*u+.135*wave,.51*fibrePixel)+.26*fibreLight);
    float bounceLight=smoothstep(41.,82.,abs(vSkin.x))*(1.-smoothstep(84.,120.,vSkin.y));
    outgoingLight+=vec3(.095,.083,.108)*glint*(.42+.58*crest)*(.28+.69*facing+.29*bounceLight);
    if(flyaway)outgoingLight+=vec3(.032,.028,.031)*(.42+.58*facing)*smoothstep(4.,71.,vSkin.y);
    outgoingLight*=.55+.45*smoothstep(.04,.31,t);
  }else if(u>=8000.&&u<9000.){
    float part=smoothstep(65.,85.,vSkin.y)*(1.-smoothstep(19.,43.,abs(vSkin.x)));
    outgoingLight*=1.-part*(.65-.36*strand-.27*fine);
  }
  float bounce=.42+.27*facing;
  if(u>=8000.&&u<9000.&&t<.51){
    bounce=.447+.418*smoothstep(-.24,.87,dot(normal,key))*(.62+.38*visibility);
  }
  outgoingLight=mix(outgoingLight,faceTint*vec3(.965,1.048,1.143)*bounce,rootTint);
}
`
