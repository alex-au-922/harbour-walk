import { CanvasTexture } from 'three'
import type { Light } from './weather'

// One metre per texel, five 64 m bays. Vertical lettering keeps the counters
// open on a diagonal face just 12 to 18 pixels wide from Central. The small
// fifth bay holds the whole greeting for the stationary reduced-motion frame.
const messages=['2027','HAPPY','NEW','YEAR','HAPPY NEW YEAR'] as const
// A single-stroke alphabet for the fins. Coordinates are in a 5 x 7 grid,
// measured to the centre of each stroke, top down.
const strokes:Record<string,number[][]>={
  '2':[[0,1,1,0,4,0,5,1,5,2.5,0,6.5,0,7,5,7]],
  '0':[[0,1,1,0,4,0,5,1,5,6,4,7,1,7,0,6,0,1]],
  '7':[[0,0,5,0,5,.6,1.5,7]],
  H:[[0,0,0,7],[5,0,5,7],[0,3.5,5,3.5]],
  A:[[0,7,0,3,2,0,3,0,5,3,5,7],[0,4.5,5,4.5]],
  P:[[0,7,0,0,4,0,5,1,5,3,4,4,0,4]],
  Y:[[0,0,2.5,3.5,5,0],[2.5,3.5,2.5,7]],
  N:[[0,7,0,0,5,7,5,0]],
  E:[[5,0,0,0,0,7,5,7],[0,3.5,4,3.5]],
  W:[[0,0,.65,7,2.5,3.6,4.35,7,5,0]],
  R:[[0,7,0,0,4,0,5,1,5,3,4,4,0,4],[2,4,5,7]]
}

function lettering(){
  const canvas=document.createElement('canvas')
  canvas.width=messages.length*64
  canvas.height=384
  const c=canvas.getContext('2d')!
  c.fillStyle='#000'
  c.fillRect(0,0,canvas.width,canvas.height)
  c.lineJoin='round'
  c.lineCap='square'
  c.lineWidth=1.36
  c.strokeStyle='#fff'
  messages.forEach((word,i)=>{
    const compact=word.includes(' ')
    const pitch=compact?24:Math.min(73,286/word.length)
    const size=compact?20:pitch*.79
    let top=compact?13:158-(pitch*(word.length-1)+size)/2
    for(const glyph of word){
      if(glyph===' '){top+=11;continue}
      const w=compact?30:39
      c.setTransform(w/6.5,0,0,size/8.5,i*64+32-w*2.5/6.5,top+size*.75/8.5)
      for(const path of strokes[glyph]){
        c.beginPath()
        for(let j=0;j<path.length;j+=2)c.lineTo(path[j],path[j+1])
        c.stroke()
      }
      top+=pitch
    }
  })
  return new CanvasTexture(canvas)
}

export function iccLamps(light:Pick<Light,'sun'>){
  let texture:CanvasTexture|undefined
  return {get value(){
    if(light.sun.value>=1)return null
    return texture??=lettering()
  }}
}

// The two Victoria Harbour faces of survey shell 6383 share the roof's
// tapered corner recess. Project onto each wall in its own reading direction.
// The existing 48 s room phase freezes at zero for reduced motion.
export const iccShow=`
uniform sampler2D iccLamps;
vec3 lightICC(vec3 wall,vec3 p,vec3 n,float pixel){
  vec2 a=vec2(.74548,.66653),b=vec2(-a.y,a.x);
  vec2 r=p.xz-vec2(968.,1090.5);
  vec2 q=vec2(dot(r,a),dot(r,b));
  bool east=q.x<q.y;
  float u=east?q.y:-q.x;
  float y=p.y;
  if(min(q.x,q.y)>-29.||dot(n.xz,east?-a:-b)<.86||y<54.)return wall;
  float halfWidth=clamp(23.6+.039*(476.-y),22.,30.);
  float margin=halfWidth-abs(u);
  float face=smoothstep(-.9,1.4,margin)*smoothstep(54.,119.,y)*(1.-smoothstep(476.,493.,y));
  // The two sides trade the year and the greeting every 12 seconds.
  // A short upward sweep changes the word while the year stays lit.
  // Four three-second holds per side, staggered by a fraction of a
  // hold so the greeting and the digits never dim at the same instant.
  float beat=mod(winterPhase*(16./6.2831853)+(east?.36:4.64)-.001*(y-320.),8.);
  float bay=beat<5.?floor(beat):0.;
  float fade=beat<.5||beat>5.5?1.:1.-smoothstep(.31,.5,abs(fract(beat)-.5));
  vec2 uv=vec2(32.+64.*bay+u,y-96.)/vec2(320.,384.);
  float ink=textureLod(iccLamps,uv,clamp(log2(pixel*.43),0.,2.8)).r;
  float letter=smoothstep(.13,.86,ink)*fade;
  vec3 gold=vec3(1.54,1.12,.46),pearl=vec3(.79,1.22,1.51);
  vec3 hue=bay<.5?gold:pearl;
  float t=winterPhase*8.;
  float gleam=.5+.5*cos(u*.17+y*.038-t);
  float rib=.5+.5*cos(u*.78);
  rib=mix(rib,.5,smoothstep(4.,9.,pixel));
  float rail=1.-smoothstep(1.1,4.7,margin);
  float trail=pow(gleam,6.)*(.3+.7*rib);
  vec3 frame=vec3(.105,.48,.91)*(.095+.15*rib+.17*trail+rail*(.31+.71*gleam));
  frame+=gold*trail*(1.-smoothstep(100.,190.,y));
  // A narrow crest catches each bank of vertical fins as the text
  // changes. Average the fins above to avoid sparkling at low resolution.
  frame+=pearl*(1.-fade)*(.11+.32*rib);
  vec3 lit=wall*.30+frame+hue*((.91+.27*rib+.13*gleam)*letter+.095*ink*fade);
  return mix(wall,lit,face*(1.-sun));
}
`
