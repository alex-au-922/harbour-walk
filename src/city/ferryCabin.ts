import * as T from 'three'
import { timberBoard, timberCut } from '../timber.ts'
import { Kit, joint, type V } from '../model.ts'
import { deckFloor, ferryGate, ferryRowPitch, ferrySeat, ferryLengthUnit, ferryBeamUnit, ferryHeightUnit, type FerryDeck } from './ferryDeck.ts'

const ivory=0xfff3d9, enamel=0xe8e1ca, timber=0x5b2a1d, walnut=0x321b17
const green=0x145747, shade=0x0b382e, black=0x18232a, brass=0xd59f54, red=0xb63429
const ends=[-1,1] as const, decks=['lower','upper'] as const
const pi=Math.PI
// In the local frame a metre is shorter athwartships than along the keel.
// Counter-scale round fittings before the two hull levels are batched.
const roundX=ferryHeightUnit/ferryLengthUnit,roundZ=ferryHeightUnit/ferryBeamUnit
const upperY=deckFloor.upper, lowerY=deckFloor.lower, roofY=upperY+.85
const endStart=5.27, endRadius=.96, beam=1.24, nose=.51
const plankCount=55

// The ends of through-members are buried in other parts. Leave those
// caps off so the enamel fittings can use the same four hull batches.
function shell(...faces:number[]){
  const g=new T.BoxGeometry(),indices=g.index!.array
  g.setIndex(faces.flatMap(i=>Array.from(indices.slice(6*i,6*i+6))))
  g.clearGroups()
  return g
}
// BoxGeometry stores +/- faces along X, Y, Z in that order.
const barX=shell(2,3,4,5),barY=shell(0,1,4,5),barZ=shell(0,1,2,3)
const ribX=shell(3,4,5),ribZ=shell(0,1,3),foot=shell(0,1,2,4,5)
const trim=shell(2,3,4),jamb=shell(0,1,4)

// This material is cloned when the rigid hull is batched. Only the oak
// mesh needs the extra calculations. Keep local coordinates so the caulking
// follows the moving deck and never crosses the seat or window mouldings.
class Varnish extends T.MeshStandardMaterial {
  override onBeforeCompile(shader:T.WebGLProgramParametersWithUniforms){
    const varying='varying vec3 vTimber;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vTimber=vec3(position.x*${ferryLengthUnit/3.46},(position.z+${beam})*${plankCount/(2*beam)},
        min(abs(position.y-${upperY}),abs(position.y-${lowerY})));
    `)
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float jointMask=0.;
      if(vTimber.z<.0001){
        // Two staggered board ends never line up across consecutive rows.
        vec2 pixel=max(fwidth(vTimber.xy),vec2(.0001));
        vec2 joins=vTimber.xy+vec2(floor(vTimber.y)*.382,0.);
        vec2 dist=abs(fract(joins+.5)-.5);
        vec2 line=vec2(.0007,.013);
        vec2 coverage=(1.-smoothstep(vec2(0.),line+pixel,dist))*min(vec2(1.),line/pixel);
        jointMask=max(coverage.x,coverage.y);
        diffuseColor.rgb*=1.-.73*jointMask;
        roughnessFactor=.49;
      }
    `).replace('#include <opaque_fragment>',`
      // Broad cool light at grazing angles, kept out of the caulk.
      float glancing=1.-saturate(dot(normal,geometryViewDir));
      outgoingLight+=vec3(.064,.076,.09)*glancing*glancing*(1.-jointMask);
      #include <opaque_fragment>
    `)
  }
}

// The same curved outline forms the deckheads, deck planking and rubbing
// strakes. Keep the parallel mid-body flush with all four gangway landings.
function outline(steps:number) {
  const plan=new T.Shape()
  plan.moveTo(-endStart,-beam)
  for(const s of ends){
    const end=-s
    plan.lineTo(end*endStart,s*beam)
    for(let j=1;j<=2*steps+1;j++){
      const side=j<=steps?s:-s
      const angle=Math.min(j,2*steps+1-j)*pi/(2*steps)
      plan.lineTo(end*(endStart+endRadius*Math.sin(angle)),side*(nose+(beam-nose)*Math.cos(angle)))
    }
    plan.lineTo(end*endStart,-s*beam)
  }
  plan.closePath()
  return plan
}

// Split the existing hull polygon into flush, roughly 15 cm planks.
// Interpolate along its straight chords so neither end changes shape.
function decking(profile:T.Shape){
  const edge=profile.getPoints().filter(p=>p.x>0).sort((a,b)=>a.y-b.y)
  function at(z:number){
    const i=edge.findIndex(p=>p.y>=z)
    if(i<=0)return i===0?edge[0]:edge[edge.length-1]
    const a=edge[i-1],b=edge[i]
    return new T.Vector2().lerpVectors(a,b,(z-a.y)/(b.y-a.y))
  }
  const rows=plankCount
  return Array.from({length:rows},(_,i)=>{
    const a=beam*(2*i/rows-1),b=beam*(2*(i+1)/rows-1)
    const end=[at(a),...edge.filter(p=>p.y>a&&p.y<b),at(b)]
    const other=end.map(p=>new T.Vector2(-p.x,p.y)).reverse()
    const plank=new T.ShapeGeometry(new T.Shape(end.concat(other))),uv=plank.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*ferryLengthUnit,uv.getY(j)*ferryBeamUnit)
    return timberCut(plank,i,.013*Math.cos(i*2.17))
  })
}
function star(){
  const mark=new T.Shape()
  for(let i=0;i<10;i++){
    const r=i%2?.408:1,a=pi*i/5
    const x=r*Math.sin(a),y=r*Math.cos(a)
    if(i)mark.lineTo(x,y)
    else mark.moveTo(x,y)
  }
  mark.closePath()
  return new T.ShapeGeometry(mark)
}

