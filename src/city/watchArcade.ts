import * as T from 'three'
import {box,Kit,type V} from '../model.ts'
import {entranceMaterials} from './entranceKit.ts'
import type {Light} from './weather.ts'

// Royal Garden, 69 Mody Road. The two faces of B363421772601063A0
// meet at the rail on Mody Square. The adjacent hotel bays have their
// own finishes. Match the inventory endpoints, independent of row order.
const bays=[
  [-803.6,525.16,-808.4,519.78],[-808.4,519.78,-813.2,514.4],
  [-813.2,514.4,-818.05,518.92],[-818.05,518.92,-822.9,523.45]
]
export function watchFront(x:number,z:number,u:number,v:number){
  return x< -803&&x> -819&&z>514&&z<526&&bays.some(([a,b,c,d])=>
    Math.abs(x-a)<.002&&Math.abs(z-b)<.002&&Math.abs(u-c)<.002&&Math.abs(v-d)<.002)
}

function lettering(name:string){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=256
  const c=canvas.getContext('2d')!
  c.textAlign='center';c.textBaseline='middle'
  if(name==='ROLEX'){
    c.fillStyle='#43c791'
    c.font='bold 124px Georgia, serif';c.fillText(name,256,176,486)
    c.fillStyle='#f3cc63'
    for(let i=-2;i<=2;i++){
      const x=256+i*26,y=19+4*i*i
      c.beginPath();c.arc(x,y,7,0,2*Math.PI);c.fill()
      c.beginPath();c.moveTo(x,y);c.lineTo(247+i*13,87);c.lineTo(265+i*13,87);c.fill()
    }
    c.fillRect(222,91,68,6)
  }else{
    c.fillStyle='#f8f2db'
    c.font='84px "Songti TC",serif';c.fillText(name,256,53,455)
    c.font='87px Georgia,serif';c.fillText('EUROPE',256,147,480)
    c.font='29px Georgia,serif';c.fillText('W A T C H   C O M P A N Y',256,217,469)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshBasicMaterial({map,alphaTest:.28})
}

const plane=new T.PlaneGeometry()
const dial=new T.CylinderGeometry(1,1,1,32).rotateX(Math.PI/2)
const cream=0xf4ebd5,gunmetal=0x293739,green=0x104335,brass=0xd8b772,silver=0xd9dbda

export function watchArcade(light:Light,sign:(name:string)=>T.Material=lettering){
  const root=new T.Group(),store=new T.Group(),stock=new T.Group()
  const k=new Kit(store),watches=new Kit(stock)
  const {metal,glass}=entranceMaterials(light)
  const rolex=sign('ROLEX'),europe=sign('歐洲坊')
  root.position.set(-813.2,0,514.4)
  root.name='Mody Square · Royal Garden'
  for(const [i,[ax,az,bx,bz]] of bays.entries()){
    const width=Math.hypot(bx-ax,bz-az),u=(bx-ax)/width,v=(bz-az)/width,yaw=-Math.atan2(v,u)
    const at=(s:number,h:number,d:number):V=>[ax-root.position.x+u*s-v*d,4.5+h,az-root.position.z+v*s+u*d]
    function panel(c:number,x:number,y:number,z:number,a:number,h:number,d:number){
      k.form(box,metal,at(x,y,z),[a,h,d],[0,yaw,0],c)
    }
    function pane(x:number,y:number,z:number,a:number,h:number,m:T.Material=glass){
      k.form(plane,m,at(x,y,z),[a,h,1],[0,yaw,0],m===glass?0x7a9b99:0xffffff)
    }
    // Cream stone jambs and the return beneath the projecting hotel slab.
    panel(0x918d80,width/2,4.62,.007,width,9.35,.074)
    for(let j=0;j<7;j++)panel(cream,width/2,.61+j*1.33,.074,width-.012,1.317,.06)
    panel(gunmetal,width/2,.083,.126,width-.012,.19,.05)
    function opening(x:number,bottom:number,top:number,a:number){
      const h=top-bottom,y=bottom+h/2
      panel(gunmetal,x,y,.116,a,h,.034)
      for(const side of [-1,1]){
        panel(0x465457,x+side*(a/2-.044),y,.174,.088,h,.121)
        panel(gunmetal,x,y+side*(h/2-.044),.176,a-.175,.088,.122)
      }
      pane(x,y,.213,a-.16,h-.16)
    }
    function screen(x:number,bottom:number,top:number,a:number){
      const n=Math.round((top-bottom)/.333)
      for(let j=0;j<n;j++){
        const pitch=(top-bottom)/n,y=bottom+(j+.5)*pitch
        panel(j%3===0?0xb5a073:0xd4bd90,x,y,.143,a,pitch-.018,.018)
        panel(brass,x,y+pitch/2-.025,.163,a,.028,.058)
        k.lit(0xffebb3,...at(x,y+pitch/2-.048,.172),a-.025,.013,.032,[0,yaw,0])
      }
      for(const p of [-.46,.46])panel(gunmetal,x+p*a,(bottom+top)/2,.192,.042,top-bottom,.03)
    }
    // An exhibition dial above individual bracelet watches and cradles.
    // Everything, including the exterior trim, stays inside the old cases.
    function clock(x:number,y:number,r:number,c:number,face:number){
      const disc=(color:number,z:number,R:number,d:number)=>
        watches.form(dial,metal,at(x,y,z),[R,R,d],[0,yaw,0],color)
      disc(c,.165,r,.021)
      disc(face,.178,r*.873,.008)
      const mark=(color:number,angle:number,s:number,length:number,b:number,z:number)=>
        watches.form(box,metal,at(x-s*Math.sin(angle),y+s*Math.cos(angle),z),[b,length,.004],[0,yaw,angle],color)
      const ink=face===cream?gunmetal:cream
      if(r>.1)for(let j=0;j<60;j++)mark(j%5?ink:c,j*Math.PI/30,.73*r,j%5?.047*r:.17*r,j%5?.014*r:.045*r,.185)
      mark(ink,1.028,r*.231,r*.528,r*.065,.19)
      mark(ink,-1.038,r*.32,r*.73,r*.04,.195)
      disc(brass,.191,r*.063,.022)
    }
    function display(x:number,a:number,brand:boolean){
      panel(green,x,1.52,.14,a,2.79,.015)
      panel(0x1e3532,x,.394,.17,a,.548,.066)
      panel(brass,x,.697,.164,a,.043,.084)
      panel(cream,x,.795,.161,a*.84,.15,.07)
      panel(gunmetal,x,1.61,.149,a*.68,1.42,.012)
      k.lit(0xffedc9,...at(x,2.859,.176),a-.13,.035,.061,[0,yaw,0])
      if(brand)pane(x,2.022,.16,1.12,.56,rolex)
      clock(x,brand?1.426:1.57,brand?.261:.403,brass,green)
      for(const p of [-2,-1,1,2]){
        const t=x+p*a*.142,h=Math.abs(p)===1?.292:.147
        panel(cream,t,.87+h/2,.165,.222,h,.075)
        panel(brass,t,.87+h,.164,.244,.013,.085)
        panel(gunmetal,t,.941+h,.155,.072,.123,.017)
        const c=p>0?brass:silver
        for(let j=-3;j<=3;j++)watches.form(box,metal,at(t,.941+h+j*.014,.167),[.032,.012,.007],[0,yaw,0],c)
        clock(t,.941+h,.029,c,p===-1?cream:p===1?green:gunmetal)
      }
      for(const side of [-1,1])panel(brass,x+side*(a/2-.035),1.52,.183,.024,2.793,.044)
    }
    if(i===0){
      panel(gunmetal,3.88,5.86,.135,5.76,3.81,.061)
      pane(3.88,6.02,.169,3.46,1.96,europe)
      opening(1.955,.09,3.035,2.87)
      display(1.955,2.68,false)
      for(const x of [4.48,6.095]){
        opening(x,.09,2.52,1.317)
        panel(0x43504d,x,1.28,.148,1.104,2.221,.02)
        panel(brass,x,1.16,.221,.028,.83,.034)
      }
    }else{
      const front=i===1,mirror=i===2?-1:1
      const x=front?3.5:i===2?3.617:3.532
      const a=front?5.82:5.485,b=a*.5-.092
      const lattice=x-mirror*b/2,caseX=x+mirror*b/2
      opening(x,.035,3.035,a)
      screen(lattice,.129,2.94,b-.036)
      display(caseX,b-.037,true)
      panel(gunmetal,x,1.533,.19,.057,2.992,.114)
      const bottom=front?4.01:3.036,top=front?7.752:7.366
      opening(x,bottom,top,a)
      screen(lattice,bottom+.926,top-.318,b-.036)
      for(const s of [-1,0,1])panel(0x545f5a,x+s*b*.67,(top+bottom)/2,.183,.052,top-bottom-.186,.053)
      const y=front?4.89:3.475,mid=front?caseX:x
      panel(gunmetal,mid,y,.223,front?b:a,.829,.03)
      pane(mid,y,.244,1.736,.823,rolex)
    }
  }
  // Stream the small watch faces separately. The shop and its glazing
  // disappear at the same distance as the surrounding retail frontage.
  for(const [group,kit,range] of [[store,k,136],[stock,watches,39]] as const){
    kit.end()
    const lod=new T.LOD()
    for(const m of [lod,...group.children]){m.layers.enable(1);m.layers.enable(3)}
    lod.addLevel(group,0);lod.addLevel(new T.Group(),range,.1)
    root.add(lod)
  }
  return root
}
