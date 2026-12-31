import {DataTexture,LinearFilter,type BufferGeometry} from 'three'
import {browShader} from './brow.ts'
import {faceFit} from './portraitStyle.ts'

// Unwrap the forehead using the same cylindrical millimetres as the skin
// grain. One texel spans 1.5 mm. This is baked once per portrait shape.
const width=144,height=96
export function fringeShade(geometry:BufferGeometry){
  const {position,hairFlow,faceData}=geometry.attributes
  const indices=geometry.index!.array
  const points=new Float32Array(position.count*4)
  const radii=new Float32Array(width*height)
  const image=new Uint8Array(width*height*4)
  for(let i=0;i<position.count;i++){
    const hair=hairFlow.getZ(i),skin=faceData.getX(i)===1
    if(!hair&&!skin)continue
    const x=position.getX(i)*1000,y=position.getY(i)*1000-1601,z=9-position.getZ(i)*1000
    if(y< -54||z< -22)continue
    const j=4*i,edge=Math.floor(hair/2097152)
    points[j]=width*.5+54*Math.atan2(x,z)-.5
    points[j+1]=(y+24)/1.5-.5
    points[j+2]=Math.sqrt(x*x+z*z)
    // Signed coverage distinguishes skin, fine fibres and the partly
    // transparent tips of larger locks. Keep the gaps between strands.
    points[j+3]=skin?-1:edge===1?.22:1-.135*Math.max(0,edge-2)
  }
  // First find the actual skin surface. Then measure the clearance of
  // each hair triangle, fading out the part buried under the scalp.
  for(const skin of [true,false])for(let i=0;i<indices.length;i+=3){
    const a=4*indices[i],b=4*indices[i+1],c=4*indices[i+2]
    const opacity=points[a+3]
    if(!opacity||skin!==(opacity<0)||!points[b+3]||!points[c+3])continue
    const x=points[a],y=points[a+1],bx=points[b],by=points[b+1],cx=points[c],cy=points[c+1]
    const left=Math.max(0,Math.ceil(Math.min(x,bx,cx))),right=Math.min(width-1,Math.max(x,bx,cx))
    const low=Math.max(0,Math.ceil(Math.min(y,by,cy))),high=Math.min(height-1,Math.max(y,by,cy))
    const area=(bx-x)*(cy-y)-(cx-x)*(by-y)
    if(left>right||low>high||Math.abs(area)<.00001)continue
    for(let row=low;row<=high;row++)for(let col=left;col<=right;col++){
      const v=((col-x)*(cy-y)-(row-y)*(cx-x))/area
      const w=((row-y)*(bx-x)-(col-x)*(by-y))/area,u=1-v-w
      if(u<0||v<0||w<0)continue
      const j=row*width+col,r=points[a+2]*u+points[b+2]*v+points[c+2]*w
      if(skin){
        radii[j]=Math.max(radii[j],r)
        continue
      }
      const gap=r-radii[j]
      if(!radii[j]||gap<=-5)continue
      const density=(opacity*u+points[b+3]*v+points[c+3]*w)*255*Math.min(1,(gap+5)/5)
      // Overlap neighbouring depth ranges to avoid steps on curved locks.
      const k=j*4
      image[k]=Math.max(image[k],density*Math.min(1,(10-gap)/6))
      image[k+1]=Math.max(image[k+1],density*Math.min(1,(gap-1)/5,(19-gap)/8))
      image[k+2]=Math.max(image[k+2],density*Math.min(1,(gap-8)/7,(32-gap)/12))
      image[k+3]=Math.max(image[k+3],density*Math.min(1,(gap-17)/10))
    }
  }
  // A narrow penumbra at the roots, a wider one for lifted fringe.
  // Two separable box filters give a tent profile in constant work.
  const scratch=new Uint8Array(image.length)
  function blur(from:Uint8Array,to:Uint8Array,n:number,stride:number,lines:number,step:number){
    for(let channel=0;channel<4;channel++)for(let line=0;line<lines;line++){
      const start=step*line+channel,r=channel+1
      let sum=from[start]*r
      for(let i=0;i<=r;i++)sum+=from[start+i*stride]
      for(let j=0;j<n;j++){
        to[start+j*stride]=Math.round(sum/(2*r+1))
        sum+=from[start+Math.min(n-1,j+r+1)*stride]-from[start+Math.max(0,j-r)*stride]
      }
    }
  }
  for(let i=0;i<2;i++){
    blur(image,scratch,width,4,height,width*4)
    blur(scratch,image,height,width*4,width,4)
  }
  const texture=new DataTexture(image,width,height)
  texture.minFilter=texture.magFilter=LinearFilter
  texture.needsUpdate=true
  return texture
}

