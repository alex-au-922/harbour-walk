import * as T from 'three'
import { random } from '../world.ts'
import type { Atlas } from './atlas.ts'
import { barriers } from './barriers.ts'
import { arc, Decorations, frame, turn, type Point } from './christmasLights.ts'

// Position the cabinet on the clear side of the forecourt. It shares the
// Christmas clock and fir material but has its own sloping-pavement footings.
const x=-518.946,z=33.636,yaw=4.77790265,width=2.7,depth=1.34,roof=2.23
const left={u:-2.14,r:.56,h:2.6},right={u:2.19,r:.615,h:3.2}
const brass=0xd89843,pale=0xffdf94,cream=0xfff6da,black=0x30201d,red=0xb62419
type Frame=ReturnType<typeof frame>
type StarLamp=(d:Decorations,place:Frame,size:number)=>void

function block(d:Decorations,p:Frame,u:number,y:number,w:number,b:number,h:number,t:number,c:number,g=53){
  const l=u-b/2,r=u+b/2,a=w-t/2,e=w+t/2
  const a0=p(l,y,e),b0=p(r,y,e),c0=p(r,y,a),d0=p(l,y,a)
  const a1=p(l,y+h,e),b1=p(r,y+h,e),c1=p(r,y+h,a),d1=p(l,y+h,a)
  d.quad(a0,b0,b1,a1,c,g);d.quad(c0,d0,d1,c1,c,g)
  d.quad(b0,c0,c1,b1,c,g);d.quad(d0,a0,a1,d1,c,g)
  d.quad(a1,b1,c1,d1,c,g);d.quad(d0,c0,b0,a0,c,g)
}

// A stadium track, parametrised by distance so coupled coaches do not
// accelerate on the straights. Local +x is the heading, +z faces outside.
const radius=.43,line=1.44,length=2*line+turn*radius,rail=.744
function track(s:number){
  s=(s%length+length)%length
  const side=s>=length/2?-1:1
  if(side<0)s-=length/2
  const angle=Math.max(0,(s-line)/radius)
  const u=side*(Math.min(line,s)-line/2+Math.sin(angle)*radius)
  const w=side*radius*Math.cos(angle)
  return {u,w,heading:angle+(side<0?Math.PI:0)}
}

function carriage(d:Decorations,p:Frame,locomotive:boolean,tint:number){
  block(d,p,0,.028,0,.198,.014,.078,black,103)
  for(const s of [-1,1])for(const t of [-1,1]){
    const axle=(sign:number)=>p(.061*s,.017,sign*.029*t)
    d.tube([axle(.55),axle(1.06)],.017,black,105,8)
    d.orb(axle(1.08),.0092,pale,6)
  }
  const half=locomotive?.047:.091,cx=locomotive?-.044:0
  block(d,p,cx,.042,0,half*2,.079,.075,tint,126)
  block(d,p,cx,.12,0,half*2+.016,.012,.088,brass,163)
  for(const side of [-1,1]){
    const n=locomotive?2:4
    for(let i=0;i<n;i++){
      const x=cx+.041*(i-(n-1)*.5)
      d.quad(p(x-.014,.074,side*.038),p(x+.014,.074,side*.038),
        p(x+.014,.11,side*.038),p(x-.014,.11,side*.038),cream,243)
    }
    block(d,p,cx,.052,.038*side,half*2,.006,.003,pale,169)
  }
  if(locomotive){
    d.tube([p(-.005,.069),p(.094,.069)],.031,tint,146,10)
    d.tube([p(.087,.069),p(.095,.069)],.033,brass,180,10)
    d.orb(p(.094,.069),.024,black,8);d.orb(p(.114,.07),.01,cream,8)
    d.drum(p(.062,.090),.012,.035,brass,139,9)
    d.drum(p(.062,.124),.017,.007,black,136,9)
  }
}

