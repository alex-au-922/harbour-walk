import { box } from '../model'
import * as T from 'three'
import { Bay, artwork } from './kiosksKit'
import { pierBoard, pierPoster, sign } from './kiosksArt'
import { pierLevel } from './pierPassage'
import { ticketLine } from './terminalFloor'
import { boardingRow, foldedGate, hallLevel, type TerminalDeck, type TerminalSign } from './terminal'

export const pine=0x134f42, jade=0x267660, pale=0xf0efe5, steel=0xc6cfcb, yellow=0xf6c143
const black=0x202e2e, olive=0x828831
const oval=new T.SphereGeometry(.5,10,7)
const hoop=new T.TorusGeometry(1,.048,4,20)
const boarding=sign('先 落 後 上','LET PASSENGERS ALIGHT FIRST','#145644','#fefae2',528,115)
const warning=artwork(224,252,(c,w,h)=>{
  c.fillStyle='#f4edde';c.fillRect(0,0,w,h)
  c.fillStyle='#a9181b';c.fillRect(7,7,w-14,h-14)
  c.textAlign='center';c.fillStyle='#ffffff'
  c.font='bold 34px "PingFang HK",sans-serif';c.fillText('警　告',112,47)
  c.font='bold 19px "PingFang HK",sans-serif'
  for(const [i,t] of ['吊板或會猛烈搖晃','在此危險情況下','乘客切勿踏上吊板'].entries())c.fillText(t,112,78+i*27)
  c.font='bold 23px Arial';c.fillText('W A R N I N G',112,165)
  c.font='bold 15px Arial'
  for(const [i,t] of ['DO NOT STEP ON A','MOVING GANGPLANK','WHEN THE FERRY ROLLS'].entries())c.fillText(t,112,189+i*20,187)
})
const machine=artwork(214,234,(c,w,h)=>{
  c.fillStyle='#ebe1b0';c.fillRect(0,0,w,h)
  c.fillStyle='#112a3b';c.textAlign='center';c.font='bold 25px "PingFang HK",sans-serif';c.fillText('天 星 小 輪',107,33)
  c.font='bold 18px Arial';c.fillText('STAR FERRY',107,57)
  c.fillStyle='#164663';c.fillRect(10,70,88,134)
  c.fillStyle='#b32a25';c.fillRect(101,70,103,74)
  c.fillStyle='#eba843';c.fillRect(101,149,103,55)
  c.fillStyle='#ffffff';c.font='bold 17px Arial';c.fillText('TOKENS',54,96)
  c.font='bold 20px "PingFang HK",sans-serif';c.fillText('代幣',54,125);c.fillText('請投幣',153,102)
  c.font='bold 14px Arial';c.fillText('COINS',153,126)
  for(let j=0;j<4;j++)c.fillRect(20,143+10*j,67-j*6,3)
  c.fillStyle='#223932';c.font='bold 16px Arial';c.fillText('↓',153,180)
})
const fare=sign('售 票 機','TOKEN MACHINE','#127591','#fffef0',252,78)
const card=sign('拍 卡','TAP','#163956','#f9dd6e',96,88)
const tap=sign('入 閘','ENTRY','#195449','#fefce9',174,78)
const returnSign=sign('出 口','EXIT','#174d3f','#fefce9',184,76)
export const mapPanel=artwork(492,223,(c,w,h)=>{
  c.fillStyle='#f2eedf';c.fillRect(0,0,w,h)
  c.fillStyle='#16544a';c.fillRect(0,0,w,68)
  c.fillStyle='#fff3ca';c.font='bold 29px "PingFang HK",sans-serif';c.fillText('維多利亞港　渡輪航線',18,43)
  c.fillStyle='#aed4da';c.fillRect(0,69,w,82)
  c.beginPath();c.moveTo(72,112);c.lineTo(w-72,112);c.lineWidth=5;c.strokeStyle='#15574d';c.stroke()
  for(const x of [72,w-72]){
    c.beginPath();c.arc(x,112,12,0,Math.PI*2);c.fillStyle='#ab3222';c.fill()
    c.textAlign='center';c.fillStyle='#112c31';c.font='bold 24px "PingFang HK",sans-serif'
    c.fillText(x<100?'尖沙咀':'中環',x,183)
    c.font='bold 14px Arial';c.fillText(x<100?'TSIM SHA TSUI':'CENTRAL',x,206)
  }
})
const boardings=new Map<string,ReturnType<typeof pierBoard>>()
export function heading(sign:TerminalSign,deck:TerminalDeck,arrow='↑',width=640){
  const key=sign+deck+arrow+width
  if(!boardings.has(key)){
    const north=sign===1,up=deck==='upper'
    boardings.set(key,pierBoard((north?'往中環':'往尖沙咀')+(up?'（上層）':'（下層）'),
      'To '+(north?'Central':'Tsim Sha Tsui')+(up?'  /  Upper Deck':'  /  Lower Deck'),arrow,width,112))
  }
  return boardings.get(key)!
}

