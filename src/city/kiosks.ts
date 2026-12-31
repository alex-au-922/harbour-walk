import * as T from 'three'
import { Arcade, Bay } from './kiosksKit'
import { convenience, info, musubi, pierPoster, poster, sign } from './kiosksArt'
import { lobby } from './kiosksLobby'
import { outerArcade, shutter } from './kiosksOuter'
import { pierSigns } from './pierInterior'

const steel=0xc3c6c2,oak=0x995535,cream=0xf0d2a4
const flavours=[
  ['三文魚',0xed673b],['鰻魚',0x9c3621],['吞拿魚',0x296776],
  ['明太子',0xc03246],['昆布',0x5a7435],['雞肉',0xd29a24],
] as const
const tags=flavours.map(([zh])=>sign(zh,'','#fff1ce','#502719',100,39))
const softDrinks=[0xb95429,0x536e3b,0x8bc1c7,0xe4a82d,0xdad8a6,0x985124,0xb63833]

// Rounded shoulders and a bevel catch the light through the display glass.
function riceShape(){
  const outline=new T.Shape()
  outline.moveTo(-.386,0)
  outline.quadraticCurveTo(-.565,0,-.445,.217)
  outline.lineTo(-.109,.899)
  outline.quadraticCurveTo(0,1.098,.113,.9)
  outline.lineTo(.453,.20)
  outline.quadraticCurveTo(.549,.014,.381,0)
  outline.closePath()
  return new T.ExtrudeGeometry(outline,{depth:.42,curveSegments:2,bevelSize:.035,bevelThickness:.039,bevelSegments:1})
    .translate(0,0,-.21)
}
const rice=riceShape()

function drinks(b:Bay,left:number,z:number,columns:number,rows:number,base:number,gap:number){
  const w=columns*gap,x=left+w/2,h=rows*.239
  b.block(0x442b27,x,base+h*.5,z-.25,w+.065,h+.09,.18)
  for(const side of [-1,1]){
    b.block(steel,x+side*(w/2+.016),base+h*.5,z-.095,.034,h+.096,.327,1)
    b.light(0xffedba,x+side*(w/2-.008),base+h*.5,z+.028,.013,h,.018)
  }
  for(let r=0;r<rows;r++){
    const y=base+r*.239
    b.block(steel,x,y,z-.068,w,.024,.272,1)
    b.light(0xffdd88,x,y+.011,z-.024,w-.03,.008,.045)
    b.trim(0xf7e9c8,x,y-.005,z+.071,w,.028,.008)
    for(let i=0;i<columns;i++){
      const u=left+(i+.5)*gap
      if(i===2&&r===1)continue
      const tint=softDrinks[(r*2+Math.floor(i/2))%softDrinks.length]
      const can=r===0||r===2&&i%3
      const tall=can?.133:.168
      b.tube(tint,u,y+.012+tall*.5,z,.039,tall)
      b.tube(i%4===1?0xfee4b9:0xece8d4,u,y+.092,z,.040,.055)
      b.trim(tint,u,y+.094,z+.04,.031,.038,.004)
      b.tube(can?steel:tint,u,y+.024+tall,z,can?.038:.023,.022,can?1:0)
    }
  }
  b.block(steel,x,base+h,z-.082,w+.096,.075,.385,1)
  b.glass(x,base+h/2,z+.082,w,h)
}

