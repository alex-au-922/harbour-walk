import {museumGallery} from './pierEightGround.ts'
import { Euler, Quaternion, ShaderMaterial } from 'three'
import { box, type Kit, type V } from '../model.ts'
import type { Atlas } from './atlas.ts'
import { bridgePoint, bridgeYaw, bridgeLevel, bridgeLanes, escalatorRails, escalatorEnds, stairRails,
  pierEight, pierEightRails, pierEightDividers, eightOffset,
  movingStair, lowerStair, middleStair, upperStair } from './pierBridge.ts'

// Both faces share the light spacing below. Work in metres on the local
// box so the pools and tile joints stay fixed through survey LOD changes.
function eightFinish(){
  return new ShaderMaterial({
    vertexShader:`
      varying vec2 p;
      varying float face;
      void main(){
        p=position.xz*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
        face=normal.y*(instanceMatrix[3].y>13.?-2.:1.);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float face;
      float fleck(vec2 q){return fract(52.982*fract(dot(q,vec2(.06711056,.00583715))));}
      void main(){
        vec2 d=vec2(p.x,p.y-2.15);
        d-=vec2(4.15,4.30)*floor(d/vec2(4.15,4.30)+.5);
        float pool=exp(-dot(d,d)*.43);
        vec2 tile=p/(face>.5&&face<1.5?.108:.36);
        vec2 cell=floor(tile),edge=abs(fract(tile+.5)-.5);
        vec2 aa=max(fwidth(tile),vec2(.002));
        vec2 seam=(1.-smoothstep(vec2(.004),.012+aa,edge))*min(vec2(1.),.021/aa);
        float grout=max(seam.x,seam.y);
        float grain=fleck(floor(p*168.))*(1.-smoothstep(.08,.42,max(aa.x,aa.y)));
        float base=.85+.058*fleck(floor(tile))+.045*grain+.16*pool-.21*grout;
        vec3 colour=vec3(.675,.661,.617)*base;
        ${museumGallery}
        if(face>1.5)colour=vec3(.69,.69,.655)*(.76+.21*pool);
        if(face<.5)colour=vec3(.32,.335,.34);
        gl_FragColor=vec4(colour,1.);
      }`
  })
}

