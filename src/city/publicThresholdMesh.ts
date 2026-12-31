import type * as T from 'three'
import type { Kit,V } from '../model'

type Plate=(material:T.Material,x:number,y:number,z:number,w:number,h:number,yaw:number)=>void
type Board=(zh:string,en:string,bg:string,ink:string)=>T.Material

// Local x points right as seen from the pavement. Positive d projects
// towards the pedestrian. Keep hardware aligned to the detailed shell.
function frame(k:Kit,x:number,y:number,z:number,c:number,s:number){
  const yaw=Math.atan2(-s,c)
  const point=(u:number,h:number,d:number):V=>[x+u*c-d*s,y+h,z+u*s+d*c]
  const block=(colour:number,u:number,h:number,d:number,w:number,b:number,t:number)=>
    k.block(colour,...point(u,h,d),w,b,t,[0,yaw,0])
  const rod=(colour:number,a:V,b:V,r:number)=>k.line(colour,point(...a),point(...b),r)
  return {point,block,rod,yaw}
}

const steel=0xa1adb1,bronze=0x987954,dark=0x293639
export function entranceDoors(k:Kit,plate:Plate,board:Board,pier=false){
  const {point,block,rod,yaw}=pier?frame(k,1066.603,4.135,-686.57,-.955793,-.29404):
    frame(k,46.756,4.068,108.556,-.97566,.21927)
  const trim=pier?steel:bronze
  if(!pier){
    // The Star House mesh is opaque. Suggest a closed, paired glazed
    // entrance with shallow metal returns rather than a false passage.
    block(0x1e3037,0,1.317,.018,2.91,2.72,.055)
    for(const u of [-1.413,-1.054,0,1.054,1.413]){
      block(dark,u,1.32,.051,.081,2.66,.084)
      block(trim,u,1.32,.098,.033,2.66,.015)
    }
    for(const h of [.071,2.423,2.632])block(trim,0,h,.066,2.914,.088,.081)
    for(const sign of [-1,1]){
      for(let i=0;i<27;i++)block(i%3?0x566165:0x606d71,sign*1.234,.184+.082*i,.06,.297,.03,.044)
      block(0x30424a,sign*.53,1.239,.049,.964,2.257,.022)
      block(0x616562,sign*.53,.204,.074,.967,.179,.025)
      for(const h of [1.088,1.132,1.156,1.779])
        block(h>1.1?0xb2b6aa:trim,sign*.53,h,.075,.963,h===1.088?.047:.009,.016)
    }
    k.lit(0xffecbb,...point(0,2.544,.079),2.077,.028,.027,[0,yaw,0])
  }else{
    // The glass, transom and pier number already belong to pierFinish.
    for(const h of [.122,1.07,1.11])block(h>.5?0xb3e0e0:steel,0,h,.027,4.67,h>.5?.022:.174,.031)
    for(let i=-7;i<=7;i++)block(0xaddade,i*.294,1.16,.027,.084,.018,.031)
  }
  for(const side of [-1,1]){
    const x=side*.313
    rod(steel,[x,.778,.139],[x,1.277,.139],.018)
    for(const h of [.825,1.236]){
      rod(dark,[x,h,.015],[x,h,.138],.02)
      rod(trim,[x,h,.051],[x,h,.077],.041)
    }
  }
  const colour=pier?'#07556a':'#403a34'
  plate(board('此門不開放','NO ENTRY',colour,'#fff6de'),...point(0,1.494,.135),.50,.122,yaw)
}

export function oceanApron(k:Kit,plate:Plate,board:Board){
  // The surveyed escalator ends on a plate more than 60 cm above the
  // pavement. Fit the missing return steps behind the closed handrail.
  const a=frame(k,114.077,4.762,148.232,-.97849,.20626)
  for(let i=0;i<4;i++){
    const d=.17+i*.335,h=-.127*(i+1)
    a.block(i%2?0x948f86:0xa5a099,0,h-.345,d,2.375,.69,.344)
    a.block(0xe7bd69,0,h+.003,d+.12,2.331,.009,.034)
    for(const offset of [.007,.052])a.block(0x565a57,0,h+.003,d+offset,2.331,.009,.012)
  }
  for(const side of [-1,1]){
    const x=side*1.131
    a.rod(steel,[x,-.084,.015],[x,.954,.015],.036)
    a.rod(steel,[x,-.64,1.345],[x,.491,1.345],.036)
    for(const h of [.5,.954])a.rod(steel,[x,h,.015],[x,h-.463,1.345],.035)
  }
  for(const h of [-.313,.423])a.rod(steel,[-1.137,h,1.345],[1.137,h,1.345],.036)
  for(let i=-7;i<=7;i++)a.block(dark,i*.146,.052,1.345,.022,.74,.022)
  plate(board('扶手電梯暫停使用','ESCALATOR CLOSED','#253d45','#ffe3a1'),...a.point(0,.265,1.416),1.052,.255,a.yaw)
  // Carry the adjacent sloping toe into the ground along the actual
  // VHM edge between (115.013,146.102) and (124.102,144.203).
  const b=frame(k,119.558,4.562,145.153,-.97887,.20453)
  b.block(0x7f817e,0,-.488,-.104,9.29,.967,.229)
  // Carry both cheek walls back against the raised corner posts.
  for(const side of [-1,1])b.block(0x787b76,side*4.544,-.495,-1.034,.183,.976,1.81)
  for(let i=-4;i<=4;i++){
    b.block(i%2?0xa09d94:0x99968d,i*1.03,-.48,.013,1.023,.951,.04)
    b.block(0x484d4b,i*1.03,-.067,.036,1.02,.024,.009)
  }
  for(const s of [-1,1]){
    b.block(dark,s*4.16,.437,-.136,.212,.99,.231)
    for(const h of [.242,.43,.618])b.block(0xe7bb55,s*4.16,h,-.135,.219,.09,.24)
  }
}
