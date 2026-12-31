import { winterIllumination } from './winterProjection.ts'

// Paint in metres, with the origin at the foot of the west end wall.
export function winterArtwork(){
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=576
  const c=canvas.getContext('2d')!
  c.save()
  c.beginPath();c.rect(0,0,1296,384);c.clip()
  c.setTransform(8,0,0,-8,0,384)
  c.lineJoin=c.lineCap='round'
  const tau=2*Math.PI
  const gold='#ffad37',cream='#fff6b9',ice='#bcf9ff',crimson='#a00e28'
  type Fill=string|CanvasGradient
  let seed=495
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function wash(x:number,y:number,u:number,v:number,...colours:string[]){
    const g=c.createLinearGradient(x,y,u,v)
    colours.forEach((col,i)=>g.addColorStop(i/(colours.length-1),col))
    return g
  }
  function rect(x:number,y:number,w:number,h:number,fill:Fill){
    c.fillStyle=fill;c.fillRect(x,y,w,h)
  }
  function dot(x:number,y:number,r:number,fill:Fill){
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  function line(col:Fill,width:number,...p:number[]){
    c.strokeStyle=col;c.lineWidth=width;c.beginPath()
    for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.stroke()
  }
  function star(x:number,y:number,r:number,col:Fill,n=5,inner=.43){
    c.fillStyle=col;c.beginPath()
    for(let i=0;i<n*2;i++){
      const a=i*Math.PI/n,d=i%2?r*inner:r
      c.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d)
    }
    c.closePath();c.fill()
  }
  function flare(x:number,y:number,r:number,col:string){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col+'00')
    dot(x,y,r,g)
  }
  function snowflake(x:number,y:number,r:number){
    c.save();c.translate(x,y);c.scale(r,r)
    for(let i=0;i<6;i++){
      c.rotate(tau/6)
      line(ice,.066,0,0,0,1)
      for(const d of [-1,1])line('#efffff',.062,d*.21,.83,0,.62,d*.18,.47)
      dot(0,1,.063,cream)
    }
    star(0,0,.37,cream,6,.7);c.restore()
  }
  function ornament(x:number,y:number,r:number,top:number,col:string){
    line(gold,.07,x,y,x,top)
    dot(x,y,r+.07,cream)
    const g=c.createRadialGradient(x-.39*r,y+.45*r,0,x,y,r)
    g.addColorStop(0,'#ffffdc');g.addColorStop(.28,col);g.addColorStop(1,'#490f37')
    dot(x,y,r,g)
    rect(x-.24*r,y+.96*r,.48*r,.24*r,gold)
    star(x+.12*r,y-.23*r,.57*r,cream,6,.32)
  }
  function tree(x:number,y:number,h:number){
    c.save();c.translate(x,y);c.scale(h,h)
    rect(-.035,0,.07,.15,gold)
    for(let j=0;j<6;j++){
      const v=.074+j*.117,r=.35-j*.046
      const pine=wash(0,v,0,v+.26,'#024758','#09bba5','#073052')
      c.beginPath()
      c.moveTo(0,v+.25);c.quadraticCurveTo(r*.68,v+.064,r,v)
      for(let k=18;k>=-18;k--){
        const t=k/18
        c.lineTo(t*r,v-.038*(1-t*t)+.014*(k%2))
      }
      c.quadraticCurveTo(-r*.68,v+.064,0,v+.25)
      c.fillStyle=pine;c.fill()
      const points:number[]=[]
      for(let k=-8;k<=8;k++){
        const t=k/8
        points.push(t*r*.83,v+.01+.05*t*t)
      }
      line(gold,.009,...points)
      for(let k=0;k<points.length;k+=2){
        const u=points[k],z=points[k+1]
        dot(u,z,.008,cream)
        if((k/2+j)%4===1){
          dot(u,z-.014,.018,k%8===0?'#ff476b':'#ffac27')
          dot(u-.005,z-.006,.005,'#fffad2')
        }
      }
    }
    flare(0,.91,.157,'#ff9000');star(0,.91,.106,gold);star(0,.91,.08,cream)
    for(let j=0;j<5;j++){
      const u=(j-2)*.101,v=.049+rand()*.036
      rect(u-.048,0,.096,v,j%2?'#ed2959':'#eb703d')
      rect(u-.01,0,.02,v,cream);rect(u-.052,v-.009,.104,.014,gold)
      star(u,v,.021,cream,4,.5)
    }
    c.restore()
  }
  function junk(x:number,y:number,size:number){
    // Red sails, brass battens and pin lights over a dark Victoria Harbour.
    c.save();c.translate(x,y);c.scale(size,size)
    flare(-.176,.401,.246,'#fba441')
    dot(-.176,.401,.14,'#ffe9a3')
    for(let i=0;i<18;i++){
      const u=i*.052-.48,v=.08+rand()*.17
      rect(u,0,.046,v,'#073465')
      for(let j=.025;j<v-.01;j+=.023)if(rand()>.37)rect(u+.009,j,.022,.007,ice)
    }
    for(let i=0;i<42;i++){
      const u=rand()*.92-.46,v=-rand()*.067
      line(i%3?ice:gold,.005,u,v,u+.028+rand()*.065,v)
    }
    for(const [u,h,w] of [[-.234,.35,.178],[.067,.59,.28],[.308,.413,.19]]){
      line(gold,.009,u,.035,u,h+.03)
      line('#ffc977',.004,u+.068,.069,u,h,u-w,.074)
      const left=(t:number)=>u-w*(.485+.44*Math.sin(t*2.83)+.129*t)
      for(let i=0;i<7;i++){
        const t=i/7,v=h-(h-.145)*t,b=v-(h-.145)/7
        const a=left(t),z=left(t+1/7)
        const lift=.013+.049*(1-t)
        c.fillStyle=wash(a,v,u,v,'#990f3a','#ff3b26','#f52748','#a00a34')
        c.beginPath();c.moveTo(u+.017,v);c.lineTo(a,v-lift)
        c.quadraticCurveTo(Math.min(a,z)-.018,(v+b)*.5-lift,z,b-lift+.005)
        c.lineTo(u+.017,b);c.closePath();c.fill()
        line('#ffb65b',.005,a-.006,v-lift,u+.021,v)
      }
      star(u,h+.04,.03,cream,4,.22)
    }
    rect(-.216,.067,.484,.062,'#660e37')
    for(let j=-4;j<6;j++)rect(j*.047,.078,.031,.035,cream)
    line(gold,.01,-.264,.137,-.192,.145,.237,.145,.306,.137)
    c.beginPath();c.moveTo(-.451,.118);c.quadraticCurveTo(0,.026,.419,.13)
    c.lineTo(.31,0);c.lineTo(-.32,0);c.closePath()
    c.fillStyle='#610c37';c.fill();c.strokeStyle=gold;c.lineWidth=.008;c.stroke()
    for(let i=-9;i<=9;i++)dot(i*.036,.039+i*i*.00029,.009,cream)
    c.restore()
  }
  function arcade(a:number,b:number,top:number,kind:number){
    const w=b-a,x=(a+b)/2,r=Math.min(w*.426,top*.425),v=top-r-1.34
    c.beginPath();c.moveTo(x-r,1.4);c.lineTo(x-r,v);c.arc(x,v,r,Math.PI,0,true)
    c.lineTo(x+r,1.4);c.closePath()
    for(const [width,col] of [[1.95,'#690d24'],[1.54,gold],[1.18,'#bc361a'],[.56,cream],[.36,'#f79427']] as const){
      c.lineWidth=width;c.strokeStyle=col;c.stroke()
    }
    c.save();c.clip()
    rect(a,0,w,top,wash(a,0,a,top,'#179fc1','#063c84','#151750','#2a145e'))
    for(let i=0;i<96;i++){
      const u=a+rand()*w,y=rand()*top
      if(i%12===0)star(u,y,.25+rand()*.38,cream,4,.22)
      else dot(u,y,.043+rand()*.076,ice)
    }
    ornament(x-r*.67,v+r*.105,r*.137,top,'#ff3344')
    ornament(x+r*.69,v+r*.34,r*.117,top,'#ffbe34')
    if(kind===0)tree(x,1.37,Math.min(r*2.81,top-3.4))
    if(kind===1){
      snowflake(x,1.3+(top-2.5)*.5,Math.min(r*.75,(top-3)*.4))
      for(const d of [-1,1])tree(x+d*r*.71,1.35,r*.74)
    }
    if(kind===2)junk(x,2.91,Math.min(r*1.99,(top-5)*1.49))
    c.restore()
    for(let j=0;j<=32;j++){
      const t=Math.PI*j/32
      dot(x+Math.cos(t)*(r+.442),v+Math.sin(t)*(r+.442),.125,cream)
    }
    for(const d of [-1,1]){
      const u=x+d*(r+.445)
      for(let y=1.64;y<v;y+=.74)dot(u,y,.127,cream)
    }
  }
  rect(0,0,162,52,wash(0,0,0,48,'#e42728','#881022','#d62638','#63103c','#ed302c'))
  for(let j=0;j<162;j+=1.08)rect(j,0,.24,52,crimson)
  for(const [a,b,top,k] of [[0,42,44,0],[42,68,28,2],[68,85,18.4,0],[85,98,13.9,1],
    [98,112,13.3,0],[112,126,14.1,1],[126,140,16.9,0],[140,158.4,20.3,1]])arcade(a,b,top,k)
  // A continuous festoon follows the saddle roof down to the middle bay.
  const roof=[0,46,42,46,54,38,68,28.8,79,22,86,17.8,94,14.93,102,13.84,
    111,13.95,125,16.39,138,20.38,149,24.75,158.6,29.97]
  line('#501634',1.52,...roof);line(gold,.99,...roof);line(cream,.333,...roof)
  for(let j=2;j<roof.length;j+=2){
    const a=roof[j-2],b=roof[j],h=roof[j-1],d=roof[j+1]-h
    for(let i=0;i<b-a;i++){
      const x=a+i,y=h+d*i/(b-a)
      dot(x,y-.73,.141,cream)
      if(i%5===2&&a>41&&(x<88||x>130))star(x,y-1.71,.73,cream,6,.31)
    }
  }
  // Stagger the hanging stars to fill the space above the shorter arches.
  for(const [x,y,drop,r] of [[44,44,6,2.4],[47,42,11,2],[51,39.5,5.5,1.6],
    [55,36.5,5.8,1.2],[60,33.6,3.6,.83],[67.5,28.6,6,1.6],[73.2,24.8,3.5,.95],
    [140.2,21,3,1],[151.4,25.4,3.2,.86],[156.3,28.3,7.2,1.83]]){
    line(gold,.085,x,y,x,y-drop)
    for(let j=1;j<drop-r;j++)dot(x,y-j,.118,cream)
    flare(x,y-drop,r*1.55,'#ffa028')
    star(x,y-drop,r,cream,8,.36)
    star(x,y-drop,r*.71,'#f58619',8,.35)
    star(x,y-drop,r*.49,cream,8,.3)
  }
  rect(0,0,160,1.34,wash(0,0,0,1.34,gold,crimson,cream))
  for(let i=0;i<160;i+=.64)dot(i,.57,.138,cream)
  c.restore()
  winterIllumination(c)
  return canvas
}
