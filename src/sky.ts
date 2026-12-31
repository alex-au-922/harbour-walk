import * as T from 'three'
import { random } from './world.ts'
export type Surfaces = Record<'central' | 'east' | 'west' | 'granite' | 'oak' | 'palm' | 'leaf', T.Texture>
export async function textures(onProgress: () => void) {
  const loader = new T.TextureLoader()
  const images = {} as Surfaces
  await Promise.all(
    (['central', 'east', 'west', 'granite', 'oak', 'palm', 'leaf'] as const).map(async (key) => {
      const tex = await loader.loadAsync('/' + key + '.webp')
      if (['granite', 'oak'].includes(key)) tex.wrapS = tex.wrapT = T.RepeatWrapping
      if (['leaf', 'oak', 'palm'].includes(key)) tex.colorSpace = T.SRGBColorSpace
      tex.anisotropy = key === 'granite' ? 8 : 2
      images[key] = tex
      onProgress()
    }),
  )
  return images
}

const vertexShader = `
  varying vec3 w;
  void main(){
    w=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }
`
const common = `
  varying vec3 w;
  uniform float t,flash,lights;
  uniform vec3 tint;
  uniform vec2 vessel;
  uniform sampler2D grain,central,east,west,stone;
  uniform vec4 reflections[5];
  float sat(float v){return clamp(v,0.,1.);}
  float n(vec2 p){return texture2D(grain,p/128.).r;}
  float sq(float v){return v*v;}
  float hump(float d){return 1./(1.+d*d);}
  vec3 night(vec2 q){
    float a=max(0.,q.y);
    vec2 c=vec2(sin(q.x),1.-cos(q.x))*2.8/(.5+a)+vec2(.006*t,3./(.26+a));
    float cloud= .52*n(c)+.27*n(c*2.45)+.14*n(c*6.)+.07*n(c*15.);
    float sky=smoothstep(.36,.8,cloud);
    vec3 col=mix(vec3(.105,.177,.27),vec3(.014,.042,.11),sat(a*2.7));
    col+=vec3(.168,.182,.196)*sky*(.3+.7*hump((a-.38)*4.));
    // The two harbour entrances fall away into dim hills beyond the photographic bearings.
    if(abs(q.x)>1.57&&a<.15){
      float x=sin(q.x*.5)*131.;
      float ridge=.028+.074*n(vec2(x*.15,2.3))+.021*n(vec2(x,5.))+.009*n(vec2(x*3.3,7.4));
      float e=smoothstep(1.57,1.98,abs(q.x))*(1.-smoothstep(ridge-.002,ridge+.002,a));
      float dots=pow(max(0.,n(vec2(x*16.,a*465.))),12.)*(1.-smoothstep(.0,.039,a));
      float lamps=pow(max(0.,n(vec2(x*5.,1.))),6.)*hump((a-.004)*383.);
      col=mix(col,vec3(.054,.083,.158)+vec3(.85,.68,.44)*(dots+lamps),e);
    }
    return col;
  }
  // Three separate photographic bearings with different horizontal fields of view.
  vec3 harbour(vec2 q,vec3 sky){
    float u=q.x/1.74+.607;
    float v=.353+q.y*2.065;
    vec3 pic=texture2D(central,clamp(vec2(u,v),vec2(.0001),vec2(.9999))).rgb;
    float fade=mix(smoothstep(.724,.985,v),smoothstep(.966,.999,v),smoothstep(.41,.753,length(pic)));
    if (u<.046 || u>.954){
      bool left=u<.5;
      vec2 uv=vec2(left?(q.x+1.056)/1.32+ .817:(q.x-.684)/1.32+.158,(left?.311:.255)+q.y*1.11);
      vec3 side=(left?texture2D(east,clamp(uv,0.,1.)):texture2D(west,clamp(uv,0.,1.))).rgb;
      float f=smoothstep(.003,.038,min(u,1.-u)+.004*n(vec2(q.y*6.,q.x*9.)));
      side=max(vec3(0.),side-vec3(.082,.071,.063))*1.04;
      pic=mix(side,pic,f);
      float sideFade=1.-smoothstep(0.,.16,min(uv.x,1.-uv.x))*(1.-smoothstep(.79,.96,uv.y));
      fade=mix(sideFade,fade,f);
    }
    float lum=dot(pic,vec3(.26,.61,.13));
    vec3 graded=pic*vec3(1.132,1.10,1.156)+vec3(.002,.026,.067);
    // Preserve small bright hill lights through the blue atmospheric layer.
    float haze=smoothstep(.098,.345,q.y)*(1.-smoothstep(.15,.49,lum));
    graded=mix(graded,sky+pic*.19,.92*haze);
    graded+=sky*(.1+.18*smoothstep(.0,.08,q.y));
    vec3 shifted=mix(graded,sky,fade);
    float satBoost=1.16-.13*smoothstep(.22,.42,q.y);
    return max(vec3(0.),mix(vec3(dot(shifted,vec3(.21,.72,.07))),shifted,satBoost));
  }
`
export function environment(scene: T.Scene, images: Surfaces) {
  const rng = random(922),
    bytes = new Uint8Array(128 * 128)
  for (let i = 0; i < bytes.length; i++) bytes[i] = rng() * 256
  const grain = new T.DataTexture(bytes, 128, 128, T.RedFormat)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.minFilter = grain.magFilter = T.LinearFilter
  grain.needsUpdate = true
  const reflections = Array.from({ length: 5 }, () => new T.Vector4())
  const uniforms = {
    vessel: { value: new T.Vector2() },
    t: { value: 0 },
    lights: { value: 1 },
    flash: { value: 0 },
    tint: { value: new T.Vector3(1, 0.64, 0.32) },
    reflections: { value: reflections },
    grain: { value: grain },
    central: { value: images.central },
    east: { value: images.east },
    west: { value: images.west },
    stone: { value: images.granite },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(490, 48, 24),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      side: T.BackSide,
      depthWrite: false,
      fragmentShader:
        common +
        `
    void main(){
      vec3 r=normalize(w-cameraPosition);
      float horiz=length(r.xz);
      float angle=atan(r.x,-r.z);
      float alt=atan(r.y,horiz)+.002;
      vec3 col;
      if(alt>=0.){
        vec2 q=vec2(angle,alt);
        col=harbour(q,night(q));
        col+=tint*flash*.13*hump(atan(r.x,-r.z)*1.8)*hump((alt-.27)*3.);
      }else{
        float d=-r.y;
        float distanceToSea=(cameraPosition.y+1.55)/max(.0001,d);
        vec2 water=cameraPosition.xz+r.xz*distanceToSea;
        vec2 scroll=vec2(t*.37,-t*.61);
        vec2 wave=water*vec2(.82,2.5);
        float a=n(wave+scroll)-.5;
        float b=n(wave*2.95+scroll.yx*1.4)-.5;
        float c=n(wave*8.-scroll*2.)-.5;
        float h=a*.6+b*.29+c*.2;
        float ripples=smoothstep(0.,.028,d);
        float du=(h*.083+c*.018)*ripples;
        float dv=(a*.041+b*.032+c*.01)*ripples;
        vec2 q=vec2(angle+du,min(-.002,alt*.76+dv));
        vec3 waterCol=harbour(q,vec3(.012,.05,.113));
        vec3 reflected=harbour(vec2(angle+du*1.7,abs(alt*.82+dv*3.)),vec3(.03,.08,.17));
        col=mix(waterCol,reflected,.075+.155*ripples);
        col*=vec3(.63,.835,1.07)*(.81+h*1.05);
        col+=vec3(.006,.021,.038)+vec3(.3,.46,.56)*pow(max(0.,h+.23),5.);
        // Reflected lights follow the viewing ray to the actual quay and ferry, so
        // a change of seat shifts the bands of light on the water.
        float rough=(.53+1.9*abs(b)+h)*(.73+1.31*abs(c));
        if(r.z>.02&&cameraPosition.z<-4.1){
          float slope=r.x/r.z+du*1.4;
          float x=cameraPosition.x+slope*(20.-cameraPosition.z);
          float edge=cameraPosition.x+slope*(-4.3-cameraPosition.z);
          float reach=1.-smoothstep(.03,.41,d);
          float lamps=hump((mod(edge+2.5,5.)-2.5)*1.7)*(1.-smoothstep(57.,86.,abs(edge)));
          float columns=hump((mod(x+4.,8.)-4.)*.68);
          float hall=smoothstep(-58.,-52.,x)*(1.-smoothstep(13.,18.,x));
          float dial=hump((x-27.)*.265);
          vec3 stone=vec3(.87,.43,.12)*lamps*.26+vec3(.74,.66,.48)*.12*hump((x+50.)*.126);
          vec3 wash=vec3(.6,.13,.16)*(.18+columns*.4)*hall+vec3(.9,.28,.054)*dial*.66;
          wash+=vec3(.166,.12,.32)*hump((x+21.)*.034);
          col+=rough*(stone*reach*reach+wash*reach*(.35+.65*lights))*smoothstep(.018,.056,d);
        }
        if(r.z<-.1&&cameraPosition.z>vessel.y+10.){
          float gap=cameraPosition.z-vessel.y;
          float x=cameraPosition.x-(r.x/r.z+du*.93)*gap;
          float width=abs(x-vessel.x);
          float path=(cameraPosition.y+1.56)/gap;
          float beam=hump(width*.12)*smoothstep(.46*path,1.17*path,d)*hump((d-path)*11.);
          col+=vec3(.81,.48,.12)*beam*rough*(.19+.28*n(vec2(x*1.2,d*290.)));
        }
        if(flash>.001 && r.z<0.){
          for(int i=0;i<5;i++){
            vec4 g=reflections[i];
            float beam=(water.x-cameraPosition.x)/max(.05,cameraPosition.z-water.y)-
                 (g.x-cameraPosition.x)/(g.y+cameraPosition.z);
            col+=vec3(g.z,g.w,max(0.,g.w*.63))*hump((beam+du*1.6)*14.)*(.43+1.45*abs(c))*smoothstep(.0,.032,d);
          }
        }
        col=mix(col,vec3(.015,.05,.083),smoothstep(.24,.7,d));
      }
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  sky.renderOrder = 900
  sky.frustumCulled = false
  scene.add(sky)
  const ground = new T.Mesh(
    new T.PlaneGeometry(225, 79),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader:
        common +
        `
    vec3 pool(vec2 p,vec2 origin,float depth,float rough){
      vec2 v=p-origin;
      vec2 e=cameraPosition.xz-origin;
      float t=dot(v,e)/max(.01,dot(e,e));
      float stripe=length(v-e*t);
      float glow=hump(length(v)*1.42);
      float streak=hump(stripe*mix(8.,1.4,t))*
        smoothstep(-.12,.02,t)*(1.-smoothstep(.3,1.05,t))*
        hump(length(v)*depth);
      return glow*vec3(.47,.245,.092)+streak*(.7+rough)*vec3(.93,.69,.4);
    }
    void main(){
      vec2 p=w.xz;
      vec3 rock=texture2D(stone,p/5.6).rgb;
      float speck=n(p*137.);
      float rough=n(p*14.)*.76+speck*.96;
      float roughness=rock.g-.57;
      vec3 v=normalize(w-cameraPosition);
      vec2 q=p+vec2(roughness*.21+(rough-.82)*.105,speck*.042);
      vec3 col=vec3(.117,.105,.123)+vec3(.055,.055,.075)*hump((p.y+1.)*.5);
      col+=roughness*.187+vec3(.11,.084,.054)*n(p*.55);
      float lampId=floor((p.x+1.25)/2.5);
      for(int i=-2;i<=2;i++){
        float x=(lampId+float(i))*2.5;
        col+=pool(q,vec2(x,-3.876),.365,rough)*1.21;
      }
      col+=pool(q,vec2(-3.655,-.665),.5,rough)*1.82;
      col+=pool(q,vec2(7.18,.05),.57,rough)*.56;
      col+=pool(q,vec2(-2.,12.),.21,rough)*lights;
      float west=smoothstep(4.,16.,p.y);
      col+=lights*west*(.1+.1*n(vec2(q.x*2.,q.y*.62)))*mix(vec3(.71,.26,.01),vec3(.04,.21,.66),sin(p.x*1.73)*.5+.5);
      float strip=abs(mod(p.x+4.,8.)-4.);
      col+=vec3(.35,.09,.06)*hump((p.y-16.)*.63)*hump(strip*.6);
      float glint=pow(1.-max(.0,-v.y),2.);
      vec3 refl=harbour(vec2(atan(v.x,-v.z)+roughness*.36, -v.y*.45), vec3(.11,.18,.28));
      col+=refl*(.40*glint+.018)*(.3+rough);
      vec2 landVec=vec2(atan(v.x,-v.z)+roughness*.52,-v.y*.37);
      col+=harbour(landVec,vec3(.02,.04,.06))*glint*.21;
      col+=vec3(.22,.162,.144)*max(0.,speck-.82);
      float shadow=.73+.27*smoothstep(0.,.36,p.y+4.);
      col*=clamp(rock.g*1.23+.161,.34,1.5)*shadow*(.92+.14*speck);
      col+=tint*flash*.1*rock.g;
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.z = 35.36
  scene.add(ground)
  return { uniforms, sky, reflections }
}