function fir(d:Decorations,u:number,v:number,r:number,h:number,starLamp:StarLamp){
  const rng=random(u<0?13485:19076),base=.19,scale=h*.121,tip=h-.552*scale
  const height=tip-base-.548*scale-.107
  d.drum([u,v-.064,0],r*.81,base+.064,brass,178,32)
  d.drum([u,v+.035,0],r*.821,.009,pale,203,32)
  d.drum([u,v+.165,0],r*.821,.009,pale,203,32)
  const at=(a:number,y:number,r:number)=>frame([u+Math.sin(a)*r,v+base+y,Math.cos(a)*r],a)
  const R=(y:number)=>r*(.84-.79*y/height)
  // Stagger fans of needles around a closed evergreen core. The branch
  // tips, garlands and small car ornaments are in the round on both sides.
  const count=Math.ceil(height/.127)
  for(let row=0;row<count;row++){
    const y=row*height/count,step=height/count,n=Math.max(6,Math.ceil(turn*R(y)/.133))
    const edge=(j:number,t:number):Point=>at(turn*j/n+row*2.4,y+t,R(y+t)*.74)(0,0)
    for(let j=0;j<n;j++){
      const a=turn*j/n+row*2.4
      d.quad(edge(j,0),edge(j+1,0),edge(j+1,step),edge(j,step),row%2?0x153a21:0x102718)
      const f=at(a,y,R(y))
      for(const k of [-1,0,1]){
        const w=.057+.023*rng(),t=.074*k+.018*rng()
        d.sprig(f(-w,.154,-.078),f(w,.154,-.078),f(t+w,-.066,.026+.029*rng()),
          f(t-w,-.066,.047),Math.floor(rng()*4),Math.floor(151+93*rng()))
      }
    }
  }
  for(let i=0;i<524;i++){
    const y=height*(1-Math.sqrt(rng())),a=turn*rng(),p=at(a,y,R(y)+.021+.036*rng())
    d.bulb(p(0,0),.035+.056*rng(),i%3?0xffdf93:0xfff5d8)
  }
  for(let row=0;row<7;row++){
    const y=(row+.41)*height/7,n=Math.max(4,Math.floor(turn*R(y)/.31))
    for(let j=0;j<n;j++){
      const f=at(turn*j/n+row*2.4,y,R(y)+.046)
      if(row<5&&(j+2*row)%5===0){
        d.tube([f(0,.119,-.024),f(0,.061)],.0028,brass,139,4)
        const origin=frame(f(0,-.047),turn*j/n+row*2.4,.79)
        carriage(d,origin,row===0,j%2?red:0xd79f54)
      }else if(j%3===0){
        d.bauble(f(0,0),.041,row%2?0xcfd8d9:brass,8)
      }else{
        const n=j%2?6:12,angle=(j%2?0:Math.PI/12)
        for(let i=0;i<n;i++){
          const a=turn*i/n+angle,b=turn*(i+1)/n+angle
          const corner=(a:number,t:number)=>f(t*Math.sin(a),t*Math.cos(a))
          const r=j%2?.071:.055
          d.tri(corner(a,r),corner(b,r),f(0,0,-.012),brass,152)
        }
        for(let i=0;i<6;i++){
          const a=turn*i/6
          const point=(t:number,r:number)=>f(r*Math.sin(t),r*Math.cos(t),.004)
          d.quad(point(a,.049),point(a+.524,.014),f(0,0,.008),point(a-.524,.014),cream,230)
        }
        d.bulb(f(0,0,.012),.127,0xbe9e63)
      }
    }
  }
  d.drum([u,v+base+height-.09,0],.016,.201,brass,137,10)
  starLamp(d,frame([u,v+tip,.095*scale],0,scale),scale)
}

function landscape(d:Decorations){
  const rng=random(1289),flat=frame([0,0,0])
  function peak(x:number,z:number,r:number,h:number){
    const n=12
    const edge=Array.from({length:n},(_,i)=>{
      const a=turn*i/n,s=r*(.76+.24*rng())
      const p=(k:number):Point=>[x+Math.sin(a)*s*(1-k)+h*.056*k,.71+k*h,z+Math.cos(a)*s*.57*(1-k)]
      return [p(0),p(.29+.36*rng()),p(1)]
    })
    for(let j=0;j<n;j++){
      const [a,b,c]=edge[j],[p,q]=edge[(j+1)%n]
      d.quad(a,p,q,b,[0x395677,0x567b9a,0x6891ab][j%3],68)
      d.tri(b,q,c,[0xe9f2fb,0xfff9e9,0xbdd7ea][j%3],93)
    }
  }
  for(const [x,r,h] of [[-.56,.31,.68],[-.26,.48,.952],[.03,.37,.81],[.28,.44,1.145],[.59,.32,.76]])
    peak(x,-.015,r,h)
  for(let j=0;j<19;j++){
    const x=(j%10-4.5)*.145,z=j>9?-.244:.245,h=.095+rng()*.244,w=.081+rng()*.045
    block(d,flat,x,.709,z,w,h,.076,j%2?0x406b79:0xb46c47,83)
    block(d,flat,x,.708+h,z,w+.008,.016,.081,cream,114)
    for(const s of [-1,1])for(let i=0;i<2;i++){
      for(let y=.735;y<.69+h;y+=.041)if(rng()>.26){
        const k=x+.019*(i*2-1),f=frame([k,y,z+s*.0388])
        d.quad(f(-.009,0),f(.009,0),f(.009,.022),f(-.009,.022),pale,230)
      }
    }
  }
  for(const [x,z,t] of [[-.784,.154,.42],[.825,.05,.51],[-.372,.317,.342],[.074,-.315,.39],[.53,.315,.442]]){
    const crown:Point=[x+.044,.71+t,z]
    d.tube([[x,.71,z],[x+.007,.71+t*.62,z],crown],.013,0x825134,65,6)
    for(let i=0;i<9;i++){
      const f=frame(crown,i*2.4),k=.092+.064*rng()
      const a=f(-.024,.043,k*.54),b=f(.023,.06,k*.54)
      d.tri(crown,a,b,0x347843,96)
      d.tri(a,b,f(.012,-.069+.082*rng(),k),i%2?0x367848:0x264730,99)
    }
  }
}

