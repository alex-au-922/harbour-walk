import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit,metal,type V } from '../model'
import { face,word,cloth } from './coachwork'
import { gridCanvas } from './surface'

const rim=0x161a1d
function arch(k:Kit,x:number,z:number,r:number){
  const y=r-.093
  const pattern=Array.from({length:13},(_,i)=>i*Math.PI/12)
  const ribbon=(v:number,a:number)=>pattern.map(t=>[x+Math.cos(t)*v,y+Math.sin(t)*v,z*a] as V)
  k.form(cloth([ribbon(.02,1.015),ribbon(r+.002,1.019)]),0x141619,[0,0,0])
  k.form(cloth([ribbon(r,1.024),ribbon(r+.034,1.033),ribbon(r+.067,1.022)]),0x414047,[0,0,0])
}
export function busDetails(root:T.Group,k:Kit,body:number,route:string,english:string) {
  const amber=body===0xd5ba8a
  const blue=body===0xe4ba37
  const trim=blue?0x1d457c:amber?0x413832:0x28272a
  const number=route.split('　').at(-1)!
  const label=route.split('　')[0]
  for(const s of [-1,1]){
    const z=s*1.266
    const faceAt=s>0?0:Math.PI
    if(blue){
      k.block(0x1a4388,0,.608,z,11.769,.544,.038)
      k.block(0xdf2b23,0,.896,z,11.754,.051,.036)
    }
    k.block(rim,0,2.769,z,11.677,.065,.029)
    k.block(trim,-.21,4.145,z,10.965,.092,.04)
    for(const x of [-4.03,-2.58,3.46])arch(k,x,z,.603)
    for(const x of [-4.877,-3.318,-1.789,-.64,1.233,2.713,4.087,5.66]){
      k.block(0x353435,x,.735,z*1.017,.012,.787,.024)
      if(x!==-3.318){
        k.block(0x5f5953,x+.108,.835,z*1.021,.103,.037,.015)
        k.block(0x968875,x+.108,.849,z*1.031,.091,.009,.014)
      }
    }
    // The offside carries the driver window and service panels. Doors are
    // restricted to the nearside, the kerb side of a left-driving road.
    for(const fx of (s<0?[.42,4.81]:[])){
      k.block(0xc5bebb,fx,.328,z*1.059,1.397,.048,.083)
      k.block(0xf1ab22,fx,.392,z*1.079,1.273,.023,.031)
      for(const a of [-1,1]){
        k.block(0x353637,fx+a*.691,1.332,z*1.055,.039,1.961,.022)
        k.block(0xefb518,fx+a*.461,1.203,z*1.062,.019,1.45,.012)
        k.block(0x8d8987,fx+a*.306,.946,z*1.056,.547,.026,.016)
        k.block(0xf7f1ce,fx+a*.31,1.547,z*1.058,.27,.102,.016)
      }
    }
    if(s>0){
      k.block(0x151a1f,5.069,1.65,z*1.008,1.4,1.297,.044)
      k.block(metal,5.085,1.661,z*1.034,1.277,1.111,.018)
      k.block(0x675e51,5.197,1.663,z*1.05,.019,1.05,.01)
    }
    k.block(rim,-5.204,1.546,z*1.014,1.137,1.411,.031)
    for(let j=0;j<15;j++)k.block(0x545354,-5.226,1.007+j*.078,z*1.035,.998,.022,.021)
    // Light wells and carriage rails seen under the windows.
    for(const h of [1.619,3.468]){
      for(let j=0;j<8;j++){
        const x=-4.439+j*1.273
        if(h<2&&(x<-4.39||s<0&&[0,4.81].some(q=>Math.abs(x-q)<.97)))continue
        k.block(0x161d24,x,h,z*1.014,.106,1.16,.028)
        if(j%3!==1)k.block(0xa88552,x+.132,h-.003,z*1.012,.018,.963,.016)
        if(j%3===1||j===6){
          const a=x-.451
          passenger(k,a,h,z,(j+(h>2?3:0)+(s>0?5:1))%8)
        }
      }
    }
    // Route and carriage identity on the flank.
    const side=gridCanvas(1152,218)
    side.fillStyle='#101416';side.fillRect(0,0,1152,218)
    word(side,number,177,116,281,'bold 187px Arial','#ffb847')
    word(side,label,721,76,777,'bold 114px sans-serif','#ffc05b')
    word(side,english,717,169,743,'bold 52px Arial','#ffbd53')
    face(root,side,[2.024,.385],[2.934,2.492,z*1.033],faceAt)
    const fleet=gridCanvas(992,104)
    word(fleet,blue?'海 濱 線    H A R B O U R    L I N E':amber?'天 星    S T A R   F E R R Y':'九 龍    K O W L O O N',496,58,912,'bold 83px sans-serif',amber?'#742e2b':'#f7efd7')
    face(root,fleet,[2.489,.276],[-2.349,2.529,z*1.032],faceAt)
    k.line(trim,[5.235,4.105,s*1.135],[5.579,2.789,s*1.194],.068)
  }
  k.block(0x15191e,-5.995,3.416,0,.065,1.276,2.132)
  k.block(metal,-6.033,3.457,0,.021,1.085,1.937)
  const rear=gridCanvas(245,133)
  rear.fillStyle='#121519';rear.fillRect(0,0,245,133)
  word(rear,number,122,69,225,'bold 126px sans-serif','#ffab2d')
  face(root,rear,[.621,.315],[-6.063,2.549,.647],-Math.PI*.5)
  for(const s of [-1,1]){
    k.block(rim,-6.029,1.006,s*1.052,.071,.99,.251)
    for(const [h,c] of [[1.306,0xe43221],[1.116,0xfdbc3f],[.917,0xc9bfae],[.713,0xff2218]]){
      k.orb(c,-6.065,h,s*1.05,.047,.081,.082)
      if(h>1.28||h<.72)k.lit(c,-6.116,h,s*1.05,.015,.08,.09)
    }
    k.lit(0xf63c27,-5.923,4.104,s*.893,.066,.048,.19)
    k.line(0x343636,[5.749,2.527,s*1.081],[6.212,2.422,s*1.485],.025)
    k.form(new RoundedBoxGeometry(.148,.524,.217,3,.059),0x252527,[6.203,2.183,s*1.473])
    k.block(metal,6.122,2.183,s*1.473,.016,.445,.174)
  }
}

