import * as T from 'three'
import { Kit, box as roof, joint, make, tau, type Surface, type V } from '../model.ts'
import { booster, circusBoxes, counter, gate, platform, stalls, swing, tent, tower } from './carnivalSite.ts'
import { circusCloth } from './circusCloth.ts'
import { lampGlows } from './lamps.ts'
import type { Atlas } from './atlas.ts'
import type { Light } from './weather.ts'

const ruby=0xc52044,rose=0xf63b66,blue=0x163465,teal=0x007585,ice=0x68e6ec
const gold=0xf6a42f,ivory=0xffebc5,cream=0xffdf90,ink=0x25253c,steel=0xa2b6be
const cylinder=new T.CylinderGeometry(1,1,1,48)
const rim=new T.TorusGeometry(1,.023,5,48).rotateX(Math.PI/2)
// A string of 8 cm lamps or a short cable needs fewer faces than the
// full-size character and vehicle parts used elsewhere in the city.
const cord=new T.CylinderGeometry(1,1,1,7,1,true)
const bulb=new T.IcosahedronGeometry(1,0)
const rounded=new T.SphereGeometry(1,7,4)
const gameRing=new T.TorusGeometry(1,.074,4,16).rotateX(Math.PI/2)
class Trim extends Kit {
  override line(m:Surface,a:V,b:V,r:number){
    super.line(m,a,b,r,cord)
  }
  override orb(m:Surface,x:number,y:number,z:number,w:number,h=w,d=w){
    this.form(rounded,m,[x,y,z],[w,h,d])
  }
  override bulb(x:number,y:number,z:number,r=.08,colour=cream,size=1,intensity=.76){
    this.form(bulb,colour,[x,y,z],[r,r,r],undefined,0xffffff,true)
    this.glow(x,y,z,colour,size,intensity)
  }
}
const star=new T.ShapeGeometry(new T.Shape(Array.from({length:10},(_,i)=>{
  const a=i*tau/10,r=i%2?.432:1
  return new T.Vector2(r*Math.sin(a),r*Math.cos(a))
})))
// Separate vertices on the reverse keep the cloth normals from cancelling.
const flag=new T.BufferGeometry()
flag.setAttribute('position',new T.Float32BufferAttribute([
  0,0,0,1,-.27,.1,0,-.71,0, 0,-.71,0,1,-.27,.1,0,0,0,
],3))
flag.computeVertexNormals()
const radial=(x:number,y:number,z:number,a:number,r:number):V=>[x+Math.sin(a)*r,y,z+Math.cos(a)*r]
const key=(parent:T.Object3D,name:string,x=0,y=0,z=0)=>{
  const root=joint(parent,x,y,z)
  root.name=name
  return root
}

// One bilingual sign atlas, shared by all the double-sided marquees.
// Keep the Chinese characters upright and the lettering readable from
// the back of the arch by turning the whole panel through half a turn.
function signs(parent:T.Group){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const ctx=canvas.getContext('2d')!
  const vertices:number[]=[],uv:number[]=[],index:number[]=[]
  ctx.textAlign='center';ctx.textBaseline='middle'
  function row(x:number,y:number,w:number,h:number,text:string,sub:string,bg:string){
    ctx.fillStyle=bg;ctx.fillRect(x,y,w,h)
    ctx.strokeStyle='#ffce68';ctx.lineWidth=h*.026;ctx.strokeRect(x+9,y+8,w-18,h-16)
    const cx=x+w/2,cy=y+h*(sub?.389:.526)
    ctx.font='900 '+Math.round(h*(sub?.54:.72))+'px "PingFang HK","Microsoft JhengHei",sans-serif'
    ctx.fillStyle='#611938';ctx.fillText(text,cx,cy+h*.026,w*.82)
    ctx.fillStyle='#fff2cf';ctx.fillText(text,cx,cy,w*.82)
    if(sub){
      ctx.font='800 '+Math.round(h*.2)+'px sans-serif'
      ctx.fillStyle='#ffdf91';ctx.fillText(sub,cx,y+h*.777,w*.91)
    }
    return (point:V,yaw:number,width:number,height:number)=>{
      const a=vertices.length/3,c=Math.cos(yaw),s=Math.sin(yaw)
      for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        vertices.push(point[0]+c*i*width/2,point[1]+j*height/2,point[2]-s*i*width/2)
        uv.push((x+w/2+i*(w/2-2))/2048,1-(y+h/2-j*(h/2-2))/2048)
      }
      index.push(a,a+1,a+2,a,a+2,a+3)
    }
  }
  const main=row(0,0,2048,512,'嘉年華','C A R N I V A L','#ac1039')
  const crown=row(0,512,1024,232,'中環海濱','','#005866')
  const circus=row(1024,512,1024,232,'海濱大馬戲','HARBOUR CIRCUS','#142858')
  const boards=stalls.map(({name,sub},i)=>row(1024*(i%2),744+Math.floor(i/2)*300,
    1024,300,name,sub,['#9d1842','#0c6277','#23326a','#ac3039'][i%4]))
  const badges=[
    ...circusBoxes,{name:'飛天鞦韆',sub:'SKY SWING'},{name:'極速跳樓機',sub:'FREE FALL'},{name:'旋風飛輪',sub:'BOOSTER'},
  ].map(({name,sub},i)=>row(i*409,1944,409,104,name,sub,['#981c3b','#159','#005469','#85274a','#b42e3d'][i]))
  function end(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const face=make(parent,g,new T.MeshBasicMaterial({map}))
    face.name='Carnival lettering'
  }
  return {main,crown,circus,boards,badges,end}
}
type Signs=ReturnType<typeof signs>

