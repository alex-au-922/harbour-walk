import * as T from 'three'
import { random } from '../world.ts'
import type { Atlas } from './atlas.ts'
import { barriers } from './barriers.ts'
import { snowWindow } from './snowWindow.ts'
import { Decorations, firShader, frame, turn, type Point, winterMaterials } from './christmasLights.ts'
import type { Light } from './weather.ts'

// Face the Avenue spur. Leave room for the photo groups in front
// of the display and a complete circuit behind the plinth.
const x=-525.65,z=32.25,base=4.08,deck=.98,front=2.78631,top=15.98
const brass=0xd39042,gilt=0xffda85,pearl=0xfff6ed
const polar=(a:number,y:number,r:number):Point=>[r*Math.sin(a),y,r*Math.cos(a)]
const radius=(y:number)=>3.41-(y-deck)*.218
// The shorter cars need less headroom. Compress only the upper eight
// gaps so the last train doesn't hide the crown from street level.
const rail=(j:number)=>2.19+.697*Math.min(j,9)+.61*Math.max(0,j-9)
const sign=(rail(8)+rail(9))/2-.06,hoop=radius(sign)+.53

// Lay the lettering out in metres along the drum. Each stroke has a white
// face, brass returns and an actual recess between neighbouring letters.
type XY=[number,number]
function stroke(d:Decorations,at:ReturnType<typeof frame>,path:XY[],width:number,depth=.13){
  const last=path.length-1
  const closed=Math.hypot(path[0][0]-path[last][0],path[0][1]-path[last][1])<1e-6
  // Mitre adjoining edges before adding the narrow brass returns.
  const normals=path.slice(1).map(([u,v],i)=>{
    const dx=u-path[i][0],dy=v-path[i][1],length=Math.hypot(dx,dy)
    return [dy/length,-dx/length]
  })
  const offsets=path.map((_,i)=>{
    const [a,b]=normals[i===0?(closed?last-1:0):i-1]
    const [c,e]=normals[i===last?(closed?0:last-1):i]
    const k=width*.5/(1+a*c+b*e)
    return [(a+c)*k,(b+e)*k]
  })
  const edge=(i:number,s:number,w:number)=>at(path[i][0]+s*offsets[i][0],path[i][1]+s*offsets[i][1],w)
  for(let j=1;j<path.length;j++){
    const a=edge(j-1,-1,0),b=edge(j-1,1,0),c=edge(j,1,0),e=edge(j,-1,0)
    const f=edge(j-1,-1,-depth),g=edge(j-1,1,-depth),h=edge(j,1,-depth),k=edge(j,-1,-depth)
    d.quad(a,b,c,e,pearl,255);d.quad(k,h,g,f,brass,156)
    d.quad(a,e,k,f,brass,152);d.quad(b,g,h,c,gilt,139)
    if(!closed&&j===1)d.quad(a,f,g,b,brass,129)
    if(!closed&&j===last)d.quad(c,h,k,e,brass,129)
  }
}

// Hand-drawn centre lines on a 24-unit tile. The sign and all three
// sections of the curved platform share the same raised brass letters.
const message='大聖誕樹'
const glyphs:Record<string,XY[][]>={
  大:[
    [[1,8],[23,8]],[[12.6,1],[12.25,8],[10.9,13.8],[7.4,19],[1.4,22.95]],
    [[12.7,8.4],[15.35,14.65],[18.7,19.5],[22.9,22.7]],
  ],
  聖:[
    [[.6,1.9],[12.35,1.9]],[[2.75,1.9],[2.75,11.75]],[[10.2,1.9],[10.2,13.05]],
    [[2.8,5.1],[10.1,5.1]],[[2.8,8.2],[10.1,8.2]],[[.55,12.1],[12.4,10.85]],
    [[14.35,2.95],[22.1,2.95],[22.1,11.1],[14.35,11.1],[14.35,2.95]],
    [[2.35,14.9],[21.65,14.9]],[[12,14.9],[12,22.45]],[[3.8,18.55],[20.2,18.55]],[[.9,22.45],[23.1,22.45]],
  ],
  誕:[
    [[2.8,1],[5.45,3.12]],[[.5,5.45],[8.05,5.45]],[[1.35,9.1],[7.05,9.1]],[[1.35,12.7],[7.05,12.7]],
    [[1.75,16.3],[6.85,16.3],[6.85,22.25],[1.75,22.25],[1.75,16.3]],
    [[9,3],[13,3],[10.1,9.2],[13.2,9.2],[12.6,14.1],[11.45,18.4],[8.7,22.9]],
    [[9.1,12.7],[11.5,17.7],[14.6,20.8],[18.35,22.15],[23.7,22.15]],
    [[14.9,3.8],[19.45,2.62],[23.1,1.1]],[[19.6,2.5],[19.6,17.4]],[[19.6,9.3],[23.35,9.3]],
    [[15.6,7.65],[15.6,17.4]],[[14.4,17.4],[23.3,17.4]],
  ],
  樹:[
    [[.5,7.2],[7.18,7.2]],[[4.1,.85],[4.1,23.25]],[[3.85,8],[2.3,13.7],[.45,17.5]],[[4.15,10.1],[6.65,14.25]],
    [[7.65,3.85],[15.9,3.85]],[[11.8,.8],[11.8,7.1]],[[8.1,7.1],[15.55,7.1]],
    [[8.8,10.25],[14.85,10.25],[14.85,14.35],[8.8,14.35],[8.8,10.25]],
    [[8.7,16.25],[10.15,19.4]],[[14.85,16],[13.05,19.65]],[[6.65,21.65],[16.5,19.45]],
    [[16.48,7.1],[23.8,7.1]],[[21.1,.85],[21.1,21.15],[20.35,22.4],[17.45,22.4]],[[16.75,10.55],[18.5,15.1]],
  ],
}

