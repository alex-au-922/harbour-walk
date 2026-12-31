import * as T from 'three'
import type { Light } from './weather'

// Centres of the bottom and upper arrises and the horizontal reading
// direction of each inclined face in 11-sw-4d/B356061722201063A0. The
// returns in particular aren't interchangeable with a straight façade.
const panels = [
  // Pier side, left to right. Leave the tenth pier at the corner bare.
  [10.710,4.219,68.716,8.497,68.927,-.0805,-.9968,0],
  [10.446,4.222,65.444,8.235,65.665,-.0803,-.9968,1],
  [10.182,4.225,62.194,7.971,62.423,-.0809,-.9967,2],
  [9.910,4.228,58.829,7.702,59.067,-.0808,-.9967,3],
  [9.630,4.231,55.388,7.423,55.636,-.0802,-.9968,4],
  [9.350,4.234,51.936,7.146,52.193,-.0809,-.9967,5],
  [9.087,4.238,48.686,6.883,48.951,-.0815,-.9967,6],
  [8.816,4.241,45.355,6.616,45.629,-.0803,-.9968,7],
  [8.546,4.244,42.034,6.348,42.318,-.0809,-.9967,8],
  // Piazza, museum side and Salisbury Road.
  [-13.308,4.319,28.008,-13.835,30.134,-.9709,-.2396,2],
  [-16.495,4.323,27.225,-17.022,29.349,-.9715,-.2372,0],
  [-19.592,4.328,26.475,-20.139,28.591,-.9722,-.2340,8],
  [-22.860,4.332,25.623,-23.443,27.726,-.9550,-.2965,3,1.76],
  [-127.900,3.997,37.462,-125.793,37.316,.0725,.9974,1],
  [-126.744,4.019,50.386,-124.688,50.266,.0697,.9976,0,2.04],
  [3.996,4.074,76.372,3.815,74.200,.9966,-.0823,4],
]

// Original season of nine imaginary productions. Each plate has its own
// illustration and lettering. No photography or performance assets.
const w=448,h=672
const cream='#fff4dc',gold='#f9c356',midnight='#101936',red='#c42933'
const serif='"Songti TC","Noto Serif TC","PMingLiU",Georgia,serif'
const sans='"PingFang HK","Noto Sans TC","Microsoft JhengHei","Songti TC",Arial,sans-serif'

