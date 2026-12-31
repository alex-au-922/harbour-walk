import { artwork } from './kiosksKit'

type Brush = CanvasRenderingContext2D

function paper(c:Brush,w:number,h:number,top:string,bottom:string){
  const gradient=c.createLinearGradient(0,0,0,h)
  gradient.addColorStop(0,top)
  gradient.addColorStop(1,bottom)
  c.fillStyle=gradient
  c.fillRect(0,0,w,h)
}
function text(c:Brush,s:string,x:number,y:number,px:number,ink:string,width:number,weight=650,face='"PingFang HK","PingFang TC","Heiti TC","Noto Sans TC",sans-serif'){
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle=ink
  c.font=Math.round(weight/100)*100+' '+Math.round(px)+'px '+face
  c.fillText(s,x,y,width)
}
export function sign(zh:string,en:string,bg:string,ink:string,width=640,height=120){
  return artwork(width,height,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    text(c,zh,w*.5,h*(en?.342:.54),h*(en?.535:.698),ink,w*.94)
    if(en)text(c,en,w*.5,h*.79,h*.228,ink,w*.93,550)
  })
}

function emblem(c:Brush,x:number,y:number,r:number){
  c.save();c.translate(x,y);c.scale(r,r)
  c.strokeStyle='#fff9e8';c.lineWidth=.075;c.lineJoin='round';c.lineCap='round'
  c.beginPath();c.arc(0,0,.94,0,Math.PI*2);c.stroke()
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    c.beginPath()
    c.moveTo(.01,-.88);c.quadraticCurveTo(.19,-.36,.74,.07)
    c.lineTo(.55,.47);c.quadraticCurveTo(.4,.1,.02,.06)
    c.moveTo(0,.06);c.quadraticCurveTo(.09,.48,.49,.63)
    c.moveTo(0,-.5);c.quadraticCurveTo(.12,-.14,.44,.04)
    c.stroke()
    c.restore()
  }
  c.restore()
}
export const musubi=artwork(1792,128,(c,w,h)=>{
  paper(c,w,h,'#ef4c9d','#d00a72')
  for(let i=0;i<w;i+=54){
    const g=c.createLinearGradient(i,0,i+54,0)
    g.addColorStop(0,'#ffecf414');g.addColorStop(.7,'#ffeff902');g.addColorStop(1,'#7e014115')
    c.fillStyle=g;c.fillRect(i,0,54,h)
  }
  c.shadowColor='#ffafd1';c.shadowBlur=9
  emblem(c,w*.427,h*.49,58)
  text(c,'華御結',w*.535,48,74,'#fffbeb',244,700)
  text(c,'hana-musubi',w*.535,102,32,'#fff4d3',240,650,'Georgia,serif')
})
export const poster=artwork(272,392,(c,w,h)=>{
  paper(c,w,h,'#f8e8cf','#b5784f')
  text(c,'暖 心 御 結',w*.5,35,34,'#6f2926',w-27)
  text(c,'新鮮製作   ·   供應熱湯',w*.5,74,16,'#6b4a35',w-28)
  c.fillStyle='#743321';c.beginPath();c.ellipse(167,155,77,64,0,0,Math.PI*2);c.fill()
  c.fillStyle='#ecb969';c.beginPath();c.ellipse(167,133,72,38,0,0,Math.PI*2);c.fill()
  for(let i=0;i<18;i++){
    c.fillStyle=i%2?'#477441':'#fff0c5'
    c.fillRect(163+Math.cos(i*6.01)*57,129+Math.sin(i*2.52)*24,13,7)
  }
  c.fillStyle='#fff5db';c.beginPath();c.ellipse(124,265,123,55,0,0,Math.PI*2);c.fill()
  for(const [x,y,ink] of [[78,235,'#df6131'],[154,250,'#bc8322']] as const){
    c.save();c.translate(x,y);c.rotate(-.15)
    c.fillStyle='#a87747';c.beginPath();c.moveTo(-44,31);c.lineTo(7,-48);c.lineTo(56,30);c.fill()
    c.fillStyle='#fbf5eb';c.beginPath();c.moveTo(-51,29);c.lineTo(0,-54);c.lineTo(48,29);c.fill()
    c.fillStyle=ink;c.beginPath();c.ellipse(-4,-9,13,10,0,0,Math.PI*2);c.fill()
    c.fillStyle='#25372d';c.fillRect(-24,0,44,36);c.restore()
  }
  c.fillStyle='#572323';c.fillRect(0,h-58,w,58)
  text(c,'三文魚   ·   明太子',w*.5,h-28,22,'#f7dec3',w-18)
})