function character(d:Decorations,letter:string,place:ReturnType<typeof frame>,w:number,h:number,depth:number){
  // Tile y runs downwards. Keep widths constant even around the bends.
  const at=(u:number,v:number,z=0)=>place((u-12)*w/24,(12-v)*h/24,z*depth)
  for(const line of glyphs[letter])stroke(d,at,line,letter==='大'?2.26:1.66,1)
}

// Eight folded points, two longer vertical tips and a warm pearl centre.
// A small brass return and a second set of facets keep it lit on both sides.
function star(d:Decorations,m:ReturnType<typeof frame>,size:number){
  const edge=(i:number,w:number)=>{
    const a=turn*i/16
    const r=i%2?.17:i%4?.338:i%8?.433:.499
    return m(r*Math.sin(a),r*Math.cos(a),w)
  }
  for(let i=0;i<16;i++){
    const l=edge(i,0),r=edge(i+1,0),u=edge(i,-.09),v=edge(i+1,-.09)
    d.tri(l,r,m(0,0,.116),i%2?0xffc04f:0xfff3c7,i%2?215:250)
    d.tri(v,u,m(0,0,-.19),i%2?0xffefb7:0xf1a340,i%2?245:198)
    d.quad(l,u,v,r,brass,144)
    if(i%2===0)d.bulb(edge(i,.019),size*.25,0xd79745)
  }
  d.orb(m(0,0,.105),size*.081,pearl,8)
  d.bulb(m(0,0,.18),size*.59,0xffd483)
}

function lettering(d:Decorations){
  const step=.724,size=.56,face=hoop+.071
  // Deep pine enamel separates the strokes from the needles and moving cars.
  const panel=(a:number,h:number)=>polar(a,sign+h,hoop-.012)
  for(let j=0;j<108;j++){
    const a=turn*j/108,b=turn*(j+1)/108
    d.quad(panel(a,-.29),panel(b,-.29),panel(b,.29),panel(a,.29),0x103738,44)
  }
  for(let i=0;i<3;i++){
    const section=front+turn*i/3
    for(const [j,letter] of [...message].entries()){
      const a=section+(j-1.5)*step/face
      character(d,letter,frame(polar(a,sign,face),a),.63,size,.09)
    }
    for(const side of [-1,1]){
      const a=section+side*1.857/face
      star(d,frame(polar(a,sign,face),a,.443),.443)
    }
  }
  const centre=top-.6
  d.drum([0,rail(17),0],.065,centre-.55-rail(17),brass,162,12)
  starLamp(d,frame(polar(front,centre,.105),front,1.1),1.1)
}

function starLamp(d:Decorations,m:ReturnType<typeof frame>,size:number){
  const n=size>.5?64:32
  const rim=Array.from({length:n+1},(_,i):XY=>[.517*Math.cos(turn*i/n),.517*Math.sin(turn*i/n)])
  stroke(d,m,rim,.058,.19)
  for(let i=0;i<n;i+=4)d.bulb(m(...rim[i],.012),.436*size,0x65524a)
  star(d,m,size)
}