function playbills(){
  const sheet=document.createElement('canvas')
  sheet.width=w*3;sheet.height=h*3
  const c=sheet.getContext('2d')!
  const tau=Math.PI*2
  function start(i:number,top:string,bottom:string){
    if(i)c.restore()
    c.save()
    c.translate(i%3*w,Math.floor(i/3)*h)
    c.beginPath();c.rect(0,0,w,h);c.clip()
    const g=c.createLinearGradient(0,0,w*.4,h)
    g.addColorStop(0,top);g.addColorStop(1,bottom)
    c.fillStyle=g;c.fillRect(0,0,w,h)
  }
  function text(s:string,x:number,y:number,px:number,colour:string,max=w-62,font=sans){
    c.fillStyle=colour;c.textAlign='center';c.textBaseline='middle'
    c.font='700 '+px+'px '+font;c.fillText(s,x,y,max)
  }
  function foot(genre:string,venue:string,colour:string){
    c.fillStyle=colour;c.fillRect(34,598,w-68,2)
    text(genre,104,626,20,colour,137)
    text(venue,339,626,20,colour,154)
  }
  function oval(x:number,y:number,rx:number,ry:number,colour:string,angle=0){
    c.fillStyle=colour;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);c.fill()
  }
  function shape(colour:string,...p:number[]){
    c.fillStyle=colour;c.beginPath();c.moveTo(p[0],p[1])
    for(let j=2;j<p.length;j+=2)c.lineTo(p[j],p[j+1])
    c.closePath();c.fill()
  }
  function curve(colour:string,width:number,...p:number[]){
    c.strokeStyle=colour;c.lineWidth=width;c.beginPath();c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=6)c.bezierCurveTo(p[i],p[i+1],p[i+2],p[i+3],p[i+4],p[i+5])
    c.stroke()
  }
  function stars(colour:string,n:number){
    for(let j=0;j<n;j++){
      const x=(j*127+7)%w,y=(j*j*43+13)%h,r=j%7?.9:2.3
      oval(x,y,r,r,colour)
      if(r>2)shape(colour,x-6,y,x-1,y-1,x,y-9,x+1,y-1,x+6,y,x+1,y+1,x,y+9,x-1,y+1)
    }
  }
  // Pleated opera fan, two sprays of plum blossom and the silk tassel.
  start(0,'#fb4834','#750f2c')
  oval(224,317,172,172,'#970d27')
  for(let i=0;i<26;i++){
    const a=(i-13)*.094,b=a+.094
    const x=224+258*Math.sin(a),y=445-258*Math.cos(a)
    shape(i%2?cream:'#f6bf75',224,445,x,y,224+258*Math.sin(b),445-258*Math.cos(b))
    shape('#56152a',224,445,x*.34+224*.66,y*.34+445*.66,228,445)
  }
  curve(gold,4,224,445,212,503,281,475,296,554)
  for(let j=0;j<4;j++)curve(cream,2,296,540,290,561,285+8*j,557,271+12*j,579)
  oval(224,445,9,9,gold)
  curve('#501d2b',6,58,361,118,332,191,312,272,223)
  for(const [x,y] of [[126,332],[168,311],[220,272],[235,242],[253,247],[307,309],[67,453]]){
    for(let j=0;j<5;j++)oval(x+12*Math.sin(tau*j/5),y+12*Math.cos(tau*j/5),10,10,red)
    oval(x,y,6,6,gold)
  }
  text('一 闋 紅',224,90,83,cream,360,serif)
  text('A  F O L D  O F  R E D',224,156,21,gold)
  foot('粵劇選段','大劇院',cream)

  // Two opposing profiles in an elliptical mirror.
  start(1,'#49283b','#1f1421')
  for(let j=0;j<4;j++)oval(224,247,164-j*7,207-j*7,[gold,'#672939',gold,'#e48f52'][j])
  for(const s of [1,-1]){
    c.save();c.translate(224,240);c.scale(s,1)
    const tone=s>0?'#291a31':cream
    oval(71,-55,57,72,tone)
    shape(tone,26,-105,16,-32,1,-8,20,-4,13,19,27,43,65,51,66,84,20,157,103,112,119,-37)
    oval(33,-33,14,4,'#c76e4d',.22)
    c.restore()
  }
  text('鏡 裏 人',224,488,70,cream,357,serif)
  text('BEHIND  THE  MIRROR',224,553,25,gold)
  foot('舞台劇','劇場',cream)

  // A two-deck cross-harbour ferry beneath the cloud line.
  start(2,'#64c7ed','#f0ead7')
  oval(318,243,89,89,cream)
  for(let i=0;i<3;i++)for(let j=0;j<19;j++)
    oval(j*30-41,306+i*36+41*Math.sin(j*.6+i),45,32,['#99c7ca','#4a99ae','#276082'][i])
  c.fillStyle='#105976';c.fillRect(0,382,w,305)
  for(let j=0;j<87;j++){
    c.fillStyle=j%3?'#64bacd':'#f5d579';c.fillRect(j*193%w,396+(j*79%192),10+j%45,2+j%3)
  }
  shape('#172644',21,376,420,376,384,410,67,410)
  shape('#175447',34,360,409,360,397,387,43,387)
  c.fillStyle=cream;c.fillRect(62,309,318,51);c.fillRect(120,286,200,24)
  for(let j=0;j<16;j++){
    c.fillStyle='#326482';c.fillRect(69+j*19.4,315,14,20)
    c.fillStyle='#17453f';c.fillRect(69+j*19.4,341,14,20)
  }
  c.fillStyle='#134436';c.fillRect(45,301,351,8);c.fillRect(211,249,26,43)
  c.fillStyle=cream;c.fillRect(211,260,26,10)
  text('聽 海 書',224,94,81,midnight,365,serif)
  text('T I D E   L E T T E R S',224,166,24,midnight)
  foot('室樂音樂會','音樂廳',cream)

  // Amber cello and thin arcing bow trails.
  start(3,'#151734','#144780')
  stars('#ffe092',79)
  for(let j=0;j<22;j++)curve('#e9c8877a',1.4,-30,550-j*8,198,547-j*6,370,544-j*10,482,152-j*9)
  c.save();c.translate(224,399);c.rotate(.43)
  oval(0,63,116,103,'#d16e31');oval(0,-76,92,83,'#f19b3c')
  shape('#f1a63a',-84,-98,84,-98,46,-6,93,57,-93,57,-46,-6)
  for(const s of [-1,1])curve(midnight,7,51*s,-48,76*s,-49,38*s,40,64*s,25)
  shape(midnight,-18,-267,18,-267,24,-30,-24,-30)
  oval(0,-287,25,33,gold)
  shape(midnight,-13,155,-24,72,24,72,13,155)
  for(let j=-3;j<=3;j+=2)curve(cream,2,j*3,-265,j*4,-67,j*5,0,j*5,81)
  c.restore()
  text('夜',76,96,87,cream,95,serif);text('絃',76,197,87,gold,95,serif)
  text('NIGHT  STRINGS',125,574,21,cream,195)
  foot('大提琴獨奏會','音樂廳',cream)

  // The keys of a piano turn into city blocks reflected in wet asphalt.
  start(4,'#3027bb','#0d1945')
  oval(320,370,115,115,'#fdd935')
  for(let i=0;i<15;i++){
    const x=i*31,y=245+(i*117%202)
    c.fillStyle=i%2?'#3662ed':'#17157d';c.fillRect(x,y,30,575-y)
    c.fillStyle=i%2?'#aae7ff':gold
    for(let k=0;k<5;k++)c.fillRect(x+6,y+10+k*15,14,5)
  }
  c.save();c.translate(-17,510);c.rotate(-.21)
  for(let i=0;i<16;i++){
    c.fillStyle=cream;c.fillRect(i*32,0,29,82)
    if(i%7!==2&&i%7!==6){c.fillStyle=midnight;c.fillRect(i*32+21,0,18,54)}
  }
  c.restore()
  text('午夜轉車',224,100,87,'#feea3b')
  text('MIDNIGHT  CHANGE',224,190,40,cream)
  foot('音樂劇','大劇院',cream)

  // Layered mountain silhouettes, a winter sun and an egret.
  start(5,'#fff4cc','#b6d4c7')
  oval(124,195,75,75,'#d85837')
  for(let j=0;j<6;j++){
    const ridge=[-6,680]
    for(let i=0;i<80;i++)ridge.push(i*6-6,285+j*60+47*Math.sin(i*.089+j*4)+12*Math.sin(i*.32+j)+7*Math.sin(i*1.18))
    shape(['#bac8b2','#9fbba4','#73a599','#478588','#255263','#173447'][j],...ridge,w+10,680)
  }
  curve(cream,6,52,407,162,406,142,351,182,390,191,343,215,378,303,303)
  oval(185,388,24,6,cream)
  text('霧',359,85,77,midnight,84,serif);text('山',359,175,77,midnight,84,serif);text('行',359,265,77,midnight,84,serif)
  text('MOUNTAIN    MIST',155,59,23,midnight)
  foot('中樂音樂會','音樂廳',cream)

  // A flared brass bell, three valves and a spray of syncopated notes.
  start(6,'#f8c02c','#f7e487')
  const green='#073d43'
  oval(182,379,162,162,green)
  c.save();c.translate(201,397);c.rotate(-.46)
  curve(gold,15,-75,-2,-144,-2,-144,77,-82,77,61,77,81,88,81,42,81,17,61,10,50,10)
  c.fillStyle=gold;c.fillRect(-156,-11,245,25)
  shape(gold,43,-10,166,-68,161,66,47,12)
  oval(162,0,22,70,cream);oval(166,0,14,65,'#e26525')
  for(let j=0;j<3;j++){
    c.fillStyle=cream;c.fillRect(j*39-80,-64,13,117)
    c.fillRect(j*39-88,-68,31,9)
  }
  c.restore()
  for(let j=0;j<14;j++)oval(257+Math.sin(j*7)*59,229-j*4+Math.cos(j*3)*43,4+j%6,5,red,j)
  text('金色切分',224,86,81,green)
  text('BRASS  AFTER  DUSK',224,151,26,green)
  foot('爵士樂之夜','音樂廳',green)

  // Two dancers with different lines of action and costumes.
  function dancer(ink:string,skirt:string){
    oval(13,-111,20,25,ink,-.2);oval(29,-128,13,12,ink)
    curve(ink,11,17,-97,14,-73,-25,-63,-24,-47)
    shape(ink,-34,-75,21,-92,4,-14,12,22,-48,18,-30,-31)
    curve(ink,11,-17,-74,-70,-77,-88,-15,-160,-48)
    curve(ink,9,12,-83,80,-79,84,-132,160,-166)
    curve(ink,14,-19,16,55,44,71,76,181,40)
    curve(ink,13,-27,19,-33,82,-1,111,-50,219)
    shape(ink,-44,205,-48,242,-62,216)
    shape(ink,171,36,205,35,177,49)
    for(let j=0;j<13;j++)curve(j%4?skirt:ink,10,-18,-9,-24,12,-38-j*6,58,-161-j*3,28+j*9)
  }
  start(7,'#fff4df','#f0d2bf')
  oval(251,256,131,131,'#ce3924')
  for(let j=0;j<13;j++)curve('#151f3560',1+j%4,5,484-j*3,137,384-j*4,338,551-j*7,470,364+j*3)
  c.save();c.translate(221,325);c.rotate(.31);c.scale(.95,.95);dancer('#111822','#293246');c.restore()
  text('落墨',117,91,79,midnight,168,serif)
  text('INK  IN  MOTION',323,66,18,red,178)
  foot('當代舞','劇場',midnight)
  start(8,'#3e2c82','#f1acbb')
  stars('#ffebcd',109)
  oval(218,269,149,149,'#fff0da')
  for(let i=0;i<43;i++)oval(i*167%w,93+i*79%449,5,11,'#e8608e',i*.18)
  c.save();c.translate(227,316);c.rotate(-.24);c.scale(.89,.89);dancer('#252155','#b92c60');c.restore()
  for(let j=0;j<7;j++)curve('#ffdaefa0',2,32,362+j*2,223,427+j*7,414,247-j*4,403,182+j)
  text('月 下 飛 花',224,74,67,cream,376,serif)
  text('P E T A L S   I N   F L I G H T',224,556,22,midnight)
  foot('芭蕾舞','大劇院',midnight)
  c.restore()
  const map=new T.CanvasTexture(sheet)
  map.anisotropy=8
  return map
}