// All glass and soft contact shadows are quads in one instanced draw.
// Window normals point outwards, so from a seat there's no tint over
// Victoria Harbour. At night distant windows pick up the cabin lights.
function windowLight(k:Kit,sun:{value:number}){
  const quad=new T.PlaneGeometry()
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{sun},
    vertexShader:`
      varying vec2 v;
      varying vec3 p;
      varying vec3 ray;
      varying vec3 finish;
      void main(){
        v=uv;
        p=(instanceMatrix*vec4(position,1.)).xyz;
        vec4 world=modelMatrix*vec4(p,1.);
        ray=cameraPosition-world.xyz;
        finish=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform float sun;
      varying vec2 v;
      varying vec3 p;
      varying vec3 ray;
      varying vec3 finish;
      void main(){
        if(finish.r<.5){
          vec2 d=abs(v*2.-1.);
          float ao=(1.-smoothstep(.36,1.,d.x))*(1.-smoothstep(.67,1.,d.y));
          gl_FragColor=vec4(.067,.028,.011,ao*mix(.51,.27,finish.g));
          return;
        }
        if(finish.g<.5){
          // Reflected spill on the ceiling just outside the lamp casing.
          vec2 d=max(abs(v*2.-1.)-vec2(.41,.14),0.)*vec2(1.75,1.18);
          float fade=1.-smoothstep(.0,1.,dot(d,d));
          gl_FragColor=vec4(1.,.945,.83,fade*fade*(.27-.18*sun));
          return;
        }
        float distant=smoothstep(9.,44.,length(ray));
        float tint=.07+.33*distant;
        float pool=.5+.5*cos(7.23*p.x+.75*p.z);
        float spec=pow(.5+.5*cos(6.35*p.x-3.6*v.y+1.7*p.z+sin(3.*p.x)),12.);
        vec3 sky=vec3(.28,.49,.57)*(.69+.53*v.y)+.081*spec;
        vec3 light=mix(vec3(.85,.34,.09),vec3(1.,.89,.62),.72*v.y+.28*pool);
        float warm=(.22+.55*distant)*(.68+.26*v.y+.06*pool);
        gl_FragColor=vec4(mix(light,sky,sun),mix(warm,tint,sun));
      }`
  })
  function window(x:number,y:number,z:number,w:number,yaw:number){
    k.form(quad,material,[x,y,z],[w,.452,1],[0,yaw,0])
  }
  function contact(x:number,y:number,z:number,w:number,d:number,soft=false){
    k.form(quad,material,[x,y+.001,z],[w,d,1],[-pi/2,0,0],soft?0x00ff00:0)
  }
  function spill(x:number,y:number,z:number,upper:boolean){
    k.form(quad,material,[x,y-.001,z],[upper?.817:.916,.61,1],[pi/2,0,upper?0:pi/2],0xff0000)
  }
  function recess(x:number,y:number,w:number,d:number){
    k.form(quad,material,[x,y-.001,0],[w,d,1],[pi/2,0,0],0x00ff00)
  }
  return {window,contact,spill,recess}
}

// Bilingual panel lettering, route diagrams and fluorescent diffusers
// share one small atlas. The white swatch is also used in headless tests.
function cabinPrint(k:Kit){
  const canvas=typeof document==='undefined'?null:document.createElement('canvas')
  const ink=canvas?.getContext('2d')
  const width=1024,height=512
  if(canvas&&ink){
    canvas.width=width;canvas.height=height
    ink.fillStyle='#ffffff'
    ink.fillRect(0,0,width,height)
    // A ribbed opal lens softens the twin tubes. Leave a white swatch
    // in the middle of the strip for the navigation lamps.
    for(let y=0;y<32;y++){
      const t=Math.abs((y+.5)/16-1),core=Math.exp(-18*(t-.39)**2)
      const edge=1-.19*t*t
      ink.fillStyle='rgb('+[(224+31*core)*edge,(232+23*core)*edge,(216+27*core)*edge].map(Math.round).join(',')+')'
      ink.fillRect(0,y,320,1)
    }
  }
  const map=canvas?new T.CanvasTexture(canvas):new T.Texture()
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const finish=new T.MeshBasicMaterial({map})
  const diffuser=new T.BoxGeometry(),uv=diffuser.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5,.969)
  function light(c:number,x:number,y:number,z:number,w:number,h:number,d:number){
    k.form(diffuser,finish,[x,y,z],[w,h,d],[0,0,0],c)
  }
  // An inset diffuser with bevelled long edges and solid end cheeks.
  // The roof and the back of the mounting plate are never exposed.
  const lens=new T.BoxGeometry(1,1,1,1,1,3)
  const {position,uv:face}=lens.attributes
  for(let i=0;i<position.count;i++){
    const z=position.getZ(i)
    if(position.getY(i)<0&&Math.abs(z)>.49)position.setY(i,-.1)
    face.setXY(i,(160+280*position.getX(i))/width,1-(16+27*z)/height)
  }
  lens.name='Opal saloon diffuser'
  const plate=shell(0,1,3,4,5)
  function ceilingLight(upper:boolean,x:number,y:number,z:number){
    const l=upper?.335:.427,d=upper?.081:.078,rot:V=[0,upper?0:pi/2,0]
    k.form(plate,upper?0x503b31:0x887e66,[x,y+.03,z],[l+.026,.039,d+.026],rot)
    k.form(plate,0xe5dfd2,[x,y+.007,z],[l+.011,.015,d+.01],rot)
    k.form(lens,finish,[x,y-.005,z],[l,.014,d],rot,upper?0xfffefa:0xffe9cb)
  }
  function panel(left:number,top:number,w:number,h:number,bg:string,fg:string,text:string,size:number){
    if(ink){
      ink.fillStyle=bg
      ink.fillRect(left,top,w,h)
      ink.fillStyle=fg
      ink.font='600 '+size+'px "PingFang HK",sans-serif'
      ink.textAlign='center'
      ink.textBaseline='middle'
      ink.fillText(text,left+w/2,top+h*.52,w*.934)
    }
    const g=new T.PlaneGeometry(),uv=g.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=(left+2+uv.getX(i)*(w-4))/width
      const v=1-(top+2+(1-uv.getY(i))*(h-4))/height
      uv.setXY(i,u,v)
    }
    return (x:number,y:number,z:number,w:number,h:number,yaw:number)=>{
      k.form(g,finish,[x,y,z],[w,h,1],[0,yaw,0])
    }
  }
  const upper=panel(0,32,512,80,'#155741','#fff2d3','上層客艙   UPPER DECK',43)
  const vests=panel(610,0,414,32,'#174634','#fff2d3','救 生 衣    LIFEJACKETS',24)
  const lower=panel(512,32,512,80,'#155741','#fff2d3','下層客艙   LOWER DECK',43)
  const cross=panel(0,112,1024,64,'#472f26','#ffeab9','小 心 過 跳 板     MIND THE GANGWAY',43)
  const name=panel(0,176,1024,112,'#104c3c','#ffe3aa','A2971    北 星    NORTHERN STAR',70)
  const notice=panel(0,288,512,112,'#422720','#ede0c1','',46)
  if(ink){
    ink.strokeStyle='#c0aa8d'
    ink.lineWidth=4
    ink.strokeRect(8,296,496,96)
    ink.fillText('翻轉椅背　小心夾手',256,326,426)
    ink.font='600 30px sans-serif'
    ink.fillText('MIND YOUR FINGERS',256,374,419)
    for(const x of [23,489]){
      ink.fillStyle='#dbc190'
      ink.beginPath();ink.arc(x,344,5,0,2*pi);ink.fill()
    }
  }
  const cool=panel(0,400,512,112,'#155741','#fff2d3','冷氣客艙    AIR-CONDITIONED',37)
  const chart=panel(512,288,512,224,'#387783','#faf1da','',25)
  if(ink){
    ink.fillStyle='#dacaa3'
    ink.beginPath()
    ink.moveTo(512,288);ink.lineTo(1024,288);ink.lineTo(1024,357)
    ink.lineTo(832,349);ink.lineTo(814,369);ink.lineTo(776,367)
    ink.lineTo(750,341);ink.lineTo(703,340);ink.lineTo(681,318)
    ink.lineTo(528,318);ink.lineTo(512,325)
    ink.fill()
    ink.beginPath()
    ink.moveTo(512,428);ink.lineTo(590,461);ink.lineTo(625,451)
    ink.lineTo(640,460);ink.lineTo(892,455);ink.lineTo(950,434)
    ink.lineTo(1024,435);ink.lineTo(1024,512);ink.lineTo(512,512)
    ink.fill()
    ink.font='600 22px "PingFang HK",sans-serif'
    ink.fillStyle='#3e3029'
    ink.fillText('尖沙咀   Tsim Sha Tsui',849,318)
    ink.fillText('中環   Central',663,486)
    ink.strokeStyle=ink.fillStyle='#ffedb2'
    ink.lineWidth=5;ink.setLineDash([8,8])
    ink.beginPath();ink.moveTo(787,367);ink.lineTo(656,456);ink.stroke()
    for(const [x,y] of [[787,367],[656,456]]){
      ink.beginPath();ink.arc(x,y,9,0,2*pi);ink.fill()
    }
    ink.fillText('維多利亞港',892,406)
  }
  for(const end of ends){
    k.block(0x6f472b,end*6.18,upperY+.797,0,.035,.078,.633)
    name(end*6.161,upperY+.797,0,.62,.071,-end*pi/2)
  }
  for(const side of ends){
    const yaw=side<0?pi:0
    for(const end of ends){
      name(end*4.08,lowerY+.144,side*1.242,1.99,.136,yaw)
      vests(end*5.791,lowerY+.332,side*.252,.289,.028,-end*pi/2)
      const x=end*2.35
      for(const deck of decks){
        const y=deckFloor[deck]
        cross(x,y+.793,side*1.169,.76,.05,yaw+pi)
        const title=deck==='upper'?upper:lower
        title(x,y+.793,side*1.246,.574,.079,yaw)
        const first=ferrySeat(0,deck)
        for(let j=0;j<4;j++){
          const rear=end*(first.x-j*ferryRowPitch-.114)
          notice(rear,y+.291,side*.265,.135,.037,-end*pi/2)
        }
      }
      chart(end*1.247,upperY+.492,side*.843,.504,.247,end*pi/2)
      upper(end*3.083,upperY+.716,side*.823,.56,.107,end*pi/2)
      cool(end*3.017,upperY+.716,side*.823,.56,.107,-end*pi/2)
    }
  }
  return {light,ceilingLight}
}

