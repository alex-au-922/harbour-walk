import { CanvasTexture } from 'three'
import type { Light } from './weather'

// Winter Wonderland in Central, 2026. The nine participating buildings
// are all outside the streamed waterfront. Work on the survey shells so
// their cut-outs, setbacks, depth and water reflections stay intact.
// https://www.discoverhongkong.com/eng/events/hong-kong-winterfest/winter-wonderland-in-central.html

// Two samples per metre of light, in the same vertical datum as blocks.bin.
// Black is an unlit fixture. There is no picture of the underlying building.
function lamps(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=384
  const c=canvas.getContext('2d')!
  c.setTransform(2,0,0,-2,0,384)
  c.fillStyle='#000';c.fillRect(0,0,256,192)
  c.lineCap='round';c.lineJoin='round'
  const gold='#ffac4f',pearl='#fff5d8',ice='#8edbff',red='#ff283c',blue='#2377ff'
  type Ink=string|CanvasGradient
  function wash(y:number,high:number,...colors:string[]){
    const g=c.createLinearGradient(0,y,0,high)
    colors.forEach((t,i)=>g.addColorStop(i/(colors.length-1),t))
    return g
  }
  function line(t:Ink,w:number,...points:number[]){
    c.beginPath()
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.lineWidth=w;c.strokeStyle=t;c.stroke()
  }
  function fill(t:Ink,x:number,y:number,w:number,h:number){
    c.fillStyle=t;c.fillRect(x,y,w,h)
  }
  function dot(t:Ink,x:number,y:number,r:number){
    c.fillStyle=t;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
  }
  function star(x:number,y:number,r:number,t=pearl){
    c.beginPath()
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5,d=j%2?.43*r:r
      c.lineTo(x+d*Math.sin(a),y+d*Math.cos(a))
    }
    c.closePath();c.fillStyle=t;c.fill()
  }
  // The red and ivory striped balloons from the Christmas Express station.
  // Narrow gores and a tapered basket leave dark gaps between the lights.
  function balloon(x:number,y:number,r:number){
    c.save();c.translate(x,y);c.scale(r,r)
    for(let j=-3;j<3;j++){
      const a=Math.sin(j*Math.PI/6),b=Math.sin((j+1)*Math.PI/6)
      c.beginPath();c.moveTo(a*.22,-1)
      c.bezierCurveTo(a*.59,-.81,a*1.03,-.37,a,.14)
      c.bezierCurveTo(a,.73,.68*a,1,0,1)
      c.bezierCurveTo(.68*b,1,b,.73,b,.14)
      c.bezierCurveTo(b*1.03,-.37,b*.59,-.81,b*.22,-1)
      c.closePath()
      c.fillStyle=j%2?red:pearl;c.fill()
      c.lineWidth=.046;c.strokeStyle=gold;c.stroke()
    }
    line(gold,.057,-.97,.28,0,.17,.97,.28)
    line(gold,.061,-.23,-1,-.13,-1.38,.13,-1.38,.23,-1)
    fill(gold,-.25,-1.56,.5,.34)
    fill(pearl,-.25,-1.34,.5,.11)
    c.restore()
  }
  function flake(x:number,y:number,r:number){
    c.save();c.translate(x,y);c.scale(r,r)
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3)
      line(ice,.124,0,0,0,1)
      line(pearl,.104,-.27,.81,0,.55,.27,.81)
    }
    dot(pearl,0,0,.25)
    c.restore()
  }
  function sky(x:number,y:number,w:number,h:number){
    fill(wash(y,y+h,'#296fd4','#1c3497','#0b275e'),x-w/2,y,w,h)
    for(let i=1;i<20;i++){
      const u=x+w*((i*.618)%1-.5),v=y+h*((i*.273)%1)
      if(i%6)dot(i%3?ice:gold,u,v,.38)
      else star(u,v,1.17)
    }
  }

  // A warm filament carries individual lamps on the cornice. The pearls
  // merge into a fine gilded curve in the lower mip levels over the water.
  function swag(x:number,y:number,width:number,drop:number,count:number){
    const bay=width/count
    for(let j=0;j<count;j++){
      const path:number[]=[]
      for(let i=0;i<=12;i++){
        const f=i/12,u=x-width/2+(j+f)*bay,v=y-4*drop*f*(1-f)
        path.push(u,v)
        if(i%2===0)dot(i%6?gold:pearl,u,v,i%6?.39:.69)
      }
      line(gold,.44,...path)
    }
  }

  // HSBC's north wall. The three main glazed spans sit between the
  // exposed suspension trusses. Replicate the shorter setback at the top.
  const bank=40
  for(const [lo,hi] of [[54,79],[89,110],[120,138],[148,163]]){
    sky(bank,lo,29,hi-lo)
    for(const side of [-1,1]){
      const x=bank+side*14.6
      line(ice,.85,x,lo,x,hi)
      line(blue,1.25,x,hi,bank,hi)
    }
  }
  balloon(bank-1,102,7.3)
  flake(bank+1,129.6,8.3)
  star(bank,155.7,6.9,gold)
  star(bank,155.7,4.4)
  for(let i=0;i<4;i++){
    const y=57+i*4,w=12-i*2.4
    line('#0da996',3,bank-w,y,bank,y+5.5,bank+w,y)
    line(i%2?gold:red,1.3,bank-w,y,bank,y+5.5,bank+w,y)
    for(const s of [-1,1])dot(pearl,bank+s*w,y,.88)
  }
  star(bank,75.5,3.6)
  // Dark gaps between the strips keep the grid and the central mullion.
  for(let y=54;y<164;y+=3.94)fill('#010208b5',bank-14.6,y,29.2,.85)
  fill('#000000b3',bank-.38,53,.76,112)
  for(const s of [-1,1]){
    for(const [lo,hi,t] of [[44,54,red],[79,89,ice],[110,120,red],[138,148,ice],[163,172,red]] as const){
      line(t,1.42,bank+s*14.9,hi-1,bank+s*1.7,lo+1,bank+s*14.9,lo+1)
      line(t,1.02,bank+s*22.3,hi-1,bank+s*31,lo+1,bank+s*22.3,lo+1)
    }
    for(let y=28;y<171;y+=4.02){
      const x=bank+s*18.9
      line(y>143?gold:red,1.63,x-2.24,y,x,y+.69,x+2.24,y)
    }
    line(red,2.1,bank+s*2,180,bank+s*15.6,180)
  }

  // Hong Kong Club. A toy conductor waves from the footplate of
  // the little red locomotive, broken up by the deep horizontal slots.
  const club=108
  sky(club,21,29,67)
  for(const s of [-1,1]){
    line(red,2.33,club+s*13,22,club+s*13,86,club,86)
    line(gold,.74,club+s*11.3,23,club+s*11.3,84,club,84)
    star(club+s*10,81,2.5)
  }
  // Tapered coat, raised mittens, cap and white beard.
  const ruby='#f7243b'
  const coat=wash(45,62,'#ae0a32',ruby)
  for(const side of [-1,1]){
    line(red,4.3,club+side*3,57,club+side*7.5,56.5+side*5)
    dot(pearl,club+side*8.5,56.5+side*6,1.95)
    line('#280f26',3.46,club+side*2.6,47,club+side*2.6,44.5,club+side*4.3,44.5)
  }
  line(gold,.68,club+8.5,62.5,club+6.2,71)
  star(club+6.2,71,1.91)
  c.beginPath();c.moveTo(club-4,60);c.lineTo(club+3.8,60)
  c.lineTo(club+6.3,47);c.lineTo(club-6.3,47);c.closePath()
  c.fillStyle=coat;c.fill()
  line(pearl,1.6,club-6,47,club+6,47)
  line('#421333',1.77,club-5.7,51,club+5.7,51)
  fill(gold,club-1.21,49.9,2.42,2.17)
  dot(pearl,club,63,5.7);dot(pearl,club,60,4.1)
  dot('#ffad74',club,65,4.26)
  for(const side of [-1,1]){
    dot('#301932',club+side*1.7,65.4,.63)
    dot(pearl,club+side*1.66,62.7,1.77)
  }
  dot(red,club,63.8,1.03)
  line(ruby,4.1,club-4,69,club+.9,71,club-1,75.4,club-6.5,74.1,club-8.2,71)
  line(ruby,4.1,club-2,72,club+3.1,69)
  line(pearl,2.25,club-5.2,68,club+5.2,68)
  dot(pearl,club-8.2,70.4,1.67)
  swag(club,83,21,2.2,2)
  for(const [x,y,r] of [[5,45,1],[6,47,1.3],[8,49,1.6]])dot(ice,club+x,y,r)
  fill(red,club-9,29,10,13)
  fill(gold,club-10,41,12,2)
  fill(ice,club-7.5,35,6,5)
  fill(red,club+1,29,9,7.5)
  fill(red,club+5,36,3,5)
  fill(gold,club+4,40,5,1.4)
  fill(pearl,club-10,29,21,1.1)
  for(const x of [-6,1,7]){
    dot(gold,club+x,27,2.9);dot('#143571',club+x,27,1.7)
  }
  for(let y=24;y<86;y+=4.6)fill('#00000093',club-11.6,y,23.2,.93)

  // The old Bank of China's ribs, lit cornices and blue stonework.
  const old=159
  fill(wash(8,77,'#06143e','#2771d8','#122b80'),old-18,8,36,69)
  for(let j=-4;j<=4;j++)line(j%2?ice:blue,1.45,old+j*3.66,12,old+j*3.66,62)
  for(const [h,w] of [[11,17],[59,17],[66,13],[73,9]]){
    line(red,1.7,old-w,h,old+w,h)
    line(gold,.8,old-w,h+1.2,old+w,h+1.2)
  }
  swag(old,57,32,4.5,3)
  star(old,42,7.2,gold);star(old,42,4.6)
  for(const s of [-1,1])star(old+s*10.5,36,3.1)

  // City Hall High Block. Thin lines of light between the storeys.
  const hall=208
  sky(hall,12,30,41)
  for(let j=-1;j<=1;j++){
    const x=hall+j*10,y=j===0?36:46
    line(gold,.56,x,52,x,y)
    flake(x,y,j===0?8.7:4.5)
  }
  for(const s of [-1,1])line(red,1.51,hall+s*15.4,9,hall+s*15.4,53,hall,53)
  for(let y=11;y<54;y+=3.52)fill('#00000095',hall-15,y,30,.86)
  swag(hall,22,29,4,3)
  line(gold,1.2,hall-15,10,hall+15,10)

  // Prince's Building and the Mandarin Oriental show the restrained
  // edge lighting and chandelier-like drops on their harbour returns.
  for(const [x,w,y] of [[120,35,84],[200,17,70]]){
    const h=96+y
    line(gold,1.31,x-w,h-2,x+w,h-2)
    line(ice,.69,x-w,h-5,x+w,h-5)
    const bays=x===120?7:5
    swag(x,h-5,2*w,3.9,bays)
    for(let j=1;j<=bays;j++){
      const u=x+w*(2*j-1-bays)/bays,v=h-11-(j%2)*7
      line(gold,.64,u,h-9,u,v)
      star(u,v,2.57,j%2?gold:pearl)
    }
    for(const s of [-1,1])line('#ea5262',1.12,x+s*(w-.8),117,x+s*(w-.8),h-2)
    swag(x,122,w*2,2.8,bays)
    line(pearl,1.1,x-w,117,x+w,117)
  }
  return new CanvasTexture(canvas)
}

