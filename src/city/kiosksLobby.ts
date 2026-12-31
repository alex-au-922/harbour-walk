import { Arcade, Bay } from './kiosksKit'
import { pierBoard, pierPoster, sign } from './kiosksArt'
import { pierLevel, pierWorld } from './pierPassage'

const enamel=0x235948,green=0x18604a,pale=0xe2dfcb,steel=0xd6d8d4,oak=0xbd8145
const left=-Math.PI/2,right=Math.PI/2

function post(b:Bay,x:number,z:number,w=.39){
  b.block(pale,x,1.287,z,w,3.249,w)
  b.block(green,x,.439,z,w+.017,1.59,w+.017)
  b.block(0x283c34,x,-.047,z,w+.039,.412,w+.039)
  b.trim(0x90ab91,x,1.242,z,w+.026,.028,w+.026)
  b.trim(steel,x,.157,z,w+.042,.026,w+.042,1)
  b.trim(0x91a192,x,2.839,z,w+.14,.13,w+.14)
}

export function gate(b:Bay,l:number,r:number,steps:boolean){
  const w=r-l,x=(l+r)*.5
  b.block(0x4c534d,x,1.107,-2.051,w,3.379,.14)
  b.block(0x65615b,x,-.167,-.944,w,.41,2.065)
  b.block(0xc5c4b3,x,2.643,-.926,w,.559,2.079)
  for(const u of [l+.068,r-.068]){
    b.block(0x9a9b8c,u,1.31,-1.026,.16,3.086,2.106)
    b.block(enamel,u,.536,-1.017,.181,1.41,2.11)
    b.rod(steel,[u,.923,-.11],[u,steps?1.836:.923,-1.873],.035)
  }
  if(steps)for(let j=0;j<6;j++){
    const y=.123+j*.166,z=-.399-j*.26
    b.block(0x887364,x,y-.142,z,w-.28,.297,.269)
    b.trim(0xd5b663,x,y+.011,z+.093,w-.291,.014,.056)
  }
  b.block(enamel,x,2.228,-.105,w,.092,.194)
  b.block(enamel,x,.109,-.076,w,.067,.08)
  const n=Math.ceil(w/.206),q=w/n
  for(let j=0;j<=n;j++){
    const u=l+q*j
    b.trim(green,u,1.167,-.051,.021,2.158,.032,1)
    if(j===n)continue
    for(let k=0;k<3;k++){
      const a=.119+k*.688
      b.rod(green,[u,a,-.038],[u+q,a+.685,-.038],.009,0)
      b.rod(green,[u+q,a,-.023],[u,a+.685,-.023],.009,0)
    }
  }
  b.block(0x32564a,x,1.184,-.049,.087,2.156,.118)
  b.trim(steel,x,1.026,.037,.138,.111,.036,1)
}

function ticketBooth(b:Bay){
  const cream=0xe5ead7
  b.block(0xc0c9b4,-4.352,.405,-1.763,2.57,1.217,3.592)
  b.block(0x3f6354,-4.352,.082,-1.763,2.604,.171,3.61)
  b.block(0x3e4539,-4.352,1.038,-1.762,2.624,.081,3.615)
  b.block(cream,-4.342,2.459,-1.754,2.62,.892,3.631)
  b.light(0xfff7d5,-4.343,1.993,-1.746,2.49,.039,3.457)
  b.block(0x456763,-4.452,1.568,-2.978,2.407,1.055,.105)
  b.print(pierPoster,-4.25,1.627,-2.913,1.331,.719)
  for(let i=0;i<6;i++){
    const x=-5.531+i*.482
    b.block(cream,x,1.556,-.041,.044,1.008,.068)
    b.trim(0xa2b4ae,x+.022,1.556,.001,.016,.979,.013,1)
    if(i<5)b.glass(x+.241,1.541,-.039,.454,.937)
  }
  for(let i=0;i<8;i++){
    const z=-.053-i*.494
    b.block(cream,-3.133,1.546,z,.068,.984,.047)
    if(i!==3&&i<7)b.glass(-3.112,1.541,z-.244,.452,.933,right)
  }
  b.block(cream,-4.352,1.285,-.016,2.438,.043,.065)
  b.block(cream,-3.114,1.282,-1.781,.066,.04,3.469)
  b.block(0xe5d49e,-4.206,2.419,.057,1.763,.477,.102)
  b.print(sign('售 票 處','TICKETS','#f3e6ca','#344739',384,117),-4.206,2.419,.115,1.692,.434)
  b.print(sign('船 票 及 查 詢','Tickets & Enquiries','#235244','#fff5de',434,98),-3.022,2.391,-1.792,2.121,.445,right)
  b.trim(0x1b2a2a,-3.397,1.352,-.968,.161,.339,.336)
  b.trim(0x9aaf9c,-3.416,1.105,-1.601,.429,.042,.386,1)
  post(b,-3.256,-.145,.358)
  post(b,-3.253,-3.391,.358)
}