function onigiri(b:Bay){
  const x=3.21,base=.801
  b.block(0x66311d,x,1.33,-.84,2.52,1.16,.17)
  for(const end of [1.954,4.465]){
    b.block(steel,end,1.342,-.560,.035,1.159,.625,1)
    b.light(0xffdd9d,end,1.342,-.226,.014,1.038,.025)
  }
  for(let tier=0;tier<5;tier++){
    const y=base+tier*.213,z=-.259-.037*tier
    b.block(steel,x,y,z-.174,2.493,.027,.423,1)
    b.trim(0x572c21,x,y-.004,z+.041,2.495,.046,.014,2)
    b.light(0xffd97f,x,y+.191,z-.063,2.436,.011,.046)
    for(let j=0;j<6;j++){
      const u=2.175+j*.416
      b.print(tags[(j+tier)%6],u,y+.004,z+.054,.114,.041)
      b.trim(0xb58659,u+.205,y+.044,z-.106,.009,.063,.24,1)
    }
    for(let i=0;i<18;i++){
      const u=2.033+i*.139
      const variant=(Math.floor(i/3)+tier)%6
      const tint=flavours[variant][1]
      const v=z-.046-.014*Math.cos(i*3.6+tier)
      const angle=.113*Math.sin(21*i+tier*1.27)
      if(tier===0){
        b.trim(0x5f3118,u,y+.043,v,.129,.061,.189)
        b.trim(i%2?0xd38233:0xf8b451,u,y+.082,v,.124,.027,.18)
        b.trim(0xf5e5cc,u,y+.063,v+.024,.057,.074,.124)
        continue
      }
      // A few sold items reveal the second row and the tilted shelf dividers.
      if((i+6*tier)%13===3){
        b.form(rice,0xefca88,u,y+.025,v-.164,.119,.128,.163,0,angle)
        continue
      }
      b.form(rice,i%4===2?0x413e26:0xffebbe,u,y+.022,v,.123,.134,.161,0,angle)
      b.trim(0x212d21,u,y+.058,v,.076,.078,.087,0,angle)
      b.trim(0xffeec8,u,y+.083,v+.048,.043,.093,.005,0,angle)
      b.trim(tint,u,y+.079,v+.052,.038,.036,.004,0,angle)
      b.trim(0xc68841,u,y+.116,v+.05,.006,.053,.008,1)
      b.trim(0xfbf5d8,u,y+.161,v,.024,.012,.012)
    }
  }
  b.block(0xb36f36,x,1.911,-.55,2.545,.119,.724,1)
  b.light(0xffe2a9,x,1.885,-.179,2.41,.066,.035)
  b.glass(x,1.358,-.18,2.48,1.005)
  b.glow(x,1.85,-.125,2.46,.225)
}