// All hardware, prints and granite feet share one opaque draw. A positive
// fourth component is a one-based print slot. The two negative values are
// the diffuser and the stone, zero is the aluminium section.
const vertexShader=`
attribute vec4 finish;
varying vec4 tint;
varying vec2 st;
varying vec3 P;
void main(){
  tint=finish;
  st=uv;
  P=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragmentShader=`
uniform sampler2D bill;
uniform float sun,flash;
uniform vec3 twilight;
uniform vec4 solarDisc;
varying vec4 tint;
varying vec2 st;
varying vec3 P;
void main(){
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  vec3 v=normalize(cameraPosition-P);
  float lit=max(dot(n,solarDisc.xyz),0.)*twilight.z;
  float rim=pow(1.-clamp(dot(v,n),0.,1.),3.);
  vec3 colour;
  if(tint.w>.5){
    float id=floor(tint.w-.5);
    vec2 slot=vec2(mod(id,3.),2.-floor(id/3.));
    // Crop a small gutter on each side to keep adjacent prints out of the mips.
    vec2 edge=vec2(8./${w}.,8./${h}.);
    vec3 pigment=texture2D(bill,(slot+mix(edge,1.-edge,st))/3.).rgb;
    float frame=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
    float top=exp(-5.*(1.-st.y));
    vec3 lamp=vec3(.79,.765,.74)+top*vec3(.19,.16,.12);
    vec3 day=vec3(.83,.86,.91)+lit*vec3(.22,.18,.12);
    colour=pigment*mix(lamp,day,sun)*(.72+.28*smoothstep(0.,.026,frame));
    // A slight sky reflection in the cover, strongest at a grazing angle.
    colour+=vec3(.055,.083,.136)*rim+vec3(.021,.017,.012)*top;
  }else if(tint.w< -1.5){
    float fleck=fract(sin(dot(floor(P*153.),vec3(3.7,17.3,9.2)))*831.);
    colour=tint.rgb*(.82+.13*fleck+.17*st.y)*mix(vec3(.59,.5,.46),vec3(.79+.24*lit),sun);
  }else if(tint.w< -.5){
    colour=tint.rgb*mix(1.12,.84,sun);
  }else{
    vec3 reflection=reflect(-v,n);
    float glint=smoothstep(.0,.84,reflection.y);
    colour=tint.rgb*mix(vec3(.61,.56,.51),vec3(.71+.26*lit),sun);
    colour+=vec3(.91,.92,1.)*(.093*rim+.125*glint);
  }
  gl_FragColor=vec4(colour+vec3(.143,.104,.069)*flash,1.);
}`

type Point=T.Vector3
type Finish=[number,number,number,number]
const granite:Finish=[.55,.415,.36,-2],bronze:Finish=[.48,.366,.294,0]
const lip:Finish=[.9,.777,.618,0],gasket:Finish=[.086,.067,.076,0]
const diode:Finish=[1,.89,.69,-1]

function fixtures(root:T.Group){
  const pos:number[]=[],uv:number[]=[],finish:number[]=[],indices:number[]=[]
  function quad(a:Point,b:Point,c:Point,d:Point,material:Finish){
    const i=pos.length/3
    for(const p of [a,b,c,d]){
      pos.push(p.x,p.y,p.z)
      finish.push(...material)
    }
    uv.push(0,0,1,0,1,1,0,1)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  // The lowest ring can float as much as 133 mm above the local paving.
  // Extend just the sloping piers' original lower edges, including the
  // reveals around each opening. No horizontal slab across the openings.
  const down=new T.Vector3(0,-.18,0)
  for(const child of root.children){
    if(!(child instanceof T.Mesh))continue
    const geom:T.BufferGeometry=child.geometry
    const index=geom.index,points=geom.getAttribute('position')
    if(!index||!points)continue
    for(let i=0;i<index.count;i+=3){
      for(let j=0;j<3;j++){
        const high=points.getY(index.getX(i+j))
        if(high<7.8||high>7.9)continue
        const p=index.getX(i+(j+1)%3),q=index.getX(i+(j+2)%3)
        if(points.getY(p)>4.47||points.getY(q)>4.47)continue
        const a=new T.Vector3().fromBufferAttribute(points,p)
        const b=new T.Vector3().fromBufferAttribute(points,q)
        quad(a.clone().add(down),b.clone().add(down),b,a,granite)
      }
    }
  }
  for(const [x,y,z,tx,tz,dx,dz,design,width=2.16] of panels){
    const low=new T.Vector3(x,y,z),high=new T.Vector3(tx,7.847,tz)
    const centre=low.clone().lerp(high,.548)
    const right=new T.Vector3(dx,0,dz).normalize()
    const normal=right.clone().cross(high.sub(low)).normalize()
    const up=normal.clone().cross(right)
    function at(u:number,v:number,depth:number){
      return centre.clone().addScaledVector(right,u).addScaledVector(up,v).addScaledVector(normal,depth)
    }
    const a=width*.5,b=Math.min(1.62,a*1.58)
    function ring(reveal:number,depth:number){
      const u=a+reveal,v=b+reveal
      return [at(-u,-v,depth),at(u,-v,depth),at(u,v,depth),at(-u,v,depth)]
    }
    let outer=ring(.052,-.017)
    function rim(reveal:number,depth:number,material:Finish,top=material){
      const inner=ring(reveal,depth)
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        quad(outer[j],outer[k],inner[k],inner[j],j===2?top:material)
      }
      outer=inner
    }
    rim(.052,.063,gasket)
    rim(.041,.090,bronze)
    rim(.013,.090,lip)
    // The diffuser is the upper inner bevel itself. No coplanar light decal.
    rim(0,.071,gasket,diode)
    quad(outer[0],outer[1],outer[2],outer[3],[0,0,0,design+1])
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('finish',new T.Float32BufferAttribute(finish,4))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

// Install after decoding the original indexed surfaces. Call the returned
// disposer before the detail loader's generic geometry/material sweep.
export function addCultureWalk(root:T.Group,key:string,light:Light):()=>void{
  if(!key.endsWith('B356061722201063A0'))return ()=>{}
  const bill=playbills()
  const material=new T.ShaderMaterial({
    uniforms:{...light,bill:{value:bill}},
    vertexShader,fragmentShader,
  })
  const mesh=new T.Mesh(fixtures(root),material)
  mesh.name='Cultural Centre inclined piers and playbills'
  mesh.layers.enable(1)
  mesh.layers.enable(3)
  root.add(mesh)
  return ()=>{
    mesh.removeFromParent()
    mesh.geometry.dispose()
    material.dispose()
    bill.dispose()
  }
}
