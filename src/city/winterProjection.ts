import {clockRegister} from './clockSite.ts'

// The atlas is generated once at night. The tower runs sideways in the
// bottom-left 1296 × 192 strip, below the hall. Two 752 × 288 panels on
// the right hold successive cues for the planetarium. Coordinates below
// are in metres on the receiving walls, not in screen space.
export function winterIllumination(c:CanvasRenderingContext2D){
  const tau=2*Math.PI
  const ice='#bff4ff',gold='#ffbe50',ivory='#fff5c5'
  let seed=9321
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function line(col:string,w:number,...xy:number[]){
    c.lineWidth=w;c.strokeStyle=col
    c.beginPath()
    for(let j=0;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1])
    c.stroke()
  }
  function shape(col:string,...xy:number[]){
    c.fillStyle=col;c.beginPath()
    for(let j=0;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1])
    c.closePath();c.fill()
  }
  function dot(x:number,y:number,r:number,col:string){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  function glow(x:number,y:number,r:number,col:string){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  function star(x:number,y:number,r:number,col:string,n=4){
    const row:number[]=[]
    for(let j=0;j<n*2;j++){
      const a=j*Math.PI/n,w=j%2?r*.271:r
      row.push(x+Math.sin(a)*w,y+Math.cos(a)*w)
    }
    shape(col,...row)
  }

  // Fine copper fronds, warm glass ornaments, blue beads and little
  // eight-point suns follow the two stone pilasters beside the brickwork.
  c.save()
  c.beginPath();c.rect(0,384,1296,192);c.clip()
  c.setTransform(0,-22,32,0,-128,480)
  c.fillStyle='#100d33';c.fillRect(-4.4,4,8.8,40.5)
  for(let j=0;j<46;j++)glow(rand()*4-2,5+rand()*33,.3+rand()*2.3,j%2?'#3e32cc72':'#0e50e994')
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    c.fillStyle='#27154b';c.fillRect(1.65,5.5,1.89,24.87)
    for(let i=0;i<125;i++){
      const y=5.43+i*.199
      const x=2.51+.433*Math.sin(y*2.35)
      const side=i%2?1:-1
      const dx=side*(.305+rand()*.264),dy=.14+rand()*.479
      line('#ff813080',.06,x,y,x+dx,y+dy)
      for(let j=0;j<7;j++){
        const f=(j+.4)/8,u=x+dx*f,v=y+dy*f
        line(j%3?'#ff9826ce':'#f84c29b0',.031,u+side*.197,v+.06,u,v,u+.012,v+.195)
      }
    }
    for(let j=0;j<12;j++){
      const h=6.53+j*2.053,x=2.497+.178*Math.sin(j*1.27)
      for(let i=0;i<10;i++){
        const a=i*tau/10
        const u=x+.60*Math.sin(a),v=h+.774*Math.cos(a)
        const r=.078+rand()*.114,blue=(j+i)%4===0
        glow(u,v,r*2.12,blue?'#426fff':'#ff7a12')
        dot(u,v,r,blue?'#314bd9':'#e45515')
        dot(u-.021,v+.027,r*.79,blue?'#44afff':'#ff9d25')
        dot(u-r*.33,v+r*.48,r*.35,blue?ice:ivory)
      }
      glow(x,h,.78,'#ff8013')
      star(x,h,j%3===0?.607:.431,gold,8)
      star(x,h,j%3===0?.46:.318,ivory,8)
      dot(x,h,.099,ivory)
    }
    for(const [x,col] of [[1.68,'#ff9247'],[3.29,ice],[3.45,'#5499ff']] as const)
      line(col,.055,x,5.53,x,30.26)
    for(let j=0;j<28;j++)glow(1.50,5.83+rand()*23,.26+rand()*.42,'#5744ff52')
    c.restore()
  }
  for(let j=0;j<1130;j++){
    const x=6.82*rand()-3.41,y=4.75+rand()*31
    if(j%19===0)star(x,y,.055+.091*rand(),iTint(j))
    else dot(x,y,.014+.029*rand(),iTint(j))
  }
  for(const h of [5.47,30.13,30.63,33.34,34.43,38.22]){
    line('#872d18',.482,-4.1,h,4.1,h)
    line(gold,.236,-4.1,h,4.1,h)
    line(ivory,.064,-4.1,h+.092,4.1,h+.092)
    line(ice,.049,-4.1,h-.204,4.1,h-.204)
    for(let j=-8;j<=8;j++)dot(j*.478,h-.117,.065,ivory)
  }
  for(const s of [-1,1])for(const x of [1.17,2.43,3.13]){
    line('#456ada',.24,s*x,31,s*x,38.26)
    line(ice,.074,s*x,31,s*x,38.26)
  }
  c.restore()

  function iTint(j:number){return j%5?'#89bcffa1':ivory}
  // Faceted ice needles with alternating long and short secondary
  // branches. A fine white edge and a darker side stay distinct in motion.
  function crystal(x:number,y:number,r:number,rotation:number){
    c.save();c.translate(x,y);c.rotate(rotation);c.scale(r,r)
    glow(0,0,1.14,'#49acff39')
    function ray(h:number,w:number){
      shape('#3c92de',-w,0,-w*.67,h*.91,0,h,w*.75,h*.94,w,0)
      shape('#103883',0,0,0,h,w*.75,h*.94,w,0)
      line('#d9fcff',.009,-w*.89,0,-w*.67,h*.91,0,h)
      line('#79dcff',.006,0,0,0,h,w*.75,h*.94,w,0)
    }
    for(let j=0;j<6;j++){
      c.rotate(tau/6)
      for(let k=0;k<13;k++){
        const y=.166+k*.058
        const h=(k===4?.371:k===8?.284:k%2?.235:.175)*(1-.041*k)
        for(const s of [-1,1]){
          c.save();c.translate(0,y);c.rotate(s*(k===3?.99:.903))
          ray(h,.018);c.restore()
        }
      }
      ray(1,.032)
    }
    star(0,0,.185,ice,6);c.restore()
  }
  // A silver scallop and mirrored acanthus scrolls on the blue plinth.
  function border(){
    const satin=c.createLinearGradient(0,0,0,3.36)
    satin.addColorStop(0,'#0c112b');satin.addColorStop(.63,'#0d2774');satin.addColorStop(1,'#2147b0')
    c.fillStyle=satin;c.fillRect(-24,0,48,3.36)
    for(const h of [.15,.33,3.16,3.34])line(h>3?ivory:'#749bde',.079,-24,h,24,h)
    function leaf(x:number,y:number,a:number,w:number,h:number){
      c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)
      c.beginPath();c.moveTo(0,0)
      c.bezierCurveTo(.64,.04,.91,.39,1,1)
      c.bezierCurveTo(.71,.67,.38,1.1,0,0)
      c.fillStyle=ice;c.fill()
      line('#4264a0',.09,.06,.06,.67,.514,.93,.848)
      c.restore()
    }
    for(let x=-22;x<=22;x+=11){
      // Eleven raised flutes with an icy highlight on the left edge.
      for(let j=-5;j<=5;j++){
        const a=.205*j,u=x+.947*Math.sin(a),v=.947+1.71*Math.cos(a)
        line('#89b5ce',.244,x,.823,u,v)
        line('#d1f6ff',.094,x-.04,.878,u-.065,v)
        line('#325480',.065,x+.067,.824,u+.066,v)
        dot(u,v,.115,ice)
      }
      line(ice,.15,x-.26,.725,x+.26,.725)
      for(const s of [-1,1]){
        c.save();c.translate(x,0);c.scale(s,1)
        for(let j=0;j<6;j++){
          c.strokeStyle=j%2?'#7cafe9':'#d5f7ff';c.lineWidth=.106;c.beginPath()
          c.moveTo(.42,.796+j*.042)
          c.bezierCurveTo(1.91,.568+j*.097,2.14,3.39-j*.138,4.27,2.56-j*.12)
          c.bezierCurveTo(5.61,2.00-j*.094,5.14,.42+j*.167,4.39,1.29+j*.065)
          c.stroke()
        }
        dot(4.48,1.52,.201,'#769acf');dot(4.418,1.609,.091,ice)
        leaf(.61,.76,-.14,1.21,.77)
        leaf(1.34,1.31,.259,.91,1.38)
        leaf(1.76,1.77,.14,1.36,1.14)
        leaf(3.96,2.65,-.26,1.24,.57)
        leaf(5.04,1.77,.05,.4,1.13)
        for(let j=0;j<3;j++){
          c.strokeStyle=j%2?'#68b4d5':ice;c.lineWidth=.094;c.beginPath()
          c.moveTo(.68,.727+j*.071)
          c.bezierCurveTo(2.19,.273,3.42,1.41+j*.371,3.49,1.62+j*.057)
          c.bezierCurveTo(3.44,1.23,4.12,.51+j*.091,4.67,.698+j*.054)
          c.stroke()
        }
        leaf(2.22,.968,-.94,1.25,.99)
        leaf(3.12,1.43,-1.14,1.21,.78)
        c.restore()
      }
    }
  }

  function village(){
    for(let j=0;j<2;j++){
      const y=7.61-j*2.22
      for(let i=-4;i<5;i++){
        const x=i*6.21+j*2.27,h=4+rand()*5.44
        shape(j?'#275ca0':'#3979c6',x-7,y,x,y+h,x+8,y)
        shape('#b8deff',x-4,y+h*.44,x,y+h,x+3.5,y+h*.54,x+.38,y+h*.71,x-.94,y+h*.54,x-1.27,y+h*.677)
      }
    }
    c.fillStyle='#68a4ce';c.fillRect(-24,0,48,7.48)
    for(let j=0;j<3;j++){
      const u=j*.34
      c.beginPath();c.moveTo(-2.9+u,3.28)
      c.bezierCurveTo(5+u,6.35,-3.92,7.18,-.19+u,7.5)
      c.bezierCurveTo(-5.63,7.13,3.86,5.72,-7.08+u,3.28)
      c.fillStyle=['#bfeafa','#407fae','#174b9b'][j];c.fill()
    }
    for(let j=0;j<27;j++){
      const x=rand()*48-24,y=4.6+rand()*2.45,h=rand()*3.74+2.4
      if(Math.abs(x)<3.9)continue
      for(let k=0;k<5;k++){
        const v=y+k*h*.146,w=h*(.246-.034*k)
        shape('#092850',x-w,v,x,v+h*.406,x+w,v)
        shape('#bdedff',x-w*.83,v+.062,x,v+h*.406,x+w*.78,v+.081,x,v+h*.225)
      }
    }
    for(const [x,y,w] of [[-13,6.2,1.61],[-6,6.9,2.16],[8,5.01,2.82],[1.5,7.45,1.39]]){
      c.save();c.translate(x,y);c.scale(w,w)
      glow(0,0,1.75,'#fff6b7')
      shape('#96341d',-1,0,-1,1.12,0,1.93,1,1.12,1,0)
      shape('#591d24',1,0,1,1.12,1.69,1.377,1.69,.2)
      for(let j=0;j<10;j++)line('#6d2121',.026,-1,j*.11,1,j*.11)
      shape('#6c2328',.41,1.46,.41,2.17,.73,2.17,.73,1.42)
      line(ice,.103,.37,2.17,.77,2.17)
      for(let j=0;j<7;j++)glow(.57+j*.117,2.53+j*.163,.293+j*.033,'#e1f6ff60')
      shape('#92d6ff',0,1.93,.91,2.07,1.93,1.24,1.11,1)
      for(let j=0;j<3;j++)line('#c2e9ff',.065,.05+j*.21,1.919+j*.03,1.12+j*.232,1.09+j*.061)
      line('#6e2222',.26,-1.17,.961,-.014,1.936,1.147,.99)
      line('#e1f6ff',.19,-1.17,.961,-.014,1.936,1.147,.99)
      for(let j=-6;j<=6;j++)dot(j*.172,1.73-Math.abs(j)*.142,.043,j%2?ivory:gold)
      shape('#492031',-.208,0,-.208,.83,.208,.83,.208,0)
      line(gold,.045,-.212,0,-.212,.835,.212,.835,.212,0)
      dot(.136,.393,.039,ivory)
      for(const u of [-.586,.567]){
        glow(u,.61,.67,'#ff8927')
        c.fillStyle='#ffe4a3';c.fillRect(u-.186,.381,.372,.456)
        line('#af4826',.04,u,.381,u,.837)
      }
      dot(0,1.277,.142,gold);c.restore()
    }
    for(let j=0;j<46;j++){
      const x=rand()*44-22
      if(x>1||x< -5)glow(x,3.61+rand()*1.82,rand()*1.8+.47,'#d9fbffb1')
    }
    // A small arched bridge crosses the central stream.
    for(let j=-12;j<=12;j++){
      const u=j*.276,y=5.4-.89*(j/12)**2
      line('#87333a',.33,u,y-.32,u,y+.18)
      line('#ffce80',.12,u,y+.136,u+.295,y+.123)
      line('#d95c31',.083,u,y+.811,u+.31,y+.801)
      if(j%3===0){
        line('#a03d2f',.123,u,y,u,y+1)
        glow(u,y+1,.48,'#ff8319');dot(u,y+1,.124,ivory)
      }
    }
  }

  for(let k=0;k<2;k++){
    c.save();c.beginPath();c.rect(1296,k*288,752,288);c.clip()
    c.setTransform(15.9,0,0,-12.25,1672,k*288+284)
    const g=c.createLinearGradient(0,0,0,23)
    g.addColorStop(0,'#163c7d');g.addColorStop(.48,'#173b94');g.addColorStop(1,'#281354')
    c.fillStyle=g;c.fillRect(-24,-1,48,25)
    for(let j=0;j<98;j++){
      const x=rand()*48-24,v=rand()*23
      glow(x,v,.78+rand()*6.12,j%3?'#2e50b783':'#0b1339a5')
    }
    glow(11,11,12,'#2dc8ef')
    glow(-9,10,12,'#411ba992')
    glow(-16,9,14,'#100a2ec8')
    if(k===0){
      crystal(-.7,3.33,12.36,.346)
      crystal(8.94,13.67,3.29,.671)
      crystal(-9.47,10.97,3.22,.151)
      crystal(-2.27,17.76,2.19,.261)
      crystal(1.69,21.88,3.14,.443)
      crystal(-17.62,7.29,2.18,.102)
      crystal(16.84,6.39,1.91,.109)
    }else village()
    for(let j=0;j<736;j++){
      const u=rand()*46-23,v=rand()*22
      if(j%17===0)star(u,v,.094+rand()*.183,ice)
      else dot(u,v,.013+rand()*.043,iTint(j))
    }
    border();c.restore()
  }
}