function musubiShop(site:Arcade){
  const b=new Bay(site,97.84,3.96,34.77,103.9,42.12)
  b.cornice()
  b.block(0x67452f,4.76,.994,-2.31,9.54,3.41,.17,2)
  b.block(0x975332,4.76,-.19,-1.13,9.54,.372,2.269,2)
  b.block(0xf6c683,4.76,2.582,-1.107,9.54,.157,2.32)
  for(const x of [.335,5.337,7.904,9.411]){
    const w=x<1?.688:x<6?1.061:x<8?.841:.221
    b.block(x>7?0xece0c5:0xdba579,x,1.10,-1.144,w,3.067,2.313,2)
    for(const s of [-1,1]){
      b.trim(steel,x+s*(w/2-.036),1.15,.023,.018,2.818,.019,1)
      b.trim(0xffd997,x+s*(w/2-.061),1.15,.023,.012,2.818,.012)
    }
  }
  // Light box, recessed timber casing and bronze drip edge.
  b.block(0x743f30,4.066,2.383,-.161,6.95,.486,.414,2)
  b.light(0xff6aab,4.066,2.389,.053,6.89,.407,.047)
  b.print(musubi,4.066,2.39,.082,6.899,.407)
  for(let i=1;i<=32;i++){
    if(i>13&&i<21)continue
    b.trim(0xdf4389,.625+i*.208,2.39,.083,.006,.404,.01)
  }
  b.trim(steel,4.066,2.604,.055,6.924,.022,.096,1)
  b.trim(0xbc8860,4.066,2.158,.063,6.93,.027,.092,1)
  b.light(0xffe0aa,4.057,2.127,-.036,6.74,.023,.049)
  for(let u=.813;u<7.48;u+=.25)b.trim(0x8c4c33,u,2.494,-1.2,.054,.047,1.984,2)
  for(const u of [1.54,3.38,4.52,6.196,7.02]){
    b.tube(0x6d4e39,u,2.417,-.825,.091,.106,1)
    b.light(0xffedc0,u,2.356,-.826,.117,.021,.118)
    b.glow(u,2.327,-.813,.55,.41)
  }
  // Refrigerator plinth, service vents and the slatted wood kick.
  b.block(0x602821,2.779,.321,-.738,4.127,.82,1.164,2)
  b.block(0x2e1716,2.78,.4,-.141,3.905,.281,.052)
  for(let i=0;i<7;i++)b.trim(0x7c5141,2.78,.269+i*.043,-.106,3.894,.019,.023,1)
  for(const x of [.831,2.79,4.696])b.trim(0x76412d,x,.413,-.095,.045,.325,.034,2)
  b.block(steel,2.782,.731,-.582,4.135,.097,1.023,1)
  b.light(0xffd494,2.781,.66,-.107,4.015,.019,.039)
  b.block(0xd89a58,2.785,.115,-.087,4.069,.15,.134,2)
  drinks(b,.838,-.304,9,4,.823,.116)
  onigiri(b)
  const menu=sign('手作御結　每日新鮮製作','','#ffdfa2','#702c23',552,48)
  b.block(0x6a3823,3.201,2.051,-.354,2.082,.157,.071,2)
  b.print(menu,3.201,2.051,-.312,2.031,.144)
  b.print(poster,5.294,1.295,.028,.659,.958)
  for(const side of [-1,1]){
    b.trim(0xb88657,5.294+side*.342,1.295,.027,.025,.97,.044,1)
    b.trim(steel,5.294,1.295+side*.49,.027,.711,.023,.041,1)
  }
  b.trim(0xaa7a44,5.294,.797,.038,.724,.027,.068,1)
  b.block(0x47809a,5.759,1.036,.03,.153,2.278,.156,1)
  b.print(sign('御結','RICE BALLS','#ac6d51','#fff8de',106,84),.339,1.486,.032,.441,.374)
  // A walk-up recess beside the cabinet, with a till, payment terminal,
  // cup dispenser, receipt printer and a small soup warming pot.
  b.block(0xdba87a,6.674,.466,-1.571,1.655,.956,.664,2)
  b.block(0x72342a,6.67,.516,-1.225,1.502,.626,.037,2)
  for(let i=0;i<22;i++)b.trim(0xbc683b,5.989+i*.065,.513,-1.204,.042,.612,.024,2)
  for(let i=0;i<6;i++)b.trim(0xb67548,6.668,.002,-.112-i*.197,1.613,.012,.189,2)
  b.trim(steel,6.657,.009,-.016,1.654,.027,.047,1)
  for(const x of [5.886,7.474])b.trim(0x663a2c,x,.082,-.611,.035,.163,1.221,2)
  b.light(0xffb742,6.663,.162,-1.195,1.511,.028,.037)
  b.block(cream,6.66,.996,-1.579,1.694,.106,.727)
  b.block(0x6f3c24,6.674,.951,-1.241,1.688,.051,.087,2)
  b.light(0xffcb64,6.67,.914,-1.252,1.591,.02,.069)
  b.trim(0x282e33,6.769,1.157,-1.487,.059,.224,.066)
  b.trim(0x21252a,6.769,1.352,-1.458,.373,.248,.064,0,0,-.19)
  b.print(sign('歡迎光臨','WELCOME','#2c4d4a','#f4e5b7',162,76),6.768,1.348,-1.398,.326,.146)
  b.trim(0x404144,7.104,1.103,-1.351,.121,.098,.165,0,0,-.18)
  b.trim(0xf19929,7.104,1.135,-1.256,.096,.051,.012)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    b.trim(0xd4d3c8,7.072+i*.032,1.147+j*.004,-1.39+j*.029,.019,.017,.017)
  }
  b.trim(0xdddacb,6.458,1.141,-1.473,.163,.174,.196)
  b.trim(0x323935,6.458,1.167,-1.373,.127,.043,.008)
  b.tube(steel,6.131,1.187,-1.602,.169,.258,1)
  b.tube(0x4a332b,6.131,1.075,-1.602,.171,.037)
  for(const s of [-1,1])b.trim(0x3c302a,6.131+s*.184,1.269,-1.609,.089,.024,.062)
  b.tube(0x332825,6.131,1.329,-1.602,.176,.035)
  b.tube(0xd79949,6.131,1.369,-1.602,.037,.051,1)
  b.print(poster,7.435,1.616,-.591,.543,.789,-Math.PI/2)
  for(let i=0;i<8;i++)b.tube(cream,7.183,1.104+i*.014,-1.788,.074,.107)
  b.block(0x432017,6.661,1.969,-2.166,1.397,.46,.124,2)
  b.print(sign('熱湯  ·  茶飲','SOUP & TEA','#83311d','#ffefcd',282,82),6.661,1.968,-2.098,1.312,.385)
  b.block(0xd39a5c,6.659,1.473,-2.09,1.505,.051,.286,2)
  b.light(0xffd685,6.661,1.423,-1.966,1.437,.023,.031)
  for(let j=0;j<10;j++){
    const x=6.032+j*.14
    b.trim(j<4?0xb94224:j<7?0x526a4f:0xf2b448,x,1.586,-2.063,.112,.174,.114)
    b.trim(0xf6edc2,x,1.602,-2.006,.083,.053,.006)
    b.trim(0x573019,x,1.681,-2.066,.118,.018,.116)
  }
  // The neighbouring shutter continues onto the visitor centre.
  shutter(b,8.315,b.w,.029)
}

