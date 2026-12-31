import * as T from 'three'
import { random } from '../world'
import { gridCanvas } from './surface'

// Two independent layers per bay. The window shader intersects the nearer
// merchandise and the fitted back wall at different depths as you walk past.
export function displayCases(){
  const c=gridCanvas(2048,2048)
  const rng=random(414897)
  const ink=['#ad4133','#dfbb7e','#e5e3d5','#4b6662','#354052','#958c85','#ded0af','#594857','#c46030','#f7eee7']
  const pick=()=>ink[Math.floor(rng()*ink.length)]
  function box(x:number,y:number,w:number,h:number,color:string|CanvasGradient,r=0){
    c.fillStyle=color
    if(!r){c.fillRect(x,y,w,h);return}
    c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  function ellipse(x:number,y:number,w:number,h:number,color:string|CanvasGradient,angle=0){
    c.fillStyle=color
    c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill()
  }
  function wash(x:number,y:number,w:number,h:number,a:string,b:string){
    const g=c.createLinearGradient(x,y,x+w,y+h)
    g.addColorStop(0,a);g.addColorStop(1,b);return g
  }
  function glow(x:number,y:number,r:number,ink:string){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,ink);g.addColorStop(1,'rgba(255,202,143,0)')
    box(x-r,y-r,r*2,r*2,g)
  }
  function casework(y:number,h:number,warm:boolean){
    box(0,y,512,h,wash(0,y,0,h,warm?'#bc9370':'#817c74','#2c231e'))
    for(let i=0;i<10;i++)box(i*53,y,1,h,'#1a131655')
    box(0,y,512,6,'#463c37');box(0,y,512,2,'#d9c194')
    box(0,y+6,512,2,'#211f1a')
  }
  function jar(x:number,y:number,r:number){
    box(x-r,y-3.18*r,r*2,3.18*r,pick(),r*.3)
    box(x-r*.39,y-r*4,r*.78,r,'#9b8c72',1)
    box(x-r*.5,y-r*4.24,r,.51*r,'#31272a',1)
    box(x-r,y-r*2,r*2,r*.97,rng()>.2?'#e2cdab':'#ba4b4b')
    box(x-r*.76,y-r*3,.33*r,r*2.83,'#ffffff53')
    box(x+.45*r,y-r*3,.5*r,r*2.91,'#180c0c55')
  }
  function shirt(x:number,y:number,q:number,far:boolean){
    c.save();c.translate(x,y);c.scale(q,q)
    c.strokeStyle='#765842';c.lineWidth=1.7
    c.beginPath();c.moveTo(0,0);c.lineTo(0,17);c.lineTo(23,28);c.lineTo(-23,28);c.lineTo(0,17);c.stroke()
    c.beginPath()
    for(const [a,b] of [[-8,17],[-27,24],[-40,63],[-24,69],[-18,54],[-21,122],[22,122],[18,56],[26,69],[40,63],[26,24],[8,17],[1,24]])c.lineTo(a,b)
    c.closePath();c.fillStyle=wash(-30,0,45,121,pick(),far?'#3d332c':'#716253');c.fill()
    c.beginPath();c.moveTo(-9,17);c.lineTo(0,38);c.lineTo(9,17);c.closePath()
    c.fillStyle='#423936';c.fill()
    box(-2,38,1.9,84,'#ede2c866')
    for(let i=0;i<5;i++)ellipse(2,50+i*15,1.73,1.73,'#211d1c')
    box(-15,51,10,12,'#00000023',1)
    c.restore()
  }
  function plant(x:number,y:number,q:number){
    c.save();c.translate(x,y);c.scale(q,q)
    for(let i=0;i<15;i++){
      const a=rng()*2.4-1.2
      const length=24+40*rng()
      ellipse(Math.sin(a)*length*.49,-Math.cos(a)*length*.49-28,5+rng()*3,length*.5,
        ['#64744b','#505a2c','#7e844c','#3d5130','#344c35'][i%5],a)
    }
    box(-17,-35,34,35,wash(-17,0,35,0,'#e2c7a3','#654334'),3)
    c.restore()
  }
  for(let n=0;n<16;n++){
    const start=n%4*512,top=Math.floor(n/4)*256
    c.save();c.translate(start,top)
    c.beginPath();c.rect(0,0,512,256);c.clip()
    const cafe=n<4,shop=n<8,garment=n<12
    const gold=(n%2===0||n===9)
    const bg=gold?'#d3aa77':'#dbd7c6'
    box(0,0,512,256,wash(0,0,0,256,bg,gold?'#534433':'#555455'))
    for(let i=0;i<14;i++)box(i*39,0,2,256,'#30251626')
    if(cafe){
      for(let i=0;i<3;i++){
        box(23+i*162,37,143,66,'#40342a',3)
        box(26+i*162,40,137,60,'#2e3231',2)
        c.fillStyle='#e7d7bf';c.font='bold 9px serif';c.fillText(['咖 啡','特 選','小 食'][i],36+i*162,55)
        for(let j=0;j<4;j++){
          box(36+i*162,62+j*9,41+rng()*43,2,'#e4ddcb')
          box(136+i*162,61+j*9,14,3,'#cec4a7')
        }
      }
      for(let i=0;i<21;i++)jar(5+i*25,155,5+rng()*4)
      casework(155,101,true)
    }else if(shop){
      for(let j=0;j<5;j++){
        const y=39+j*38
        for(let i=0;i<36;i++)jar(8+i*14,y,4.1+rng()*2.3)
        box(0,y,512,6,'#473c2d');box(0,y,512,2,'#f9e7af')
      }
      casework(200,56,false)
    }else if(garment){
      box(10,52,492,4,'#352f28')
      for(let i=0;i<10;i++)shirt(28+i*49,54,.85+rng()*.29,true)
      box(13,191,486,5,'#80694f')
      casework(196,60,gold)
    }else{
      for(let i=0;i<8;i++){
        const x=i*63+12
        box(x-2,38,52,132,'#292727');box(x,40,48,127,wash(0,40,0,128,'#deb885','#625341'))
        for(let j=0;j<4;j++){
          const y=66+j*29
          for(let k=0;k<5;k++){
            const h=9+14*rng()
            box(x+3+k*9,y-h,6,h,pick(),1)
          }
          box(x,y,48,3,'#393233')
        }
      }
      casework(186,70,true)
    }
    for(let i=0;i<4;i++){
      const x=60+i*130
      glow(x,15,112,gold?'#ffe591ae':'#fffff6b0')
      box(x-18,6,36,4,'#fff9cf',2)
    }
    box(0,0,512,256,wash(0,0,0,256,'#22150e09','#1a10140e'))
    c.restore()
    c.save();c.translate(start,top+1024)
    c.beginPath();c.rect(0,0,512,256);c.clip()
    if(cafe){
      for(let i=0;i<3;i++){
        const x=74+116*i,h=44+rng()*36
        box(x,0,2,h,'#403329')
        ellipse(x,h,18,14,'#544136')
        ellipse(x,h+9,17,5,'#fff0a4')
        glow(x,h+19,62,'#ffc25abf')
      }
      for(let i=0;i<6;i++){
        const x=32+i*65
        box(x-18,166,36,39,'#78493d',7)
        box(x-14,170,28,18,'#bb8b6c',4)
        for(const s of [-1,1])box(x-2+s*15,190,4,53,'#5f3e2d')
      }
      box(0,187,390,7,'#cc9f78')
      box(0,194,390,7,'#322b29')
      for(let i=0;i<3;i++){
        box(62+i*117,199,8,42,'#443a32')
        box(60+i*117,175,15,12,'#f3edde',2)
        ellipse(67+i*117,175,7,2,'#4b3330')
      }
      plant(416,245,1.36)
    }else if(shop){
      casework(188,68,gold)
      for(let i=0;i<4;i++){
        const x=13+118*i
        box(x,148,99,39,'#4e4d48',3);box(x,152,99,5,'#f1ece2')
        for(let j=0;j<4;j++)jar(x+15+j*22,147,6.5+rng()*4)
      }
    }else if(garment){
      box(0,56,341,4,'#a38d76')
      for(let i=0;i<4;i++)shirt(39+i*86,58,.87+rng()*.39,false)
      casework(212,44,false);plant(326,208,1.04)
    }else{
      box(0,185,366,55,'#73695b')
      for(let i=0;i<6;i++){
        const x=12+i*61
        box(x,158,46,27,pick(),4)
        c.beginPath();c.arc(x+22,158,12,Math.PI,Math.PI*2);c.lineWidth=3;c.strokeStyle='#3b3127';c.stroke()
        box(x+20,166,6,6,'#ecceb2')
      }
      box(0,184,366,4,'#fff4bc');plant(402,245,1.5)
    }
    c.restore()
  }
  const texture=new T.CanvasTexture(c.canvas); texture.anisotropy=4
  return texture
}