export function lightBar(b:Bay,x:number,y:number,z:number,w=1.5){
  b.block(0x898f87,x,y,z,w+.16,.093,.214,1)
  for(const dz of [-.057,.057])b.light(0xfffbe6,x,y-.061,z+dz,w,.039,.045)
  b.glow(x,y-.1,z,1.7,.12)
}

export function tactile(b:Bay,x:number,y:number,z:number,length:number,ink:number,across=false,tilt=0){
  for(let j=0;j<4;j++){
    const d=(j-1.5)*.081
    b.form(box,ink,x+(across?0:d),y+.018,z+(across?d:0),
      across?length:.041,.012,across?.041:length,0,0,tilt,false)
  }
}

export function gates(b:Bay,bank:TerminalSign,deck:TerminalDeck){
  const {x,z,side}=ticketLine(bank,deck)
  const y=bank>0&&deck==='lower'?pierLevel:hallLevel(bank,deck)
  // There is a wide central passage in addition to the tripod turnstiles.
  for(const off of [-2.14,-1,1,2.14]){
    const a=x+off
    b.block(steel,a,y+.469,z,.332,.938,1.244,1)
    b.block(black,a,y+.052,z,.357,.103,1.26)
    b.block(0x607881,a,y+.965,z,.35,.098,1.26,1)
    b.block(0x182f38,a,y+1.063,z+.34,.28,.146,.393)
    b.trim(yellow,a,y+1.136,z+.351,.242,.026,.297)
    b.print(card,a,y+1.069,z+.539,.161,.106)
    b.block(black,a,y+.72,z+.629,.249,.245,.052)
    for(const s of [-1,1])b.light(0x71ff90,a+s*.043,y+.726,z+.66,.037,.119,.018)
    b.print(tap,a,y+.475,z+.631,.251,.121)
    b.print(returnSign,a,y+.689,z-.633,.249,.102,Math.PI)
    if(Math.abs(off)<2)continue
    const sense=Math.sign(off)
    for(let j=0;j<3;j++){
      const r=j*2*Math.PI/3
      b.rod(steel,[a-sense*.15,y+.77,z],[a-sense*.81,y+.77+.424*Math.sin(r),z+.424*Math.cos(r)],.034)
    }
  }
  for(const s of [-1,1]){
    const d=x+s*side
    b.tube(steel,d,y+.526,z,.047,1.043,1)
    for(const h of [.19,.66,1.02])b.rod(steel,[x+s*2.16,y+h,z],[d,y+h,z],.028)
    b.rod(steel,[x+s*1.54,y+2.62,z],[x+s*1.54,y+2.96,z],.023)
  }
  b.block(0x2b3a3b,x,y+2.393,z,4.04,.647,.147)
  b.print(heading(bank,deck),x,y+2.396,z+.078,3.943,.58)
  b.print(returnSign,x,y+2.394,z-.078,1.31,.512,Math.PI)
  lightBar(b,x,y+2.794,z+.45,2.5)
  // Recessed token vending machines with a steel hood and collection tray.
  const a=x+side-.51
  b.block(0xe8e7d7,a,y+.882,z+2.06,.783,1.761,.51)
  b.block(0x3a494a,a,y+.08,z+2.06,.796,.159,.527)
  b.block(0x656b63,a,y+1.748,z+2.06,.79,.063,.573,1)
  b.print(machine,a,y+1.334,z+2.322,.682,.717)
  b.block(black,a,y+.819,z+2.329,.556,.119,.035)
  b.trim(steel,a,y+.732,z+2.36,.585,.055,.129,1)
  b.print(fare,a,y+.454,z+2.321,.641,.214)
  b.block(0x375049,x-side+.54,y+1.395,z+.53,1,.64,.072)
  b.print(mapPanel,x-side+.54,y+1.395,z+.57,.955,.571)
}