// These functions run inside the opaque city and detail materials, before
// their ordinary shadow, daylight, firework flash and fog calculations.
const winterFX=`
uniform sampler2D winterMap;
uniform float winterPhase;
vec3 winterPixel(vec2 px){
  return texture2D(winterMap,px/vec2(2048.,576.)).rgb;
}
float winterSnow(vec2 q){
  vec2 snow=q*.54+vec2(.24*sin(winterPhase*4.+q.y*.2),winterPhase*1.90986);
  vec2 cell=floor(snow);
  cell.y=mod(cell.y,12.);
  float seed=fract(dot(cell,vec2(.4531,.6781)));
  vec2 delta=fract(snow)-.18-.64*fract(seed*vec2(14.17,49.41));
  return 1.-smoothstep(.006,.061,length(delta));
}
`

// The footprint of the measured planetarium has a wider western shoulder.
// Its spiral stair shares the same survey object and starts just outside
// the shorter eastern shoulder.
export const planetarium={
  id:'B357521725801063A1',
  centre:[-250.04,4.2,77.51],
  innerRadius:20,outerRadius:28.7,eastRadius:21.48,normalLimit:.87,
} as const

const domeProjection=`
vec3 projectDome(vec3 stone,vec3 p,vec3 n,float daylight,bool surveyed){
  if(daylight>=1.||p.y<4.67)return stone;
  vec3 r=p-vec3(${planetarium.centre.join(',')});
  float range=distance(p,cameraPosition);
  if(range>490.||r.z< -6.)return stone;
  // The streamed survey contains the ramp, pool and entrance as well as
  // the curved shell. Reject surfaces outside its radius and angle.
  float radius=length(r);
  float wall=smoothstep(.68,${planetarium.normalLimit},dot(n,r/radius));
  wall*=smoothstep(18.,${planetarium.innerRadius.toFixed(1)},radius)*(1.-smoothstep(${planetarium.outerRadius},29.8,radius));
  if(surveyed){
    float stairs=smoothstep(13.,16.,-r.x)*smoothstep(3.,5.,r.z)*(1.-smoothstep(10.,12.,p.y));
    wall*=1.-stairs*smoothstep(${planetarium.eastRadius},22.23,radius);
  }
  wall*=smoothstep(4.67,5.12,p.y)*(1.-smoothstep(283.,490.,range));
  wall*=smoothstep(-3.75,3.55,r.z+.12*r.x);
  if(wall<.001)return stone;
  vec2 q=vec2(dot(r.xz,vec2(-.983,.184)),p.y-4.78);
  vec2 px=vec2(1672.,292.)+clamp(q,vec2(-23.,0.),vec2(23.,22.45))*vec2(15.9,12.25);
  vec3 ice=winterPixel(px);
  vec3 cabins=winterPixel(px-vec2(0.,288.));
  float scene=smoothstep(-.23,.19,-cos(winterPhase));
  vec3 image=mix(ice,cabins,scene);
  float sky=smoothstep(3.43,5.21,q.y);
  float aurora=sin(q.x*.315+.62*sin(q.y*.376+winterPhase*2.)+winterPhase*2.);
  float glint=.5+.5*cos(q.x*.783+q.y*.418-winterPhase*5.);
  image+=vec3(.012,.149,.158)*aurora*aurora*smoothstep(6.,21.,q.y)*(.51+.49*aurora);
  image*=.89+.116*glint;
  image+=winterSnow(q)*sky*vec3(.62,.82,1.)*.53;
  vec3 projected=image*(.69+.49*clamp(stone,0.,.72))+.156*stone;
  return mix(stone,projected,wall*(1.-daylight));
}
`

