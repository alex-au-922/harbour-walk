import { type Arcade, Bay } from './kiosksKit'
import { pierPoster, sign } from './kiosksArt'
import { gate } from './kiosksLobby'
import { pierFront, wanChaiDoor } from './pierPassage'

const ivory=0xd8d7c6,steel=0xbec3bc,jade=0x245648,shadow=0x203c33
const staff=sign('職 員 專 用','STAFF ONLY','#205045','#fff0cc',275,78)
const sweets=sign('手 製 糖 果','HANDMADE SWEETS','#ffe0a0','#974528',468,114)
const keepsakes=sign('紀 念 品','SOUVENIRS','#2c5f53','#f9edca',384,91)
const closed=sign('暫 停 服 務','CLOSED','#872620','#fff7e4',231,76)

function bay(site:Arcade,i:number,floor:number){
  const [x,z]=pierFront[i],[a,b]=pierFront[i+1]
  const f=new Bay(site,x,floor,z,a,b)
  f.cornice()
  // The thresholds follow the sloping pavement. The lintel runs level.
  f.block(ivory,f.w/2,2.734,-.233,f.w+.026,.646,.456)
  return f
}

function shaft(b:Bay,x:number,w=.281){
  b.block(ivory,x,1.09,-.148,w,3.519,.419)
  b.block(jade,x,.414,-.133,w+.01,1.568,.427)
  b.block(shadow,x,-.052,-.126,w+.025,.439,.455)
  b.trim(steel,x,1.186,-.12,w+.019,.042,.426,1)
  b.trim(0x456955,x,2.694,-.132,w+.034,.112,.459)
}

export function shutter(b:Bay,l:number,r:number,z:number){
  const x=(l+r)/2,w=r-l
  b.block(0x4c514e,x,1.079,z-.183,w,3.141,.227,1)
  for(let i=0;i<33;i++){
    const y=.049+.079*i
    b.trim(i%4?0xa99e88:0xb2a78f,x,y,z-.044,w,.068,.044,1,0,-.157)
    b.trim(0xd1c9b6,x,y-.033,z-.013,w,.006,.019,1)
  }
  b.block(0x574f47,x,2.714,z-.072,w,.287,.198)
  for(const a of [l+.034,r-.034]){
    b.block(0x48413a,a,1.23,z-.026,.073,2.721,.126,1)
    b.trim(steel,a+.018,1.23,z+.042,.024,2.718,.015,1)
  }
  b.block(0x464b47,x,.071,z-.029,w,.111,.144,1)
  b.trim(steel,x,.182,z+.017,.215,.118,.068,1)
  b.trim(0x242823,x,.18,z+.053,.124,.041,.023)
  b.trim(0xd79c52,x,.132,z+.073,.065,.079,.025,1)
}

function serviceDoor(b:Bay,l:number,r:number){
  const w=r-l,x=(l+r)/2
  b.block(shadow,x,1.105,-.236,w,3.26,.272)
  b.block(0x426353,x,.512,-.116,w,1.106,.142)
  for(const s of [-1,1]){
    b.glass(x+s*w*.25,1.615,-.054,w*.472,1.115)
    b.trim(steel,x+s*.102,1.128,.047,.023,.394,.055,1)
    for(const y of [.95,1.305])b.trim(steel,x+s*.102,y,.012,.024,.026,.096,1)
  }
  for(const u of [l+.018,x,r-.018])b.block(steel,u,1.168,-.042,.042,2.369,.089,1)
  for(const y of [.1,.998,2.216])b.block(steel,x,y,-.041,w,.072,.091,1)
  b.block(jade,x,2.401,-.069,w,.398,.221)
  b.print(staff,x,2.407,.049,Math.min(1.53,w*.87),.304)
}