// Sections of tensioned canvas. Each fabric strip narrows at the crown,
// bows between the sewn ribs and ends in a rounded scallop at the hem.
function canvasPanel(n:number){
  const pieces=new T.LatheGeometry([
    new T.Vector2(1,-.095),new T.Vector2(1,0),new T.Vector2(.96,.085),
    new T.Vector2(.71,.176),new T.Vector2(.46,.328),new T.Vector2(.25,.548),
    new T.Vector2(.098,.827),new T.Vector2(.034,1),new T.Vector2(0,1),
  ],4,0,tau/n)
  const points=pieces.attributes.position
  for(let i=0;i<points.count;i++){
    const wave=Math.sin(Math.floor(i/9)*Math.PI/4)
    points.setY(i,points.getY(i)-(i%9===0?.076:.022)*wave)
  }
  pieces.computeVertexNormals()
  return pieces
}
const smallPanel=canvasPanel(12),largePanel=canvasPanel(24)
function canopy(k:Kit,x:number,y:number,z:number,r:number,h:number,n:12|24,palette:number[]){
  const pieces=n===12?smallPanel:largePanel
  for(let i=0;i<n;i++){
    const a=tau*i/n
    k.form(pieces,palette[i%palette.length],[x,y,z],[r,h,r],[0,a,0])
    k.line(gold,radial(x,y,z,a,r),radial(x,y,z,a+tau/n,r),.052)
    k.bulb(...radial(x,y-.08,z,a,r+.048),.092,cream,1.42,.66)
  }
}

function entrance(k:Kit,detail:Kit,board:Signs,atlas:Atlas){
  const {x,z,post}=gate,y=platform(atlas,gate,post,.8)
  k.block(ruby,x,y+6.4,z,16.6,3.96,1.19)
  k.block(blue,x,y+4.35,z,16.8,.36,1.4)
  k.block(gold,x,y+8.42,z,16.8,.24,1.4)
  k.block(teal,x,y+9.13,z,7.9,1.82,1.42)
  for(const side of [-1,1]){
    const u=x+side*post
    k.block(blue,u,y+.16,z,1.44,1.58,1.62)
    k.block(ruby,u,y+4.84,z,1.15,8.25,1.37)
    for(const h of [.93,3.72,4.34,8.55,8.84])k.block(gold,u,y+h,z,1.45,.15,1.63)
    canopy(k,u,y+9.25,z,1.21,2.46,12,[teal,ivory])
    k.line(gold,[u,y+11.5,z],[u,y+13.13,z],.041)
    k.form(flag,ruby,[u,y+13.1,z],[1.67,1.21,1])
    k.bulb(u,y+11.72,z,.19,cream,2)
    for(const sign of [-1,1]){
      k.lit(cream,u+sign*.469,y+4.73,z,.079,7.61,1.39)
      k.line(ivory,[u,y+3.38,z+.4*sign],[u-side*1.56,y+4.42,z+.4*sign],.113)
      for(let i=0;i<5;i++)detail.form(star,cream,[u,y+1.53+i*1.47,z+.71*sign],[.38,.38,1],[0,sign<0?Math.PI:0,0],0xffffff,true)
    }
    const a=side>0?0:Math.PI
    board.main([x,y+6.4,z+.606*side],a,14.95,3.48)
    board.crown([x,y+9.13,z+.724*side],a,7.84,1.79)
    for(let i=-18;i<=18;i++){
      const u=x+i*.416
      for(const h of [4.52,8.28])detail.bulb(u,y+h,z+side*.711,.084,ivory,.95)
    }
    for(let i=-10;i<=10;i++)detail.bulb(x+i*.38,y+10.108,z+side*.72,.089,cream,1.17)
    for(const d of [-1,1]){
      k.line(gold,[x+d*3.9,y+9.95,z+side*.4],[x+d*7.68,y+8.44,z+side*.4],.098)
      k.form(star,cream,[x+d*5.09,y+8.98,z+side*.71],[.57,.57,1],[0,a,0],0xffffff,true)
    }
  }
}