function teaCounter(b:Bay){
  // Right-side stall. The angled return sits behind the wall registered for
  // the counter, leaving the splayed ferry lane unobstructed.
  const title=sign('涼 茶 舖','HERBAL TEA','#f7ce80','#55331d',486,107)
  b.block(0x80502c,2.58,1.402,-4.181,.951,2.996,.194,2)
  b.block(oak,2.582,.428,-3.172,.935,1.011,2.023,2)
  b.block(0xa96a37,2.599,.449,-1.832,1.245,1.041,.133,2,-Math.PI/4)
  b.block(0x683615,2.593,.967,-1.841,1.249,.074,.196,2,-Math.PI/4)
  b.block(0x673e2b,2.571,.964,-3.209,.956,.079,2.186,2)
  b.light(0xffb43b,2.099,.884,-3.208,.027,.037,2.131)
  b.light(0xffc050,2.557,.888,-1.772,1.248,.039,.03,-Math.PI/4)
  b.block(oak,2.577,2.412,-3.215,.95,.936,2.164,2)
  b.block(oak,2.601,2.426,-1.831,1.275,.953,.167,2,-Math.PI/4)
  b.print(title,2.096,2.302,-3.239,2.035,.481,left)
  b.print(title,2.522,2.297,-1.744,1.199,.337,-Math.PI/4)
  b.light(0xffc250,2.072,2.014,-3.168,.039,.035,2.207)
  b.light(0xffb749,2.512,2.016,-1.741,1.263,.033,.033,-Math.PI/4)
  b.glow(2.393,1.948,-1.679,1.33,.32)
  for(let i=0;i<3;i++){
    const z=-2.562-i*.518
    b.tube(0xdfa148,2.513,1.254,z,.172,.485,1)
    b.tube(0xebba58,2.513,1.506,z,.194,.054,1)
    b.tube(0x48372a,2.513,1.569,z,.038,.081)
    b.rod(steel,[2.346,1.133,z],[2.224,1.133,z],.021)
    b.rod(steel,[2.237,1.133,z],[2.237,1.071,z],.019)
  }
  for(const z of [-2.21,-4.184])b.trim(0xd4a95a,2.141,1.508,z,.053,1.094,.046,1)
  for(let i=0;i<5;i++)b.tube(0xf3e0b6,2.539,1.063+i*.017,-2.232,.045,.095)
  b.glass(2.13,1.373,-3.16,1.905,.638,left)
  b.print(sign('五 花 茶   ·   夏 枯 草','','#965628','#fae3b4',314,51),2.105,.583,-3.17,1.656,.245,left)
}

export function lobby(site:Arcade){
  const a=pierWorld(0,0),d=pierWorld(1,0)
  const b=new Bay(site,a.x,pierLevel,a.z,d.x,d.z)
  b.cornice(-12.45,11.067)
  gate(b,-12.432,-8.167,true)
  gate(b,-8.167,-3.053,false)
  gate(b,3.055,7.204,false)
  gate(b,7.204,11.053,true)
  for(const x of [-12.24,-8.169,-3.317,3.28,7.181,10.89])post(b,x,-.112,.401)
  const upper=pierBoard('天星小輪往中環（上層）及灣仔','Star Ferry to Central (Upper Deck) & Wan Chai','←',1424,119)
  b.block(0x34454a,-7.746,2.515,.024,9.395,.728,.188)
  b.print(upper,-7.742,2.516,.129,9.237,.634)
  b.print(sign('← 上層入口','UPPER DECK  ←','#1f593d','#f7efd0',282,82),-10.346,1.397,.046,1.443,.404)
  b.block(0x34524c,7.04,2.491,.004,7.982,.789,.214)
  b.print(sign('離 船 出 口','EXIT ONLY','#32634d','#fbf7e0',619,100),7.033,2.454,.12,7.802,.647)
  for(const x of [5.232,9.076]){
    b.block(0x53312d,x,1.367,.028,1.355,.365,.055)
    b.print(sign('不 准 進 入','NO ENTRY','#a83429','#fff2db',283,91),x,1.367,.062,1.316,.338)
  }
  const lower=pierBoard('往中環（下層入口）','To Central (Lower Deck Entrance)','↑',1120,133)
  b.block(0x384e54,0,2.526,-.033,6.143,.736,.259)
  b.print(lower,0,2.541,.112,5.963,.614)
  b.light(0xfffce5,0,2.865,.107,5.973,.041,.051)
  b.trim(steel,0,2.171,.118,6.157,.049,.045,1)
  b.print(sign('出 口  ·  尖 沙 咀','Exit to Tsim Sha Tsui','#195440','#fff5d2',650,90),0,2.512,-.181,5.764,.566,Math.PI)
  ticketBooth(b)
  teaCounter(b)
  for(const [z,x] of [[-.764,.01],[-2.664,-.302],[-4.909,-.783],[-6.841,-1.226],[-8.295,-1.563]]){
    b.trim(0x898a7f,x,2.871,z,5.187,.081,.418,1)
    for(const s of [-1,1]){
      b.light(0xfff6d7,x+s*1.112,2.81,z,1.819,.066,.219)
      b.glow(x+s*1.112,2.722,z,1.55,.235)
    }
  }
  for(const [x,start] of [[-5.435,3.893],[2.89,4.6]]){
    const side=x<0?1:-1,w=8.784-start,z=-(8.784+start)/2
    b.block(enamel,x,.595,z,.212,1.228,w)
    b.trim(0xadbcb1,x,1.242,z,.245,.045,w,1)
    for(const v of [start,6.341,8.48])post(b,x,-v,.277)
    for(const h of [.42,.982])b.rod(steel,[x+side*.246,h,-start],[x+side*.246,h,-8.732],.031)
    for(let i=0;i<=4;i++){
      const v=-start-i*w/4
      b.rod(steel,[x+side*.242,.116,v],[x+side*.242,.983,v],.023)
      b.rod(steel,[x,.714,v],[x+side*.242,.714,v],.018)
    }
    b.print(pierPoster,x+.13*side,1.915,-5.512,1.281,.687,side*right)
  }
}