function track(d:Decorations,y:number,r:number,band:boolean,detail:boolean){
  const n=Math.max(36,Math.ceil(31*r))
  function strip(inner:number,low:number,outer:number,high:number,tint:number,finish:number){
    for(let i=0;i<n;i++){
      const a=turn*i/n,b=turn*(i+1)/n
      d.quad(polar(a,y+low,inner),polar(a,y+high,outer),polar(b,y+high,outer),polar(b,y+low,inner),tint,finish)
    }
  }
  const depth=band?.123:.096
  if(!detail){
    strip(r,-depth,r,0,0xc48b42,157)
    strip(r-.314,-depth,r,-depth,0x36281a,92)
    strip(r,-.017,r+.002,.004,gilt,235)
    return
  }
  strip(r-.314,0,r,0,0x9e682e,151)
  strip(r-.314,-depth,r-.314,0,brass,130)
  for(let i=0;i<n;i+=3){
    const u=i*turn/n,v=u+.053/r
    d.quad(polar(u,y-.05,r-.57),polar(u,y-.05,r-.264),polar(v,y-.05,r-.264),polar(v,y-.05,r-.57),brass,135)
  }
  strip(r,-depth,r+.003,-depth+.015,gilt,194)
  for(const k of [.077,.216])strip(r-k,.001,r-k,.019,gilt,162)
  if(band)for(let i=0;i<n*2;i++){
    const a=turn*i/(n*2),p=frame(polar(a,y-.061,r+.002),a)
    d.quad(p(-.009,-.038),p(-.009,.038),p(.009,.038),p(.009,-.038),0x45250e,67)
    d.bulb(p(0,0,.011),.079,0xfcbb65)
  }
}

