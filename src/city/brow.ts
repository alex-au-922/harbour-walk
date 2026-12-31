// The portrait shader supplies the lighting, dye and atlas. Extract
// coverage only, so a new hair colour never picks up the source skin.
export const browShader=`
if(vFeature.x>2.5){
  float u=vFeature.y,v=vFeature.z;
  float opacity;
  if(skinReady>.5 && vSkinUV.x>0. && vSkinUV.y>0.){
    // The original arch is already on the face. Only loose hairs
    // should cast a second stroke over it.
    if(naturalBrow>.5)discard;
    vec3 albedo=pigmentAt(vSkinUV);
    // The two source strips have different exposure and hair density.
    // The red channel separates the warm brow ridge from the dark hairs.
    float fine=step(.5,vSkinUV.x);
    float temple=smoothstep(.61,.98,u);
    float socket=(1.-smoothstep(.09,.42,u))*(1.-v);
    float bare=mix(.654-.076*temple-.087*socket,.719-.042*temple,fine);
    float root=mix(.177,.337,fine);
    float layer=dot(albedo,vec3(.76,.2,.04));
    float strands=clamp((bare-layer)/(bare-root),0.,1.);
    float ends=smoothstep(.0,.128,u+.025*(v-.5))*(1.-smoothstep(.88,1.,u));
    float border=smoothstep(.0,.192,min(v,1.-v));
    // The thicker source has a particularly dark knot at its inner end.
    float density=mix(.842+.28*smoothstep(.17,.68,u),1.,fine);
    opacity=min(.97,strands*density)*ends*border;
  }else{
    // Procedural fibres are also available before the atlas is ready.
    float lateral=(.44-.235*smoothstep(.64,1.,u))*(.79+.21*smoothstep(.0,.21,u));
    float dir=mix(.031,.54,smoothstep(.035,.68,u));
    float shaft=u-dir*(v-.55)*.34;
    float seed=step(0.,vSkin.x)*12.65;
    float clump=portraitNoise(vec2(shaft*25.+seed,v*1.54));
    float grain=portraitNoise(vec2(shaft*128.+seed,v*2.7+clump));
    float control=1.-smoothstep(.01,.077,fwidth(u));
    float edge=abs(v-.51)+(.45-clump)*.112;
    float coverage=(1.-smoothstep(.34*lateral,lateral+.114,edge))*
      smoothstep(.0,.11,u+.045*(grain-.49))*(1.-smoothstep(.832,1.,u));
    opacity=clamp(coverage*(.943+.19*(clump-.5)+.374*(grain-.5)*control),0.,1.);
  }
  if(opacity<.123)discard;
  vec3 incident=clamp(outgoingLight/max(diffuseColor.rgb,vec3(.009)),vec3(.09),vec3(1.24));
  vec3 base=faceTint*incident*mix(vec3(.678,.56,.526),vec3(.796,.739,.737),skinReady);
  outgoingLight=mix(base,outgoingLight*vec3(.84,.813,.91),pow(smoothstep(.038,1.,opacity),.67));
`