function concessions(k:Kit,detail:Kit,board:Signs,atlas:Atlas){
  const {w,d}=counter
  const tops:V[]=[]
  for(const [i,p] of stalls.entries()){
    const {x,z,yaw}=p,c=Math.cos(yaw),s=Math.sin(yaw)
    const y=platform(atlas,p,(yaw?d:w)/2,(yaw?w:d)/2)
    const at=(u:number,h:number,v:number):V=>[x+c*u+s*v,y+h,z-s*u+c*v]
    const rot:V=[0,yaw,0]
    const body=[ruby,teal,blue,0xbb3b29][i%4],trim=[rose,ice,cream,0xff8c54][i%4]
    k.block(body,...at(0,.11,0),w,1.52,d,rot)
    k.block(blue,...at(0,1.86,-1.67),w,2.67,.16,rot)
    k.block(gold,...at(0,.86,d/2+counter.lip-.385),w+.12,.14,.77,rot)
    k.lit(cream,...at(0,.754,1.765),w,.068,.035,rot)
    k.lit(trim,...at(0,2.74,1.57),w-.22,.075,.078,rot)
    for(const sign of [-1,1]){
      for(const v of [-1.61,1.62])k.block(gold,...at(sign*3.56,1.88,v),.14,2.78,.14,rot)
      k.block(blue,...at(sign*3.57,1.49,0),.19,1.2,d,rot)
      k.block(ivory,...at(sign*3.54,2.52,0),.085,.084,d,rot)
    }
    for(let j=-6;j<=6;j++){
      const u=j*.606,strip=j%2?ivory:body
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(.246,yaw,0,'YXZ'))
      k.form(roof,strip,at(u,3.46,0),[.609,.13,4.6],rotation)
      detail.orb(strip,...at(u,2.882,2.21),.316,.25,.306)
      if(j%2===0)detail.block(gold,...at(u,.413,1.758),.061,.64,.027,rot)
      detail.bulb(...at(u,2.704,2.35),.064,ivory,.91,.73)
    }
    const game=i>=2&&i%2===0
    // Mount the header at the lip, not halfway back into the pitched
    // roof. Both text lines stay visible at normal counter distance.
    k.block(body,...at(0,3.82,2.134),5.73,1.45,.21,rot)
    board.boards[i](at(0,3.82,2.265),yaw,5.61,1.39)
    for(const u of [-2.55,2.55]){
      k.block(gold,...at(u,3.49,2.012),.12,1.23,.12,rot)
      k.line(steel,at(u,3.29,.97),at(u,4.18,2.035),.036)
    }
    for(let j=-2;j<=2;j++){
      const u=j*1.26
      if(i<2){
        detail.block(ink,...at(u,1.86,.88),1.19,1.74,.08,rot)
        detail.lit(j%2?0xce8e67:0xffca81,...at(u,1.86,.94),1.11,1.64,.06,rot)
        detail.block(body,...at(u,1.03,1.41),.44,.18,.29,rot)
        detail.lit(ice,...at(u,1.1,1.56),.331,.09,.02,rot)
      }else if(game){
        // Stuffed bears hang over the game shelf. The ears, snout, glass
        // eyes, paws and a ribbon are individual parts in the shared batch.
        const fur=[0xf8c08d,0xff8aa4,0x9ecde0,ivory,0xeeb590][j+2]
        detail.line(gold,at(u,2.69,-.38),at(u,3.34,-.38),.019)
        detail.orb(fur,...at(u,2.12,-.38),.319,.34,.31)
        detail.orb(fur,...at(u,2.54,-.38),.35,.32,.314)
        detail.orb(ivory,...at(u,2.463,-.102),.171,.117,.088)
        detail.orb(ink,...at(u,2.514,-.014),.049,.037,.04)
        detail.block(ruby,...at(u,2.265,-.11),.386,.095,.082,rot)
        for(const sign of [-1,1]){
          detail.orb(fur,...at(u+.263*sign,2.758,-.4),.13)
          detail.orb(ink,...at(u+.134*sign,2.578,-.091),.041)
          detail.orb(fur,...at(u+.313*sign,2.113,-.362),.14,.176,.151)
          detail.orb(ivory,...at(u+.148*sign,1.868,-.261),.141)
        }
        for(let q=-1;q<=1;q++){
          const t=u+.382*q
          if(i===2){
            detail.line(j%2?ice:rose,at(t,.884,.91),at(t,1.324,.91),.071)
            detail.form(gameRing,q?cream:ice,at(t,.966,.91),[.158,.158,.158],undefined,0xffffff,true)
          }else if(i===4){
            detail.orb(gold,...at(t,1.04,1.43),.148,.114,.152)
            detail.orb(cream,...at(t,1.164,1.5),.105)
            detail.orb(ruby,...at(t,1.155,1.604),.071,.032,.046)
          }else detail.orb([rose,cream,ice][q+1],...at(t,1.08,1.44),.135)
        }
      }else{
        for(let q=-1;q<=1;q++){
          const t=u+q*.375
          if(i===5){
            detail.line(ivory,at(t,.92,1.33),at(t,1.3,1.33),.018)
            detail.orb(q?0xffa8ba:0x94daea,...at(t,1.455,1.33),.183,.245,.187)
          }else{
            detail.block(q?ruby:ivory,...at(t,1.057,1.39),.26,.26,.26,rot)
            detail.orb(i===3?cream:0x562f28,...at(t,1.21,1.39),.149,.089,.149)
            detail.block(gold,...at(t,1.095,1.522),.24,.054,.021,rot)
          }
        }
        detail.lit(ivory,...at(u,2.33,-1.58),1.175,.058,.048,rot)
        detail.block(teal,...at(u,2.11,-1.5),1.136,.335,.066,rot)
      }
    }
    if(i>1){
      const top=at(0,6.47,.09)
      tops.push(top)
      k.line(gold,at(0,3.47,.09),top,.069)
      k.bulb(...top,.168,cream,1.88)
    }
  }
  // Tie the garlands to existing roof masts. Continue down the sides
  // of the circus approach, leaving its marquee clear in the middle.
  function garland([x,y,z]:V,[u,v,w]:V,n:number){
    const angle=-Math.atan2(w-z,u-x)
    const sample=(t:number):V=>[x+t*(u-x),y+t*(v-y)-n*.218*t*(1-t),z+t*(w-z)]
    for(let j=1;j<=n;j++){
      const a=sample((j-1)/n),b=sample(j/n)
      detail.line(ink,a,b,.021)
      if(j===n)continue
      detail.bulb(b[0],b[1]-.07,b[2],.079,[cream,ice,ivory,0xff9d8a][j%4],1.18,.86)
      if(j%2)detail.form(flag,[ruby,gold,teal][j%3],a,[.745,.786,.7],[0,angle,0])
    }
  }
  for(let i=0;i<tops.length;i+=2)for(const next of [i+1,i+3])
    if(tops[next])garland(tops[i],tops[next],24)
  for(const [i,p] of circusBoxes.entries()){
    const y=platform(atlas,p,p.w/2,p.d/2)
    garland(tops[tops.length-2+i],[p.x,y+6.32,p.z],34)
  }
}