function visitorCentre(site:Arcade){
  const b=new Bay(site,103.90,3.949,42.12,108.74,47.98)
  b.cornice()
  b.block(0xded6c8,3.80,2.555,-.21,7.63,.264,.501)
  shutter(b,0,1.058,0)
  b.block(0xe4e0d3,1.966,1.172,-.237,1.846,3.105,.519)
  b.print(info,1.955,1.243,.029,1.404,2.497)
  b.block(0xb3182d,7.012,1.09,-.286,1.187,3.209,.643)
  b.print(sign('香港','HONG KONG','#ac1626','#fff1de',194,177),7.011,1.581,.041,1.051,1.106)
  b.block(0x4c473a,4.677,1.121,-1.695,3.695,3.189,.12)
  b.block(0x282e34,4.688,.992,-.952,3.574,2.965,1.403)
  b.block(0xb19f7c,4.687,.759,-.272,3.58,.543,.269,2)
  b.block(0x343531,4.684,.209,-.276,3.57,.575,.213)
  for(let i=0;i<12;i++)b.trim(0x827c6a,4.662,.085+i*.058,-.131,3.564,.014,.019,1)
  b.print(pierPoster,4.565,1.739,-.238,1.741,.912)
  const colours=[0xc73433,0xffc245,0x467a71,0x8eacb5,0xede6d4]
  for(let i=0;i<22;i++){
    const x=3.083+i*.149
    b.trim(colours[i%5],x,1.101,-.203,.107,.209,.074)
    b.trim(0xddd7bc,x,1.116,-.162,.101,.053,.005)
  }
  for(let i=0;i<33;i++)b.trim(0xa6a89e,4.66,.044+i*.074,-.061,3.52,.013,.018,1)
  for(let i=0;i<5;i++)b.trim(steel,2.923+i*.871,1.24,-.025,.034,2.458,.029,1)
  b.glass(4.671,1.231,-.071,3.506,2.465)
  b.print(sign('旅客諮詢中心','VISITOR CENTRE','#951124','#fff3d9',584,93),4.672,2.545,.051,3.478,.257)

  const side=new Bay(site,108.74,3.901,47.98,114.25,48.38)
  side.cornice()
  side.block(0xab1327,2.747,1.139,-.32,5.546,3.206,.642)
  side.block(0x91212c,3.821,1.164,.016,1.28,3.224,.115)
  side.block(0xe9e6d7,5.018,1.208,-.048,1.028,3.162,.253)
  side.block(0x215448,5.019,.412,-.034,1.026,1.557,.289)
  side.block(steel,1.911,1.328,.051,2.393,1.356,.074,1)
  side.print(pierPoster,1.91,1.331,.095,2.329,1.275)
  side.light(0xfff7cd,1.914,2.103,.138,2.381,.039,.098)
  side.print(info,3.821,1.389,.081,.766,1.47)
  for(let i=0;i<6;i++)side.trim(steel,.012+i*.77,1.135,.005,.012,3.199,.016,1)
}