export const winterClock=winterFX+clockRegister+`
float clockFrame(vec2 q,float low,float high,float w){
  vec2 d=abs(q-vec2(0.,(low+high)*.5))-vec2(w,(high-low)*.5);
  return max(d.x,d.y);
}
vec3 projectTower(vec3 stone,vec3 p,vec3 n){
  float range=distance(cameraPosition,p);
  if(range>550.)return stone;
  vec2 axis=towerAxes(p.xz);
  #ifndef WINTER_PROXY
  p.y=towerCourse(p.y);
  #endif
  bool lateral=abs(axis.x)>abs(axis.y);
  vec2 q=vec2(lateral?axis.y:axis.x,p.y);
  float y=q.y;
  float mask=smoothstep(4.7,6.12,y)*(1.-smoothstep(37.8,41.4,y))*(1.-smoothstep(.58,.94,abs(n.y)));
  mask*=smoothstep(1.45,2.42,max(abs(axis.x),abs(axis.y)));
  mask*=1.-smoothstep(350.,550.,range);
  if(mask<.001)return stone;
  vec3 image=winterPixel(vec2((y-4.)*32.,96.+clamp(q.x,-4.18,4.18)*22.));
  #ifdef WINTER_PROXY
  // The procedural clock has the same five openings on all four sides.
  float aperture=clockFrame(q,27.39,28.9,1.45);
  aperture=min(aperture,clockFrame(q,5.44,9.11,1.05));
  aperture=min(aperture,clockFrame(q,11.96,14.69,.913));
  aperture=min(aperture,clockFrame(q,16.82,19.55,.913));
  aperture=min(aperture,clockFrame(q,20.73,23.13,.913));
  float radius=length((q-vec2(0.,25.21))*vec2(1.13,1.38));
  #else
  vec4 opening=towerOpening(axis,y);
  float aperture=clockFrame(q-vec2(opening.x,0.),opening.z,opening.w,opening.y);
  float radius=length(q-towerPlate(axis));
  #endif
  float trim=smoothstep(-.032,.034,aperture)*(1.-smoothstep(.119,.208,aperture));
  float rim=1.-smoothstep(.072,.184,abs(radius-1.58));
  float glint=.5+.5*sin(q.x*1.72+y*1.89+winterPhase*5.);
  float gilded=smoothstep(.25,.93,image.r);
  image*=.86+.19*glint+.13*glint*glint*gilded;
  image+=vec3(1.,.758,.39)*(trim*.68+rim*.91);
  image+=vec3(.1,.18,.42)*(1.-smoothstep(.12,.77,abs(aperture)))*(1.-trim);
  image+=winterSnow(q*1.36)*.162;
  vec3 shine=image*(.57+.56*min(stone,vec3(.81)))+stone*vec3(.258,.239,.326);
  vec3 pane=stone*vec3(.81,.78,.97)+vec3(.014,.024,.063);
  shine=mix(pane,shine,smoothstep(-.045,.025,aperture));
  return mix(stone,shine,mask*smoothstep(1.405,1.52,radius));
}
`