// A hinged gate, two closed metal shutters and a glazed service door face
// the curved end of the taxi concourse. The gates have real stairs behind.
function taxiArcade(site:Arcade){
  const end=bay(site,0,3.74)
  serviceDoor(end,.098,end.w-.101)
  shaft(end,.049,.182)
  shaft(end,end.w-.058,.173)
  const wall=bay(site,1,3.817)
  wall.block(ivory,2.371,1.108,-.22,4.77,3.316,.371)
  wall.block(jade,2.391,.461,-.137,4.788,1.24,.247)
  wall.block(shadow,2.379,-.061,-.155,4.787,.46,.306)
  wall.block(shadow,2.379,1.675,-.013,3.214,1.774,.104)
  wall.print(pierPoster,2.379,1.679,.048,3.102,1.676)
  wall.light(0xffedcb,2.38,2.582,.029,3.129,.041,.131)
  shutter(wall,4.669,8.945,.006)
  shutter(wall,8.883,wall.w-.018,.009)
  wall.block(jade,8.563,2.557,.032,7.61,.502,.138)
  wall.print(keepsakes,6.908,2.557,.109,2.182,.422)
  wall.trim(shadow,10.505,1.535,.044,1.162,.339,.061)
  wall.print(closed,10.505,1.535,.081,1.121,.307)
  for(const u of [.099,4.669,8.929,wall.w-.038])shaft(wall,u)

  const hall=bay(site,2,3.797)
  gate(hall,.071,4.394,false)
  gate(hall,4.394,8.684,false)
  const [left,right]=wanChaiDoor
  shutter(hall,right,hall.w,.008)
  hall.block(jade,hall.w*.5,2.495,.031,hall.w,.558,.195)
  hall.print(sign('天 星 小 輪','THE STAR FERRY COMPANY','#204d41','#f4ead6',545,92),
    4.407,2.49,.147,3.581,.451)
  hall.print(sign('灣仔　下層協助處','WAN CHAI ・ ASSISTANCE','#204d41','#fff6d3',576,91),
    (left+right)/2,2.49,.147,3.386,.446)
  for(const u of [.118,4.394,left,right,hall.w-.106])shaft(hall,u)
  for(const u of [2.218,6.469]){
    hall.block(shadow,u,1.394,.03,1.062,.354,.074)
    hall.print(closed,u,1.394,.075,1.02,.319)
  }
  const stair=bay(site,3,3.759)
  gate(stair,0,stair.w,true)
  stair.block(jade,stair.w*.5,2.474,.036,stair.w,.509,.198)
  stair.print(staff,stair.w*.5,2.471,.147,1.633,.369)
  shaft(stair,stair.w-.141)
}