export function waitingSeats(b:Bay,bank:TerminalSign,x:number,y:number,z:number,s:number){
  // Shell chairs at Tsim Sha Tsui and dark slatted timber at Pier 7.
  const north=bank===1,frame=north?0xdfe4dc:0x292929
  b.block(frame,x,y+.34,z,.116,.092,3.13,1)
  for(const d of [-1.22,0,1.22]){
    b.block(frame,x,y+.172,z+d,.084,.34,.072,1)
    b.trim(frame,x,y+.026,z+d,.487,.054,.096,1)
    b.trim(frame,x-s*.25,y+.57,z+d,.063,.546,.052,1)
  }
  if(north)for(let j=0;j<6;j++){
    const t=z+(j-2.5)*.516
    b.form(oval,olive,x,y+.438,t,.542,.111,.501,0,0,0,true)
    b.form(oval,olive,x-s*.214,y+.653,t,.492,.545,.096,0,Math.PI*.5,-.163*s,true)
  }else{
    for(let j=0;j<6;j++){
      b.trim(0x543727,x+(j-2.5)*.079,y+.427,z,.069,.051,3.12,2)
      b.trim(0x43332c,x-s*(.236+j*.012),y+.503+j*.069,z,.043,.055,3.12,2)
    }
    for(const d of [-1.5,0,1.5]){
      b.rod(black,[x+s*.187,y+.436,z+d],[x+s*.187,y+.633,z+d],.025)
      b.rod(black,[x+s*.187,y+.633,z+d],[x-s*.27,y+.633,z+d],.025)
    }
  }
}

export function wallFan(b:Bay,x:number,y:number,z:number,s:number){
  const a=s*Math.PI/2
  b.trim(black,x-s*.191,y+.033,z,.339,.076,.07)
  for(const r of [.102,.197,.266])b.form(hoop,black,x+s*.051,y,z,r,r,r,0,a)
  for(let j=0;j<4;j++){
    const t=j*Math.PI/4,dy=Math.cos(t)*.261,dz=Math.sin(t)*.261
    b.rod(black,[x+s*.069,y-dy,z-dz],[x+s*.069,y+dy,z+dz],.007,0)
  }
  for(let j=0;j<3;j++){
    const t=j*Math.PI*2/3
    b.form(oval,0x404a48,x,y+.128*Math.cos(t),z+.128*Math.sin(t),.034,.224,.109,0,0,t)
  }
  b.form(oval,0x999589,x+s*.07,y,z,.067,.111,.111)
}

export function gateLeaves(b:Bay,x:number,y:number,z:number,north:boolean){
  // Hinged mesh leaves are folded back against the two side rails.
  for(const s of [-1,1]){
    const t=z+s*foldedGate
    b.tube(pine,x,y+.882,t,.068,1.765)
    for(const h of [.122,1.64])b.block(pine,x+.57,y+h,t,1.16,.057,.049)
    for(let j=0;j<11;j++)b.trim(pine,x+.081+j*.103,y+.883,t,.018,1.511,.019)
    b.rod(pine,[x,y+.122,t],[x+1.1,y+1.624,t],.019,0)
    b.block(pale,x+.63,y+.822,t,.683,.791,.052)
    for(const dir of [-1,1])b.print(warning,x+.63,y+.822,t+dir*.032,.649,.757,dir>0?0:Math.PI)
  }
  b.block(pine,x,y+2.47,z,.143,.571,2.818)
  b.print(boarding,x+.078,y+2.47,z,2.675,.469,Math.PI/2)
  b.print(returnSign,x-.078,y+2.47,z,1.145,.472,-Math.PI/2)
  if(!north)return
  // The light box is deliberately offset from the side opening.
  b.block(pine,10.35,y+.597,boardingRow-2.63,1.73,1.192,.723)
  b.block(0xccccc1,10.35,y+1.994,boardingRow-2.63,1.33,1.951,.627)
  b.block(black,10.35,y+1.741,boardingRow-2.2,2.36,1.247,.175)
  b.print(pierPoster,10.35,y+1.741,boardingRow-2.105,2.281,1.168)
}