// All distances are millimetres in the unposed head. The same landmarks
// survive rotations, skinning, a change of outfit and a change of lens.
export const faceVertexPars=`
uniform float portraitStyle;
attribute vec3 faceData;
attribute vec2 skinUV;
varying vec2 vSkinUV;
varying vec3 vFeature, vSkin;
varying vec2 vFringeLight;
varying vec3 vJawOffset;
uniform vec3 portraitKey;
uniform vec2 earOffset;
uniform float expression,fineSkin,portraitMatch,roundJaw;
uniform vec4 faceShape;
`
export const faceVertex=`
vSkinUV=skinUV;
vFeature=faceData;
vSkin=1000.*(position-vec3(0.,1.601,0.));
vFringeLight=vec2(0.);
vJawOffset=vec3(0.);
${faceFit}
if(faceData.x==2.)vFeature.z+=1000.*(transformed.y-position.y);
// A small smile pulls the cheeks and lower eyelids along with the lip.
// Include the wetline and the tooth arc, leave frames and hair in place.
if(expression>0. && abs(vSkin.x)<72. && abs(vSkin.y+32.)<67. && vSkin.z< -58.){
  vec2 at=vec2(abs(vSkin.x),vSkin.y);
  vec2 cheekDist=(at-vec2(39.,-28.))/vec2(20.,22.);
  vec2 mouthDist=(at-vec2(24.,-67.))/vec2(12.,15.);
  vec2 lidDist=(at-vec2(32.,-5.))/vec2(18.,5.9);
  float corner=exp(-dot(mouthDist,mouthDist));
  float apple=exp(-dot(cheekDist,cheekDist));
  float squint=exp(-dot(lidDist,lidDist));
  float local=expression*smoothstep(58.,86.,-vSkin.z)*(1.-smoothstep(113.,120.,-vSkin.z)*squint);
  transformed+=local*.001*vec3(sign(vSkin.x)*(1.61*corner+.44*apple),
    (-.56+1.04*sign(vSkin.x))*corner+2.03*apple+.54*squint,1.24*corner-1.17*apple);
}
// Resolve both eyes against the actual lens in the local eyeball frame.
// The 11.7 mm lever arm is limited to a comfortable eye rotation. During
// a turn to profile the head takes over the larger part of the turn.
#ifdef USE_SKINNING
// The depth pass skins the original mesh. Project the tapered jaw
// back to that surface for shadows, keeping real occluders intact.
if(faceData.x==1. && vSkin.y< -24.){
  float jaw=smoothstep(24.,42.,-vSkin.y)*smoothstep(13.,27.,abs(vSkin.x));
  vJawOffset=mat3(modelViewMatrix)*(mat3(skinMatrix)*(position-transformed))*jaw;
}
if(faceData.x==1. && vSkin.y> -42. && vSkin.z<0.){
  mat3 head=normalMatrix*mat3(skinMatrix);
  vec3 tangent=normalize(vec3(9.-vSkin.z,0.,vSkin.x));
  vFringeLight=vec2(dot(portraitKey,head*tangent),dot(portraitKey,head[1]));
}
if(faceData.x==2.){
  vec3 center=vec3(sign(position.x)*.031,1.601,-.091);
  vec3 atLens=isOrthographic?vec3(0.,0.,1.):normalize(-(modelViewMatrix*skinMatrix*vec4(center,1.)).xyz);
  mat3 basis=normalMatrix*mat3(skinMatrix);
  vec2 look=vec2(dot(atLens,basis[0]),dot(atLens,basis[1]));
  float forward=-dot(atLens,basis[2]);
  vFeature.yz-=clamp(look,vec2(-.32,-.21),vec2(.32,.26))*11.7*smoothstep(.18,.73,forward);
  // Keep the visual axis just below the centre of the corneal
  // dome. The relaxed upper lid overlaps the top of the iris.
  vFeature.z+=.093+.28*expression+portraitMatch*(.128-0.44*fineSkin);
  // Let the iris settle slightly lower beneath the raised lid. Keep
  // the physical pupil spacing fixed when turning away from the lens.
  float settle=portraitStyle*mix(.64,1.,portraitMatch)*smoothstep(.49,.95,forward);
  vFeature.yz+=settle*vec2(sign(position.x)*(.36-.46*fineSkin),.42+.26*fineSkin);
}
#endif
// Register the inner folds and shading on the original pinna while the
// actual skin, silhouette and normals follow the chosen ear.
if(faceData.x==1. && faceData.y<0.){
  vSkin.xy+=faceData.y*earOffset*vec2(sign(vSkin.x),1.);
  vFeature.y=0.;
}
`
const skinSurface=`
// Raw sRGB photograph in UV space, with both shadows and pigmentation.
// Eyes and brows are separately skinned. Fade out the brow pixels, edge of
// the photograph, temples and neck before relighting in scene space.
uniform sampler2D skinAtlas;
uniform float skinReady,fineSkin;
// Register each of eight base-colour panels to the canonical eyelid,
// nose and lip UVs. Each head shares one chart with its walking mesh.
// Hardware-filtered RG + BA/255 keeps sub-texel precision on WebGL2.
uniform sampler2D castAtlas, castRegistration;
uniform vec2 castCell;
uniform vec3 castGain;
uniform float castReady;
vec2 registeredUV(vec2 uv){
  vec2 panel=clamp(uv*vec2(2.,1.)-vec2(fineSkin,0.),0.,1.);
  vec2 scale=vec2(4.,2.);
  vec2 side=vec2(textureSize(castRegistration,0))/scale;
  vec2 coord=(castCell+(.5+panel*(side-1.))/side)/scale;
  vec4 lut=texture2D(castRegistration,coord);
  return (castCell+lut.rg+lut.ba/255.)/scale;
}
vec3 pigmentAt(vec2 uv){
  if(castReady<.5)return texture2D(skinAtlas,uv).rgb;
  return texture2D(castAtlas,registeredUV(uv)).rgb*castGain;
}
#ifndef WALKING
uniform float naturalBrow;
uniform float portraitMatch;
#endif
varying vec2 vSkinUV;
vec4 skinColour(vec3 localSkin){
  vec2 pixel=vSkinUV*vec2(1774.,887.);
  vec2 origin=mix(vec2(466.,273.),vec2(1341.,315.),fineSkin);
  vec2 pt=pixel-origin;
  float x=abs(pt.x);
  float b=mix(76.,85.,fineSkin);
  float arch=clamp((x-160.)/124.,-1.,1.);
  float height=-b+8.*arch*arch;
  float brow=(1.-smoothstep(28.-6.*fineSkin,46.-5.*fineSkin,abs(pt.y-height)))*
              smoothstep(30.,55.,x)*(1.-smoothstep(287.,333.,x));
  float visibility=skinReady*smoothstep(.0001,.02,vSkinUV.x)*
    smoothstep(39.,73.,-localSkin.z)*(1.-smoothstep(54.,72.,abs(localSkin.x)))*
    smoothstep(9.,63.,pixel.y)*(1.-smoothstep(782.,837.,pixel.y))*
    (1.-smoothstep(265.,319.,x));
  vec3 base=mix(vec3(.783,.611,.529),vec3(.874,.699,.631),fineSkin);
  // The photographed temples include stray dark roots just above
  // the clear forehead. Leave the hairline to the fitted hair mesh.
  visibility*=1.-fineSkin*smoothstep(80.,154.,x-.76*pixel.y)*(1.-smoothstep(104.,172.,pixel.y));
  vec2 sampleUV=vSkinUV;
  #ifndef WALKING
  // Correct the projection of the two native brows at the temples.
  // The free hairs use the same root-to-tail arc in the head mesh.
  if(portraitMatch*naturalBrow>.5){
    float ridge=(1.-smoothstep(22.,48.,abs(pt.y-height)))*
      smoothstep(23.,59.,x)*(1.-smoothstep(277.,312.,x));
    float depth=3.6*smoothstep(33.,58.,abs(localSkin.x));
    vec2 projected=vec2(origin.x,mix(266.6,306.5,fineSkin)+depth)-4.78*localSkin.xy;
    vec2 offset=clamp(projected-pixel,vec2(-21.),vec2(21.));
    sampleUV+=offset*ridge/vec2(1774.,887.);
  }
  #endif
  vec3 sampleRgb=pigmentAt(sampleUV);
  // End the texture inboard of the photographed silhouette. Beyond
  // this zone the reference contains the *other* side of the jaw and
  // its shadow, which must never be projected onto the moving neck.
  float side=max(0.,abs(localSkin.x)-14.);
  float lower=-localSkin.y+side*.73;
  float edge=max(0.,x-61.);
  visibility*=(1.-smoothstep(71.,110.,lower))*
    (1.-smoothstep(642.,773.,pixel.y+.81*edge));
  #ifdef WALKING
    // The live mesh carries its own brow, lip colour and baked ambient
    // occlusion. Resolve the low frequency colour using one texture tap.
    vec3 ratio=clamp(sampleRgb/base,.21,1.27);
    return vec4(ratio*ratio,visibility*(1.-brow));
  #else
  // Keep inherited eyebrow fibres on the natural sculpt. A changed brow
  // instead receives neighbouring clear forehead skin beneath its mesh.
  vec3 clearPatch=pigmentAt(vSkinUV-vec2(0.,.062));
  float ink=brow*(1.-naturalBrow);
  sampleRgb=mix(sampleRgb,clearPatch,ink);
  float inheritedInk=(1.-smoothstep(.25,.82,sampleRgb.r))*brow*fineSkin*naturalBrow;
  sampleRgb*=1.-(.292-.121*portraitMatch)*inheritedInk;

  // Suppress the low-contrast imprint of the source studio on the
  // bridge and T-zone. Preserve changes in hue, freckles and lip folds.
  vec3 low=castReady>.5?textureLod(castAtlas,registeredUV(vSkinUV),3.8).rgb*castGain:
    textureLod(skinAtlas,vSkinUV,4.38).rgb;
  vec3 measure=clamp(sampleRgb/base,.083,1.41);
  vec2 scatter=vec2(pt.x/88.,(pt.y-138.)/72.);
  float litZone=exp(-dot(scatter,scatter))+.54*smoothstep(108.,155.,-pt.y);
  float excess=max(0.,dot(low/base-1.,vec3(.32,.55,.13)));
  measure*=1.-.59*excess*litZone;
  return vec4(pow(measure,vec3(1.93)),visibility);
  #endif
}
`

export const walkingVertexPars=`
attribute vec2 skinUV;
varying vec2 vSkinUV;
varying vec3 vSkin;
`
export const walkingVertex=`
vSkinUV=skinUV;
vSkin=1000.*(position-vec3(0.,1.601,0.));
`
export const walkingFragmentPars=`
#define WALKING
varying vec3 vSkin;
${skinSurface}
`
export const walkingFragment=`
if(vSkinUV.x>0.&&vRegion<1.5){
  vec4 colour=skinColour(vSkin);
  float pigment=.41+.24*fineSkin;
  float lip=1.-smoothstep(1.,8.,abs(vSkin.y+70.));
  diffuseColor.rgb*=mix(vec3(1.),colour.rgb,(pigment-.16*lip)*colour.a);
  vec3 tint=mix(vec3(.90,.958,1.075),vec3(.962,1.078,1.243),fineSkin);
  diffuseColor.rgb*=mix(vec3(1.),tint,skinReady);
}
`