function sweetShop(site:Arcade){
  const side=bay(site,4,3.76)
  shutter(side,0,side.w,-.022)
  side.block(0xae4525,side.w*.5,2.508,.032,side.w,.592,.158)
  side.print(sweets,side.w*.5,2.5,.118,2.195,.504)
  for(const x of [.082,side.w-.09])side.block(0xe3783f,x,1.111,-.123,.201,3.394,.426)

  const shop=bay(site,5,3.746)
  shop.block(0xb7481f,shop.w*.5,2.508,-.108,shop.w,.611,.453)
  shop.print(sweets,shop.w*.5,2.5,.127,2.206,.508)
  shop.light(0xffdd8a,shop.w*.5,2.176,-.069,shop.w-.349,.028,.089)
  // The roller door is down. Lit shelves beside it stay visible through
  // a fixed window with separate rails, tins, cartons and window panes.
  shutter(shop,.094,2.89,-.077)
  shop.block(0x78361e,4.776,1.104,-.797,3.856,3.21,.291,2)
  shop.block(0xb75127,4.782,.073,-.378,3.893,.981,.693,2)
  shop.block(0xdc7f37,4.784,.542,-.303,3.919,.107,.671,2)
  for(const x of [.064,2.938,shop.w-.102])shop.block(0xec8c3f,x,1.09,-.387,.217,3.487,.923)
  const tin=[0xf9b161,0xbc383b,0xe8dbc2,0x578f86,0xb84429]
  for(let j=0;j<4;j++){
    const y=.61+j*.365
    shop.block(0x934223,4.789,y,-.371,3.618,.049,.554,2)
    shop.trim(steel,4.789,y,-.079,3.617,.029,.048,1)
    shop.light(0xffcb77,4.79,y+.306,-.122,3.602,.017,.068)
    for(let i=0;i<14;i++){
      if((j===1&&i===3)||(j===2&&i===9))continue
      const x=3.164+i*.248,tint=tin[(Math.floor(i/3)+j*3)%tin.length]
      const v=-.271-.091*(i%4===1?1:0),h=.19+.061*(j%2)
      shop.trim(tint,x,y+.021+h*.5,v,.196,h,.187,0,.061*Math.cos(i))
      shop.trim(0xffe7b4,x,y+h*.53,v+.093,.134,.08,.016)
      shop.trim(0xf7b942,x,y+h+.025,v,.208,.027,.199,1)
    }
  }
  for(const s of [-1,1])shop.glass(4.781+s*.882,1.391,-.021,1.753,1.573)
  shop.trim(steel,4.779,1.379,-.008,.039,1.608,.044,1)
  shop.glow(4.79,2.104,-.13,2.154,.213)
}

function bank(site:Arcade){
  const b=bay(site,10,3.679),x=b.w*.5
  b.block(0x687375,x,1.173,-.509,b.w,3.418,.406,1)
  b.block(0x86211b,x,2.561,-.154,b.w,.598,.466)
  b.print(sign('自 動 櫃 員 機','ATM','#b42822','#fff5e9',414,106),x,2.559,.085,2.053,.502)
  b.light(0xfff6e7,x,2.241,-.072,b.w-.239,.036,.112)
  for(const u of [.349,x,b.w-.349]){
    const w=u===x?.152:.716
    b.block(steel,u,1.078,-.24,w,3.242,.486,1)
    b.trim(0x9a2d23,u,.175,-.003,w,.087,.038)
  }
  for(const s of [-1,1]){
    const u=x+.866*s
    b.block(0x3c4349,u,.148,-.177,1.469,1.176,.307)
    b.block(0xabb5b8,u,1.456,-.201,1.447,1.5,.247,1)
    b.block(0x313338,u,1.399,-.09,.612,.471,.101)
    b.block(0x225370,u,1.399,-.048,.546,.408,.029)
    b.trim(0x9ccedb,u,1.484,-.028,.342,.028,.009)
    b.trim(0x678fa1,u,1.378,-.028,.293,.032,.009)
    b.block(0x71777a,u,.947,-.026,.993,.158,.25,1)
    b.trim(0x252f2d,u,.772,.001,.421,.041,.021)
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      b.trim(0x3b3f42,u-.083+i*.047,1.032,-.021+j*.032,.033,.014,.021)
    }
    for(const v of [-1,1]){
      b.trim(0x7b8587,u+v*.423,1.411,-.017,.042,.827,.211,1)
      for(let j=0;j<4;j++)b.trim(steel,u+v*.357,1.262+j*.096,-.045,.061,.044,.074,1)
    }
    b.trim(0x292c27,u+.381,1.092,.021,.224,.079,.099)
    b.light(0x42b86d,u+.381,1.092,.073,.136,.01,.014)
  }
}

export function outerArcade(site:Arcade){
  taxiArcade(site)
  sweetShop(site)
  const side=bay(site,8,3.623)
  shutter(side,.098,side.w-.107,.008)
  side.block(jade,side.w*.5,2.52,.013,side.w,.587,.182)
  side.print(keepsakes,side.w*.5,2.52,.109,2.214,.49)
  shaft(side,.081,.214)
  shaft(side,side.w-.064,.187)
  bank(site)
}