function landing(k:Kit,detail:Kit,atlas:Atlas,p:typeof swing,colour:number){
  const {x,z,r}=p,y=platform(atlas,p,r)
  k.form(cylinder,colour,[x,y-1,z],[r,2.38,r])
  k.form(cylinder,steel,[x,y+.205,z],[r,.063,r])
  k.form(rim,cream,[x,y+.035,z],[.977*r,.57*r,.977*r],undefined,0xffffff,true)
  for(let i=0;i<32;i++){
    const a=i*tau/32,b=(i+1)*tau/32
    const at=(t:number,h:number)=>radial(x,y+h,z,t,r-.15)
    detail.line(gold,at(a,.22),at(a,1.49),.059)
    for(const h of [.54,.91,1.41])detail.line(h===1.41?gold:colour,at(a,h),at(b,h),.047)
    if(i%2===0)detail.bulb(...at(a,1.51),.094,cream,.86)
  }
  return y
}

function flyingChairs(root:T.Group,k:Kit,detail:Kit,atlas:Atlas){
  const {x,z}=swing,y=landing(k,detail,atlas,swing,teal)
  k.form(cylinder,teal,[x,y+5.56,z],[1.35,11.12,1.35])
  for(const h of [1.14,2.09,8.44,9.39])k.form(cylinder,gold,[x,y+h,z],[1.67,.31,1.67])
  for(let i=0;i<12;i++){
    const a=i*tau/12
    k.lit(i%2?ice:cream,...radial(x,y+5.24,z,a,1.35),.14,5.87,.08,[0,a,0])
    k.line(ivory,radial(x,y+7.08,z,a,1.33),radial(x,y+9.87,z,a,5.03),.116)
  }
  const rotor=key(root,'Flying chairs',x,y,z)
  const c=new Trim(rotor)
  canopy(c,0,11.41,0,7.34,5.96,24,[teal,ivory,ruby,ivory])
  c.form(cylinder,blue,[0,10.58,0],[7.26,1.31,7.26])
  c.form(rim,cream,[0,9.97,0],[7.31,4.57,7.31],undefined,0xffffff,true)
  c.form(cylinder,gold,[0,17.62,0],[.12,2.06,.12])
  c.form(flag,ruby,[0,18.64,0],[2.33,1.75,1])
  c.bulb(0,17.5,0,.372,cream,3.35)
  for(let i=0;i<18;i++){
    const a=i*tau/18,colour=[ruby,teal,gold][i%3]
    const seat=(u:number,h:number,r:number):V=>[r*Math.sin(a)+u*Math.cos(a),h,r*Math.cos(a)-u*Math.sin(a)]
    c.form(star,cream,seat(0,10.45,7.38),[.33,.33,1],[0,a,0],0xffffff,true)
    c.bulb(...seat(0,9.92,7.33),.131,i%2?ice:cream,1.92)
    // Two chains are splayed under centripetal load. At one orbit
    // per 9 s, the horizontal offset is 0.47 times the vertical drop.
    for(const side of [-1,1]){
      c.line(steel,seat(side*.44,9.93,6.56),seat(side*.37,4.04,9.32),.034)
      c.line(steel,seat(side*.37,4.04,9.32),seat(side*.37,4.48,9.32),.038)
    }
    c.block(colour,...seat(0,4.05,9.32),.91,.19,.84,[0,a,0])
    c.block(colour,...seat(-.414,4.43,9.32),.115,.836,.84,[0,a,0])
    c.block(ink,...seat(0,4.155,9.32),.753,.075,.708,[0,a,0])
    c.line(gold,seat(.369,4.47,8.94),seat(.369,4.47,9.7),.054)
    c.lit(cream,...seat(0,4.02,9.752),.76,.064,.054,[0,a,0])
  }
  c.end()
  return rotor
}