// The survey supplies the roof, glazing and side panels. Keep the walkable
// surfaces present even before its high-detail tile arrives.
export function pierBridgeMesh(k:Kit,atlas:Atlas){
  const block=(color:number,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const a=bridgePoint(x,z)
    k.block(color,a.x,y,a.z,w,h,d,[0,bridgeYaw,0])
  }
  const point=(x:number,y:number,z:number):V=>{
    const a=bridgePoint(x,z)
    return [a.x,y,a.z]
  }
  const ground=(x:number,z:number)=>{
    const p=bridgePoint(x,z)
    return atlas.ground(p.x,p.z)
  }
  const slab=(x:number,u:number,z:number,v:number,y=bridgeLevel)=>
    block(0xb6b2a7,(x+u)/2,y-.116,(z+v)/2,u-x,.19,v-z)
  slab(-50.02,46.77,-8.16,8.16)
  slab(-56.31,-49.97,.37,8.21)
  slab(-63.2,-49.97,-2.83,.39)
  slab(55.82,63.24,.34,8.19)
  slab(55.84,56.33,-8.28,-5.99)
  // A thin finish above the surveyed tiles and below the 13.686 m soffit
  // keeps the covered passage lit even with the lower resolution shell.
  const {left,right,start,crest,end,level,skew}=pierEight
  const mid=(left+right)/2,width=right-left+.22
  slab(left-.11,right+.11,8.11,start+.04,bridgeLevel-.005)
  const finish=eightFinish(),centre=(crest+.04+end+.11)/2,depth=end+.11-crest-.04
  k.form(box,finish,point(mid,level-.083,centre),[width,.194,depth],[0,bridgeYaw,0])
  k.form(box,finish,point(mid,13.722,centre),[width,.154,depth],[0,bridgeYaw,0])
  for(const dz of [-6.45,-2.15,2.15,6.45]){
    const z=centre+dz
    for(const x of [left-.03,right+.03])block(0xd8d6c8,x,12.38,z,.122,2.56,.152)
    for(const x of [mid-4.15,mid,mid+4.15]){
      block(0x898f87,x,13.61,z,1.66,.093,.214)
      for(const t of [-.057,.057]){
        const p=bridgePoint(x,z+t)
        k.lit(0xfffbe6,p.x,13.549,p.z,1.5,.039,.045,[0,bridgeYaw,0])
      }
    }
  }
  const yaw=Math.atan(skew),scale=Math.cos(yaw),rise=level-bridgeLevel,run=(crest-start)*scale
  const angle=Math.atan2(rise,run),tilt=new Quaternion().setFromEuler(new Euler(-angle,bridgeYaw+yaw,0,'YXZ'))
  // Rotate the plate about its top face. The same skew in eightLevel
  // follows this plane all the way to the far side of the landing.
  const shift=.095*Math.sin(angle)
  k.form(box,0xaba99f,point(mid+shift*Math.sin(yaw),(level+bridgeLevel)/2-.021-.095*Math.cos(angle),
    (start+crest)/2+eightOffset(mid)+shift*scale),[width,.19,Math.hypot(run,rise)+.012],tilt)
  const strip=(color:number,y:number,z:number,w:number,h:number,d:number)=>
    k.form(box,color,point(mid,y,z+eightOffset(mid)),[w,h,d],[0,bridgeYaw+yaw,0])
  strip(0xb6b2a7,level-.119,crest+.14,width,.19,.3)
  for(const z of [start-.086,crest+.086]){
    const y=z<start?bridgeLevel:level
    strip(0x837965,y-.012,z,width-.22,.032,.153)
    strip(0xebc965,y+.008,z,width-.22,.012,.071)
  }
  for(const q of [-1,1]){
    // Inset the support inside each surveyed pier, including its plinth.
    for(const u of [-63.2,-56.14,-49.16,-42.04,-34.72,-28.06,-20.81]){
      if(q<0&&u===-49.16)continue
      for(const v of [-8.45,.12,8.94]){
        if(v===.12&&u> -42)continue
        const x=q*u,z=q*v,h=ground(x,z)
        const r=u===-56.14&&v===.12?.258:.32
        k.line(0xcbc3af,point(x,h-.12,z),point(x,14.46,z),r)
        k.line(0x8d877d,point(x,h-.12,z),point(x,h+.75,z),r+.1)
      }
    }
    block(0x476167,q*-57.65,9.57,q*2.85,2.71,9.97,3.18)
    block(0x415853,q*22.7,12.52,q*.13,37.47,3.39,6.48)
    block(0x42665f,1.61,11.855,8.15*q,88.8,.068,.07)
    block(0x8f998b,1.61,11.09,8.15*q,88.8,.53,.069)
    // Tie the continuous cap into the parapet, including the closed
    // spur at +23.2. Stay inside the original 70 mm rail footprint.
    for(let i=0;i<=60;i++){
      const x=1.61+(i-30)*1.478
      block(0x496b64,x,11.59,8.15*q,.052,.49,.052)
      block(0x6d8077,x,11.377,8.15*q,.097,.052,.068)
    }
  }
  const flight=(q:number,across:boolean,start:number,end:number,side:number,width:number,
                floor:(u:number)=>number,n:number,metal=false)=>{
    const step=(end-start)/n
    for(let i=0;i<n;i++){
      const a=start+i*step,b=a+step,y=Math.max(floor(a),floor(b))+.012
      const part=(u:number,h:number,w:number,d:number,thick:number,color:number)=>
        block(color,q*(across?side:u),y+h,q*(across?u:side),across?w:d,thick,across?d:w)
      part((a+b)/2,-.103,width,Math.abs(step)+.008,.206,metal?0x565f61:i%2?0xb7b2a7:0xb0aa9e)
      part(a+step*.105,.004,width-.034,.032,.011,metal?0xeeba49:0xd9ba73)
    }
  }
  // Short plates follow the grade up to each comb or first riser.
  const apron=(a:number,b:number,z:number,w:number,y:number,across=false)=>{
    const p=across?ground(z,a):ground(a,z)
    const len=Math.hypot(y-p,b-a)
    // The slope is shallow. Orient the long axis between both end points.
    const segments=20
    for(let i=0;i<segments;i++){
      const t=(i+.5)/segments,u=a+t*(b-a),h=p+(y-p)*t
      block(i%4===0?0x9b978a:0xa8a496,across?z:u,h-.067,across?u:z,
        across?w:len/segments+.01,.138,across?len/segments+.01:w)
    }
  }
  apron(-66.24,-63.84,-5.86,3.43,4.88)
  for(const z of bridgeLanes){
    slab(-63.88,-62.05,z-.459,z+.459,4.907)
    flight(1,false,-62.08,-51.63,z,.92,movingStair,43,true)
    slab(-51.65,-49.98,z-.46,z+.46,bridgeLevel+.028)
  }
  for(const z of escalatorRails)for(let i=1;i<escalatorEnds.length;i++){
    const x=escalatorEnds[i-1],a=escalatorEnds[i],h=movingStair(x),b=movingStair(a)
    k.line(0x1f2e30,point(x,h+.932,z),point(a,b+.932,z),.05)
    k.line(0x667271,point(x,h+.189,z),point(a,b+.189,z),.084)
    const tilt=new Quaternion().setFromEuler(new Euler(0,bridgeYaw,Math.atan2(b-h,a-x),'YXZ'))
    k.form(box,0x728888,point((x+a)/2,(h+b)/2+.416,z),[Math.hypot(a-x,b-h)+.008,.803,.09],tilt)
  }
  const handrail=(x:number,z:number,y:number,a:number,b:number,h:number)=>{
    for(const height of [.537,1.021]){
      k.line(height>1?0x3f5756:0x869590,point(x,y+height,z),point(a,h+height,b),height>1?.043:.024)
    }
    const posts=Math.ceil(Math.hypot(x-a,z-b)/1.44)
    for(let j=0;j<=posts;j++){
      const t=j/posts
      block(0x596963,x+(a-x)*t,y+(h-y)*t+.458,z+(b-z)*t,.069,1.122,.069)
    }
  }
  stairRails(handrail)
  pierEightRails((x,z,y,a,b,h)=>{
    handrail(x,z,y,a,b,h)
    k.line(0x627776,point(x,y+.193,z),point(a,h+.193,b),.037)
  })
  const deck=pierEight.level
  pierEightDividers((x,a,b)=>{
    const count=Math.ceil((b-a)/1.42),panel=(b-a)/count
    block(0xe4e1d3,x,deck+.064,(a+b)/2,.128,.109,b-a)
    for(const [h,r,colour] of [[.193,.027,0x26584d],[.955,.033,0x23534a],[1.046,.033,0xb7bcba]])
      k.line(colour,point(x,deck+h,a),point(x,deck+h,b),r)
    for(let i=0;i<=count;i++){
      block(0x215348,x,deck+.58,a+i*panel,.073,.938,.074)
      if(i<count)for(let j=1;j<10;j++)
        block(0x2a6355,x,deck+.574,a+(i+j*.1)*panel,.025,.757,.025)
    }
  },(x,z)=>{
    k.line(0xe8e8df,point(x,deck,z),point(x,13.66,z),.141)
    k.line(0xcecec5,point(x,deck,z),point(x,deck+.157,z),.155)
    k.line(0xe3e4df,point(x,13.538,z),point(x,13.66,z),.155)
  })
  apron(-53.8,-56.49,-1.51,2.36,5.15)
  apron(4.32,2.55,56.48,1.12,5.18,true)
  for(const q of [-1,1]){
    const turn=(x:number,u:number,z:number,v:number,y:number)=>
      block(0xa5a08f,q*(x+u)/2,y-.109,q*(z+v)/2,u-x,.212,v-z)
    turn(-62.74,-60.27,-2.68,.925,7.13)
    turn(-62.74,-60.31,4.73,6.12,9.04)
    turn(-62.74,-59.64,6.07,8.31,9.04)
    if(q<0)turn(-56.5,-55.94,-2.73,-.34,5.15)
    flight(q,false,-56.49,-60.31,-1.51,2.30,lowerStair,14)
    flight(q,true,.90,4.76,-61.53,2.29,middleStair,14)
    flight(q,false,-59.67,-56.26,7.2,2.14,upperStair,13)
  }
}
