import * as T from 'three'
import {random} from '../world.ts'
import type {Row} from './frontageIndex.ts'
import type {Light} from './weather.ts'

// Ground-floor skins in 11-SW-5A. Values are the actual ends of the
// inventory runs, not bounding boxes. Both endpoints must lie on a run.
// The corner onto Mody Road at (-664.20,356.60) is a change of use.
type Face='plaza'|'service'|'stone'|'recess'|'lounge'|'screen'|'arched'
const measured:[Face,number,number,number,number][]=[
  // B362221753202063A0 t1. The department store faces Mody Road.
  // The 55.7 m return faces the bus terminus, below the clerestory.
  ['plaza',-683.44,373.78,-664.20,356.60],
  ['service',-664.20,356.60,-701.30,315.05],
  // Kowloon Shangri-La B362801757302063A0. Polished garden wall,
  // including the short recessed returns, then the screens of the drive.
  ['recess',-803.35,401.50,-798.80,406.65],
  ['recess',-798.60,411.45,-796.30,409.45],
  ['stone',-798.60,411.45,-793.45,417.15],
  ['recess',-792.00,415.90,-790.10,418.00],
  ['stone',-790.20,420.80,-780.70,431.40],
  ['recess',-778.20,429.15,-776.45,431.10],
  ['screen',-776.45,431.10,-768.55,424.10],
  ['screen',-771.20,421.10,-768.65,418.85],
  ['screen',-766.00,421.85,-760.85,417.20],
  ['arched',-760.85,417.20,-755.70,412.55],
  // The sea-facing lounge has a glazed ribbon behind planting, broken
  // by two stone piers and the recessed doorway. No retail cabinets.
  ['recess',-761.25,361.70,-764.15,364.30],
  ['lounge',-764.25,365.30,-783.65,382.20],
  ['stone',-784.70,382.80,-789.95,387.55],
  ['lounge',-790.10,388.50,-802.50,399.55]
]
const walls=measured.map(([face,x,z,a,b])=>{
  const span=Math.hypot(a-x,b-z),u=(a-x)/span,v=(b-z)/span
  const on=(X:number,Z:number)=>{
    const d=(X-x)*u+(Z-z)*v
    return d>=-.025&&d<=span+.025&&Math.abs((Z-z)*u-(X-x)*v)<.025
  }
  return {face,on}
})
export function eastFront(ax:number,az:number,bx:number,bz:number){
  if(ax< -804||ax> -664||az<315||az>432)return
  return walls.find(m=>m.on(ax,az)&&m.on(bx,bz))?.face
}