export function harbourFerry(parent:T.Object3D,oak:T.Texture,far:boolean,sun={value:1}){
  const root=joint(parent)
  root.name=far?'Ferry silhouette':'Ferry passenger decks'
  const k=new Kit(root),steps=far?2:4,profile=outline(steps)
  const stack=new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false})
  const disc=new T.CylinderGeometry(1,1,1,far?8:20)
  const port=new T.CircleGeometry(1,far?8:16).scale(roundX,1,1)
  const spar=new T.CylinderGeometry(1,1,1,far?4:7,1,true)
  const badge=star().scale(roundX,1,1)
  const print=far?null:cabinPrint(k)
  const light=print?.light??k.block.bind(k)
  function belt(color:number,y:number,h:number,w=1,length=w){
    k.form(stack,color,[0,y,0],[length,w,h],[-pi/2,0,0])
  }
  function bar(color:number,a:V,b:V,r:number){k.line(color,a,b,r,spar)}
  function drum(color:number,x:number,y:number,z:number,rx:number,h:number,rz=rx){
    k.form(disc,color,[x,y,z],[rx,h,rz])
  }

  // Rounded, double-ended steel hull with a black waterline and a pair
  // of projecting timber fenders. The load line crosses the broad green belt.
  belt(black,-.19,.516,.956,.967)
  belt(green,.314,.512,.994,.997)
  belt(shade,.327,.043,.998,.999)
  belt(black,.671,.082,1.027,1.006)
  belt(black,.786,.035,1.02,1.004)
  belt(enamel,lowerY-.04,.033)
  belt(ivory,upperY-.083,.076)
  belt(ivory,roofY,.076,1.018,1.002)
  belt(ivory,roofY+.057,.046,1.027,1.005)
  const oakFinish=new Varnish({map:oak,roughness:.34})
  const planks=far?[]:decking(profile)
  let panel=0
  for(const deck of decks){
    const y=deckFloor[deck]
    if(far)k.block(timber,0,y-.01,0,11.694,.015,2.117)
    else for(const [i,plank] of planks.entries()){
      const tone=new T.Color(deck==='upper'?0xcfc5b9:0xb3b2ae).multiplyScalar(1+.085*Math.sin(i*4.56))
      k.form(plank,oakFinish,[0,y,0],[1,1,1],[-pi/2,0,0],tone.getHex())
    }
  }

  // Low coamings on the open deck. Each window occupies an actual opening
  // through both faces. There are no emissive rectangles at eye height.
  const sheen=windowLight(k,sun)
  function rail(deck:FerryDeck,side:number,x0:number,x1:number,h:number){
    const upper=deck==='upper',y=deckFloor[deck],z=side*(beam-.025)
    const w=x1-x0,x=(x0+x1)*.5
    k.block(upper?ivory:green,x,y+h*.5,z,w,h,.05)
    if(far)return
    if(upper){
      const skin=timberBoard(new T.BoxGeometry(),w*ferryLengthUnit,h*ferryHeightUnit,.018*ferryBeamUnit)
      k.form(timberCut(skin,panel++),oakFinish,[x,y+h*.5,z-side*.032],[w,h,.018],[0,0,0],0x926b5c)
    }else k.block(enamel,x,y+h*.5,z-side*.032,w,h,.018)
    const facing:V=[0,side>0?pi:0,0]
    k.form(trim,upper?walnut:shade,[x,y+.031,z-side*.044],[w,.061,.018],facing)
    k.block(upper?timber:ivory,x,y+h,z-side*.016,w-.013,.024,.102)
    if(upper){
      // Narrow brass rubbing strip on the inboard edge of the teak sill.
      k.form(trim,0x94512e,[x,y+h+.014,z-side*.016],[w-.014,.006,.089],facing)
      k.form(trim,0xb8884f,[x,y+h+.008,z-side*.066],[w-.014,.005,.007],facing)
      k.form(trim,0x4c291d,[x,y+h-.024,z-side*.044],[w-.014,.022,.018],facing)
    }else k.block(green,x,y+h+.013,z-side*.011,w-.013,.004,.083)
  }
  // A continuous dark reveal around the glass, with a raised centre stile
  // and a small brass catch. Keep every fitting on the window post.
  function stile(x:number,z:number,nx:number,nz:number,catchPlate:boolean){
    const rot:V=[0,Math.atan2(-nx,-nz),0]
    function detail(g:T.BufferGeometry,c:number,y:number,inset:number,w:number,h:number,d:number){
      k.form(g,c,[x-nx*inset,upperY+y,z-nz*inset],[w,h,d],rot)
    }
    detail(jamb,walnut,.526,.033,.048,.432,.023)
    detail(jamb,0x764431,.526,.047,.029,.424,.011)
    if(catchPlate){
      detail(jamb,0x977347,.361,.054,.022,.054,.004)
      detail(foot,0xdfbe80,.353,.061,.03,.01,.011)
    }
  }
  const gate=ferryGate(1,1,'upper').x,halfGate=.35
  for(const side of ends){
    const z=side*(beam-.025)
    k.block(green,0,upperY-.04,side*1.242,10.54,.079,.01)
    for(const deck of decks){
      const y=deckFloor[deck],upper=deck==='upper'
      rail(deck,side,-gate+halfGate,gate-halfGate,.301)
      const yaw=side<0?pi:0
      if(!upper)sheen.window(0,y+.525,z,3.824,yaw)
      for(const end of ends){
        const from=gate+halfGate
        rail(deck,side,end>0?from:-endStart,end>0?endStart:-from,.301)
        const x=end*gate
        sheen.window(end*4.046,y+.525,z,2.444,yaw)
        for(const edge of ends){
          const a=x+edge*(halfGate+.032)
          k.block(upper?ivory:green,a,y+.411,z,.064,.824,.052)
          if(far)continue
          k.block(ivory,a,y+.405,z-side*.034,.064,.811,.022)
          for(let j=0;j<3;j++)k.block(red,a,y+.425+j*.131,z-side*.047,.061,.065,.007)
        }
        if(!far)threshold(k,x,y,side)
      }
      k.block(upper?ivory:green,0,y+.796,z,endStart*2,.093,.057)
      if(!far)k.block(enamel,0,y+.784,z-side*.033,endStart*2,.067,.014)
      for(const end of ends){
        for(const x of (upper?[3.05,3.6,4.15,4.64]:[3.12,3.94,4.64])){
          if(far&&x<4&&x>3.5)continue
          k.block(upper?ivory:green,end*x,y+.523,z,.038,.456,.051)
          if(far)continue
          if(upper){
            stile(end*x,z,0,side,x!==3.05)
            k.form(jamb,0x6c3925,[end*x,y+.167,z-side*.043],[.032,.222,.013],[0,side>0?pi:0,0])
          }else k.form(barY,ivory,[end*x,y+.523,z-side*.032],[.047,.457,.019])
        }
      }
      // Four round windows in the central white casing of the upper deck.
      if(upper){
        k.block(ivory,0,y+.523,z,2.54,.462,.054)
        for(const x of [-.89,-.31,.31,.89]){
          const rot:V=[0,side<0?pi:0,0]
          if(!far)k.form(port,0x977a51,[x,y+.521,z+side*.03],[.086,.086,1],rot)
          k.form(port,black,[x,y+.521,z+side*.034],[.071,.071,1],rot)
          if(!far)k.form(port,0x536967,[x,y+.531,z+side*.037],[.056,.054,1],rot)
        }
      }else{
        for(const x of [-1.47,-.81,0,.81,1.47])k.block(green,x,y+.52,z,.047,.452,.057)
      }
    }
  }

  // The bowed ends are built as short tangent sections so the end
  // windows, varnished cappings and wraparound seats follow the same curve.
  function corner(end:number,side:number,t:number){
    const a=t*pi/2
    return [end*(endStart+endRadius*Math.sin(a)),side*(nose+(beam-nose)*Math.cos(a))]
  }
  function section(p:number[],q:number[]){
    const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2,dx=q[0]-p[0],dz=q[1]-p[1]
    const w=Math.hypot(dx,dz)+.007,theta=Math.atan2(-dz,dx)
    const sx=Math.sin(theta),sz=Math.cos(theta)
    const inset=Math.sign(x*sx+z*sz)
    function strip(c:number,y:number,h:number,d:number,offset=0){
      k.block(c,x-sx*offset*inset,y,z-sz*offset*inset,w,h,d,[0,theta,0])
    }
    strip(green,upperY-.04,.079,.062)
    for(const deck of decks){
      const y=deckFloor[deck],upper=deck==='upper'
      sheen.window(x,y+.525,z,w,theta+(inset<0?pi:0))
      strip(upper?ivory:green,y+.15,.302,.056)
      strip(upper?ivory:green,y+.795,.094,.058)
      k.block(upper?ivory:green,p[0],y+.52,p[1],.042,.474,.052,[0,theta,0])
      if(far)continue
      if(!upper)strip(ivory,y+.151,.303,.028,.037)
      strip(upper?timber:enamel,y+.3,.021,.09,.015)
      strip(upper?walnut:ivory,y+.757,.04,.021,.034)
    }
  }
  for(const end of ends){
    for(const side of ends)for(let i=0;i<=steps;i++){
      const p=corner(end,side,i/steps)
      if(i<steps)section(p,corner(end,side,(i+1)/steps))
      if(!far){
        const a=i*pi/(2*steps)
        stile(p[0],p[1],end*Math.sin(a),side*Math.cos(a),i%2===1)
      }
    }
    section(corner(end,-1,1),corner(end,1,1))
    for(const y of [upperY,lowerY]){
      for(const side of ends)k.block(y===upperY?ivory:green,end*(endStart+endRadius),y+.52,side*nose,.048,.465,.047)
    }
  }
  if(!far)bowJoinery(k,steps,oakFinish,sheen)

  // The roof has an oval white funnel with two dark stars per face.
  const top=roofY+.102
  drum(shade,0,top+.048,0,.76,.1,.435)
  drum(ivory,0,top+.34,0,.664,.564,.33)
  drum(0x352f2b,0,top+.623,0,.687,.154,.343)
  drum(black,0,top+.701,0,.6,.007,.291)
  for(const side of ends)for(const end of ends){
    k.form(badge,0x252729,[end*.264,top+.345,side*.318],[.155,.155,1],[0,(side<0?pi:0)+side*end*.2,0])
  }
  // The shallow roof carries two masts and rows of red-and-white
  // flotation equipment. The wheelhouses are below, at the two ends.
  const sleeve=new T.CylinderGeometry(1,1,1,8,1,true)
  const float=new T.CylinderGeometry(1,1,1,8)
  for(const end of ends){
    const mast=end*4.13
    bar(ivory,[mast,top,0],[mast,top+1.08,0],.021)
    if(!far){
      bar(ivory,[mast,top,0],[mast,top+.287,0],.048)
      bar(black,[mast,top+.784,-.128],[mast,top+.784,.128],.009)
      bar(black,[mast,top+.998,0],[0,top+.625,0],.003)
      bar(black,[mast,top+.974,0],[end*5.72,top+.045,0],.003)
    }
    light(0xfff5c9,mast,top+1.079,0,.054,.084,.054)
    k.glow(mast,top+1.079,0,0xffe7b6,.67,.96)
    for(const side of ends){
      const c=side<0?0xe9432d:0x67efb9
      const z=side*1.09
      if(!far)k.block(black,end*4.4,top+.048,z,.122,.102,.088)
      light(c,end*4.4,top+.144,z,.089,.095,.061)
      k.glow(end*4.4,top+.144,z,c,.38,.61)
      for(const a of [1.158,2.256]){
        const x=end*a
        if(far){
          k.block(red,x,top+.104,side*.72,.689,.14,.41)
          continue
        }
        for(const s of ends)k.block(shade,x+s*.179,top+.034,side*.72,.046,.073,.481)
        for(const off of [-.14,0,.14]){
          const h=top+.121,z=side*(.72+off)
          k.form(float,red,[x,h,z],[.077,.683,.077*roundZ],[0,0,pi/2])
          k.form(sleeve,ivory,[x,h,z],[.079,.407,.079*roundZ],[0,0,pi/2])
        }
      }
    }
  }
  for(const deck of decks){
    const upper=deck==='upper',ceiling=upper?roofY:upperY-.083
    for(const end of ends){
      // Use the same fixtures for the near camera and the reflection.
      for(const x of [.81,gate,3.46,4.33,5.2])for(const side of ends){
        if(far&&x!==gate&&x!==4.33)continue
        const z=side*(upper?.617:.413),h=ceiling-.05
        if(print){
          print.ceilingLight(upper,end*x,h,z)
          sheen.spill(end*x,ceiling,z,upper)
        }
        if(x===gate||x===4.33)k.glow(end*x,h-.026,z,0xffc271,.71,.39)
      }
    }
    if(far)continue
    interior(k,deck,ceiling,oakFinish,spar,sheen)
    for(const side of ends){
      const first=ferrySeat(0,deck)
      for(const end of ends)for(let row=0;row<4;row++){
        const x=end*(first.x-row*ferryRowPitch)
        sheen.contact(x,deckFloor[deck],side*.617,.391,1.175)
      }
      sheen.contact(0,deckFloor[deck],side*.844,3.37,1.046)
      sheen.contact(0,deckFloor[deck],side*1.175,11.88,.34)
    }
  }
  k.end()
  return root
}