export function miniDetails(root:T.Group,k:Kit,top:number){
  for(const s of [-1,1]){
    const yaw=s===1?0:Math.PI
    const z=s*1.028
    for(const x of [-1.974,1.963])arch(k,x,z,.455)
    const band=gridCanvas(1984,86)
    word(band,'公 共 小 型 巴 士   1 9 座 位      PUBLIC LIGHT BUS   19 SEATS',992,46,1945,'bold 79px sans-serif','#fff7e0')
    face(root,band,[5.584,.203],[-.122,2.418,.995*s],yaw)
    for(const x of [-2.869,-1.36,.41,1.342,2.642]){
      k.block(0x454039,x,.805,z,.009,.804,.027)
    }
    k.block(top,-2.495,.689,z,.125,.083,.038)
    k.block(0x373535,2.173,1.098,z*1.031,.174,.052,.022)
    k.block(0xb2a789,-3.48,.461,.646*s,.04,.069,.414)
    k.lit(0xed361e,-3.5,.944,.864*s,.01,.176,.128)
    k.block(0xd4d5c4,-3.502,.819,.864*s,.016,.072,.121)
    k.lit(0xff9924,-3.503,.71,.864*s,.015,.078,.114)
    for(let j=0;j<5;j++){
      const x=j*.936-2.19
      if(s<0&&Math.abs(x-.959)<.588)continue
      if((j+(s>0?1:2))%3>0)passenger(k,x,1.837,z,(j*3+(s>0?1:3))%8)
      else k.orb(0x373a42,x,1.569,z*1.018,.12,.169,.02)
    }
  }
  k.block(0x343131,-3.511,2.008,0,.065,.044,1.585)
  k.line(0x222023,[-3.509,1.534,-.57],[-3.542,1.798,-.13],.017)
}

function passenger(k:Kit,x:number,y:number,z:number,i:number){
  const s=Math.sign(z)
  const shade=[0x272833,0x4e4140,0x222428,0x333839,0x414149][i%5]
  const hair=i%4===1?0x393432:0x191c23
  const dx=.026*(i%5)-.024
  const face=y-.069+(i%3)*.041
  const side=z+s*.018
  k.orb(0x32373e,x-.123,y-.19,side,.098,.184,.021)
  k.orb(shade,x-.038,face-.242,side,.144,.169,.019)
  k.orb(shade,x+.008,face-.2,side,.124,.099,.018)
  k.orb(hair,x+dx,face,side,.097,.112,.018)
  k.orb(0x72594b,x+dx+.053,face-.026,side+s*.006,.049,.074,.017)
  k.orb(hair,x+dx+.005,face+.043,side+s*.014,.094,.076,.011)
  if(i%4===1)k.orb(hair,x+dx-.075,face-.052,side,.07,.142,.016)
  k.block(0x363e47,x-.094,y-.319,side+s*.012,.238,.081,.035)
}