export function pierBoard(zh:string,en:string,arrow:string,w=1120,h=144){
  return artwork(w,h,(c,w,h)=>{
    paper(c,w,h,'#308abd','#126090')
    c.strokeStyle='#9bdbed';c.lineWidth=3;c.strokeRect(3,3,w-6,h-6)
    c.save();c.translate(h*.60,h*.5)
    const r=h*.377
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle='#15305b';c.fill()
    c.beginPath();c.arc(0,0,r,Math.PI,Math.PI*2);c.fillStyle='#c22e42';c.fill()
    c.beginPath()
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5-Math.PI*.5,b=i%2===0?r*.86:r*.38
      c.lineTo(Math.cos(a)*b,Math.sin(a)*b)
    }
    c.closePath();c.fillStyle='#fffbe2';c.fill();c.restore()
    text(c,zh,w*.5,h*.334,h*.49,'#fffdea',w-2.4*h)
    text(c,en,w*.5,h*.785,h*.299,'#fffdea',w-2.3*h,570)
    text(c,arrow,w-h*.56,h*.5,h*.76,'#fffdea',h*.86,800)
  })
}
export const info=artwork(176,320,(c,w,h)=>{
  paper(c,w,h,'#fffcf3','#d5cbbc')
  text(c,'i',w*.5,h*.53,h*.96,'#be1329',w*.88,700,'Georgia,serif')
})
export const pierPoster=artwork(512,278,(c,w,h)=>{
  paper(c,w,h,'#192f59','#6296ac')
  c.fillStyle='#e7bf6a'
  c.beginPath();c.arc(390,121,58,0,Math.PI*2);c.fill()
  for(let i=0;i<45;i++){
    const y=162-63*(.5+.5*Math.sin(i*17.31))*Math.sin(i*.5)
    c.fillStyle=i%2?'#19344e':'#285570'
    c.fillRect(i*12,y,12,224-y)
    c.fillStyle='#fddd98'
    for(let j=0;j<3;j++)c.fillRect(i*12+2+j*3,y+8,2,31)
  }
  c.fillStyle='#23607c';c.fillRect(0,222,w,56)
  for(let i=0;i<90;i++){
    c.fillStyle=i%3?'#81b2be':'#f2c881'
    c.fillRect((i*129)%w,224+(i*117)%55,11,2)
  }
  c.fillStyle='#174f40';c.fillRect(164,225,157,17)
  c.fillStyle='#fff5de';c.fillRect(169,202,147,24)
  c.fillStyle='#1c3a41'
  for(let i=0;i<14;i++)c.fillRect(173+i*10,207,6,12)
  text(c,'維 港 兩 岸',w*.5,36,39,'#fff1d1',410)
  text(c,'VICTORIA  HARBOUR',w*.5,75,21,'#f4d88e',460,600)
})
export const convenience=artwork(1088,109,(c,w,h)=>{
  c.fillStyle='#fffaea';c.fillRect(0,0,w,h)
  for(const [y,ink] of [[5,'#f68938'],[39,'#368358'],[73,'#d5342c']] as const){
    c.fillStyle=ink;c.fillRect(0,y,w,29)
  }
  c.fillStyle='#fffdf1';c.fillRect(w*.357,0,w*.286,h)
  text(c,'7',w*.41,61,103,'#dd392c',103,900)
  text(c,'ELEVEN',w*.536,60,41,'#087353',197,850)
})