const matt=0,granite=1,metal=2,windowPane=3,glow=4,leaf=5
const bronze=0x645043,pewter=0x93979b,black=0x252d30,brass=0xc7a36b
const pearl=0xcac2b1,stone=0x523f35,smoke=0x293f44,light=0xffdfaa
// Geometry is generated once. Distances are in metres, including the
// reveal depth. Crop relief to the existing 26 cm exterior cabinet zone.
export function eastBaseGeometry(rows:Row[]){
  const pos:number[]=[],tone:number[]=[],ix:number[]=[]
  for(const row of rows){
    const {ax,az,bx,bz,wall}=row
    if(!wall)continue
    const L=Math.hypot(bx-ax,bz-az),u=(bx-ax)/L,v=(bz-az)/L
    const rng=random(row.key+1197)
    const at=(x:number,y:number,d:number,rgb:number,role:number)=>{
      pos.push(ax+u*x-v*d,y,az+v*x+u*d)
      tone.push(rgb>>16,rgb>>8&255,rgb&255,role)
    }
    function slab(a:number,b:number,lo:number,hi:number,back:number,front:number,rgb:number,role=matt){
      const i=pos.length/3
      for(const d of [back,front])for(const y of [lo,hi])for(const x of [a,b])at(x,y,d,rgb,role)
      for(const j of [4,5,7,4,7,6,0,2,3,0,3,1,0,1,5,0,5,4,1,3,7,1,7,5,3,2,6,3,6,7,2,0,4,2,4,6])ix.push(i+j)
    }
    function hedge(a:number,b:number,y:number){
      // Narrow planter, shadow course, polished rim, then paired,
      // individually angled leaflets breaking up the top silhouette.
      slab(a,b,y-.76,y-.047,.025,.184,stone,granite)
      slab(a-.013,b+.013,y-.084,y,.036,.226,0x746154,granite)
      slab(a+.03,b-.03,y,y+.105,.062,.177,0x2b4429,leaf)
      const n=Math.ceil((b-a)*21)
      for(let i=0;i<n;i++){
        const x=a+.065+(b-a-.13)*i/n,h=y+.114+rng()*.146,d=.098+rng()*.063
        const c=[0x708346,0x486631,0x648747,0x365d3b,0x547538][i%5]
        for(const sign of [-1,1]){
          const t=pos.length/3,tip=d+sign*(.043+rng()*.049)
          at(x,y+.016,d,c,leaf)
          at(x-.057,h-.078,d+sign*.031,c,leaf)
          at(x+(rng()-.5)*.114,h,tip,c,leaf)
          at(x+.049,h-.072,d+sign*.031,c,leaf)
          ix.push(t,t+1,t+2,t,t+2,t+3)
        }
      }
    }
    function glazing(n:number,lo:number,hi:number,rgb:number){
      slab(.012,L-.012,lo,hi,.047,.066,smoke,windowPane)
      for(let j=0;j<=n;j++){
        const x=.029+(L-.058)*j/n
        slab(x-.026,x+.026,lo,hi,.065,.118,rgb,metal)
      }
      for(const y of [lo,hi-.062])slab(.008,L-.008,y,y+.062,.066,.121,rgb,metal)
    }
    if(wall==='service'){
      // The y=8.13 line is continuous even where terrain rises 60 cm.
      // The survey is obscured by trees in places. Continue the visible
      // pale masonry and pipe bands there, without guessing a shop or door.
      slab(0,L,4.25,8.16,.013,.056,0x77766f)
      slab(0,L,4.22,5.32,.05,.097,0x8b8379)
      slab(0,L,5.29,5.37,.086,.136,0xbab5a9)
      for(let i=0;i<6;i++)for(let j=0;j<3;j++){
        const y=5.37+j*.54
        slab(i*L/6+.006,(i+1)*L/6-.006,y+.005,y+.535,.054,.078,j===1?0xc0bdaf:pearl)
      }
      slab(0,L,6.994,7.18,.069,.113,0x80796d)
      for(const y of [6.73,6.863]){
        slab(0,L,y-.036,y+.036,.094,.166,pewter,metal)
        for(let i=0;i<4;i++){
          const x=(i+.5)*L/4
          slab(x-.022,x+.022,y-.053,y+.053,.076,.181,0x555e62,metal)
        }
      }
      glazing(6,7.14,8.132,pewter)
      slab(0,L,8.13,8.208,.026,.201,0x9f9889,metal)
    }else if(wall==='plaza'){
      // Red-and-ivory fascia over the actual shop glazing. No stock,
      // invented signs or fake advertisements on the approach to P1.
      slab(0,L,4.3,8.15,.017,.055,black)
      glazing(6,4.45,7.269,black)
      slab(.032,L-.032,6.944,7.008,.064,.134,black,metal)
      for(const sign of [-1,1]){
        const x=L*.5+sign*.126
        slab(x-.019,x+.019,5.638,6.334,.132,.176,brass,metal)
        for(const y of [5.705,6.267])slab(x-.022,x+.022,y-.017,y+.017,.062,.135,bronze,metal)
      }
      slab(0,L,7.262,8.098,.04,.158,0x882c35)
      slab(L*.32,L*.68,7.277,8.086,.157,.168,0xe0d2b7)
      for(const y of [7.283,8.044])slab(0,L,y,y+.037,.162,.184,brass,metal)
      for(let j=0;j<6;j++){
        const x=(j+.5)*L/6
        slab(x-.23,x+.23,7.19,7.221,.111,.18,light,glow)
      }
    }else if(wall==='stone'||wall==='recess'){
      // t6:264/265 faces the path at (-798.45,413.99). Polished brown
      // slabs return around the corners. Actual head course at 8.01 m.
      const n=Math.max(3,Math.round(L/.755))
      slab(0,L,4.21,8.026,.003,.045,0x241d19)
      for(let i=0;i<n;i++)for(let j=0;j<4;j++){
        const y=4.768+j*.81
        const c=[0x4f4037,0x534238,0x483a32,0x513f36][Math.floor(rng()*4)]
        slab(i*L/n+.005,(i+1)*L/n-.005,y+.004,y+.805,.044,.062,c,granite)
      }
      slab(0,L,4.211,4.766,.044,.094,0x453830,granite)
      slab(0,L,4.724,4.749,.091,.105,bronze,metal)
      slab(0,L,7.947,8.026,.04,.117,bronze,metal)
      for(const x of [.063,L-.063])slab(x-.035,x+.035,4.74,7.946,.062,.11,bronze,metal)
      if(wall==='recess')hedge(.052,L-.052,5.035)
      else{
        for(const x of [.05,L-1.21])hedge(x,x+1.16,5.036)
      }
    }else{
      const low=wall==='screen'&&az>420
      const head=low?6.844:8.009
      slab(0,L,4.176,head,.014,.044,black)
      const n=wall==='arched'?3:Math.round(L/1.64)
      glazing(n,4.54,head,bronze)
      if(wall==='screen'){
        const bars=Math.round(L/.165)
        for(let i=0;i<bars;i++){
          const x=(i+.5)*L/bars
          slab(x-.017,x+.017,4.55,head,.11,.156,bronze,metal)
        }
      }else if(wall==='arched'){
        // Three round heads below the north return of the porte-cochère.
        const w=L/n
        for(let i=0;i<n;i++){
          const x=(i+.5)*w
          for(const s of [-1,1]){
            const a=x+s*(w/2-.1)
            slab(a-.099,a+.099,4.52,head,.067,.159,pearl)
          }
          for(let j=0;j<16;j++){
            const t=pos.length/3
            for(const a of [j,j+1]){
              const angle=Math.PI*a/16
              const X=x+(w/2-.192)*Math.cos(angle)
              at(X,6.86+.93*Math.sin(angle),.158,pearl,matt)
              at(X,head,.158,pearl,matt)
              at(X,6.86+.93*Math.sin(angle),.064,pearl,matt)
            }
            ix.push(t,t+1,t+3,t+1,t+4,t+3,t,t+3,t+2,t+2,t+3,t+5)
          }
        }
      }else{
        slab(.008,L-.008,7.359,7.425,.113,.14,bronze,metal)
        slab(.024,L-.024,7.371,7.382,.14,.146,brass,metal)
      }
      if(wall!=='arched')hedge(.052,L-.052,5.048)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(ix)
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('tone',new T.Uint8BufferAttribute(tone,4))
  geometry.computeBoundingSphere()
  return geometry
}

// Stable local coordinates for the sub-centimetre veins and metallic
// flecks. The soft reflections move with the eye, not with the wall.
const vertexShader=`
attribute vec4 tone;
varying vec3 P,eyeOffset;
flat varying vec4 tint;
void main(){
  P=position;
  eyeOffset=position-cameraPosition;
  tint=vec4(tone.rgb/255.,tone.a);
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`
const fragment=`
uniform float sun,flash;
uniform sampler2D noiseTex;
varying vec3 P,eyeOffset;
flat varying vec4 tint;
void main(){
  vec3 v=-normalize(eyeOffset);
  vec3 n=normalize(cross(dFdx(eyeOffset),dFdy(eyeOffset)));
  vec3 r=reflect(-v,n);
  float distanceToEye=length(eyeOffset);
  float incidence=max(0.,dot(n,solarRay));
  float beam=incidence*sun*(1.-coverAt(P+n*.075));
  float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec2 p=P.xz+vec2(744.,-367.);
  vec2 q=abs(n.y)>.6?p:vec2(dot(p,vec2(.741,.668)),P.y);
  // Use a second axis on the perpendicular elevations.
  if(abs(n.y)<.6&&abs(dot(n.xz,vec2(.741,.668)))>.7)q.x=dot(p,vec2(-.668,.741));
  float grain=texture2D(noiseTex,q*.932).r-.5;
  float fleck=texture2D(noiseTex,q*.532).r;
  float vein=texture2D(noiseTex,(q+vec2(fleck*.035))*.036).r;
  float sky=smoothstep(-.15,.44,r.y);
  vec3 horizon=mix(vec3(.35,.255,.186),vec3(.41,.605,.706),sky);
  float fin=1.-smoothstep(.01,.035,abs(fract(dot(r.xz,vec2(2.61,4.42))+.04*q.x)-.5));
  float hood=1.-smoothstep(.045,.094,abs(r.y-.255));
  horizon*=1.-.38*hood-.27*fin;
  vec3 warm=vec3(1.,.73,.43);
  float lightPool=pow(.5+.5*cos(q.x*1.83),4.);
  vec3 env=horizon*(.18+.82*sun)+.13*warm*(1.-sun)*lightPool;
  vec3 albedo=tint.rgb;
  float role=tint.a;
  vec3 ambient=mix(vec3(.22,.267,.354),vec3(.749,.779,.793),sun);
  vec3 illum=ambient*(.89+.21*n.y)+beam*vec3(.441,.372,.277);
  illum+=warm*(1.-sun)*(.157+.339*lightPool)*smoothstep(4.5,7.6,P.y);
  vec3 col=albedo*illum*(.985+.073*grain+.055*(vein-.5));
  if(role==1.){
    float speck=smoothstep(.777,.947,fleck);
    col=col*(.893+.17*vein+.213*grain)+speck*illum*.164;
    col+=env*(.231+.337*edge)+.061*vec3(1.,.78,.61)*speck;
  }else if(role==2.){
    col+=env*(.193+.37*edge)+beam*.21;
  }else if(role==3.){
    float offset=dot(v.xz,vec2(n.z,-n.x))/max(.36,dot(v,n));
    vec2 roomPoint=q-vec2(offset,v.y)*1.73;
    float room=pow(.5+.5*cos(roomPoint.x*2.7),9.);
    float rail=1.-smoothstep(.013,.046,abs(roomPoint.y-5.71));
    float jamb=1.-smoothstep(.032,.067,abs(fract(roomPoint.x*.46)-.5));
    float ceiling=1.-smoothstep(.015,.072,abs(roomPoint.y-7.521));
    float lamps=ceiling*smoothstep(.12,.31,fract(roomPoint.x*.92));
    float shade=1.-.47*max(rail,jamb);
    float lamp=smoothstep(.52,.91,room)*exp(-4.2*abs(P.y-6.82+r.y));
    vec3 interior=mix(vec3(.127,.106,.071),vec3(.336,.265,.185),room)*shade;
    interior*=.59+.41*smoothstep(5.49,6.1,roomPoint.y);
    col=.16*col+.42*interior+env*(.447+.39*edge)+warm*(.093+.437*lamp+.77*lamps)*(1.-sun*.69);
  }else if(role==4.)col=albedo*(1.25-.5*sun);
  else if(role==5.)col=albedo*(ambient+.22+abs(dot(n,solarRay))*.252*sun)*(.939+.165*grain);
  col*=.745+.255*smoothstep(4.31,5.21,P.y);
  col+=vec3(.124,.103,.076)*flash;
  vec3 air=mix(vec3(.152,.204,.278),vec3(.669,.751,.814),sun);
  gl_FragColor=vec4(mix(col,air,1.-exp(-.00057*distanceToEye)),1.);
}`
export function addEastFronts(scene:T.Scene,rows:Row[],light:Light,shadeShader:string){
  if(!rows.length)return
  const material=new T.ShaderMaterial({uniforms:{...light},side:T.DoubleSide,vertexShader,fragmentShader:shadeShader+fragment})
  // Two static batches keep the covered return and the hotel separately
  // frustum-culled. Neither relies on the nearest-stock or clothing budget.
  for(const hotel of [true,false]){
    const group=rows.filter(r=>(r.x< -750)===hotel)
    if(!group.length)continue
    const mesh=new T.Mesh(eastBaseGeometry(group),material)
    mesh.name=hotel?'Shangri-La garden frontage':'Wing On Plaza return'
    mesh.layers.enable(1);mesh.layers.enable(3)
    scene.add(mesh)
  }
}