function freefall(root:T.Group,k:Kit,detail:Kit,atlas:Atlas){
  const {x,z}=tower,y=landing(k,detail,atlas,tower,blue)
  for(let j=0;j<4;j++){
    const a=j*tau/4
    const edge=(h:number)=>(radial(x,y+h,z,a,1.26))
    k.line(blue,edge(.15),edge(39),.174)
    k.lit(j%2?ice:cream,...radial(x,y+19.34,z,a,1.421),.144,37.95,.061,[0,a,0])
    const side=(h:number)=>radial(x,y+h,z,a+tau/4,1.26)
    for(let i=0;i<16;i++){
      const h=.43+i*2.38
      k.line(i%2?teal:ivory,i%2?side(h):edge(h),i%2?edge(h+2.38):side(h+2.38),.071)
      k.line(blue,edge(h),side(h),.082)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8
    k.line(gold,radial(x,y+39,z,a,2.79),[x,y+43.15,z],.108)
    k.bulb(...radial(x,y+39.13,z,a,2.85),.204,ice,3.64)
    k.form(star,cream,radial(x,y+38.23,z,a,2.83),[.594,.594,1],[0,a,0],0xffffff,true)
  }
  k.form(cylinder,ruby,[x,y+38.22,z],[2.77,1.72,2.77])
  k.form(rim,ice,[x,y+37.44,z],[2.79,4.44,2.79],undefined,0xffffff,true)
  k.bulb(x,y+43.24,z,.48,cream,5.72)
  const car=key(root,'Drop tower',x,y,z),q=new Trim(car)
  q.form(cylinder,teal,[0,.43,0],[2.32,2.16,2.32])
  for(let i=0;i<16;i++){
    const a=i*tau/16
    const at=(h:number,r:number)=>radial(0,h,0,a,r)
    q.block(i%2?ruby:gold,...at(.78,2.34),.841,1.67,.31,[0,a,0])
    q.block(ink,...at(.1,2.72),.853,.221,.83,[0,a,0])
    q.block(ruby,...at(-.7,3.17),.833,.13,.451,[0,a,0])
    q.block(steel,...at(-.36,3.01),.089,.74,.091,[0,a,0])
    q.lit(ice,...at(1.87,2.66),1.071,.166,.633,[0,a,0])
    q.lit(cream,...at(-.69,3.413),.77,.067,.047,[0,a,0])
    for(const s of [-1,1]){
      const u=.276*Math.cos(a)*s,v=-.276*Math.sin(a)*s
      q.line(gold,[u+2.45*Math.sin(a),1.21,v+2.45*Math.cos(a)],
        [u+2.97*Math.sin(a),.47,v+2.97*Math.cos(a)],.074)
    }
  }
  q.end()
  return (seconds:number)=>{
    // 10 s lift, dwell, 2.1 s acceleration followed by a shorter
    // magnetic brake. Both ends have zero speed, including at the wrap.
    const t=seconds%22,f=t-12,brake=.96,fall=2.1
    const u=t<10?.5-.5*Math.cos(Math.PI*t/10):f<0?1:
      f<fall?1-f*f/(fall*(fall+brake)):f<fall+brake?
        (fall+brake-f)**2/(brake*(fall+brake)):0
    car.position.y=y+2.62+31.43*u
    return car.position.y
  }
}

function propeller(root:T.Group,k:Kit,detail:Kit,atlas:Atlas){
  const {x,z,w,d}=booster,y=platform(atlas,booster,w/2,d/2)
  k.block(ruby,x,y-.728,z,w,2.08,d)
  k.block(steel,x,y+.333,z,w,.104,d)
  for(const s of [-1,1]){
    k.lit(cream,x,y+.172,z+s*d/2,w,.096,.094)
    for(let i=-9;i<=9;i++)detail.line(blue,[x+i,y+.36,z+s*4.57],[x+i,y+1.532,z+s*4.57],.058)
    for(const h of [.83,1.45]){
      detail.block(gold,x,y+h,z+s*4.57,18.14,.077,.082)
      detail.block(gold,x+s*9,y+h,z,.077,.082,9.14)
    }
    for(let i=-3;i<=3;i++)detail.line(blue,[x+s*9,y+.36,z+i],[x+s*9,y+1.532,z+i],.046)
    for(const dir of [-1,1]){
      const at=(t:number):V=>[x+dir*8*(1-t),y+.4+19.6*t,z+s*(3.61-.94*t)]
      k.line(ivory,at(0),at(1),.374)
      for(let i=0;i<11;i++){
        const a=at(i/11),b=at((i+1)/11)
        a[2]+=.34*s;b[2]+=.34*s
        k.line(ruby,a,b,.126)
        k.bulb(...a,.174,i%2?cream:ice,1.69)
      }
    }
    k.block(ruby,x,y+4.1,z+s*3.45,13.1,.547,.652)
    k.form(cylinder,blue,[x,y+20,z+s*2.71],[2.21,.661,2.21],[Math.PI/2,0,0])
    k.form(star,cream,[x,y+20,z+s*3.06],[1.82,1.82,1],[0,s<0?Math.PI:0,0],0xffffff,true)
  }
  k.line(steel,[x,y+20,z-3.05],[x,y+20,z+3.05],.58)
  const arm=key(root,'Booster',x,y+20,z),b=new Trim(arm)
  const cages:T.Group[]=[]
  for(const end of [-1,1]){
    const colour=end<0?rose:ice
    for(const s of [-1,1]){
      const at=(t:number):V=>[s*(1.09-.752*t),15*end*t,0]
      b.line(end<0?ruby:teal,at(0),at(1),.281)
      for(let i=0;i<12;i++){
        const a=at(i/12),v=at((i+1)/12)
        v[0]*=-1
        b.line(gold,a,v,.058)
        for(const h of [-.29,.29])b.bulb(a[0],a[1],h,.141,colour,1.83)
      }
    }
    b.line(steel,[0,15*end,-1.04],[0,15*end,1.04],.258)
    const pod=key(arm,'Booster gondola',0,15*end,0)
    cages.push(pod)
    const q=new Kit(pod)
    q.form(cylinder,blue,[0,0,0],[1.641,1.163,1.641],[Math.PI/2,0,0])
    for(let i=0;i<8;i++){
      const a=i*tau/8,u=Math.sin(a),v=Math.cos(a)
      for(const face of [-1,1]){
        q.block(i%2?gold:ruby,1.42*u,1.42*v,face*.68,.974,1.232,.327,[0,0,-a])
        q.block(ink,1.22*u,1.22*v,face*.984,.851,.218,.644,[0,0,-a])
        q.block(steel,1.589*u,1.589*v,face*1.31,.72,.136,.119,[0,0,-a])
        q.lit(colour,2.04*u,2.04*v,face*.77,.976,.158,.491,[0,0,-a])
      }
    }
    q.end()
  }
  b.end()
  return (seconds:number)=>{
    const a=tau*(seconds%15)/15+.472
    arm.rotation.z=a
    for(let i=0;i<cages.length;i++)cages[i].rotation.z=(i?1:-1)*tau*(seconds%7.2)/7.2-a
    return a
  }
}

function kiosk(k:Kit,detail:Kit,board:Signs,atlas:Atlas,p:typeof circusBoxes[number],i:number){
  const {x,z,w,d}=p,y=platform(atlas,p,w/2,d/2),front=z+d/2
  const colour=i?teal:ruby
  k.block(colour,x,y+.04,z,w,1.77,d)
  k.block(blue,x,y+1.96,z-d/2+.075,w,2.42,.15)
  k.block(gold,x,y+.95,z,w,.115,d)
  k.block(blue,x,y+3.31,z,w,1.36,d)
  k.lit(cream,x,y+2.642,z+.53,2.53,.057,.23)
  for(const side of [-1,1]){
    const u=x+side*(w/2-.098)
    k.block(colour,u,y+1.85,z-.35,.157,1.72,d-.72)
    k.block(gold,u,y+1.86,front-.091,.145,1.78,.153)
    k.lit(cream,u,y+1.89,front-.009,.058,1.59,.025)
    k.form(star,cream,[u+.095*side,y+1.843,z-.32],[.598,.598,1],[0,side*Math.PI/2,0],0xffffff,true)
  }
  for(const h of [.14,.805])k.block(gold,x,y+h,front,.032+w,.058,.06)
  k.block(colour,x,y+3.084,front-.081,w,.886,.202)
  board.badges[i]([x,y+3.084,front+.036],0,w-.094,.798)
  for(let j=-3;j<=3;j++){
    detail.bulb(x+j*.4,y+2.596,front-.064,.061,cream,.75)
    detail.form(star,ivory,[x+j*.385,y+.461,front+.028],[.14,.14,1],[0,0,0],0xffffff,true)
  }
  canopy(k,x,y+3.94,z,2.05,1.89,12,[colour,ivory])
  k.line(gold,[x,y+5.34,z],[x,y+6.51,z],.036)
  k.form(flag,ruby,[x,y+6.48,z],[1.31,.93,.66])
  k.bulb(x,y+5.84,z,.182,cream,1.41)
  // Two glazed windows: a punch and brass grille at the entrance,
  // upright souvenir programmes in the adjoining booth.
  if(i===0){
    for(let j=-5;j<=5;j++)if(j)
      detail.line(gold,[x+j*.218,y+1.013,front-.39],[x+j*.218,y+2.624,front-.39],.017)
    detail.block(gold,x,y+1.55,front-.39,w-.17,.052,.05)
    detail.block(ink,x,y+1.108,front-.252,.38,.211,.316)
    detail.lit(ice,x,y+1.129,front-.09,.288,.086,.016)
  }
  for(let j=-2;j<=2;j++){
    const u=x+j*.458
    if(i){
      detail.block(ivory,u,y+1.067,front-.266,.313,.124,.414)
      detail.block(j%2?ruby:blue,u,y+1.326,front-.395,.318,.413,.066)
      detail.form(star,cream,[u,y+1.358,front-.353],[.118,.118,1],undefined,0xffffff,true)
    }
    detail.lit(i?0xebae78:0xffc790,u,y+1.84,z-d/2+.163,.411,1.34,.023)
    detail.block(j%2?colour:blue,u,y+2.26,z-d/2+.19,.392,.294,.028)
  }
}

function bigTop(k:Kit,detail:Kit,board:Signs,atlas:Atlas){
  const {x,z,r}=tent,y=platform(atlas,tent,r)
  const drum=new T.CylinderGeometry(r-.13,r,8.22,8,1,true,0,tau/24)
  for(let i=1;i<24;i++){
    const a=i*tau/24
    if(i<23)k.form(drum,i%2?ruby:ivory,[x,y+1.79,z],[1,1,1],[0,a,0])
    detail.line(gold,radial(x,y-2,z,a,r),radial(x,y+6.54,z,a,r-.046),.067)
    if(i<23){
      const q=a+tau/48
      for(const h of [1.11,3.42])detail.form(star,cream,radial(x,y+h,z,q,r+.015),[.41,.41,1],[0,q,0],0xffffff,true)
    }
  }
  canopy(k,x,y+6.44,z,r+.45,14.39,24,[ruby,ivory])
  k.form(cylinder,blue,[x,y+5.55,z],[r+.031,1.73,r+.031])
  k.form(rim,cream,[x,y+4.75,z],[r*.983,5.1,r*.983],undefined,0xffffff,true)
  k.form(cylinder,blue,[x,y+.05,z],[r,.544,r])
  k.line(gold,[x,y+20,z],[x,y+25.52,z],.129)
  k.form(flag,ruby,[x,y+25.53,z],[5.82,3.33,2.66])
  k.bulb(x,y+20.91,z,.376,cream,4.29)
  circusCloth(k.root,atlas)
  // The canopy reaches r+.45 at its centre. Stand the whole face and
  // the bulbs proud of it, with a lit soffit supported by both returns.
  const front=z+r+.86
  k.block(blue,x,y+5.43,front-.92,10.07,2.71,1.84)
  board.circus([x,y+5.43,front+.024],0,9.65,2.36)
  k.lit(cream,x,y+4.067,front-.69,9.39,.066,.18)
  for(const side of [-1,1]){
    const h=y+5.43+1.274*side
    k.block(gold,x,h,front+.024,10.032,.109,.117)
    k.block(gold,x+side*4.92,y+5.43,front+.024,.128,2.58,.117)
    const at=(h:number,d=0)=>radial(x,y+h,z,side*tau/24,r+d)
    k.line(gold,at(-1.5),at(4.13),.092)
    k.line(blue,at(3.59),[x+4.83*side,y+4.16,front-.12],.085)
    for(let j=0;j<11;j++)detail.bulb(...at(-.41+j*.384,.089),.082,cream,.84)
    const knot=(h:number,d:number)=>radial(x,y+h,z,side*.185,r+d)
    detail.line(gold,knot(1.16,.122),knot(.61,.122),.031)
    detail.orb(gold,...knot(.52,.12),.084,.17,.054)
    detail.orb(gold,...knot(1.16,.118),.099,.099,.051)
    for(let i=-11;i<=11;i++)detail.bulb(x+i*.429,h,front+.112,.082,ivory,.83)
    for(let i=-2;i<=2;i++)detail.bulb(x+side*4.92,y+5.43+i*.438,front+.117,.082,ivory,.88)
  }
  for(const [i,p] of circusBoxes.entries())kiosk(k,detail,board,atlas,p,i)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    const lamp=(t:number)=>radial(x,y+6.44+14.34*t,z,a,r*(1-t)+.42)
    for(let j=1;j<=10;j++){
      detail.line(ink,lamp((j-1)/10),lamp(j/10),.028)
      detail.bulb(...lamp(j/10),.104,j%2?cream:ivory,1.52,.76)
    }
  }
}