export function centralLamps(light:Pick<Light,'sun'>){
  let texture:CanvasTexture|undefined
  return {get value(){
    if(light.sun.value>=1)return null
    return texture??=lamps()
  }}
}

// Use the actual mesh IDs. The low ten bits used to seed window occupancy
// repeat across the city. Heights and the two horizontal axes are in metres.
export const centralFest=`
uniform sampler2D centralLamps;
vec3 lightCentral(vec3 wall,vec3 p,vec3 n,float id,float pane,float pixel,float daylight){
  float night=1.-daylight;
  float side=1.-smoothstep(.24,.65,abs(n.y));
  if(side==0.)return wall;
  vec2 axis=vec2(.962,.273),front=vec2(-.273,.962);
  float face=dot(n.xz,front);
  float y=p.y;
  vec2 q;
  float gain=1.;
  if(id==6501.||id==6503.||id==6514.){
    vec2 r=p.xz-vec2(1036.9,-1466.15);
    if(dot(r,front)<4.5||face<.25||y<23.)return wall;
    q=vec2(40.+dot(r,axis)-1.3,y);
  }else if(id==6339.||id==6350.){
    vec2 r=p.xz-vec2(882.2,-1332.4);
    float x=dot(r,axis),z=dot(r,front);
    if(y<19.)return wall;
    if(z>20.)q=vec2(108.+(x-4.8)*1.25,y);
    else if(x>13.)q=vec2(108.-z*.63,y);
    else return wall;
  }else if(id==6464.){
    if(face<.16)return wall;
    q=vec2(159.+dot(p.xz-vec2(977.55,-1474.9),axis)+2.,y);
    gain=.88;
  }else if(id==6195.){
    // The High Block shares this mesh with the low auditorium and arcade.
    vec2 r=p.xz-vec2(906.,-1257.);
    float u=dot(r,axis);
    if(u< -15.6||dot(r,front)>8.2||face<.24||y<8.)return wall;
    q=vec2(208.+u-1.35,y);
    gain=.89;
  }else if(id==6577.||id==6531.){
    bool hotel=id==6531.;
    vec2 r=p.xz-(hotel?vec2(1053.85,-1284.45):vec2(1077.2,-1363.3));
    float u=face>.7?dot(r,axis)*(hotel?1.:1.35):dot(r,front);
    q=vec2(hotel?200.:120.,96.+y)+vec2(u,0.);
    gain=.9;
  }else if(id==6415.){
    // Narrow warm uplights around the Court's portico and domed drum.
    vec2 r=p.xz-vec2(954.35,-1397.35);
    float u=face>.7?dot(r,axis):dot(r,front);
    float col=band(u/5.,.14,min(.32,pixel*.096));
    float rim=bar(y-17.3,.64,pixel*.33)+bar(y-28.4,.56,pixel*.33);
    vec3 lit=vec3(.73,.31,.08)*(.28+.47*col+rim)*(1.-smoothstep(28.,32.,y));
    return mix(wall,wall*.77+lit,night*side);
  }else if(id==6634.){
    // Standard Chartered. The front steps back at each of these levels.
    vec2 r=p.xz-vec2(1091.6,-1457.5);
    float u=dot(r,axis),z=dot(r,front);
    if(z<1.||y<18.)return wall;
    float a=min(abs(y-81.8),abs(y-125.4));
    float b=min(abs(y-147.5),min(abs(y-169.2),abs(y-191.1)));
    float corner=min(abs(u+4.3),abs(u-8.6));
    if(y<81.8)corner=min(corner,abs(u-2.8));
    float line=bar(min(corner,min(a,b)),.53,min(.95,.39*pixel));
    vec3 light=mix(vec3(.98,.18,.4),vec3(.14,.53,1.),.54+.46*cos(y*.053+winterPhase));
    return mix(wall,wall*.74+light*(.08+.8*line),night*side);
  }else if(id==6263.){
    // Keep the Bank of China Tower's existing white diagonal beams.
    // A narrow, cool edge picks out the pair of aerials above the roof.
    float crown=smoothstep(310.,318.,y);
    return mix(wall,wall*vec3(.84,.89,.99)+vec3(.25,.37,.58)*crown,night*side);
  }else return wall;
  // Use the precomputed footprint even in divergent branches. Mip filtering
  // makes the fine lamps read as a continuous line from the opposite shore.
  vec3 lights=textureLod(centralLamps,q/vec2(256.,192.),clamp(log2(pixel*1.18),0.,3.25)).rgb;
  float pulse=.95+.05*cos(y*.08+winterPhase*2.);
  vec3 emission=lights*(gain*pulse*(.63+.26*pane));
  vec3 lit=wall*(1.-gain*.39)+emission*(1.-.39*min(wall,vec3(1.)));
  return mix(wall,lit,night*side);
}
`