function convenienceStore(site:Arcade){
  const b=new Bay(site,83.86,3.714,17.33,89.6,24.73)
  b.cornice()
  b.block(0x92a8a6,b.w/2,1.33,-2.299,b.w+.04,3.434,.183)
  b.block(0xbfb8aa,b.w/2,-.224,-1.115,b.w+.033,.44,2.32)
  b.block(0xeff2ef,b.w/2,2.827,-1.117,b.w+.029,.292,2.283)
  b.block(0x7d8888,b.w-.067,1.195,-1.133,.151,3.315,2.29,1)
  b.block(0xc9c8bd,1.322,1.238,-.246,2.66,3.264,.424)
  for(let i=0;i<3;i++)b.trim(steel,.054+1.249*i,1.403,-.013,.065,2.813,.058,1)
  b.block(0x404749,2.673,1.298,-.158,.24,3.134,.36,1)
  b.block(0xe14e23,3.581,1.17,-.137,1.591,2.906,.218)
  b.print(convenience,6.028,2.577,.044,6.572,.407)
  b.block(0xe2e5d8,6.039,2.618,-.121,6.628,.525,.315)
  b.print(sign('7','ELEVEN','#106e49','#fff9d5',179,216),3.576,1.434,-.018,1.139,1.277)
  b.light(0xe6f9ff,6.027,2.349,-.169,6.516,.039,.067)
  for(let j=0;j<3;j++)b.light(0xf4fbff,6.658,2.651,-.414-j*.639,4.756,.038,.132)
  drinks(b,4.276,-1.806,12,6,.409,.125)
  drinks(b,5.843,-1.807,7,6,.409,.124)
  b.print(sign('冷 飲','CHILLED','#142932','#e7faf4',360,78),5.441,2.144,-1.863,2.312,.382)
  b.block(0x372f29,6.143,.753,-.593,1.133,1.583,.471)
  b.block(steel,4.621,.532,-.736,.482,1.092,1.093,1)
  const packs=[0xb8362a,0x2f8270,0xe0a647,0xe0633f,0xe7be57,0x825937,0x514b78]
  for(let j=0;j<6;j++){
    const y=.148+j*.255
    b.block(cream,6.138,y,-.313,1.154,.03,.445)
    b.trim(0xf38c35,6.138,y,-.079,1.155,.027,.031)
    for(let i=0;i<8;i++){
      const tint=packs[(j*3+Math.floor(i/2))%packs.length],x=5.642+i*.14
      b.trim(tint,x,y+.124,-.193,.13,.203,.105,0,0,-.106)
      b.trim(0xffe6ae,x,y+.132,-.134,.093,.087,.009)
      b.trim(tint,x,y+.14,-.127,.081,.027,.008)
    }
    if(j<4)b.trim(packs[j],4.624,y+.109,-.182,.419,.169,.12)
  }
  b.glass(5.246,1.185,-.026,.706,2.328)
  b.trim(steel,5.49,1.156,-.013,.026,2.291,.026,1)
  b.rod(steel,[5.358,.762,.009],[5.358,1.405,.009],.017)
  b.trim(0x298968,5.206,1.001,-.013,.663,.037,.006)
  // Deep window return, stacked packages, crate handles and chrome tracks.
  b.block(0x3e4144,7.985,1.239,-1.875,2.432,2.471,.53)
  b.block(0x384743,7.984,.239,-.822,2.421,.512,1.416)
  for(let j=0;j<4;j++){
    const y=.49+j*.425
    b.block(0xb6b5aa,7.961,y,-.752,2.419,.054,.627,1)
    b.light(0xfff1c1,7.961,y-.05,-.526,2.388,.012,.084)
    for(let i=0;i<9;i++){
      if(i===6&&j===2)continue
      const tint=packs[(j*3+Math.floor(i/3))%packs.length],x=6.914+i*.261
      const h=.258+.061*Math.cos(i*.176+j)
      b.trim(tint,x,y+.018+h*.5,-.663,.229,h,.262)
      b.trim(0xf1edd9,x,y+h*.52,-.522,.16,h*.39,.026)
      b.trim(tint,x,y+h*.53,-.504,.107,h*.163,.013)
    }
  }
  for(let i=0;i<3;i++){
    const x=7.211+i*.774
    b.trim(0x1c7554,x,.271,-.104,.721,.362,.115)
    b.trim(0x153a37,x,.351,-.044,.18,.041,.012)
    for(let j=0;j<6;j++)b.trim(0x579879,x-.299+j*.118,.208,-.046,.019,.158,.013)
  }
  for(const x of [6.754,7.982,9.206])b.block(steel,x,1.147,-.029,.057,2.42,.075,1)
  b.glass(7.977,1.209,-.026,2.414,2.291)
}

export function kiosks(group:T.Group){
  const site=new Arcade(group)
  musubiShop(site)
  visitorCentre(site)
  convenienceStore(site)
  outerArcade(site)
  lobby(site)
  pierSigns(site)
  site.end()
}