export const faceFragmentPars=`
uniform float portraitStyle;
varying vec3 vFeature,vSkin;
varying vec2 vFringeLight;
varying vec3 vJawOffset;
uniform sampler2D fringeShade,irisAtlas;
uniform float irisReady;
uniform vec2 irisCell;
uniform float skinDetail,expression,irisSize,earAxis;
uniform vec3 faceTint;
uniform vec4 faceShape;

${skinSurface}
float portraitHash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float portraitNoise(vec2 p){
  vec2 f=fract(p), i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(portraitHash(i),portraitHash(i+vec2(1,0)),f.x),
    mix(portraitHash(i+vec2(0,1)),portraitHash(i+1.),f.x),f.y);
}
float lensSpot(vec2 d){
  return exp(-dot(d,d));
}
float crease(float d,float width,float px){
  float size=width+.46*px;
  return exp(-d*d/(size*size))*width/size;
}
`

export const faceFragment=`
float fineMatch=mix(.75,1.,portraitMatch)*fineSkin;
${browShader}}else if(vFeature.x>1.5){
  // The small tear duct and the two eyelid margins have their own UVs.
  // Their colour and highlights stay fixed as the globe rotates.
  float lit=.73+.27*visibility;
  if(vFeature.x<1.94){
    float u=vFeature.y,v=vFeature.z;
    float arc=smoothstep(.07,.37,u)*(1.-smoothstep(.56,.87,u));
    vec3 tissue=mix(faceTint*vec3(.46,.5,.71),vec3(.239,.109,.119),.35);
    if(vFeature.x<1.68){
      float flesh=lensSpot((vec2(u,v)-vec2(.72,.3))/vec2(.32,.23));
      float tear=lensSpot((vec2(u,v)-vec2(.66,.39))/vec2(.074,.067));
      float rim=1.-smoothstep(.17,.75,u);
      outgoingLight=tissue*(.43+.25*flesh+.43*rim)*vec3(1.,.8,.81)+vec3(.46,.43,.455)*tear;
    }else if(vFeature.x<1.82){
      // A concave ribbon of fluid, darker just inside the orbit.
      float bead=portraitNoise(vec2(vSkin.x*1.3,vSkin.y*.77));
      float trough=.42+.53*sin(3.14*v)+.48*smoothstep(.68,1.,v);
      float line=lensSpot(vec2((v-.59-.15*bead)/.184,0.));
      float wet=arc*line*(.06+.26*smoothstep(.36,.74,bead))*(1.+.43*fineMatch);
      float glimmer=.23+.56*crease(u-.36,.084,.01)+.21*crease(u-.62,.052,.01);
      wet*=(1.-.82*smoothstep(.19,.61,fwidth(v)))*mix(glimmer,1.,portraitSun);
      float roots=lensSpot(vec2((v-.82+.057*bead)/.185,0.));
      outgoingLight=tissue*trough*(.49+.51*arc+.055*bead)*(1.-.124*roots)+vec3(.92,.96,1.)*wet;
    }else{
      // A rolled lid above the dark roots. The fold thins at each corner.
      float grain=portraitNoise(vec2(2.1*vSkin.x,vSkin.y));
      float lid=smoothstep(.13,.44,u)*(1.-smoothstep(.55,.85-.04*fineMatch,u));
      float roll=smoothstep(.257-.06*grain+.016*fineMatch,.74,v);
      float fold=lensSpot(vec2((v-.81+.042*grain)/.116,0.));
      float bed=(.35+.58*lid+.07*fineMatch)*(.55+.22*fineSkin+.18*grain)*roll;
      vec3 plate=faceTint*vec3(.73,.81,.86)*(1.-(.19+.42*fineSkin)*fold*lid);
      vec3 liner=mix(vec3(.027,.014,.012),vec3(.068,.032,.02),fineSkin);
      liner+=fineMatch*vec3(.007,.004,.003)*lid;
      outgoingLight=mix(liner*(.86+.28*grain),plate,bed);
      outgoingLight+=tissue*.18*(1.-smoothstep(.17,.36,u));
    }
    if(vFeature.x>1.68){
      vec3 neutral=mix(vec3(.783,.611,.529),vec3(.874,.699,.631),fineSkin);
      vec3 local=pigmentAt(vSkinUV)/neutral;
      vec3 pigment=faceTint*local*local*vec3(.775,.921,1.04);
      float lid=smoothstep(.12,.27,u)*(1.-smoothstep(.68,.87,u));
      // The upper lash band already casts a dark edge. Blend less
      // of the recorded pigment across it on the second portrait.
      float deposit=vFeature.x>1.82?(.85-.28*fineMatch)*smoothstep(.19,.61,v):.38*smoothstep(.09,.75,v);
      outgoingLight=mix(outgoingLight,pigment,deposit*lid*skinReady);
      // Warm skin wraps around the corners. Soften the point where
      // the lash rows, tear duct and the skin of the nose meet.
      float medial=1.-smoothstep(.023,.258-.047*fineMatch,u);
      float outer=smoothstep(.77-.094*fineMatch,1.,u);
      vec3 corner=faceTint*vec3(.49,.55,.64);
      outgoingLight=mix(outgoingLight,corner,.71*medial+(.37+0.13*fineMatch)*outer);
    }
    vec3 ink=vec3(.024,.012,.025);
    // Match the lid to the surrounding skin in night shots. A fixed
    // daylight lid would put a bright band above the dark lash line.
    vec3 blush=faceTint*mix(vec3(.884,1.012,1.261),vec3(.962,1.178,1.459),fineSkin);
    blush*=mix(vec3(.53,.575,.706),vec3(.956,.936,.985),portraitSun);
    float outer=smoothstep(.14,.6,u);
    float rootWeight=smoothstep(.09,.37,u);
    float line=(1.-smoothstep(.28+.19*outer,.72+.20*outer,v))*(.41+.59*rootWeight);
    vec3 painted=vFeature.x<1.68?blush*.635:vFeature.x<1.82?blush*(.708+.241*v):mix(blush,ink,line);
    outgoingLight=mix(outgoingLight,painted,portraitStyle*.68);
    if(vFeature.x>1.82){
      outgoingLight*=1.-(.39+fineMatch*(.08+.13*smoothstep(.53,.85,u)))*line;
      // Let the liner die out before it reaches the tear duct.
      outgoingLight=mix(outgoingLight,blush*vec3(.49,.38,.36),.57*(1.-rootWeight));
    }else if(vFeature.x>1.68){
      outgoingLight*=mix(vec3(1.),mix(vec3(.64,.668,.669),vec3(.52,.355,.407),portraitSun),fineMatch*(.86-.31*v));
    }
    // The tear line is a broken glimmer, never a white outline.
    float ledge=smoothstep(.06,.28,u)*(1.-smoothstep(.7,.99,u));
    if(vFeature.x>1.68&&vFeature.x<1.82){
      // A wet lower lid picks up light from the surrounding cheek.
      vec3 bounce=faceTint*mix(vec3(.41,.40,.47),vec3(.69,.64,.67),portraitSun);
      outgoingLight=mix(outgoingLight,bounce,ledge*smoothstep(0.,.76,v)*.46);
    }
    float margin=mix(.48,.19,fineSkin)*ledge*(1.-portraitSun);
    outgoingLight*=lit*(1.-margin);
  }else{
    // Normalise to a 12 mm iris. The crease shadow belongs to the lid,
    // independent of which way the pupil is looking.
    float quay=1.-portraitSun;
    vec2 uv=vFeature.yz*(6./irisSize);
    uv=uv*(1.-.035*quay)+vec2(0.,.18*quay);
    float r=length(uv);
    float px=clamp(fwidth(r),.13,1.8);
    float iris=1.-smoothstep(5.57-.18*fineSkin-px*.46,6.14+px*.46,r);
    vec2 radial=uv/max(.035,r);
    vec2 tangent=vec2(-radial.y,radial.x);
    float angle=atan(uv.y,uv.x);
    float rays=portraitNoise(vec2(34.*angle+r*.13,r*.39));
    float streaks=portraitNoise(vec2(67.*angle+4.*rays,r*.69));
    float root=portraitNoise(radial*10.+vec2(streaks,r*.38));
    float slope=.26*(streaks-.5)+.23*(rays-.5);
    vec3 folds=normalize(vec3(-.37*radial+tangent*slope,1.));
    float inside=pow(max(0.,dot(folds,portraitKey)),2.);
    float corona=lensSpot(vec2((r-3.15-.7*(root-.55))*1.56,0.));
    // Pigment only. Leave the moving pupil, lid shadow and reflection to
    // the cornea so the catchlights never rotate with the texture.
    vec2 ringUV=clamp(vec2(.5)+uv*vec2(-.077,.077),.02,.98);
    vec3 tissue=texture2D(irisAtlas,(irisCell+ringUV)*.5).rgb;
    float fibres=clamp(dot(tissue,vec3(1.63,1.13,.75)),.22,1.82);
    vec3 striae=vec3(fibres)+.49*(tissue-vec3(dot(tissue,vec3(.4,.4,.2))));
    vec3 irisTint=diffuseColor.rgb*(.34+.34*rays+.27*streaks)*(.97+.27*inside);
    irisTint+=vec3(.013,.006,.002)*corona*(.39+.8*rays);
    irisTint*=1.-.53*smoothstep(4.51,5.89,r);
    // Keep a warm iris ring around a smaller pupil even in shade.
    irisTint*=1.+fineMatch*vec3(.43,.335,.301);
    float dilation=1.96+.09*(irisSize-6.)-.135*fineMatch;
    irisTint=mix(vec3(.0041,.0032,.0034),irisTint,smoothstep(dilation-.23-.27*px,dilation+.43+.28*px,r));
    // Sample the lower iris fibres, keeping the atlas catchlights out.
    vec2 centre=mix(vec2(614.,266.),vec2(1488.,313.),fineSkin);
    if(vSkin.x>0.)centre=mix(vec2(316.,267.),vec2(1194.,313.),fineSkin);
    vec2 disc=vec2(-uv.x,sqrt(max(.0,uv.y*uv.y+.03)));
    vec2 source=(centre+disc*vec2(4.45,4.05))/vec2(1774.,887.);
    vec3 hazel=texture2D(skinAtlas,source).rgb;
    float detail=mix(.66,1.43,smoothstep(.06,.32,hazel.r));
    float inner=smoothstep(1.97,3.02,r)*(1.-smoothstep(4.59,5.82,r));
    irisTint*=mix(vec3(1.),mix(vec3(.83,.9,.87)*detail,striae,irisReady),inner*skinReady);
    irisTint*=.82+.25*fineSkin+.4*smoothstep(1.87,4.54,-uv.y);
    float u=vSkinUV.x,v=vSkinUV.y;
    float lateral=(u-.5)*36.;
    float corner=smoothstep(6.88,11.64-0.3*fineMatch,abs(lateral));
    float shade=(1.-(.803-0.14*fineMatch)*smoothstep(.36+.139*fineMatch,.923,v))*(.69+.31*smoothstep(.01,.18,v))*(1.-.18*fineMatch*smoothstep(6.5,14.,abs(lateral)));
    vec3 white=mix(vec3(.453,.383,.376)*(1.-.037*fineMatch),vec3(.155,.08,.078)+fineMatch*vec3(.087,.024,.023),corner);
    white*=.69+.31*smoothstep(5.72,6.99,r);
    white*=.94+.19*smoothstep(0.,6.,-lateral);
    white*=mix(.799,.885,fineMatch);
    white*=.965+.064*portraitNoise(vSkin.xy*1.16);
    vec3 cornea=mix(white,irisTint,iris)*shade;
    // Diffuse tear colour softens the pointed inner corner. It stays
    // with the lid even when the iris follows a companion.
    float canthus=1.-smoothstep(.08,.27,u);
    cornea=mix(cornea,faceTint*vec3(.439,.30,.36),canthus*.88*(1.-iris));
    float hood=1.-.17*quay*smoothstep(.48,.81,v);
    cornea*=hood;
    // Soft reflection of the bright sky broken by a narrower window.
    // The reflected image shares its handedness across the two eyes.
    vec2 lightPos=vec2(1.53*portraitKey.x+.063*sign(vSkin.x),.64*portraitKey.y+.78+.48*fineSkin);
    vec2 reflectionUV=uv-lightPos;
    reflectionUV.y+=.083*reflectionUV.x*reflectionUV.x;
    vec2 edge=abs(reflectionUV)-vec2(1.72,.39+.18*fineSkin);
    float window=1.-smoothstep(-.11,.17+.24*px,max(edge.x,edge.y));
    float gap=.27+.73*smoothstep(.02,.23,min(abs(reflectionUV.x-.43),abs(reflectionUV.x+.88)));
    float key=lensSpot((reflectionUV-vec2(.71,-.216))/vec2(.33,.31));
    float gleam=lensSpot((reflectionUV+vec2(1.19,.18))/vec2(.271,.23));
    vec3 glint=vec3(.123,.149,.178)*window*gap*(.33+.79*rays);
    glint+=vec3(.014,.018,.027)*lensSpot(reflectionUV/vec2(2.54,1.21));
    glint+=vec3(.21,.24,.28)*(key+.59*gleam);
    glint*=(1.19+.17*fineMatch)*(1.-.81*quay);
    float luma=dot(outgoingLight,vec3(.21,.72,.07));
    float illumination=clamp(luma/max(.006,dot(diffuseColor.rgb,vec3(.21,.72,.07))),.21,1.26);
    outgoingLight=cornea*(.53+.34*illumination)+glint*lit*(1.-smoothstep(.7,.97,v))+vec3(.003,.003,.004);
    // A small, soft reflection over a dark limbus. Let the top lid cast
    // a continuous shadow over the pupil and the white, even in sunlight.
    vec2 lens=uv*vec2(1.04,.99);
    lens.y+=.38-.13*fineSkin;
    float radius=length(lens);
    float atRim=smoothstep(4.14-.37*px,5.97+.41*px,radius);
    float pupil=1.-smoothstep(2.33-.46*px,3.39+.47*px,radius);
    float lower=smoothstep(-1.,4.94,-lens.y);
    vec3 ink=vec3(.009,.005,.011);
    vec3 brown=diffuseColor.rgb*(.35+lower*.94)+vec3(.012,.006,.006);
    brown*=(.88+.17*rays+.12*streaks)*mix(vec3(1.),striae,irisReady*.89);
    vec3 painted=mix(brown,ink,max(atRim,pupil));
    vec3 paper=mix(vec3(.309,.235,.222),vec3(.115,.059,.054),corner);
    painted=mix(painted,paper,smoothstep(6.06-.48*px,6.57+.48*px,radius));
    painted*=.36+.58*smoothstep(.08,.28,v)*(1.-smoothstep(.33,.92,v));
    painted*=mix(vec3(.86,.8,.855),vec3(1.),portraitSun);
    // When the portrait shrinks the iris covers only a few pixels.
    // Integrate the highlights at the same corneal position, so two
    // separate flecks do not alternate as the camera moves.
    float resolve=max(fineMatch,smoothstep(.46,1.44,px));
    vec2 accent=lens-vec2(1.21-.71*portraitKey.x,1.21+.48*portraitKey.y);
    vec2 spot=mix(accent,reflectionUV-vec2(.71,-.216),resolve);
    float sparkle=lensSpot(spot/vec2(.6+.39*px,.49+.38*px));
    sparkle+=.64*lensSpot((spot+vec2(1.47,.07))/vec2(.38+.22*px,.36+.19*px));
    painted+=vec3(.026,.029,.047)*(1.-.77*quay)*lensSpot((lens-vec2(.24,1.25))/vec2(3.09,1.53));
    painted+=vec3(.54,.565,.61)*sparkle*(1.-.31*resolve)*(1.-.9*quay);
    painted+=vec3(.034,.022,.027)*lensSpot((lens+vec2(.61,4.07))/vec2(2.8,.66));
    outgoingLight=mix(outgoingLight,painted*lit*hood,smoothstep(0.,1.,portraitStyle)*portraitStyle);
    // Two small reflected lamps share the corneal normal. No broad
    // cloudy highlight that whitens the centre of a dark pupil.
    vec2 lampUV=uv-vec2(2.55*portraitKey.x,.8+.13*fineSkin);
    float rad=.43+.33*px;
    float reflection=lensSpot(lampUV/rad)+.32*lensSpot((lampUV-vec2(-1.6,-.51))/(rad*.72));
    outgoingLight+=vec3(.99,1.02,1.08)*reflection*lit*quay*min(1.,.31/(rad*rad))*(1.-smoothstep(.59,.87,v));
  }
}else if(vFeature.x>.5){
  float lip=vFeature.y,ao=vFeature.z;
  // Cylindrical coordinates avoid the stretched diagonal marks made by
  // planar noise at the jaw angle. Carry the grain around the ear.
  vec2 st=vec2(81.*atan(vSkin.x,9.-vSkin.z),vSkin.y);
  float px=max(.06,max(length(dFdx(st)),length(dFdy(st))));
  float micro=1.-smoothstep(.29,1.47,px);
  float visible=1.-smoothstep(1.04,3.3,px);
  float front=smoothstep(44.,83.,-vSkin.z);
  float x=abs(vSkin.x), y=vSkin.y;
  float mouth=y+faceShape.w;
  float side=sign(vSkin.x);
  // The scale of red, yellow and blue regions is independent of pore size.
  float fine=portraitNoise(st*2.12)-.5;
  float grain=portraitNoise(st*.88)-.5;
  float mids=portraitNoise(st*.327)-.5;
  float wash=portraitNoise(st*.137)-.5;
  float mottling=portraitNoise(st*.047)-.5;
  float cheek=front*lensSpot((vec2(x,y)-vec2(43.,-24.))/vec2(27.,18.));
  float nose=front*lensSpot(vec2(x/17.,(y+35.)/16.));
  float chin=front*lensSpot(vec2(x/39.,(mouth+23.)/21.));
  float temple=front*lensSpot(vec2((x-54.)/14.,(y-4.)/29.));
  float oil=clamp(nose+.76*front*lensSpot(vec2(x/34.,(y-24.)/27.))+.27*chin,0.,1.);
  float freckle=portraitNoise(st*.61);
  float pore=smoothstep(.64,.995,freckle)*(.36+cheek+nose*.8);
  float value=1.+micro*(.15*fine+.103*grain-.094*pore)+visible*.104*mids+.083*wash+.052*mottling;
  // Pigmentation and dermal warmth, including ears in the rim light.
  float warmth=.108*cheek+.081*nose+.098*wash+.119*mottling;
  float ear=smoothstep(64.,78.,x)*(1.-front);
  vec3 hue=vec3(1.+.23*warmth+.11*ear,1.-.41*warmth-.19*ear,1.-.31*warmth-.123*ear);
  hue+=vec3(-.09,-.049,.054)*(chin+temple);
  // Orbital shadow and a narrow wet catch below each lash line.
  // The base of the chin occludes the front of the neck. A second
  // short falloff accounts for the high collar without a shadow map.
  float neck=(1.-smoothstep(48.,78.,-vSkin.z))*(1.-smoothstep(-106.,-76.,y));
  float contact=(1.-smoothstep(-174.,-129.,y));
  value*=1.-(.091+.195*contact+.131*lensSpot(vec2(x/39.,(y+103.)/18.)))*neck;
  float ex=(x-31.)/16.;
  float ex2=ex*ex;
  float socket=front*lensSpot(vec2(ex*.81,(y-5.)/9.));
  float upper=faceShape.x+2.92-ex2*5.1-.39*ex;
  float lower=faceShape.y-2.1+ex2*2.07-.24*ex;
  float orbitMask=front*(1.-smoothstep(.63,1.33,abs(ex)))*visible;
  float topFold=orbitMask*crease(y-upper,.64,px);
  float topLine=orbitMask*crease(y-upper+.99,.72,px);
  float lowerFold=orbitMask*crease(y-lower+2.12,1.04,px);
  float lowLine=orbitMask*crease(y-lower,.85,px);
  // The rounded lower lid catches light above a shallow, curving fold.
  // Follow the measured opening as the smile and eye controls move it.
  float roll=y-lower+1.87+.22*ex-.81*ex2;
  float pad=orbitMask*(1.-smoothstep(.43,.97,abs(ex+.048)));
  float cushion=pad*(crease(roll,1.63,px)-.79*crease(roll+3.14,1.56,px));
  float under=front*lensSpot(vec2((ex+.22)*.96,(y-lower+2.65)/5.));
  float inner=front*lensSpot(vec2((x-16.3)/4.3,(y+1.9)/5.2));
  float smile=clamp(.09*faceShape.z+.28*expression,0.,1.);
  float eyeCorner=front*visible*lensSpot(vec2((x-48.)/5.,(y+2.)/5.));
  value*=1.-smile*eyeCorner*(.06+.167*crease(y+1.5+.21*(x-45.),.61,px)+.178*crease(y+2.2+.83*(x-45.),.55,px));
  float lowerLid=front*lensSpot(vec2(ex,(y-lower)/2.5));
  hue*=1.-vec3(.1,.197,.17)*socket-vec3(.03,.056,.039)*under-vec3(.16,.25,.213)*inner;
  value*=1.-.435*topFold-.12*lowerFold+.14*topLine+.158*lowLine+.021*lowerLid;
  // Fine lip lines radiate around the cupid's bow. Taper towards the corners.
  float lipNoise=portraitNoise(vec2((vSkin.x-.2*mouth*side)*1.23,.192*mouth));
  float lipCrease=lip*(1.-smoothstep(14.,28.,x));
  value*=1.+lipCrease*(.279*visible*(lipNoise-.5)-.099*smoothstep(.01,3.,mouth));
  hue*=mix(vec3(1.),vec3(.992,.896,.959),lip);
  // Vary the diffuse falloff, oilier highlights on nose, cheeks and lips.
  vec3 keyDir=portraitKey;
  vec3 halfV=normalize(keyDir+normalize(vViewPosition));
  float dotKey=dot(normal,keyDir);
  float halfway=max(0.,dot(normal,halfV));
  float sparkle=1.+micro*(grain+.73*fine-.69*pore)+.59*visible*mids;
  float spec=pow(halfway,42.+oil*34.)*(.019+oil*.086+cheek*.029)*max(.07,sparkle);
  spec+=.109*lipCrease*pow(halfway,21.)*(.59+visible*(lipNoise-.5));
  float bounce=1.-smoothstep(-.32,.77,dotKey);
  outgoingLight*=1.+.186*under+.075*socket;
  outgoingLight*=max(.25,value)*hue*vec3(1.001,.99,.981);
  outgoingLight+=diffuseColor.rgb*vec3(.068,.016,.008)*bounce*(ao*.55+.45);
  outgoingLight+=vec3(1.,.97,.934)*spec*ao*visibility;
  vec4 photo=skinColour(vSkin);
  // A single light response from the eyelids to the clavicles. The
  // reference controls pigment, never which lighting model to use.
  // Night has one soft key and a much cooler, weaker skylight.
  // Keep this in linear light and leave the neutral studio unchanged.
  float night=1.-portraitSun;
  float wrap=clamp(.55+.45*dotKey,0.,1.);
  wrap*=mix(1.,.81+.19*smoothstep(-.32,.82,dotKey),night);
  vec3 skyFill=mix(vec3(.184,.225,.335),vec3(.449,.462,.491),portraitSun);
  vec3 keyColour=mix(vec3(.522,.39,.32),vec3(.692,.659,.65),portraitSun);
  // Soft tissue absorbs more blue light in the penumbra. Keep the
  // cool harbour sky visible in shadow while the key wraps cheeks.
  float through=.72*night*(1.-smoothstep(-.4,.67,dotKey))*front;
  vec3 diffuseWrap=vec3(wrap)+vec3(.091,.017,-.021)*through;
  vec3 incident=skyFill*(.967+.181*normal.y)+keyColour*diffuseWrap*(.476+.524*visibility);
  vec3 pigment=faceTint*mix(vec3(.96,1.071,1.26),vec3(1.147,1.331,1.65),fineSkin);
  float recess=smoothstep(.11,.98,ao);
  float lowerPlane=smoothstep(60.,119.,-y+.41*x);
  float flank=smoothstep(21.,59.,x)*(1.-smoothstep(-65.,-23.,y));
  float falloff=1.-.035*neck-.092*contact;
  falloff*=1.-.04*lowerPlane-.029*flank;
  float earRoot=smoothstep(63.,75.,x)*(1.-smoothstep(28.,59.,-vSkin.z));
  float earInner=earRoot*(1.-recess);
  vec3 flush=vec3(1.)+vec3(-.03,.022,.038)*earRoot+vec3(.103,.016,.019)*earInner;
  float shade=(.44+.56*ao)*falloff;
  vec3 plain=flush*mix(vec3(1.),hue,.33*(1.-earRoot))*max(.35,.46+.54*value);
  // Local millimetres along the sloping pinna. The helix continues
  // down into the lobe while the inner ridge forks around the fossa.
  // Use the same key light as the jaw, even when the head turns.
  float auricle=earRoot*(1.-smoothstep(32.,39.,-vSkin.z))*smoothstep(-50.,-43.,y);
  auricle*=smoothstep(2.,12.,-vSkin.z)*(1.-smoothstep(13.,21.,y));
  if(auricle>.001){
    float u=-vSkin.z-earAxis+.56-.17*(x-80.);
    float q=y+10.;
    float rim=-8.8+.009*q*q+.029*max(0.,q)*max(0.,q);
    float roll=smoothstep(-38.,-24.,y)*(1.-smoothstep(2.,9.,y));
    float shadow=roll*crease(u-rim,1.4,px);
    float surface=roll*crease(u-rim-2.97,2.18,px);
    float fork=smoothstep(-16.,-5.,y)*(1.-smoothstep(-4.,6.,y));
    float ridge=rim+3.15+6.75*smoothstep(-14.,-2.,y);
    surface+=fork*crease(u-ridge,1.95,px);
    shadow+=fork*crease(u-ridge+3.,1.75,px);
    float arc=y-3.+.063*(u+1.)*(u+1.);
    shadow+=crease(arc,1.57,px)*smoothstep(-11.,-6.,u)*(1.-smoothstep(4.,9.,u));
    shadow+=.85*crease(u-6.-.18*y,1.03,px)*smoothstep(-13.,-4.,y)*(1.-smoothstep(0.,6.,y));
    float bowl=lensSpot(vec2((u-.47)/5.86,(y+19.4)/6.9));
    float duct=lensSpot(vec2((u-3.59)/2.52,(y+20.5-.33*u)/3.49));
    float tragus=lensSpot(vec2((u-6.51-.18*(y+20.))/2.27,(y+20.2)/5.23));
    float notch=lensSpot(vec2((u-4.53)/2.38,(y+27.7)/1.76));
    float antitragus=lensSpot(vec2((u+.5)/3.85,(y+27.3-.24*u)/2.36));
    float crus=lensSpot(vec2((u-2.)/4.79,(y+14.5-.31*u)/1.91));
    float cymba=lensSpot(vec2((u-1.)/3.23,(y+10.4-.27*u)/2.69));
    float edge=smoothstep(-45.,-37.,y)*(1.-smoothstep(-28.,-24.,y));
    float arcEnd=max(0.,-y-32.);
    float ledge=crease(u-7.15+.054*arcEnd*arcEnd,1.54,px)*edge;
    // Follow the sloping rim of the pinna. Its skin has a warmer
    // edge and a cooler, recessed centre. The projected coordinate is
    // in head space and stays fixed when the head turns.
    float depth=-vSkin.z-earAxis;
    float down=max(0.,-y);
    float spread=mix(94.7,94.,fineSkin)-down*(.097+.071*fineSkin)-.0039*down*down;
    float inset=spread-x+.26*(depth+3.);
    float earS=mix(17.+.19*down+.021*down*down,20.+down*1.07+.0128*down*down,fineSkin);
    float rootLimit=65.+max(0.,6.-y)*1.43;
    float skinU=earS+5.+max(0.,inset)*3.52+.075*max(0.,y)*max(0.,y);
    float mask=(1.-smoothstep(rootLimit-17.,rootLimit+6.,skinU))*smoothstep(-46.,-35.,y);
    mask*=smoothstep(69.,78.,x)*smoothstep(-11.,-5.,depth)*(1.-smoothstep(5.,12.,y));
    vec2 earUV=vec2(skinU+887.*fineSkin,273.+42.*fineSkin-4.67*y)/vec2(1774.,887.);
    vec3 earTone=texture2D(skinAtlas,earUV).rgb/mix(vec3(.782,.611,.53),vec3(.871,.696,.624),fineSkin);
    float clear=smoothstep(.37,.64,earTone.r)*smoothstep(.04,.17,earTone.r-earTone.b*.67);
    float earDetail=mask*clear*skinReady;
    float helix=smoothstep(-41.,-26.,y)*(1.-smoothstep(1.7,11.,y))*smoothstep(71.,80.,x);
    float band=inset-3.8+.021*max(-y-17.,0.)*max(-y-17.,0.);
    float tip=crease(band+2.6,1.28,px);
    float fold=crease(band,1.54,px);
    float bowlRim=crease(band-2.98,2.05,px);
    plain*=1.+helix*(.121*tip-.31*fold+.168*bowlRim);
    float creaseLight=1.+(.325*surface+.285*crus+.27*antitragus+.63*tragus)*(.73+.27*wrap);
    float occlusion=.48*shadow+.24*bowl+.58*duct+.48*notch+.32*cymba+.32*ledge;
    float edgeDetail=auricle*(1.-.93*earDetail);
    plain*=mix(1.,creaseLight*(1.-min(.78,occlusion)),edgeDetail);
    plain*=vec3(1.)+vec3(.047,-.081,-.105)*edgeDetail*(bowl+duct+shadow);
    plain*=mix(vec3(1.),clamp(earTone*earTone,vec3(.36,.255,.215),vec3(1.48)),.77*earDetail);
    plain*=1.+helix*(.19+.18*bowlRim+.08*tip);
    // Soft transmission through the thin cartilaginous folds. Scatter
    // warm light into the concha while leaving the ear canal in shadow.
    float concha=lensSpot(vec2((x-80.)/8.6,(y+17.)/13.2));
    float scatter=auricle*(.023+.351*concha+.113*(1.-wrap))*(1.-.62*duct);
    plain=mix(plain,vec3(1.07,1.01,1.01),scatter);
    incident+=vec3(.154,.111,.099)*auricle*(.06+.78*concha+.42*(1.-wrap));
    shade=mix(shade,1.,scatter);
    // A short return under the free lobe and the soft contact of the
    // front margin with the cheek keep the two surfaces distinct.
    float seam=crease(-vSkin.z-31.-.14*(y+34.),2.95,px);
    float hinge=lensSpot(vec2((x-70.5)/4.4,(y+37.)/9.));
    plain*=1.-auricle*hinge*(.19+.23*seam);
    float earFold=lensSpot(vec2((x-77.+2.*fineSkin)/3.7,(y+22.)/5.9))*smoothstep(-4.,1.,depth);
    plain*=1.-.26*earFold*auricle;
    float arch=crease(y-6.6+.139*(x-86.)*(x-86.),3.1,px);
    float flushRim=smoothstep(77.,86.,x)*arch;
    plain*=1.-auricle*(vec3(.093,.287,.301)*flushRim+vec3(.018,.04,.054));
  }
  float lobe=earRoot*lensSpot(vec2((x-73.2)/6.5,(y+44.6-.44*(-vSkin.z-22.))/1.78));
  plain*=1.+.126*earRoot-.29*lobe;
  // Soft contact of the short hairs over the temple.
  float rootsAtEar=lensSpot(vec2((-vSkin.z-38.+.1*y)/8.6,(y+6.)/17.6));
  plain*=1.-.38*rootsAtEar*smoothstep(62.,73.,x);
  // Contact under the lower face follows the mandible into the throat.
  float chinFold=smoothstep(74.,96.,-y+.48*x)*(1.-smoothstep(116.,138.,-y));
  float underJaw=smoothstep(.05,.79,-normal.y)*chinFold;
  float neckShade=neck*lensSpot(vec2(x/53.,(y+111.)/24.));
  // The angle behind a broad mandible occludes the upper neck too.
  float jawCorner=lensSpot(vec2((x-51.)/12.,(y+76.-.29*(13.+vSkin.z))/13.));
  jawCorner*=smoothstep(8.,26.,-vSkin.z)*(1.-smoothstep(46.,77.,-vSkin.z));
  shade*=1.-.19*underJaw-.185*neckShade-.146*jawCorner;
  plain*=1.-.024*lowerPlane-.025*flank;
  plain*=1.+vec3(-.26,-.67,-.51)*lip;
  float outer=smoothstep(34.,62.,x)*smoothstep(18.,60.,-y);
  vec3 local=mix(plain,photo.rgb,mix(photo.a,.27*photo.a,outer));
  // The alar grooves and lip contact line already contain occlusion
  // in the source pigment. Roll off the second shadow in those folds.
  float groove=front*lensSpot(vec2(x/24.,(y+46.)/9.));
  float seam=front*lensSpot(vec2(x/35.,(mouth+.6)/3.9));
  local+=vec3(.101,.067,.066)*(.9*groove+.69*seam)*photo.a*
    (1.-smoothstep(.032,.72,local.r));
  // Keep some low-frequency skylight in the shadow side of richer
  // complexions. Light the neck and pinna with the same soft response.
  float fill=1.-smoothstep(.032,.25,dot(faceTint,vec3(.21,.72,.07)));
  vec3 recorded=pigment*local*(incident+fill*(vec3(.098,.087,.102)+.18*wrap))*shade;
  recorded+=vec3(1.,.979,.956)*(.007+oil*.008)*pow(halfway,31.)*max(.12,sparkle)*visibility;
  recorded+=.019*vec3(1.,.89,.89)*lipCrease*pow(halfway,14.);
  // A little reflected light scatters back from the philtrum and
  // the moist lip. Soften dark creases without flattening the tip.
  float core=smoothstep(.082,.3,photo.r);
  float reflected=groove*(.23+.7*(1.-recess))*core+.41*seam;
  recorded+=faceTint*vec3(.107,.096,.101)*reflected*(.71+.29*wrap);
  recorded*=1.-.28*(1.-core)*groove*(1.-.62*night);
  float corners=front*lensSpot(vec2((x-24.)/5.3,(mouth-.35)/1.84));
  // Lift the ends of the contact shadow, which are already dark in
  // the base colour. Keep the centre of the parting crisp.
  float taper=fineMatch*smoothstep(10.,23.,x)*(1.-smoothstep(25.,33.,x));
  recorded*=1.-vec3(.27,.339,.315)*corners*(1.-expression)*(1.-.61*taper);
  recorded+=vec3(.049,.033,.036)*taper*seam*(1.-core);
  recorded*=1.+fineSkin*vec3(.103,.162,.192)*lip;
  recorded+=.009*vec3(1.,.88,.85)*lipCrease*pow(halfway,23.);
  float softKey=pow(halfway,10.)*visibility*(1.-.82*night);
  recorded+=vec3(1.,.942,.926)*(.014*cheek+.006*temple+.017*fill)*softKey;
  float skinGrain=visible*(.043*mids+.056*grain-.054*pore)+micro*(.075*fine-.082*pore);
  recorded*=1.+skinGrain*(.63+.3*chin)*(.52+.48*front);
  // A light scatter of individual follicles, concentrated under
  // the chin and fading out toward the mouth and lower cheeks.
  float beardZone=(1.-fineSkin)*front*lensSpot(vec2(x/40.,(y+106.)/14.));
  float roots=smoothstep(.714,.949,portraitNoise(st*1.8));
  recorded*=1.-vec3(.14,.133,.09)*beardZone*(.21+micro*2.94*roots);
  // The jaw mask rejects the background under the chin, but also clips
  // a small, asymmetric pigment mark on the first sculpt. Anchor it
  // in the local skin so it follows the jaw at every camera angle.
  if(portraitMatch>.5 && fineSkin<.5 && vSkin.z< -77.){
    vec2 mark=(vSkin.xy+vec2(26.3,93.1))/vec2(.62,.83);
    float r=length(mark);
    recorded*=1.-vec3(.83,.86,.76)*(1.-smoothstep(.24,1.29,r));
  }
  recorded*=1.+fineMatch*vec3(.028,-.056,-.043)*under;
  recorded*=1.-.057*socket-(.038+0.2*fineMatch*smoothstep(-.64,-.21,ex))*topFold;
  recorded*=1.+(.105+.031*fineSkin+.017*smile)*cushion-(.146+.049*fineSkin+.033*fineMatch)*lowLine;
  recorded*=1.-vec3(.012,.03,.054)*lip;
  recorded*=1.-fineMatch*vec3(.025,.07,.054)*lip;
  recorded*=1.-vec3(.063,.043,.028)*neck;
  recorded*=1.+mix(vec3(.012,.096,.138),vec3(-.035,.005,.023),fineSkin)*lowerPlane*(1.-neck)*(1.-lip);
  recorded*=1.+vec3(.018,.073,.062)*fineMatch*cheek*(1.-.91*night);
  if(skinDetail==2.)recorded*=1.+vec3(.065,-.172,-.123)*cheek;
  outgoingLight=mix(outgoingLight,recorded,skinReady);
  // Diffuse character pigments: protect the bridge of the nose and
  // brow shadows. Keep cheeks warm without bleaching deeper skin tones.
  float tint=dotKey*.78+.17*normal.y+.11*visibility;
  float band=smoothstep(-.37+.19*portraitStyle,.57-.16*portraitStyle,tint);
  vec3 shadeInk=mix(vec3(.346,.35,.414),vec3(.61,.495,.565),portraitSun);
  vec3 lamp=mix(vec3(.695,.641,.712),vec3(1.069,1.061,1.024),portraitSun);
  vec3 skin=faceTint*mix(vec3(.985,1.016,1.045),vec3(1.028,1.098,1.186),fineSkin);
  vec3 paint=skin*mix(shadeInk,lamp,.62*band+.38*wrap)*mix(.764,1.,ao);
  paint*=1.-.128*socket-.113*under-.291*topFold-.106*lowLine-.088*neck-.184*underJaw-.065*contact;
  paint*=vec3(1.)+vec3(.052,-.126,-.045)*(cheek+.39*nose+.69*earRoot)*(1.-night);
  paint*=mix(vec3(1.),vec3(.887,.444,.498),lip);
  float line=clamp((.79-photo.r)*1.88,0.,1.)*photo.a;
  float browInk=naturalBrow*front*lensSpot(vec2((y-15.6)/8.24,(x-34.)/36.));
  float contrast=max(max(1.18*browInk,.77*groove),1.047*seam);
  paint*=1.-vec3(.777,.828,.794)*min(1.,contrast*line);
  paint+=.056*(1.-.56*night)*pow(halfway,23.)*vec3(1.,.91,.84)*(.27+lip+nose);
  float roundness=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float contour=1.-smoothstep(.012,.367,roundness);
  paint*=1.-vec3(.17,.245,.29)*contour;
  if(skinDetail==2.)paint*=1.+vec3(.049,-.139,-.092)*cheek;
  // Reserve the identity-specific texture around eyes and cheeks. A flat
  // tint here would erase the local change from one head to the next.
  float retain=.37+.23*lip+.22*earRoot+.24*groove+.169*seam+.49*browInk+.17*nose+.2*socket+.23*cheek;
  outgoingLight=mix(outgoingLight,paint,portraitStyle*(.48+.52*portraitStyle)*(1.-min(.91,retain))*(1.-.38*night));
  vec3 blush=vec3(1.003,.988,.994);
  outgoingLight*=mix(vec3(1.),blush,portraitStyle*(cheek+.45*under+.43*nose)*(1.-night));
  // Deepen the line that joins the lid to the iris, then give the
  // cheek a diffuse lift just under it. Both arcs follow the eye shape.
  vec3 cocoa=vec3(.69,.456,.41);
  outgoingLight*=mix(vec3(1.),cocoa,portraitStyle*(1.-.87*night)*clamp(socket*.44+.46*lowerLid+.26*under+.62*topFold,0.,1.));
  outgoingLight*=1.+.114*portraitStyle*cushion;
  // Diffuse eye socket colour on the bridge side, with a fine
  // lower-lid highlight that fades well before the outer corner.
  outgoingLight*=1.+visible*front*vec3(.074,.116,.113)*inner;
  outgoingLight+=visible*lowLine*(.007+.011*fineSkin)*(1.-night)*vec3(1.,.83,.77);
  outgoingLight*=1.-.06*portraitStyle*crease(abs(y+faceShape.w)-2.6,3.,px)*seam;
  outgoingLight*=1.-.078*neck*chinFold;
  #ifdef CITY_PORTRAIT
    // The city lens adds screen-space occlusion at the collar and
    // under the jaw. Restore some diffuse bounce in those recesses.
    outgoingLight*=1.+neck*(.19+.24*neckShade);
  #endif
  // Contact stays attached to the parting. Higher locks cast a softer
  // shadow away from the key. Let the existing depth pass take over
  // wherever it already caught the light, and keep the ear unaltered.
  if(y> -22. && y<108. && vSkin.z< -26.){
    vec2 uv=(st+vec2(108.,24.))/vec2(216.,144.);
    vec2 ray=vFringeLight*vec2(.82/216.,1./144.)/max(.57,dotKey);
    vec4 mass=texture2D(fringeShade,uv);
    float root=max(max(.36*mass.r,.275*mass.g),max(.212*mass.b,.16*mass.a));
    float tight=texture2D(fringeShade,uv+ray*2.).r;
    float nearLock=texture2D(fringeShade,uv+ray*5.).g;
    float midLock=texture2D(fringeShade,uv+ray*12.).b;
    float highLock=texture2D(fringeShade,uv+ray*19.).a;
    float shadow=max(max(.16*tight,.21*nearLock),max(.25*midLock,.26*highLock));
    shadow*=smoothstep(-.32,.52,dotKey)*(.48+.52*visibility);
    float fade=smoothstep(26.,44.,-vSkin.z)*(1.-smoothstep(88.,108.,y));
    fade*=smoothstep(-22.,-6.,y)*smoothstep(2.,17.,y+max(0.,x-44.));
    outgoingLight*=1.-vec3(.87,.98,1.)*(root+(1.-root)*shadow)*fade*(1.-auricle);
  }
  if(skinDetail==1.){
    float flecks=smoothstep(.685,.92,freckle)*(.67+.42*wash);
    outgoingLight*=1.-.276*visible*flecks*min(1.,cheek+nose*.79);
  }else if(skinDetail==3.){
    float beard=smoothstep(41.,59.,x)*(1.-smoothstep(-39.,-13.,y))*(1.-smoothstep(55.,73.,x));
    beard+=crease(mouth-11.+x*.16,5.,px)*(1.-smoothstep(17.,28.,x));
    beard+=smoothstep(65.,92.,-y+x*.4);
    beard=clamp(beard,0.,1.)*(1.-lip)*smoothstep(28.,65.,-vSkin.z);
    outgoingLight*=1.-beard*(vec3(.56,.49,.39)+(.45*fine+.34*grain)*visible+.19*wash);
  }
  float identity=castCell.x+castCell.y*4.;
  if(identity==7.){
    float mole=length(vSkin.xy-vec2(40.6,-15.7));
    outgoingLight*=1.-.71*front*visible*(1.-smoothstep(.44,1.12+.23*px,mole));
  }
  // Recesses should stay in shadow beneath the nose, chin and cheeks
  // when the harbour lamps are the principal light source.
  // Keep the two small folds of the smiling portrait attached to
  // its cheeks. The dimples recede on a flat expression.
  if(identity==3.||identity==4.){
    float fold=front*visible*min(1.,smile*1.65)*(identity==3.?1.:.57);
    float dx=x-37.4-.22*mouth;
    float pocket=crease(dx,2.81,px)*crease(mouth-1.7,7.64,px);
    float rim=crease(dx-3.2,3.3,px)*crease(mouth-3.1,5.9,px);
    outgoingLight*=1.+fold*(.095*rim-.259*pocket);
  }
  float planes=.09*underJaw+.044*flank+.026*lowerPlane+.054*groove+.064*corners;
  outgoingLight*=1.-night*planes;
  float mouthShade=seam*(1.-smoothstep(.054,.132,outgoingLight.r));
  outgoingLight+=night*front*mouthShade*vec3(.011,.004,.003);
  // Keep the tear trough warm grey. The lid has its own thin wet line.
  outgoingLight*=1.+night*under*mix(vec3(.006,.104,.155),vec3(-.055,.137,.196),fineSkin);
  outgoingLight*=1.+night*.084*cushion;
  outgoingLight+=night*mouthShade*(1.-smoothstep(10.,22.,x))*vec3(.038,.015,.009);
  outgoingLight*=1.-night*.045*seam;
  vec2 rollLip=vec2((x-6.)/15.,(mouth+4.8)/2.3);
  float satin=front*visible*lensSpot(rollLip);
  outgoingLight+=night*.031*satin*(.8+.43*grain+.25*wash)*vec3(1.,.89,.87);
  outgoingLight*=1.+night*(.06*wash+.038*mottling+.042*grain)*visible*front;
  // Small local skin folds catch the key beneath the lower lip.
  float inset=front*lensSpot(vec2(x/18.,(mouth+11.)/4.5));
  outgoingLight*=1.-night*(.075*inset+.065*inner+.104*topFold);
  outgoingLight+=night*.017*lip*visible*lipCrease*max(0.,1.+fine)*vec3(.98,.933,.898);
  float halfGloss=pow(halfway,22.+19.*grain);
  float pores=clamp(1.+.74*wash+1.21*grain-1.6*pore,.25,1.46);
  outgoingLight+=night*visibility*(.006*cheek+.013*nose+.006*chin)*halfGloss*pores*vec3(1.,.93,.85);
  // Night-time contrast is local to the facial planes. Roll the white
  // key off the T-zone, then loosen the dark sockets, without tinting
  // the whites of the eyes or turning the lips grey.
  float relax=.139*socket+.067*topFold+.047*groove+.048*lowerLid;
  outgoingLight*=1.+night*relax;
  float skinMask=1.-.78*lip;
  outgoingLight*=1.-night*skinMask*(vec3(.09,.081,.054)+vec3(.026,-.02,-.013)*cheek);
  float edgeLight=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  outgoingLight*=mix(vec3(1.),vec3(.914,.886,.92),night);
  outgoingLight+=night*edgeLight*edgeLight*vec3(.039,.041,.045)*smoothstep(.0,.87,normal.x+.46*normal.y);
}else if(vFeature.x>.125){
  // Fine lashes and loose brow hairs are tapered strips. Reject a
  // vanishingly thin tip and soften its contrast below a pixel.
  float pixels=1./max(.01,fwidth(vFeature.y));
  if(pixels<.17-.07*fineMatch+.065*fineMatch*(1.-portraitSun)+(.29-.142*fineMatch)*portraitStyle)discard;
  float lift=(1.-smoothstep(.18,.79,pixels))*(.49+.36*vFeature.z);
  if(vFeature.x<.31){
    lift*=1.-.5*fineMatch*portraitSun;
    outgoingLight*=mix(vec3(1.),vec3(.553,.364,.333),fineMatch);
  }
  outgoingLight=mix(outgoingLight,faceTint*.53,lift);
}
`