export const winterProjection=winterClock+domeProjection+`
vec3 projectChristmas(vec3 stone,vec3 p,vec3 n,bool tower,float daylight){
  if(daylight>=1.)return stone;
  if(tower)return projectTower(stone,p,n);
  // Unwrap both the survey's west end wall and curved harbour face from
  // their common corner, registering the projection across the return.
  float range=distance(cameraPosition,p);
  if(range>860.)return stone;
  vec2 r=p.xz+vec2(86.38,36.95);
  bool endWall=r.x<0.&&r.y<6.;
  float s=42.+dot(r,endWall?vec2(.997,-.080):vec2(.758,.652));
  vec2 q=vec2(s,p.y-13.48);
  float front=smoothstep(.16,.63,dot(n.xz,vec2(.65,-.76)));
  float mask=front*(1.-smoothstep(.18,.62,abs(n.y)))*(1.-smoothstep(40.,42.,p.z));
  mask*=smoothstep(-.1,.4,s)*(1.-smoothstep(157.6,158.7,s));
  float strength=(1.-smoothstep(580.,860.,range))*(1.-daylight);
  mask*=strength;
  // Keep the energy of the low amber wall lights below the actual tracery.
  vec3 base=stone*mix(vec3(1.),vec3(.48,.515,.61),strength*(1.-smoothstep(12.65,14.3,p.y)));
  mask*=smoothstep(12.65,13.74,p.y);
  if(mask<.001)return base;
  vec3 image=winterPixel(vec2(0.,192.)+clamp(q,vec2(.22),vec2(159.,47.4))*8.);
  float glint=max(0.,cos(q.x*.31+q.y*.15-winterPhase*12.));
  float wave=.5+.5*sin(q.x*.092-winterPhase*4.);
  vec3 glow=image*mix(vec3(.87,.81,.86),vec3(.76,.85,.99),wave);
  glow+=glint*glint*glint*image.g*.158*vec3(1.,.85,.63)+winterSnow(q)*.266;
  return mix(base,glow*(.66+.32*min(stone,vec3(.8)))+.15*stone,mask);
}
`