// Sweep the same seat profile around both bows. Every run meets the next
// at a shared mitre, so the inboard lip cannot overlap itself at corners.
function bowJoinery(k:Kit,steps:number,oak:T.Material,sheen:Sheen){
  const path=ends.flatMap(side=>Array.from({length:steps+1},(_,i)=>{
    const a=(side<0?i:steps-i)*pi/(2*steps)
    return {u:Math.sin(a),v:side*Math.cos(a),side}
  }))
  function point(i:number,inset:number,h:number):V {
    const {u,v,side}=path[i]
    return [endStart+(endRadius-inset)*u,h,side*nose+(beam-nose-inset)*v]
  }
  let cut=42
  function run(tint:number,wood:boolean,...profile:[number,number][]){
    const coords:number[]=[],uv:number[]=[],indices:number[]=[]
    let distance=0
    for(let i=1;i<path.length;i++){
      const a=point(i-1,.09,0),b=point(i,.09,0)
      const next=distance+Math.hypot((a[0]-b[0])*ferryLengthUnit,(a[2]-b[2])*ferryBeamUnit)
      let along=0
      for(let j=1;j<profile.length;j++){
        const [offset,h]=profile[j-1],[d,y]=profile[j],n=coords.length/3
        const across=along+Math.hypot((offset-d)*ferryBeamUnit,(h-y)*ferryHeightUnit)
        coords.push(...point(i-1,offset,h),...point(i-1,d,y),...point(i,d,y),...point(i,offset,h))
        uv.push(distance,along,distance,across,next,across,next,along)
        indices.push(n,n+1,n+2,n,n+2,n+3)
        along=across
      }
      distance=next
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    if(wood)timberCut(g,cut++)
    for(const end of ends)k.form(g,wood?oak:tint,[0,upperY,0],[1,1,1],[0,end<0?pi:0,0],tint)
  }
  run(0x794c3d,true,[.05,.299],[.05,.015])
  run(0xca9779,true,[.05,.283],[.072,.283],[.079,.276],[.101,.207],[.098,.199],[.05,.199])
  run(0xede7d6,false,[.05,.171],[.091,.167],[.16,.167],[.193,.171])
  run(0x9c6347,true,[.193,.171],[.202,.167],[.202,.145],[.05,.145])
  run(0x382721,false,[.05,.142],[.17,.142],[.17,.118],[.05,.118])
  run(0xb6895a,false,[.057,.311],[.064,.311],[.064,.305])
  run(0x885338,true,[.04,.783],[.06,.783],[.06,.767],[.04,.767])
  for(const end of ends){
    for(const [i,{u,v}] of path.entries()){
      const [x,,z]=point(i,.126,0)
      const rot:V=[0,Math.atan2(u,v),0]
      k.form(barZ,timber,[end*x,upperY+.17,end*z],[.009,.009,.15],rot)
      k.form(barY,0xb4b09e,[end*x,upperY+.062,end*z],[.013,.13,.013],rot)
      sheen.contact(end*x,upperY,end*z,.52,.44,true)
      if(i===steps)for(const dz of [-.255,0,.255]){
        k.form(barX,timber,[end*x,upperY+.17,dz],[.15,.009,.009])
      }
    }
    for(const side of ends){
      // Close the two exposed ends of the seat against the straight side.
      k.block(0x613122,end*endStart,upperY+.149,side*(beam-.125),.017,.051,.156)
      k.block(0x6c3523,end*endStart,upperY+.238,side*(beam-.072),.016,.084,.052,[side*.23,0,0])
    }
    sheen.contact(end*6.107,upperY,0,.397,1.19)
  }
}

function threshold(k:Kit,x:number,y:number,side:number) {
  const z=side*1.106,tape=new T.PlaneGeometry()
  // Keep the yellow hatching and the brass grip strips flush with the deck.
  for(const s of ends){
    k.form(tape,0xf6bf32,[x,y+.003,z+s*.094],[.665,.018,1],[-pi/2,0,0])
    k.form(tape,0xf6bf32,[x+s*.322,y+.003,z],[.018,.201,1],[-pi/2,0,0])
    for(let i=-1.5;i<2;i++)k.form(tape,0xf6bf32,[x+i*.16,y+.0033,z],[.245,.019,1],[-pi/2,0,s*.85])
  }
  k.block(0x554840,x,y+.004,side*1.221,.703,.008,.038)
  for(let i=0;i<4;i++)k.form(tape,brass,[x,y+.002,side*(.946-.092*i)],[.624,.012,1],[-pi/2,0,0])
}

// Bent plywood has a shallow trough along the centre of the seat. Build
// the cross-section once, then share the same geometry along every bench.
function plywood(){
  const edge=new T.Shape()
  edge.moveTo(-.09,.006)
  edge.lineTo(-.058,0)
  edge.lineTo(.048,0)
  edge.lineTo(.09,.006)
  edge.lineTo(.09,-.002)
  edge.lineTo(.048,-.008)
  edge.lineTo(-.058,-.008)
  edge.lineTo(-.09,-.002)
  edge.closePath()
  return new T.ExtrudeGeometry(edge,{depth:1,bevelEnabled:false})
}
// Bevel just the long edges of a backboard. A full rounded box adds
// hundreds of triangles for a rail with only four visible highlights.
function backboard(span:number,upper:boolean){
  const g=new T.BufferGeometry(),coords:number[]=[],uv:number[]=[],indices:number[]=[]
  const bevel=.004
  const section=[
    [-.01,-.027+bevel],[-.01+bevel,-.027],[.01-bevel,-.027],[.01,-.027+bevel],
    [.01,.029-bevel],[.01-bevel,.029],[-.01+bevel,.029],[-.01,.029-bevel]
  ]
  // A single Star Ferry fret in the centre of each upper saloon board.
  // Both faces are pierced, with solid timber all the way through the cut.
  const fret=upper?Array.from({length:10},(_,i)=>{
    const angle=i*pi/5,r=i%2?.0077:.019
    return new T.Vector2(Math.sin(angle)*r*roundZ,Math.cos(angle)*r)
  }):[]
  let along=0
  for(let i=0;i<section.length;i++){
    const [z0,y0]=section[i],[z1,y1]=section[(i+1)%section.length]
    const next=along+Math.hypot((z1-z0)*ferryLengthUnit,(y1-y0)*ferryHeightUnit)
    const n=coords.length/3
    if(upper&&z0===z1){
      const panel=[new T.Vector2(-span/2,y0),new T.Vector2(span/2,y0),
        new T.Vector2(span/2,y1),new T.Vector2(-span/2,y1)]
      for(const [a,b,c] of T.ShapeUtils.triangulateShape(panel,[fret])){
        indices.push(n+a,n+(z0>0?b:c),n+(z0>0?c:b))
      }
      for(const {x,y} of [...panel,...fret]){
        coords.push(x,y,z0)
        uv.push(x*ferryBeamUnit,along+Math.abs(y-y0)*ferryHeightUnit)
      }
    }else{
      for(const s of ends){
        coords.push(s*span/2,y0,z0,s*span/2,y1,z1)
        uv.push(s*span*ferryBeamUnit/2,along,s*span*ferryBeamUnit/2,next)
      }
      indices.push(n,n+2,n+1,n+1,n+2,n+3)
    }
    along=next
  }
  for(const [i,a] of fret.entries()){
    const b=fret[(i+1)%fret.length],n=coords.length/3
    for(const z of [-.01,.01])for(const p of [a,b]){
      coords.push(p.x,p.y,z)
      uv.push(p.x*ferryBeamUnit+z*ferryLengthUnit,p.y*ferryHeightUnit)
    }
    indices.push(n,n+1,n+2,n+2,n+1,n+3)
  }
  for(const s of ends){
    const n=coords.length/3
    for(const [z,y] of section){
      coords.push(s*span/2,y,z)
      uv.push(s*(span*ferryBeamUnit/2+y*ferryHeightUnit),z*ferryLengthUnit)
    }
    for(let i=1;i<7;i++)indices.push(n,n+i+(s>0?1:0),n+i+(s>0?0:1))
  }
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}
type Sheen=ReturnType<typeof windowLight>
function seatRows(k:Kit,deck:FerryDeck,oak:T.Material,sheen:Sheen){
  const upper=deck==='upper',y=deckFloor[deck],skin=plywood()
  const frame=upper?0xd6d7ce:0x251e1c
  const top=y+.454/ferryHeightUnit,leg=top-y-.009
  const first=ferrySeat(0,deck),pitch=ferrySeat(1,deck).z-first.z
  const span=4*pitch,mid=-first.z-1.5*pitch
  const back=backboard(span,upper)
  const washer=new T.CircleGeometry(1,6).scale(roundX,1,1)
  // The seats run across the beam. The hull's X and Z scales are different.
  let piece=upper?0:16
  function slat(h:number,d:number,p:V,rotation:V|T.Quaternion,tint:number){
    const g=timberBoard(new T.BoxGeometry(),span*ferryBeamUnit,h*ferryHeightUnit,d*ferryLengthUnit)
    k.form(timberCut(g,piece++),oak,p,[span,h,d],rotation,tint)
  }
  for(const end of ends)for(let j=0;j<4;j++){
    // The front pair of rows are the two passenger rows on both decks.
    const x=end*(first.x-j*ferryRowPitch)
    for(const side of ends){
      const z=side*mid
      const cap=x-end*.1
      const seat=x+end*.02
      if(upper){
        k.form(skin,0xf1ece0,[seat,top,z-span/2],[1,1,span])
        for(const s of ends)k.form(barZ,0x703a27,[seat+s*.089,top,z],[.009,.015,span])
        for(const off of [-span/2,-pitch,0,pitch,span/2]){
          k.form(barX,0x49291e,[seat,top+.004,z+side*off],[.185,.009,.009])
        }
      }else{
        const tint=0x716771
        for(let i=0;i<7;i++){
          const t=(i-3)/3,lift=.005*Math.max(0,t*t-1/9)
          slat(.012,.022,[seat+t*.078,top-.006+lift,z],[0,pi/2,0],tint)
        }
      }
      // Raised edges, reversible back, pivot bars and paired feet. The
      // open gap below the back board is visible from the next row.
      const tilt=new T.Quaternion().setFromEuler(new T.Euler(0,pi/2,end*.112,'ZYX'))
      k.form(timberCut(back.clone(),piece++),oak,[cap,y+.291,z],[1,1,1],tilt,upper?0xffd3b4:0x9c7c70)
      k.form(barZ,frame,[seat-end*.048,y+.066,z],[.009,.009,span-.035])
      for(const s of ends){
        const legZ=z+s*(span/2-.019)
        for(const offset of [-.073,.073]){
          k.form(barY,frame,[seat+offset,y+leg/2,legZ],[.011,leg,.011])
          k.form(foot,0x53473b,[seat+offset,y+.003,legZ],[.036,.006,.017])
          sheen.contact(seat+offset,y,legZ,.075,.051,true)
        }
        k.form(barX,frame,[seat,y+.019,legZ],[.146,.011,.011])
        k.form(barX,frame,[seat,top-.016,legZ],[.171,.012,.013])
        k.form(barY,frame,[seat-end*.093,y+.208,legZ],[.012,.157,.011],[0,0,end*.36])
        // Flush fasteners on each exposed end of the reversible backrest.
        k.form(washer,0xc1a06c,[cap,y+.291,z+s*(span/2+.0008)],[.006,.006,1],[0,s<0?pi:0,0])
      }
      k.form(barZ,frame,[seat+end*.069,top-.015,z],[.011,.013,span-.035])
    }
  }
}

function doorway(k:Kit,end:number,y:number){
  const x=end*3.05
  const arch=new T.Shape()
  arch.moveTo(-.47,.585)
  arch.bezierCurveTo(-.47,.791,.47,.791,.47,.585)
  arch.lineTo(.47,.84)
  arch.lineTo(-.47,.84)
  arch.closePath()
  const g=new T.ExtrudeGeometry(arch,{depth:.052,bevelEnabled:false,curveSegments:10})
  g.name='Upper saloon arch'
  k.form(g,ivory,[x-.026,y,0],[1,1,1],[0,pi/2,0])
  for(const side of ends){
    const z=side*.823
    k.block(ivory,x,y+.167,z,.05,.334,.713)
    k.block(timber,x,y+.149,z,.058,.292,.712)
    k.block(ivory,x,y+.726,z,.05,.221,.714)
    k.block(ivory,x,y+.441,side*.49,.052,.33,.051)
    k.block(ivory,x,y+.441,side*1.139,.052,.33,.091)
    for(const t of [.329,.615])k.block(walnut,x,y+t,z,.067,.024,.569)
    for(const t of [.534,1.096])k.block(walnut,x,y+.474,side*t,.067,.308,.028)
    k.block(green,x,y+.716,z,.061,.12,.582)
    k.block(0xcfb079,x,y+.635,z,.063,.009,.582)
  }
  k.block(enamel,x,y+.801,0,.131,.085,.917)
  for(let j=0;j<4;j++)k.block(0x80786a,x,y+.771+j*.012,0,.134,.005,.756)
}

function lifeRings(k:Kit,deck:FerryDeck){
  const upper=deck==='upper',y=deckFloor[deck]
  const ring=new T.TorusGeometry(.119,.022,4,12).scale(roundX,1,1)
  const plain=ring.clone()
  // The tape replaces one of every three sectors. Matching radii join
  // cleanly and avoid a second hidden set of triangles under each band.
  ring.setIndex(Array.from(ring.index!.array).filter((_,i)=>Math.floor(i/6)%3!==1))
  const stripes=Array.from({length:4},(_,i)=>
    new T.TorusGeometry(.119,.022,4,1,pi/6).rotateZ(i*pi/2+pi/6).scale(roundX,1,1))
  for(const side of ends)for(const end of ends){
    const z=side*1.145,h=y+(upper?.395:.216)
    const list=upper?[1.486,1.808]:[1.458,1.775,2.929,3.244,3.559,4.996,5.307]
    for(const u of list){
      const x=end*u
      k.form(ring,upper?ivory:0xff7f29,[x,h,z])
      for(const stripe of stripes)k.form(stripe,upper?black:0xfff6dc,[x,h,z])
      k.block(0x90765a,x,h+.126,z+side*.018,.028,.059,.039)
    }
    if(upper)for(let i=0;i<7;i++){
      const x=end*(2.924+i*.363)
      k.form(plain,enamel,[x,y+.142,side*1.25])
    }
  }
}
function interior(k:Kit,deck:FerryDeck,ceiling:number,oak:T.Material,spar:T.CylinderGeometry,sheen:Sheen){
  const upper=deck==='upper',y=deckFloor[deck]
  function pipe(c:number,a:V,b:V,r:number){k.line(c,a,b,r,spar)}
  const spacing=upper?.433:.285
  for(let i=-Math.floor(5.98/spacing);i<=Math.floor(5.98/spacing);i++){
    const x=i*spacing
    const t=Math.max(0,(Math.abs(x)-endStart)/endRadius)
    const reach=nose+(beam-nose)*Math.sqrt(1-t*t)-.015
    if(upper)sheen.recess(x,ceiling,.066,reach*2)
    k.form(ribZ,upper?0x513126:enamel,[x,ceiling-(upper?.006:.023),0],[upper?.014:.018,upper?.013:.049,reach*2])
    if(!upper)k.form(barZ,0xe9dfcb,[x,ceiling-.05,0],[.04,.008,reach*2])
  }
  if(upper){
    for(const s of [-1,-.36,.36,1]){
      const width=Math.abs(s)===1?12.151:12.446
      k.form(ribX,0x4a2a22,[0,ceiling-.009,s*.877],[width,.019,.018])
      k.form(ribX,0x86513a,[0,ceiling-.019,s*.877],[width,.004,.012])
    }
    for(const end of ends)doorway(k,end,y)
  }else{
    // Red fire main, flanged couplings and white overhead conduits.
    pipe(red,[-5.75,ceiling-.074,-.746],[5.75,ceiling-.074,-.746],.017)
    for(let i=-5;i<=5;i++)pipe(0x922e24,[i-.016,ceiling-.074,-.746],[i+.016,ceiling-.074,-.746],.022)
    for(const s of ends){
      pipe(enamel,[-5.77,ceiling-.067,s*.651],[5.77,ceiling-.067,s*.651],.011)
      pipe(ivory,[-5.77,ceiling-.067,s*.684],[5.77,ceiling-.067,s*.684],.007)
      for(const x of [-3.744,-3.12,3.12,3.744])pipe(ivory,[x,y,s*.21],[x,ceiling,s*.21],.016)
    }
  }
  seatRows(k,deck,oak,sheen)
  lifeRings(k,deck)
  fittings(k,deck,spar)
  for(const side of ends){
    const z=side*.843
    // Machinery and utility lockers run either side of the central
    // passage. Its entire centre line remains clear between the gates.
    k.block(enamel,0,y+.413,z,2.409,.833,.659)
    k.block(walnut,0,y+.046,z,2.431,.093,.675)
    for(const end of ends){
      const x=end*1.206
      k.block(walnut,x,y+.492,z,.041,upper?.277:.356,upper?.534:.406)
      k.block(upper?0x728c94:black,x+end*.026,y+.492,z,.018,upper?.248:.323,upper?.505:.383)
      if(!upper)for(let i=-3;i<4;i++)k.block(ivory,x+end*.037,y+.492,z+i*.043,.012,.329,.012)
      pipe(timber,[x+end*.041,y+.286,z-.227],[x+end*.041,y+.286,z+.227],.014)
      const post=end*1.831
      pipe(ivory,[post,y,side*.504],[post,ceiling,side*.504],.017)
      pipe(walnut,[post,y,side*.504],[post,y+.066,side*.504],.02)
      if(upper){
        for(const t of [.384,.55])pipe(ivory,[end*1.278,y+t,side*1.18],[end*1.993,y+t,side*1.18],.009)
      }else{
        // Bollards and rope against the open sides of the lower deck.
        const b=end*2.923,h=y+.127
        pipe(black,[b,y,side*1.047],[b,h+.12,side*1.047],.049)
        pipe(black,[b,h+.098,side*1.047],[b,h+.122,side*1.047],.071)
        pipe(brass,[b,h-.045,side*1.047],[b,h+.014,side*1.047],.052)
        const loop=new T.TorusGeometry(.081,.011,4,10).scale(1,ferryLengthUnit/ferryBeamUnit,1)
        for(let i=0;i<3;i++)k.form(loop,0xae906a,[b,y+.012+i*.019,side*1.047],[1,1,1],[pi/2,0,0])
      }
    }
  }
}

// Equipment stays on the edges of the passage. The lower deck has
// open cowls, a fire main, and life jackets stored beneath the end windows.
function fittings(k:Kit,deck:FerryDeck,spar:T.CylinderGeometry){
  const upper=deck==='upper',y=deckFloor[deck]
  const cap=new T.CircleGeometry(1,12).scale(roundX,1,1)
  const pipe=(color:number,a:V,b:V,r:number)=>k.line(color,a,b,r,spar)
  for(const s of ends){
    const z=s*.506
    pipe(timber,[-1.153,y+.349,z-s*.059],[1.153,y+.349,z-s*.059],.016)
    for(const x of [-1.107,-.298,.298,1.107]){
      pipe(brass,[x,y+.349,z],[x,y+.349,z-s*.058],.009)
    }
    k.block(0x847969,0,y+.413,z,.533,.657,.023)
    k.block(0xe6ddc5,0,y+.413,z-s*.012,.508,.634,.019)
    k.block(brass,.193,y+.419,z-s*.037,.092,.019,.027)
    for(const end of ends){
      const x=end*.734
      k.block(0x827664,x,y+.506,z,.601,.293,.021)
      k.block(upper?0x384e4d:black,x,y+.506,z-s*.012,.573,.268,.019)
      if(upper){
        for(let i=-3;i<=3;i++)k.block(enamel,x,y+.506+i*.038,z-s*.028,.578,.014,.027,[-s*.3,0,0])
      }else{
        for(let i=-3;i<=3;i++)k.block(enamel,x+i*.073,y+.506,z-s*.028,.012,.267,.014)
      }
      k.block(0xc3b9a2,end*1.14,y+.41,z,.014,.781,.023)
      k.block(0xaba389,end*.272,y+.41,z,.014,.766,.025)
      k.block(0xa19683,x,y+.19,z,.521,.134,.023)
      k.block(0xdcd1b7,x,y+.19,z-s*.011,.506,.119,.015)
      k.block(brass,x,y+.226,z-s*.025,.074,.01,.021)
    }
    // The canister sits below the window and outside the passenger aisle.
    const x=s*(upper?2.977:1.29),side=s*.625
    pipe(red,[x,y+.046,side],[x,y+.229,side],.038)
    pipe(black,[x,y+.022,side],[x,y+.052,side],.041)
    pipe(0xede8ca,[x,y+.142,side],[x,y+.191,side],.039)
    pipe(black,[x,y+.229,side],[x,y+.261,side],.015)
    k.block(red,x,y+.264,side,.024,.017,.07)
  }
  if(upper)return
  const bend=new T.TorusGeometry(.094,.066,8,5,pi/2)
  const tyre=new T.TorusGeometry(.113,.029,4,12).scale(roundX,1,.74)
  // Folded orange jackets in the low rack below the wheelhouse windows.
  const vest=new T.Shape()
  vest.moveTo(-.063,.077)
  vest.lineTo(-.063,.246);vest.lineTo(-.049,.268)
  vest.lineTo(-.027,.268);vest.lineTo(0,.211)
  vest.lineTo(.027,.268);vest.lineTo(.049,.268)
  vest.lineTo(.063,.246);vest.lineTo(.063,.077)
  vest.closePath()
  const jacket=new T.ExtrudeGeometry(vest,{depth:.072,bevelEnabled:false})
  for(const end of ends){
    const x=end*5.946
    k.block(enamel,x,y+.399,0,.152,.798,1.042)
    for(const side of ends){
      // Tyre fenders hang on the outer face, between the gangways.
      k.form(tyre,0x17201f,[end*1.12,y+.129,side*1.25])
      k.block(0x8a7956,end*1.12,y+.287,side*1.256,.021,.078,.022)
      const z=side*.252
      k.block(walnut,x-end*.082,y+.511,z,.039,.328,.433)
      k.block(0x385257,x-end*.104,y+.511,z,.018,.301,.395)
      k.block(0x6b8484,x-end*.117,y+.621,z,.01,.055,.388)
      k.block(black,x-end*.119,y+.332,z,.068,.034,.448)
      k.block(0x402b20,x-end*.118,y+.175,z,.036,.244,.453)
      for(let i=-1;i<=1;i++){
        const at=z+.144*i,rot:V=[0,-end*pi/2,0]
        k.form(jacket,i===0?0xec6b28:0xd85120,[x-end*.127,y,at],[1,1,1],rot)
        k.form(trim,0x473935,[x-end*.201,y+.158,at],[.125,.017,.006],rot)
        k.form(jamb,0x913415,[x-end*.201,y+.146,at],[.008,.132,.005],rot)
        for(const s of ends){
          k.form(jamb,ivory,[x-end*.201,y+.213,at+s*.036],[.033,.028,.005],rot)
        }
      }
      for(const s of ends)k.form(barY,0x35241f,[x-end*.21,y+.171,z+s*.224],[.026,.206,.018])
      for(const h of [.108,.238])k.block(walnut,x-end*.217,y+h,z,.019,.016,.444)

      // An elbow turns the ventilator from vertical to outboard.
      const cx=end*3.116,cz=side*.739
      pipe(black,[cx,y,cz],[cx,y+.141,cz],.071)
      pipe(ivory,[cx,y+.14,cz],[cx,y+.392,cz],.066)
      k.form(bend,ivory,[cx,y+.392,cz+side*.094],[1,1,1],[0,side*pi/2,0])
      k.form(cap,black,[cx,y+.486,cz+side*.095],[.062,.062,1],[0,side<0?pi:0,0])
    }
    pipe(red,[end*5.739,y+.763,-.746],[end*5.891,y+.763,-.746],.017)
    pipe(red,[end*5.891,y,-.746],[end*5.891,y+.771,-.746],.017)
  }
}