function ridePanels(k:Kit,detail:Kit,board:Signs,atlas:Atlas){
  const placements=[
    [swing.x,swing.z+swing.r-.53,platform(atlas,swing,swing.r),0],
    [tower.x+tower.r-.53,tower.z,platform(atlas,tower,tower.r),Math.PI/2],
    [booster.x,booster.z-booster.d/2+.19,platform(atlas,booster,booster.w/2,booster.d/2),Math.PI],
  ]
  for(const [i,[x,z,y,a]] of placements.entries()){
    const at=(u:number,h:number,d=0):V=>[x+u*Math.cos(a)+d*Math.sin(a),y+h,z-u*Math.sin(a)+d*Math.cos(a)]
    k.block(blue,...at(0,2.04),3.67,1.07,.149,[0,a,0])
    board.badges[2+i](at(0,2.04,.094),a,3.58,.976)
    for(const side of [-1,1]){
      k.line(gold,at(side*1.54,.21),at(side*1.54,2.57),.056)
      detail.bulb(...at(side*1.54,2.61),.104,cream,.83)
    }
  }
}

// Pool the coloured light at the stall fronts and on the carpet. Each
// moving ride throws a slow rotating wash past its rail. Everything
// follows the paving and shares one draw without adding scene lights.
function lightPools(root:T.Group,atlas:Atlas){
  const pos:number[]=[],col:number[]=[],wash:number[]=[],ix:number[]=[]
  function pool(x:number,z:number,r:number,colour:number,speed=0,rz=r){
    const c=new T.Color(colour).convertLinearToSRGB(),start=pos.length/3
    const count=speed?20:8
    for(let j=0;j<=count;j++)for(let i=0;i<=count;i++){
      const a=i*2/count-1,b=j*2/count-1,u=x+a*r,v=z+b*rz
      pos.push(u,atlas.ground(u,v)+.065,v)
      wash.push(a,b,speed)
      col.push(c.r,c.g,c.b)
      const n=start+j*(count+1)+i
      if(i&&j)ix.push(n-count-2,n-1,n-count-1,n-count-1,n-1,n)
    }
  }
  for(const [i,p] of stalls.entries())pool(p.x+3*Math.sin(p.yaw),p.z+3*Math.cos(p.yaw),7.4,i%2?cream:0xff9c69)
  for(const sign of [-1,1]){
    pool(gate.x+6.5*sign,gate.z,8.26,0xff8547)
    pool(tent.x+4.55*sign,tent.z+tent.r+.18,5.76,0xff8050)
  }
  for(const p of circusBoxes)pool(p.x,p.z+2.07,4.53,cream)
  pool(gate.x,gate.z+1,7.85,cream)
  pool(tent.x,tent.z+tent.r+1,7.64,0xff9866)
  pool(swing.x,swing.z,swing.r+5.4,ice,2)
  pool(tower.x,tower.z,tower.r+4.6,0x9abcff,-2)
  pool(booster.x,booster.z,booster.w*.84,0xff609e,3,booster.d*1.19)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('dye',new T.Float32BufferAttribute(col,3))
  g.setAttribute('pool',new T.Float32BufferAttribute(wash,3))
  g.setIndex(ix)
  const m=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{night:{value:1},phase:{value:0}},
    vertexShader:`attribute vec3 pool,dye;
      varying vec3 uvw,tint;
      void main(){
        uvw=pool;tint=dye;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 uvw,tint;
      uniform float night,phase;
      void main(){
        float d=dot(uvw.xy,uvw.xy);
        float a=max(0.,1.-d);
        float strength=.285*a*a;
        if(abs(uvw.z)>.5){
          float wave=.5+.5*cos(6.*atan(uvw.y,uvw.x)+phase*uvw.z);
          strength=a*a*(.235+.354*wave*wave);
        }
        gl_FragColor=vec4(tint,night*strength);
      }`,
  })
  const spill=make(root,g,m)
  spill.name='Fairground pools'
  return (sun:number,seconds:number)=>{
    m.uniforms.night.value=1-sun
    m.uniforms.phase.value=tau*(seconds%24)/24
    spill.visible=sun<1
  }
}