// Five bent sprays fan out from a common stem. Roll the two sides in
// opposite directions, keeping the longest shoot inside the running rails.
function firTips(light:Light,fir:T.Texture){
  const pos:number[]=[],uv:number[]=[],shade:number[]=[],rng=random(29042)
  for(const k of [0,-2,2,-1,1]){
    const lean=k*.117,length=.424-.07*Math.abs(k)
    const width=.157-.023*Math.abs(k)
    function vertex(t:number,side:number){
      const roll=k*.008*side
      pos.push(lean*t+side*width,.091-length*t+.031*t*t+lean*side*.197,
        .034+.104*t+.038*Math.sin(Math.PI*t)-.018*Math.abs(k)+roll)
      uv.push(side<0?.006:.494,.006+.488*t)
      shade.push(.58+.447*t-.052*Math.abs(k)+roll)
    }
    for(const t of [0,.5]){
      vertex(t,-1);vertex(t,1);vertex(t+.5,1)
      vertex(t,-1);vertex(t+.5,1);vertex(t+.5,-1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
  const paint=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{sun:light.sun,flash:light.flash,firAtlas:{value:fir}},
    vertexShader:`
      attribute float shade;
      uniform float sun;
      varying vec2 st;
      varying float light;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        int cell=gl_InstanceID+gl_VertexID/12;
        st=uv+.5*vec2(float(cell&1),float((cell>>1)&1));
        float moss=.5+.5*sin(7.*p.x-11.*p.y+16.*p.z);
        light=shade*(.5+.33*moss+.395*sun);
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:firShader+`
      uniform float flash;
      varying vec2 st;
      varying float light;
      void main(){gl_FragColor=vec4(needles(st,light)+flash*.067,1.);}`
  })
  const matrices:T.Matrix4[]=[]
  for(let row=0;row<57;row++){
    const height=deck+.134+Math.min(row,13)*.17+Math.max(0,row-13)*.248,r=radius(height)
    const n=Math.ceil(turn*r/(row<14?.196:.309))
    for(let j=0;j<n;j++){
      const a=turn*(j+.58*rng())/n+row*2.4
      const h=height+(rng()-.5)*.144
      const angles=new T.Euler(-.215+(rng()-.5)*.077,a,(rng()-.5)*3.7,'YXZ')
      const s=(.87+.33*rng())*Math.min(1,r*.77)
      const m=new T.Matrix4().makeRotationFromEuler(angles)
      m.scale(new T.Vector3(s,s,1)).setPosition(...polar(a,h,radius(h)-.076))
      matrices.push(m)
    }
  }
  const tips=new T.InstancedMesh(geometry,paint,matrices.length)
  matrices.forEach((m,i)=>tips.setMatrixAt(i,m))
  tips.name='K11 MUSEA fir tips'
  return tips
}

// Interleave five-point stars, snowflakes and round gold baubles. The
// little amber centre sits in front of the enamel, with foil at the edge.
function jewel(d:Decorations,a:number,y:number,kind:number){
  const p=frame(polar(a,y,radius(y)+.115),a)
  const n=kind===0?10:kind===1?12:16
  const edge=(j:number,inner=false)=>{
    const b=turn*j/n
    const r=(kind===0?(j%2?.058:.116):kind===1?(j%2?.049:.123):.109)*(inner?.9:1)
    return p(r*Math.sin(b),r*Math.cos(b),inner?.021:.012)
  }
  const hook=kind===0?.116:kind===1?.123:.109
  const wire=(h:number,z:number)=>[p(-.0031,h,z),p(.0031,h,z)]
  const [l,r]=wire(hook*.85,.009),[a1,a2]=wire(hook+.034,-.022),[b1,b2]=wire(hook+.048,-.16)
  d.quad(l,r,a2,a1,brass,112);d.quad(a1,a2,b2,b1,brass,112)
  for(let j=0;j<n;j++){
    const u=edge(j),v=edge(j+1),left=edge(j,true),right=edge(j+1,true)
    d.quad(u,v,right,left,j%2?brass:gilt,182)
    d.tri(left,right,p(0,0,.03),j%2?0xffdda1:0xffeac2,239)
    d.tri(u,v,p(0,0,-.083),brass,148)
  }
  // Dark wire traces each hanging star or a sunburst on the round enamel.
  if(y<5.5&&kind!==1){
    const steps=kind===0?10:32
    const outline=(i:number,offset:number)=>{
      const t=turn*i/steps
      const r=(kind===0?(i%2?.026:.072):.036+.049*Math.abs(Math.cos(4*t)))+offset
      return p(r*Math.sin(t),r*Math.cos(t),.031)
    }
    for(let i=0;i<steps;i++){
      d.quad(outline(i,0),outline(i+1,0),outline(i+1,.006),outline(i,.006),0x573518,58)
    }
  }
  for(let i=0;i<8;i++){
    const pin=(j:number)=>p(.022*Math.sin(turn*j/8),.022*Math.cos(turn*j/8),.032)
    d.tri(pin(i),pin(i+1),p(0,0,.041),0x683817,97)
  }
  d.bulb(p(0,0,.048),kind===0?.29:.375,0x544020)
}

function boughs(d:Decorations){
  const rng=random(1816)
  const green=[0x174328,0x163525,0x0c301a,0x122e20,0x253f22]
  // Irregularly overlapping skirts fill in the dark interior from all
  // angles. Tiny lamps are offset in depth as well as around the tree.
  for(let row=0;row<31;row++){
    const y=deck+.422*row,r=radius(y),n=Math.ceil(turn*r/.311)
    const at=(j:number,t:number,w:number)=>polar(turn*j/n+2.4*row,y+t,radius(y+t)+w)
    for(let j=0;j<n;j++){
      const a=at(j,-.034,-.146),b=at(j+1,-.034,-.146)
      const c=at(j+1,.472,-.155),e=at(j,.472,-.155)
      const v=at(j+.26+.48*rng(),.17*rng()-.04,rng()*.066-.068)
      const tint=green[(j+row)%5]
      d.tri(a,b,v,0x092016);d.tri(b,c,v,tint)
      d.tri(v,c,e,green[(j+2*row)%5]);d.tri(e,a,v,green[(j+3*row)%5])
    }
  }
  d.drum([0,14,0],.412,.135,0x14311c,5,24)
  d.drum([0,14.135,0],.28,.083,brass,151,24)
  d.endSilhouette()
  for(let i=0;i<12700;i++){
    const a=rng()*turn,y=deck+.05+rng()*(rail(17)-deck)
    if(rng()>.21+.79*radius(y)/3.41||Math.abs(y-sign)<.324)continue
    const hue=i%5===0?0xffb555:i%3===0?0xfff0d1:0xffda87
    const r=radius(y)+rng()*.12+.017
    d.bulb(polar(a,y,r),.125+rng()**2*.184,hue)
    if(i%6===0)d.orb(polar(a,y,r-.022),.018,i%4?brass:gilt,4)
  }
  for(let j=-2;j<17;j++){
    if(j===8)continue
    const y=j<0?deck+.31+(j+2)*.556:rail(j)+(j<9?.34:.31)
    const n=3*Math.max(3,Math.round(turn*radius(y)/1.14))
    for(let i=0;i<n;i++){
      const a=front+turn*(i+.43*j)/n
      const h=y+(i%2?1:-1)*(j<9?.086:.061)
      jewel(d,a,h,(i+j+3)%3)
    }
  }
}

// Assemble each coach tangent to its own stretch of track. The spacing is
// an arc length, so the short carriages also fit around the upper rings.
function convoy(d:Decorations,y:number,r:number,a:number){
  const s=Math.min(1,.45+.22*r)
  const ruby=0xe53112,orange=0xff6814,roof=0x612216,iron=0x321d12
  for(let i=0;i<4;i++){
    const angle=a-i*.732*s/r,p=frame(polar(angle,y+.019,r),angle,s)
    const box=(x0:number,x1:number,y0:number,y1:number,w:number,tint:number,finish=98)=>{
      for(const side of [-w,w]){
        d.quad(p(x0,y0,side),p(x0,y1,side),p(x1,y1,side),p(x1,y0,side),tint,finish)
      }
      for(const u of [x0,x1])d.quad(p(u,y0,-w),p(u,y1,-w),p(u,y1,w),p(u,y0,w),tint,finish)
      d.quad(p(x0,y1,-w),p(x0,y1,w),p(x1,y1,w),p(x1,y1,-w),tint,finish)
      d.quad(p(x0,y0,-w),p(x0,y0,w),p(x1,y0,w),p(x1,y0,-w),iron,88)
    }
    box(-.347,.348,.064,.089,.094,iron)
    box(-.327,.328,.089,.113,.098,gilt,164)
    // Raised hubs, brass cranks and an iron tyre on each running rail.
    for(const x of i?[-.221,.221]:[-.221,-.042,.204]){
      const rim=(k:number,q:number,w:number)=>p(x+q*Math.sin(k*turn/10),.052+q*Math.cos(k*turn/10),w)
      d.tube([p(x,.052,-.081),p(x,.052,.097)],s*.053,iron,107,10)
      for(let k=0;k<10;k++){
        d.quad(rim(k,.053,.098),rim(k+1,.053,.098),rim(k+1,.041,.098),rim(k,.041,.098),brass,131)
        d.tri(rim(k,.041,.098),rim(k+1,.041,.098),p(x,.052,.101),k%2?0x572113:0x40211a,103)
      }
      d.orb(p(x,.052,.106),s*.018,gilt,5)
    }
    d.quad(p(-.22,.044,.11),p(.206,.044,.11),p(.206,.054,.11),p(-.22,.054,.11),gilt,147)
    if(i)box(.332,.41,.073,.091,.033,brass)
    const end=i?.31:-.101
    box(-.314,end,.112,.26,.084,i%2?orange:ruby,182)
    box(-.33,end+.016,.26,.277,.103,roof)
    for(const side of [-1,1]){
      d.quad(p(-.33,.277,.103*side),p(end+.016,.277,.103*side),p(end+.016,.304,0),p(-.33,.304,0),roof,124)
      const u=side<0?-.33:end+.016
      d.tri(p(u,.277,-.103),p(u,.277,.103),p(u,.304),brass,131)
    }
    box(-.33,end+.016,.256,.264,.106,brass,182)
    for(let w=0;w<(i?5:1);w++){
      const x0=i?-.266+.111*w:-.265
      const light=(u:number,v:number,w:number,h:number,z:number,c:number,g:number)=>
        d.quad(p(u,v,z),p(u+w,v,z),p(u+w,v+h,z),p(u,v+h,z),c,g)
      light(x0-.007,.161,.091,.083,.086,roof,127)
      light(x0,.169,.078,.067,.088,w%2?0xffae43:0xffd876,223)
      light(x0+.036,.169,.006,.067,.09,brass,129)
      light(x0-.004,.151,.086,.009,.09,gilt,146)
    }
    if(i)continue
    d.tube([p(.014,.226),p(.014,.274)],s*.034,brass,136,8)
    d.orb(p(.014,.274),s*.034,gilt,7)
    d.tube([p(-.108,.177),p(.267,.177)],s*.073,ruby,137,10)
    for(const u of [-.071,.159,.267])d.tube([p(u,.177),p(u+.02,.177)],s*.079,gilt,159,10)
    d.tube([p(.18,.236),p(.18,.314)],s*.036,roof,133,8)
    d.tube([p(.18,.313),p(.18,.338)],s*.052,brass,155,8)
    d.orb(p(.287,.18),s*.059,gilt,8)
    d.bulb(p(.352,.18),.281,0xffd57b)
    d.bulb(p(.304,.19,.059),.186,0xffb252)
  }
}

// Brushed brass reflects soft vertical bands of warm shop windows, cool
// sky and the dark paving across its curved face. Keep the soffit inset.
function plinth(light:Light){
  const profile=[[3.93,-.31],[3.93,.091],[4.048,.105],[base,.134],[base,.928],[4.061,.958],[4.039,.98],[.01,.98]]
  const geometry=new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(u,v)),128)
  const material=new T.ShaderMaterial({
    uniforms:{sun:light.sun,flash:light.flash},side:T.DoubleSide,
    vertexShader:`
      varying vec3 p;
      varying vec3 view;
      void main(){
        p=position;view=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec3 view;
      uniform float sun,flash;
      void main(){
        vec3 n=normalize(vec3(p.x,0.,p.z));
        vec3 v=reflect(-normalize(view),n);
        float a=atan(v.x,v.z);
        float bands=.5+.25*sin(a*7.)+.15*sin(a*16.+1.7)+.1*cos(a*21.);
        float glint=pow(max(0.,cos(11.*a)),12.);
        float edge=smoothstep(.925,.95,p.y)+1.-smoothstep(.12,.15,p.y);
        vec3 metal=vec3(.24,.149,.085)+bands*vec3(.412,.316,.165);
        metal+=glint*vec3(.215,.19,.138)+edge*vec3(.26,.226,.177);
        metal=mix(metal,vec3(.34,.35,.51),.69*pow(max(0.,cos(3.*a-.6)),9.));
        metal+=.005*sin(p.y*338.)+.08*sun+.05*flash;
        if(p.y<.096)metal=vec3(.069,.061,.051);
        if(p.y>.975){
          float r=length(p.xz);
          float gleam=.51+.25*cos(48.*a)+.21*sin(25.*a+.3);
          metal=mix(vec3(.109,.073,.046),metal*.87,smoothstep(3.24,3.89,r));
          metal+=vec3(.35,.239,.087)*gleam*smoothstep(3.29,3.57,r)*(1.-smoothstep(3.58,3.98,r));
          metal+=vec3(.43,.34,.16)*(1.-smoothstep(.01,.016,abs(r-3.64)));
        }
        gl_FragColor=vec4(metal,1.);
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='K11 MUSEA brass base'
  return mesh
}

function paving(atlas:Atlas,ground:number){
  const pos:number[]=[],col:number[]=[],index:number[]=[]
  const n=96
  for(let j=0;j<=8;j++)for(let i=0;i<n;i++){
    const a=turn*i/n,t=j/8,[u,,v]=polar(a,0,base-.13+2.91*t)
    const glow=(1-t)**3*(.64+.18*Math.cos(a*18)+.1*Math.sin(a*41))
    pos.push(u,atlas.ground(x+u,z+v)-ground+.023,v)
    col.push(glow,glow*.42,glow*.08)
    const l=i+j*n,r=(i+1)%n+j*n
    if(j)index.push(l-n,r-n,l,l,r-n,r)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setIndex(index)
  const m=new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,side:T.DoubleSide})
  m.forceSinglePass=true
  const pool=new T.Mesh(g,m)
  pool.name='K11 MUSEA glow on paving'
  return pool
}

// The Regent blocks the view from the western half of the Avenue. Attach
// a double-sided direction sign to the landward spur's existing handrail.
// Its width runs parallel to the rail, leaving the walking surface free.
function turnSign(paint:T.ShaderMaterial,bulbs:T.ShaderMaterial){
  const d=new Decorations()
  const edge=.365,width=1.284
  const corner:XY[]=[[-width,-edge],[width,-edge],[width,edge],[-width,edge]]
  for(const side of [1,-1]){
    const p=frame([0,0,side*.068],side>0?0:Math.PI)
    d.quad(p(-width,-edge),p(width,-edge),p(width,edge),p(-width,edge),0x112e32,90)
    for(let i=0;i<4;i++){
      const a=corner[i],b=corner[(i+1)%4]
      d.quad(p(...a),p(...b),p(...b,-.068),p(...a,-.068),brass,158)
      d.quad(p(a[0],a[1],.005),p(b[0],b[1],.005),p(.975*b[0],.92*b[1],.005),p(.975*a[0],.92*a[1],.005),gilt,214)
    }
    const angle=side>0?0:Math.PI
    for(const [j,letter] of [...message].entries()){
      const at=frame(p(.17*side+(j-1.5)*.423,0,.021),angle)
      character(d,letter,at,.391,.446,.027)
    }
    star(d,frame(p(1.114*side,0,.021),angle,.191),.191)
    const arrow=frame(p(-.865*side,0,.021),side>0?0:Math.PI)
    stroke(d,arrow,[[0,-.16],[-.16*side,0],[0,.16]],.065,.027)
    stroke(d,arrow,[[-.15*side,0],[.188*side,0]],.062,.027)
    const u=.82*side
    d.tube([[u,-.36,0],[u,-.97,0]],.046,brass,141,8)
  }
  const {solid}=d.build('K11 MUSEA turn sign',paint,bulbs,0)
  solid.position.set(-526.74,6.78,-45.61)
  solid.rotation.y=Math.PI/2+.0884
  return solid
}

export function winterScenes(scene:T.Scene,atlas:Atlas,light:Light,cycle:{value:number},fir:T.Texture){
  const ground=atlas.ground(x,z)
  const tree=new T.Group()
  tree.name='K11 MUSEA Christmas train tree'
  tree.position.set(x,ground,z)
  barriers(atlas).span(x,z,ground,x,z,ground,base,-.2,top)

  const {paint,bulbs}=winterMaterials(light,cycle,fir)
  const shell=new Decorations(),trains=[new Decorations(),new Decorations(),new Decorations()]
  const rings=Array.from({length:18},(_,j)=>{
    const y=rail(j),band=j===8||j===9,r=band?hoop+.035:radius(y)+.399
    track(shell,y,r,band,false)
    if(j!==8){
      const motor=r>2.57?0:r>1.41?1:2
      const angle=front+.43+j*2.38
      convoy(trains[motor],y,r-.151,angle)
      if(j<4)convoy(trains[motor],y,r-.151,angle+Math.PI)
    }
    return {y,r,band}
  })
  lettering(shell)
  boughs(shell)
  for(const {y,r,band} of rings)track(shell,y,r,band,true)
  const {solid,bulbs:fairy,distant}=shell.build('K11 MUSEA tree',paint,bulbs,0)
  const rolling=trains.map((d,i)=>{
    const cars=d.build('K11 MUSEA train '+(i+1),paint,bulbs,0)
    tree.add(cars.solid,cars.bulbs)
    return cars
  })
  const tips=firTips(light,fir),glow=paving(atlas,ground)
  const branchlet=tips.geometry.attributes.position.count/5
  tree.add(plinth(light),solid,fairy,tips,glow)
  const signpost=turnSign(paint,bulbs)
  scene.add(tree,signpost)
  const cabinet=snowWindow(scene,atlas,paint,bulbs,starLamp)

  return (eye:T.Vector3,small=false)=>{
    const d2=eye.distanceToSquared(tree.position)
    cabinet(eye,cycle.value,light.sun.value<1,small)
    signpost.visible=eye.distanceToSquared(signpost.position)<89**2
    // The eastern end of the boardwalk is 272 m away in plan. Keep the
    // same landmark all the way round the bend on either display size.
    tree.visible=d2<325**2
    if(!tree.visible)return
    const close=d2<(small?42:61)**2
    const night=light.sun.value<1
    // Point intensity already falls with the projected diameter. Don't
    // switch off every lamp at once while walking towards the pier.
    fairy.visible=night
    tips.visible=close
    // Keep the central shoot, then the two outer shoots, then the full
    // five-branch fan as the visitor approaches the first running rail.
    const shoots=d2<(small?9:12)**2?5:d2<(small?18:24)**2?3:1
    tips.geometry.setDrawRange(0,shoots*branchlet)
    solid.geometry.setDrawRange(0,close?Infinity:distant)
    glow.visible=night&&d2<83**2
    glow.material.opacity=.395*(1-light.sun.value)
    for(const [i,{solid,bulbs}] of rolling.entries()){
      solid.visible=close
      bulbs.visible=close&&night
      if(close)solid.rotation.y=bulbs.rotation.y=cycle.value*(i+1)
    }
  }
}