function cabinet(d:Decorations){
  const p=frame([0,0,0])
  block(d,p,0,-.065,0,2.596,.165,1.213,black)
  block(d,p,0,.08,0,2.655,.588,1.301,0x652810,121)
  for(const side of [-1,1]){
    // The kick panels are inset in the metal frame on both long faces.
    for(let i=-2;i<=2;i++){
      block(d,p,i*.52,.119,.651*side,.507,.482,.012,brass,149)
      const f=frame([i*.52,.362,.661*side])
      for(let k=0;k<6;k++){
        const a=k*turn/6
        const at=(r:number,b:number)=>f(r*Math.cos(b),r*Math.sin(b))
        d.quad(at(.131,a),at(.045,a+.522),f(0,0,.009),at(.045,a-.522),pale,174)
      }
    }
    for(const y of [.12,.608,2.103,2.18]){
      block(d,p,0,y,.665*side,2.666,.009,.009,pale,201)
    }
    for(let j=-11;j<=11;j++){
      const f=frame([j*.112,2.141,side*.661])
      d.orb(f(0,0),.014,cream,6)
      d.bulb(f(0,0,.01*side),.121,0xffebac)
    }
    for(const edge of [-1,1]){
      block(d,p,1.293*edge,.66,.614*side,.056,1.47,.063,brass,168)
      block(d,p,1.293*edge,.69,.65*side,.014,1.406,.009,pale,204)
    }
  }
  for(const y of [.062,.621,2.081])block(d,p,0,y,0,width,.044,depth,brass,155)
  block(d,p,0,.665,0,2.674,.044,1.301,cream,164)
  block(d,p,0,2.064,0,2.626,.017,1.287,pale,240)
  block(d,p,0,2.12,0,2.673,.079,1.307,0x723014,141)
  block(d,p,0,roof-.032,0,width,.032,depth,brass,159)
  for(const r of [-.029,.029]){
    d.tube(arc(112,t=>{
      const {u,w,heading}=track(t*length)
      return frame([u,rail-.006,w],heading)(0,0,r)
    }),.006,brass,163,6)
  }
  for(let i=0;i<84;i++){
    const {u,w,heading}=track(i*length/84)
    block(d,frame([u,.709,w],heading),0,0,0,.033,.024,.11,0x714126,88)
  }
  landscape(d)
}

// A single thin pane on the near wall of the cabinet. At grazing angles
// pick up a narrow warm reflection from the cornice without hiding the snow.
function glazing(){
  const geometry=new T.BoxGeometry(2.578,1.355,1.227)
  const glass=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 eye,axis;
      void main(){
        eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        axis=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 eye,axis;
      void main(){
        vec3 v=normalize(eye),n=normalize(axis);
        float f=pow(1.-max(dot(v,n),0.),3.);
        vec3 r=reflect(-v,n);
        float gold=smoothstep(.17,.18,r.y)*(1.-smoothstep(.206,.225,r.y));
        gl_FragColor=vec4(mix(vec3(.47,.68,.84),vec3(1.,.8,.53),gold),.052+.29*f+.134*gold);
      }`
  }))
  glass.position.y=1.3865
  glass.name='Snow Mountain glazing'
  return glass
}

export function snowWindow(scene:T.Scene,atlas:Atlas,paint:T.ShaderMaterial,bulbs:T.ShaderMaterial,starLamp:StarLamp){
  const group=new T.Group(),ground=atlas.ground(x,z)
  group.name='K11 MUSEA Snow Mountain Viewing House'
  group.position.set(x,ground,z)
  group.rotation.y=yaw
  const centre=frame([x,ground,z],yaw),guards=barriers(atlas)
  guards.box(x,z,yaw,width,depth,ground-.15,ground+roof)
  const d=new Decorations()
  for(const {u,r,h} of [left,right]){
    const [a,,b]=centre(u,0),y=atlas.ground(a,b)
    guards.span(a,b,y,a,b,y,r,-.15,h)
    fir(d,u,y-ground,r,h,starLamp)
  }
  cabinet(d)
  const shell=d.build('Snow Mountain',paint,bulbs,0),glass=glazing()
  group.add(shell.solid,shell.bulbs,glass)
  const cars=[red,brass,red].map((tint,i)=>{
    const coach=new Decorations()
    carriage(coach,frame([0,0,0]),i===0,tint)
    const car=coach.build('Snow Mountain car '+(i+1),paint,bulbs,0).solid
    group.add(car)
    return car
  })
  scene.add(group)
  return (eye:T.Vector3,phase:number,night:boolean,small:boolean)=>{
    const d2=eye.distanceToSquared(group.position)
    group.visible=d2<(small?56:77)**2
    if(!group.visible)return
    shell.bulbs.visible=night
    glass.visible=d2<34**2
    for(const [i,car] of cars.entries()){
      car.visible=d2<(small?14:22)**2
      if(!car.visible)continue
      const {u,w,heading}=track(length*phase*4/turn+.93-i*.235)
      car.position.set(u,rail,w)
      car.rotation.y=heading
    }
  }
}