// At harbour distance the mechanical pieces are subpixel. Keep the tall
// silhouettes, the moving arm and the drop carriage even across the water.
function skyline(root:T.Group,atlas:Atlas){
  const k=new Kit(root)
  const cone=new T.ConeGeometry(1,1,12)
  for(const [p,h,l] of [[tent,6.4,14.4],[swing,11.4,6]] as const){
    const y=platform(atlas,p,p.r),r=p===tent?p.r:7.3
    k.form(cone,p===tent?ruby:teal,[p.x,y+h+l/2,p.z],[r,l,r])
    k.form(cylinder,p===tent?ivory:blue,[p.x,y+h/2,p.z],[r,h,r])
    k.form(cylinder,cream,[p.x,y+h,p.z],[r+.12,.41,r+.12],undefined,0xffffff,true)
    k.glow(p.x,y+h+l,p.z,cream,6,.66)
  }
  const y=platform(atlas,tower,tower.r)
  k.block(teal,tower.x,y+19,tower.z,2.52,38,2.52)
  k.lit(ice,tower.x,y+38,tower.z,5.53,1.72,5.53)
  k.glow(tower.x,y+39,tower.z,ice,11,.77)
  const {x,z,w,d}=booster,h=platform(atlas,booster,w/2,d/2)
  for(const s of [-1,1])k.line(ivory,[x+s*8,h,z],[x,h+20,z],.51)
  k.lit(ruby,gate.x,11.5,gate.z,17.64,4.16,1.64)
  k.end()
  const beam=make(root,new T.BoxGeometry(1.4,32,1.4),new T.MeshBasicMaterial({color:0xff7e56}),x,h+20,z)
  const car=make(root,cylinder,new T.MeshBasicMaterial({color:cream}),tower.x,0,tower.z)
  car.scale.set(3.21,1.9,3.21)
  return {beam,car}
}

export function carnival(scene:T.Scene,atlas:Atlas,light:Pick<Light,'sun'>){
  const root=key(scene,'Carnival')
  const venue=key(root,'Central Harbourfront Event Space')
  const close=key(venue,'Midway details')
  const distant=key(root,'Carnival skyline')
  const k=new Trim(venue),detail=new Trim(close),board=signs(venue)
  entrance(k,detail,board,atlas)
  concessions(k,detail,board,atlas)
  bigTop(k,detail,board,atlas)
  ridePanels(k,detail,board,atlas)
  const chairs=flyingChairs(venue,k,detail,atlas)
  const move=propeller(venue,k,detail,atlas)
  const drop=freefall(venue,k,detail,atlas)
  k.end();detail.end();board.end()
  const pools=lightPools(close,atlas)
  const {beam,car}=skyline(distant,atlas)
  const dots=lampGlows(light,root)
  root.traverse(o=>o.layers.enable(1))
  return (eye:T.Vector3,ms:number,reduced:boolean)=>{
    const distance=Math.hypot(eye.x-gate.x,eye.y,eye.z+1010)
    root.visible=distance<2700
    if(!root.visible)return
    venue.visible=distance<395;distant.visible=!venue.visible
    close.visible=distance<173
    const sun=light.sun.value
    for(const p of dots)p.visible=sun<1
    const seconds=reduced?4.32:ms*.001
    pools(sun,seconds)
    chairs.rotation.y=tau*(seconds%9)/9
    beam.rotation.z=move(seconds)
    car.position.y=drop(seconds)
  }
}
