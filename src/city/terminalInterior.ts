import {clockSite} from './waitingClock.ts'
import {gateLamps} from './boardingSignals.ts'
import {sevenGroundShader} from './pierSevenGround.ts'
import { wanChaiHalls, wanChaiRamp } from './wanChai'
import { galleryNear, galleryFar, sevenGallery, sevenGalleryLevel, openingNear, openingFar, sevenTip as tip } from './pierBridge'
import * as T from 'three'
import { box, joint } from '../model'
import type { Atlas } from './atlas'
import { Arcade, Bay } from './kiosksKit'
import { pierPoster, sign as plate } from './kiosksArt'
import { pierLevel, pierUpper } from './pierPassage'
import { centralStreet, streetKerb, streetEdge, kerbLevel, centralLobby, centralLink, centralFlightTop, centralFlightFoot, centralRampFoot,
  promenadeStart, promenadeEnd, promenadeDrop, galleryStart, galleryEnd, rightGate, rightDoor, boardingGate, boardingRow, bridgeLevel, hallLevel, rampDivider, rampInside, rampOutside, rampEnd, rampLevel, rampStart, terminalFrame,
  type TerminalDeck, type TerminalSign } from './terminal'
import { apronBack, apronLeft, apronRight, apronSide, centralApronFloor, centralAxis, centralFloor, centralStair } from './terminalFloor'
import { gates, gateLeaves, heading, lightBar, mapPanel, waitingSeats, wallFan, tactile,
  pine, jade, pale, yellow, steel } from './terminalFurniture'

const wood=0x805b41,cream=0xede3cf,red=0xb73029,slate=0x35433e,dark=0x213337
const exit=plate('出 口　↑','EXIT','#125747','#fffdeb',212,84)
const step=plate('小 心 上 落','MIND THE STEP','#ffcc3d','#242b2d',324,92)
const pier=plate('中 環 七 號 碼 頭','CENTRAL PIER No. 7','#1a5041','#fff5db',604,103)

// Square ceramic tiles at Central, coarser terrazzo on the older pier.
// Local lamp pools, grout and a grazing reflection share a single draw.
function tileMaterial(north:boolean){
  return new T.ShaderMaterial({
    vertexShader:`
      varying vec3 p;
      varying vec3 eye;
      void main(){
        vec4 q=instanceMatrix*vec4(position,1.);
        p=q.xyz;
        vec4 w=modelMatrix*q;
        eye=cameraPosition-w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec3 eye;
      ${north?'':sevenGroundShader}
      float grain(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));}
      void main(){
        vec2 q=p.xz/${north?'.52':'.24'};
        vec2 cell=floor(q);
        vec2 dist=min(fract(q),1.-fract(q));
        vec2 aa=max(vec2(.002),fwidth(q));
        vec2 line=(1.-smoothstep(vec2(0.),aa+.013,dist))*min(vec2(1.),.026/aa);
        float grout=max(line.x,line.y);
        float fleck=grain(floor(p.xz*234.))*(1.-smoothstep(.08,.45,max(aa.x,aa.y)));
        float light=cos(p.z*1.57)*.037+.078*pow(1.-abs(normalize(eye).y),4.);
        float side=min(abs(p.x-6.57),abs(p.x-14.26));
        float base=.91+.075*grain(cell)+.055*fleck+light-.14/(1.+2.*side);
        vec3 stone=vec3(${north?'.548,.536,.492':'.668,.657,.602'})*(1.-.34*grout);
        ${north?'':'if(p.y<6.25&&p.z>45.&&p.z<=73.6)stone=sevenEntry(p.xz,.1344*max(aa.x,aa.y),stone);'}
        gl_FragColor=vec4(stone*base,1.);
      }`
  })
}

type Floor=(x:number,y:number,z:number,w:number,d:number,tilt?:number,roll?:number)=>void
function tiles(site:Arcade,tile:T.Material):Floor{
  return (x,y,z,w,d,tilt=0,roll=0)=>site.shell.form(box,tile,[x,y-.097,z],[w,.209,d],[tilt,0,roll])
}
function strip(b:Bay,ink:number,x:number,y:number,z:number,width:number,height:number,length:number,angle=0,tilt=0){
  b.form(box,ink,x,y,z,width,height,length,0,angle,tilt,false)
}

// Viewed from the lower pontoon, the upper landing is the ceiling.
// Fix the brackets and the recessed twin tubes to the underside of its
// 151 mm slab. Nothing projects below the existing doorway lintel.
function boardingSoffit(b:Bay,upper:number){
  const face=upper-.072-.151/2
  for(const x of [2.672,3.747,4.822,5.897]){
    b.block(0x506961,x,face-.024,-.095,.045,.05,3.09)
    b.block(0x93a49a,x,face-.049,-.095,.105,.016,3.09)
    for(const z of [-1.474,-.956,-.438,.08,.598,1.116,1.328])
      b.tube(steel,x,face-.059,z,.013,.01,1)
  }
  for(const z of [-1.032,.842]){
    b.trim(0x3e4e49,4.235,face-.003,z,3.732,.008,.048)
    b.trim(0x87998f,4.235,face-.008,z,3.732,.009,.023,1)
  }
  // Leave the landing light out of the opening onto the moving vessel.
  b.block(0x40514b,3.212,face-.025,-.095,.232,.053,1.455)
  b.block(0xa9b5ac,3.212,face-.051,-.095,.205,.018,1.396,1)
  for(const x of [3.165,3.259])b.light(0xfff2ce,x,face-.065,-.095,.049,.023,1.284)
  for(const z of [-.762,.572])b.trim(slate,3.212,face-.061,z,.21,.032,.056)
  // The narrower hinged plank carries its own two red channel sections.
  const plank=upper-.043-.091/2
  for(const z of [-.742,.742]){
    b.block(0x83382f,1.188,plank-.022,z,2.317,.046,.046)
    b.block(0xbf5241,1.188,plank-.045,z,2.317,.015,.098)
  }
  for(const x of [.163,.684,1.205,1.726,2.247])
    b.trim(0x933d32,x,plank-.012,0,.037,.026,1.452)
}

// Reflect shell and fine parts into the same instance batches. Reverse the
// decal width explicitly so the opposite side still reads left to right.
class OppositeBay extends Bay {
  constructor(site:Arcade,private span:number){super(site,0,0,0,1,0)}
  override point(x:number,y:number,z:number){return super.point(this.span-x,y,z)}
  override print(...args:Parameters<Bay['print']>){args[4]=-args[4];super.print(...args)}
  override form(...args:Parameters<Bay['form']>){if(args[9])args[9]=-args[9];super.form(...args)}
}
function boardingRamp(b:Bay,sign:TerminalSign,deck:TerminalDeck,right=false){
  const y=hallLevel(sign,deck),end=bridgeLevel(deck)
  const length=Math.hypot(y-end,rampEnd-rampStart),tilt=Math.atan2(y-end,rampEnd-rampStart)
  const z=(rampStart+rampEnd)/2,h=(y+end)/2
  const level=(t:number)=>rampLevel(sign,deck,t)
  const top=(boardingRow-1.42+rampStart)/2
  b.block(0x7e8277,4.48,y-.079,top,4.23,.164,rampStart-boardingRow+1.44)
  b.block(0x667571,4.235,end-.072,-.095,3.77,.151,3.131)
  for(const [x,width,colour] of [[4.773,2.692,red],[2.904,1.046,yellow]]){
    strip(b,colour,x,h-.062,z,width,.129,length+.038,0,tilt)
  }
  // An unpainted steel soffit and cross-members carry the upper walkway.
  if(deck==='upper'){
    boardingSoffit(b,end)
    strip(b,0x737f79,4.252,h-.139,z,3.763,.049,length+.042,0,tilt)
    for(let i=0;i<8;i++){
      const t=rampStart+(i+.5)*(rampEnd-rampStart)/8
      strip(b,pine,4.252,level(t)-.179,t,3.703,.045,.085,0,tilt)
    }
  }
  // Grooved, dual-colour steel ramp with one narrow lane for arrivals.
  const grooves=Math.round(length/.255)
  for(let j=0;j<grooves;j++){
    const t=rampStart+(j+.5)*(rampEnd-rampStart)/grooves
    b.trim(0x462b27,4.255,level(t)+.012,t,3.708,.014,.021,0,0,tilt)
  }
  for(let j=0;j<=8;j++){
    const t=rampStart+.12+(rampEnd-rampStart-.24)*j/8
    b.tube(yellow,rampDivider,level(t)+.465,t,.025,.917)
  }
  b.rod(yellow,[rampDivider,y+.926,rampStart],[rampDivider,end+.926,rampEnd],.037,0)
  for(const x of [rampInside,rampOutside]){
    for(let j=0;j<=8;j++){
      const t=rampStart+(rampEnd-rampStart)*j/8
      b.block(pine,x,level(t)+.507,t,.101,1.065,.101)
    }
    for(const v of [.14,.36,.56,.77,1.04]){
      strip(b,v>1?jade:pine,x,h+v,z,.075,v>1?.083:.043,length+.038,0,tilt)
    }
    b.block(slate,x,y+.088,rampStart,.158,.192,.332,1)
    b.block(slate,x,end+.088,rampEnd,.158,.192,.332,1)
  }
  for(const t of [boardingRow-1.32,rampStart-.07])b.block(yellow,4.476,y+.017,t,4.109,.019,.067)
  for(let j=0;j<8;j++){
    const d=2.61+j*.505
    for(const s of [-1,1])b.trim(yellow,d,y+.018,top,.044,.013,.68,0,s*.798)
    b.trim(0x2c3530,4.393,y+.018,rampStart-.08-j*.088,3.936,.012,.026)
  }
  b.block(pine,4.424,y+.513,boardingRow-1.39,4.15,1.051,.097)
  b.block(pine,2.41,y+.515,top,.092,1.052,3.086)
  b.block(steel,2.413,y+1.076,top,.09,.071,3.09,1)
  // The lower pontoon roof is the actual upper deck. Keep an open gap
  // through the outer railing where the moving ship's door meets the plank.
  for(const s of [-1,1]){
    const t=s*.932
    b.block(0x5c8191,2.423,end+1.105,t,.165,2.243,.128)
    b.block(0x3b6690,2.39,end+.26,s*1.155,.091,.512,.443)
    b.rod(steel,[2.39,end+.912,t],[.08,end+.912,t],.028)
    b.rod(steel,[2.39,end+.302,t],[.08,end+.302,t],.025)
    b.rod(steel,[.12,end+.029,t],[.12,end+.948,t],.026)
  }
  b.block(0xbe4636,1.236,end-.043,0,2.502,.091,1.801)
  for(let j=0;j<13;j++){
    const d=.11+j*.189
    b.block(j%2?0xced2c9:yellow,d,end+.012,0,.055,.015,1.721,j%2?1:0)
  }
  b.block(0x48808a,4.257,end+.531,1.415,3.821,1.073,.094)
  b.block(steel,4.257,end+1.056,1.415,3.86,.076,.107,1)
  b.block(jade,4.248,end+1.511,1.373,2.394,.517,.056)
  b.print(heading(sign,deck,right?'←':'→'),4.248,end+1.511,1.34,2.324,.458,Math.PI)
  b.block(pine,2.427,end+2.124,0,.149,.213,2.67)
  b.print(step,2.507,end+2.122,0,.897,.184,Math.PI/2)
  for(const d of [-1.31,1.31]){
    b.block(0x767e81,6.062,end+1.24,d,.138,2.492,.127)
    b.block(0x767e81,2.428,end+2.322,d,.138,.303,.127)
  }
  b.block(pine,6.095,end+.546,-.141,.094,1.092,3.181)
  if(deck==='upper'){
    b.block(0x718377,4.35,end+2.513,-.09,4.109,.12,3.395)
    lightBar(b,4.322,end+2.345,-.2,1.195)
  }
}

// The arc at the head of the hall is built from individually framed lights.
function windowEnd(b:Bay,y:number,north:boolean){
  if(!north){
    // Pier 7 has a straight glazed end with a low steel guard.
    const z=boardingRow-4.16
    b.block(cream,10.35,y+.216,z,7.667,.432,.111)
    b.block(cream,10.35,y+2.777,z,7.667,.387,.131)
    for(const x of [6.56,14.14])b.block(cream,x,y+1.488,z+1.356,.109,2.987,2.769)
    for(let i=0;i<5;i++){
      const x=6.592+i*1.881
      b.block(steel,x,y+1.485,z,.047,2.206,.064,1)
      for(const h of [.62,2.38])b.trim(dark,x,y+h,z+.037,.116,.063,.012)
      if(i<4)b.glass(x+.94,y+1.485,z,1.848,2.19,0)
    }
    for(const h of [.449,1.028,2.565])b.rod(steel,[6.55,y+h,z+.04],[14.15,y+h,z+.04],.031)
    return
  }
  const steps=10
  const point=(j:number)=>{
    const a=(j/steps-.5)*Math.PI
    return [10.35+3.84*Math.sin(a),boardingRow-1.5-2.736*Math.cos(a)]
  }
  for(let i=0;i<steps;i++){
    const [x,z]=point(i),[a,t]=point(i+1),u=(x+a)/2,v=(z+t)/2
    const angle=-Math.atan2(t-z,a-x),w=Math.hypot(a-x,t-z)
    b.block(north?jade:0x687e80,u,y+.449,v,w+.032,.904,.103,0,angle)
    b.block(pale,u,y+2.756,v,w+.036,.426,.112,0,angle)
    b.block(north?pine:steel,x,y+1.754,z,.067,1.736,.079,1,angle)
    for(const h of [.924,2.147,2.573])b.block(north?pine:steel,u,y+h,v,w+.054,.049,.071,1,angle)
    b.glass(u,y+1.739,v,w-.043,1.604,angle)
  }
}

function waitingRoom(b:Bay,other:Bay,floor:Floor,sign:TerminalSign,deck:TerminalDeck){
  const north=sign>0,y=hallLevel(sign,deck),h=2.96
  const slope=north&&deck==='lower',nose=boardingRow-4.29
  if(slope){
    const rise=pierLevel-y,run=galleryStart-galleryEnd,tilt=-Math.atan2(rise,run)
    const z=(galleryStart+galleryEnd)/2,length=Math.hypot(rise,run)
    floor(10.35,y,(galleryEnd+nose)/2,7.713,galleryEnd-nose+.02)
    floor(10.35,(y+pierLevel)/2,z,7.713,length+.027,tilt)
    floor(10.35,pierLevel,16.063,7.713,1.137)
    tactile(b,9.55,(y+pierLevel)/2,z,length,0xdac17a,false,tilt)
    tactile(b,9.55,pierLevel,16.063,1.137,0xdac17a)
    for(const x of [7.232,13.497]){
      b.rod(steel,[x,y+.95,galleryEnd],[x,pierLevel+.95,galleryStart],.04)
      for(const t of [0,.5,1])b.tube(steel,x,y+.477+rise*t,galleryEnd+run*t,.033,.95)
    }
  }else floor(10.35,y,(16.51+nose)/2,7.713,16.51-nose)
  b.block(pale,10.35,y+h+.121,(16.55+nose)/2,7.97,.24,16.98-nose)
  b.block(pale,4.462,y+h+.063,boardingRow+.032,4.35,.122,3.1)
  windowEnd(b,y,north)
  for(const side of [-1,1]){
    const x=side<0?6.533:14.161
    const back=boardingRow+1.42,len=16.56-back,z=(back+16.56)/2
    const a=-side*Math.PI/2
    b.block(north?jade:0x8d9d9b,x,y+.469,z,.113,.947,len)
    b.block(north?pine:steel,x,y+.961,z,.142,.068,len,1)
    b.block(pale,x,y+2.798,z,.149,.365,len)
    if(deck==='lower'){
      const rise=hallLevel(sign,'upper')-y-h
      b.block(north?0xdee1d6:cream,x,y+h+rise/2,z,.184,rise+.038,len)
      b.block(jade,x,y+h+.046,z,.201,.128,len)
    }
    if(!north&&side>0){
      b.block(cream,x,y+1.76,z,.126,1.827,len)
      for(let i=0;i<4;i++){
        const t=boardingRow+5.35+(7-i*2)*3.9
        b.block(wood,x-.108,y+1.703,t,.072,1.249,2.473,2)
        b.print(i%2?mapPanel:pierPoster,x-.15,y+1.703,t,2.379,1.135,a)
      }
    }
    b.block(steel,x,y+2.199,z,.071,.037,len,1)
    for(let i=0;i<10;i++){
      const t=back+(i+.5)*len/10
      b.glass(x,y+1.764,t,len/10-.068,1.584,a)
      b.block(pine,x,y+1.767,t,.065,1.679,.048)
    }
    for(let j=0;j<8;j++){
      const t=boardingRow+3.4+j*3.9
      const n=x-side*.127
      if(north){
        b.block(pale,n,y+1.508,t,.297,3.007,.419)
        b.block(jade,n,y+.561,t,.309,1.121,.443)
        b.trim(pine,n,y+.052,t,.339,.106,.464)
      }else{
        b.tube(cream,n,y+1.47,t,.222,2.975)
        b.tube(slate,n,y+.187,t,.238,.37,1)
      }
      if(!slope||j<6)waitingSeats(b,sign,n-side*.491,y,t+1.884,-side)
      if(j%2===0)wallFan(b,n-side*.465,y+2.211,t,-side)
      if((side<0||north)&&j===(side>0?4:1)){
        b.block(slate,n,y+1.619,t+1.895,.21,.777,1.451)
        b.print(pierPoster,n-side*.114,y+1.619,t+1.895,1.396,.723,a)
      }
    }
  }
  for(let j=0;j<10;j++){
    const t=boardingRow-.53+j*3.86
    b.block(north?0xccccbd:wood,10.35,y+2.844,t,7.626,.246,.173)
    lightBar(b,9.64,y+2.725,t+.62,1.517)
    for(const x of [7.21,13.49])b.trim(steel,x,y+2.796,t+.096,.068,.065,3.957,1)
  }
  if(!north)for(let i=0;i<116;i++)b.trim(wood,10.35,y+2.909,16.19-i*.316,7.622,.117,.084,2)
  const ink=north?0xdac17a:0x404949
  const guideEnd=slope?galleryEnd:16.44
  tactile(b,9.55,y,(guideEnd+boardingRow)/2,guideEnd-boardingRow,ink)
  tactile(b,10.35,y,boardingRow,6.99,ink,true)
  for(const x of [boardingGate+.38,9.55,rightGate-.38]){
    b.block(ink,x,y+.025,boardingRow,.51,.021,.471)
    for(let i=0;i<5;i++)for(let j=0;j<5;j++)b.trim(north?0xf5d273:steel,x+.088*(i-2),y+.041,boardingRow+.084*(j-2),.037,.014,.039)
  }
  for(const t of [10.3,boardingRow+6.8]){
    b.block(dark,9.6,y+2.442,t,3.46,.579,.133)
    b.print(heading(sign,deck,t>0?'↑':'← →'),9.6,y+2.445,t+.073,3.358,.518)
    b.print(exit,9.6,y+2.445,t-.073,1.328,.486,Math.PI)
    for(const x of [8.3,10.9])b.tube(steel,x,y+2.834,t,.014,.365,1)
  }
  b.tube(steel,clockSite.x,y+2.882,clockSite.z,.025,.185,1)
  b.block(dark,clockSite.x,y+2.938,clockSite.z,.201,.041,.164)
  for(const x of gateLamps.columns){
    const {z,height,width,depth}=gateLamps
    b.block(dark,x,y+height,z-.072,width+.068,depth+.068,.136)
    for(const dx of [-.51,.51])b.tube(steel,x+dx,y+2.777,z-.072,.019,.36,1)
  }
  gateLeaves(b,boardingGate,y,boardingRow,north)
  boardingRamp(b,sign,deck)
  gateLeaves(other,rightDoor(sign)-rightGate,y,boardingRow,false)
  boardingRamp(other,sign,deck,true)
  other.block(pale,4.462,y+h+.063,boardingRow+.032,4.35,.122,3.1)
  if(!north){
    const length=rightDoor(sign)-boardingGate-rightGate,x=rightGate+length/2
    floor(x,y,boardingRow,length+.02,2.86)
    b.block(pale,x,y+h+.063,boardingRow,length+.03,.122,3.1)
    tactile(b,x,y,boardingRow,length,ink,true)
    for(const side of [-1,1]){
      const z=boardingRow+side*1.398
      b.block(jade,x,y+.511,z,length,1.032,.105)
      b.block(steel,x,y+1.061,z,length,.062,.138,1)
      for(let i=0;i<=4;i++)b.block(pine,rightGate+i*length/4,y+1.986,z,.072,1.97,.072)
      for(let i=0;i<4;i++)b.glass(rightGate+(i+.5)*length/4,y+1.992,z,length/4-.068,1.82)
    }
    for(const dx of [-2.2,2.2])lightBar(b,x+dx,y+2.8,boardingRow,1.4)
  }
}

function upstairs(b:Bay,floor:Floor){
  const y=pierUpper
  floor(9.488,y,33.892,6.106,34.899)
  floor(7.747,y,52.524,9.609,2.548)
  b.block(pale,7.789,y+3.014,52.5,9.856,.198,2.778)
  b.block(pale,9.514,y+3.014,33.92,6.288,.198,34.863)
  b.block(pale,7.92,y+1.465,53.759,9.366,2.958,.154)
  b.block(jade,7.92,y+.499,53.717,9.366,.994,.154)
  b.block(pale,4.958,y+1.465,51.278,3.245,2.95,.135)
  b.block(pine,5.144,y+1.646,51.358,2.244,.655,.059)
  b.print(heading(1,'upper','→'),5.144,y+1.646,51.392,2.19,.585)
  b.block(pine,12.448,y+1.594,52.318,.125,.869,2.85)
  b.print(heading(1,'upper','←'),12.366,y+1.594,52.318,2.729,.741,-Math.PI/2)
  for(const x of [6.489,12.499]){
    const s=x<9?1:-1,len=x<9?34.82:37.342,t=16.49+len/2
    b.block(0xede9de,x,y+1.476,t,.133,2.978,len)
    b.block(jade,x+s*.046,y+.582,t,.105,1.171,len)
    b.trim(pine,x+s*.092,y+1.146,t,.093,.056,len)
    for(let i=0;i<8;i++){
      const z=18.831+i*4.261
      b.block(pale,x+s*.088,y+1.472,z,.138,2.941,.226)
      b.block(pine,x+s*.124,y+.561,z,.102,1.123,.238)
      b.block(steel,x+s*.113,y+2.761,z,.045,.066,4.266,1)
      if(i===(s>0?1:3)||i===6){
        b.block(slate,x+s*.101,y+1.789,z+1.976,.145,.863,1.573)
        b.print(pierPoster,x+s*.18,y+1.789,z+1.976,1.505,.808,s*Math.PI/2)
      }else wallFan(b,x+s*.409,y+2.222,z,s)
    }
  }
  for(let i=0;i<10;i++){
    const z=18.442+i*3.667
    b.block(cream,9.481,y+2.855,z,6.101,.16,.189)
    lightBar(b,9.499,y+2.711,z)
  }
  tactile(b,9.5,y,34.42,36.156,0xceb869)
  tactile(b,6.539,y,52.5,5.947,0xceb869,true)
  lightBar(b,5.8,y+2.713,52.418)
}

// The public gallery is level beside the flight. Carry its tiles, returns
// and soffit in the permanent model as the distant shell omits this bay.
function sevenSide(b:Bay,floor:Floor){
  const {level,left,right,start,finish,stop,entry}=sevenGallery
  const x=(left-.06+start)/2,z=(stop+openingFar)/2,w=start-left+.06,d=openingFar-stop+.12
  floor(x,level,z,w,d)
  b.block(cream,x,13.66,z,w,.08,d)
  for(const t of [52.1,56.2,60.3])lightBar(b,x,13.56,t,.87)
  for(const side of [left,right]){
    const end=side===left?openingFar:openingNear,run=end-stop,count=Math.ceil(run/1.6)
    for(let i=0;i<=count;i++)b.block(pine,side,level+.536,stop+run*i/count,.072,1.073,.072)
    for(const h of [.12,.43,.74,1.06])
      b.block(h>1?jade:pine,side,level+h,(stop+end)/2,.068,h>1?.078:.042,run)
  }
  b.block(pine,right,level+.536,openingFar,.072,1.073,.072)
  for(const t of [stop,openingFar]){
    for(const h of [.12,.43,.74,1.06])
      b.block(h>1?jade:pine,(left+right)/2,level+h,t,right-left,h>1?.078:.042,.068)
  }

  // Rotate about the top of the tile slab so the seams meet both floors.
  const rise=level-centralLink,run=finish-start,tilt=Math.atan2(rise,run)
  const mid=(start+finish)/2,depth=openingFar-openingNear
  floor(mid-.1045*Math.sin(tilt),sevenGalleryLevel(mid)+.1045*(1-Math.cos(tilt)),
    entry,Math.hypot(rise,run),depth,0,-tilt)
  // Keep the rail ends clear of the parallel route on the landing.
  const span=tip-start,centre=(start+tip)/2
  const jamb=13.57-sevenGalleryLevel(10.053)
  for(const t of [openingNear,openingFar]){
    b.block(cream,10.053,13.57-jamb/2,t,.107,jamb,.106)
    b.block(pine,tip,sevenGalleryLevel(tip)+.535,t,.072,1.07,.072)
    for(const h of [.12,.56,1.06]){
      b.block(h>1?steel:pine,(start+right)/2,level+h,t,start-right,.074,.068)
      strip(b,h>1?steel:pine,centre,sevenGalleryLevel(centre)+h,t,.068,.074,span/Math.cos(tilt),Math.PI/2,tilt)
    }
  }
  for(const edge of [start+.062,finish-.062])
    b.trim(yellow,edge,sevenGalleryLevel(edge)+.015,entry,depth-.14,.01,.047,0,Math.PI/2,tilt)
  b.block(pine,10.053,13.396,entry,.107,.349,depth)
  b.print(plate('觀 景 廊','VIEWING GALLERY','#165348','#fff5db',394,72),10.113,13.396,entry,1.75,.319,Math.PI/2)
}

function seven(b:Bay,floor:Floor){
  sevenSide(b,floor)
  // Common entrance at the street, a straight stair to the upper ticket
  // concourse and a level public passage beneath the footbridge.
  b.tube(cream,8.012,7.592,91.32,.485,5.38)
  b.tube(wood,8.012,5.351,91.32,.554,1.097)
  b.block(cream,13.29,9.526,90.584,9.291,.18,6.351)
  for(const x of [10.336,13.31,16.27])lightBar(b,x,9.341,90.551,1.362)
  // Blend the raised public pavement down to the existing street.
  const run=streetKerb-streetEdge,rise=centralStreet-kerbLevel
  floor(13.231,centralStreet,92.51,9.387,1.412)
  floor(13.231,(centralStreet+kerbLevel)/2,(streetKerb+streetEdge)/2,9.387,
    Math.hypot(run,rise)+.042,Math.atan2(rise,run))
  const grade=Math.atan2(centralLobby-centralStreet,4.728)
  floor(13.231,(centralLobby+centralStreet)/2,89.464,9.387,Math.hypot(centralLobby-centralStreet,4.728),grade)
  floor(13.285,centralLobby,80.362,9.023,13.502)
  floor(13.29,centralLink,71.309,9.29,4.602)
  floor(15.008,centralLink,80.373,6.463,13.529)
  // Level cross-passage from the pier bridge, above the low end of
  // the stair. Retain both transverse guards over the open stairwell.
  const middle=(galleryNear+galleryFar)/2
  floor(10.098,centralLink,middle,3.456,galleryFar-galleryNear)
  for(const x of [8.957,17.61,11.777]){
    for(const [a,end] of [[x===11.777?73.8:69.638,galleryNear],[galleryFar,87.32]]){
      b.block(x===11.777?pine:cream,x,centralLink+.451,(a+end)/2,.133,.904,end-a)
      b.block(pine,x,centralLink+.979,(a+end)/2,.141,.103,end-a)
    }
  }
  for(const z of [galleryNear,galleryFar]){
    b.block(pine,10.354,centralLink+.507,z,2.92,1.023,.116)
    b.block(steel,10.354,centralLink+1.064,z,2.92,.092,.118,1)
  }
  for(let j=0;j<32;j++){
    const z=85.6-(j+.5)*.375,y=centralStair(z)
    b.block(0xa09989,10.35,y-.144,z,2.741,.336,.378)
    b.trim(yellow,10.35,y+.026,z+.157,2.631,.016,.058)
  }
  for(const s of [-1,1]){
    const x=10.35+s*1.38
    const rise=centralLink-centralLobby
    strip(b,0xc8c4ab,x,centralStair(79.6)-.1,79.6,.184,.876,Math.hypot(rise,12),0,Math.atan2(rise,12))
    for(const h of [.55,1.05])b.rod(steel,[x,centralLobby+h,85.6],[x,centralLink+h,73.6],.043)
    for(let i=0;i<=9;i++){
      const t=85.6-12*i/9
      b.block(pine,x,centralStair(t)+.543,t,.071,1.077,.07)
    }
  }
  for(const x of [8.912,17.705]){
    b.block(cream,x,8.087,78.431,.173,5.468,17.418)
    b.block(wood,x,6.089,78.431,.193,1.38,17.418,2)
    for(const z of [70.25,75.675,81.1,86.525]){
      b.tube(cream,x,9.612,z,.268,8.587)
      b.tube(0x817262,x,5.927,z,.283,1.076)
      b.tube(wood,x,10.493,z,.29,.693)
      b.tube(wood,x,11.414,z,.285,1.033)
    }
  }
  b.block(pine,13.29,9.102,87.297,8.942,.601,.16)
  b.print(pier,13.29,9.102,87.383,4.682,.539)
  for(const [x,up] of [[10.353,true],[14.725,false]] as const){
    const w=up?2.711:4.913
    b.block(dark,x,8.44,86.55,w,.574,.121)
    b.print(heading(-1,up?'upper':'lower','↑',up?584:1068),x,8.44,86.617,w-.081,.504)
    b.print(exit,x,8.44,86.482,1.197,.446,Math.PI)
    lightBar(b,x,8.815,86.79,w*.65)
    for(const dx of [-.9,.9])b.tube(steel,x+dx,8.947,86.55,.021,.736,1)
  }
  // Direction panel, tiled skirting and a handrail on the public side.
  b.block(wood,17.545,centralLobby+1.682,83.78,.119,1.278,2.676,2)
  b.print(mapPanel,17.477,centralLobby+1.682,83.78,2.589,1.187,-Math.PI/2)
  b.rod(steel,[17.422,centralLobby+.964,85.79],[17.422,centralLobby+.964,74.27],.042)
  for(const z of [85.79,82,78.1,74.27])
    b.rod(steel,[17.422,centralLobby+.964,z],[17.66,centralLobby+.964,z],.033)
  b.block(cream,13.282,13.866,78.463,9.355,.12,18.093)
  for(let j=0;j<5;j++){
    const z=72+j*3.315
    lightBar(b,13.67,13.659,z,2.351)
    lightBar(b,14.411,10.489,z,2.351)
  }
  for(const deck of ['upper','lower'] as const){
    const up=deck==='upper',front=up?centralFlightTop:73.6,back=up?centralFlightFoot:centralRampFoot
    const at=(z:number)=>centralFloor(deck,z)
    const length=Math.hypot(at(front)-at(back),front-back)
    const tilt=-Math.atan2(at(front)-at(back),front-back)
    const h=(at(front)+at(back))*.5
    if(up){
      // The high terminal link is level until a short flight down to
      // Pier 7's first floor. The lower passage runs underneath.
      floor(13.7,centralLink,(69+front)/2,7.814,69-front+.042)
      tactile(b,13.7,centralLink,(69+front)/2,69-front,slate)
      b.block(pale,13.7,centralLink+3.027,(69+front)/2,7.823,.184,69-front+.054)
      const run=(front-back)/20
      for(let j=0;j<20;j++){
        const z=back+(j+.5)*run
        b.block(0xadab9e,13.7,at(z)-.146,z,7.814,.329,run+.002)
        b.trim(yellow,13.7,at(z)+.027,z-.156,7.24,.013,.046)
      }
      b.block(dark,13.7,centralLink+2.447,front+.4,3.5,.543,.109)
      b.print(heading(-1,'upper','↓'),13.7,centralLink+2.447,front+.46,3.37,.488)
    }else{
      floor(13.7,h,(front+back)/2,7.814,length+.052,tilt)
      // Yellow guidance, warning pads and the drain follow the tile shader.
    }
    floor(13.7,at(back),(back+28)/2,7.79,back-27.95)
    floor(12.124,at(back),22.225,11.576,11.652)
    const guideEnd=up?back:promenadeStart
    tactile(b,13.7,at(back),(guideEnd+28)/2,guideEnd-28,slate)
    const t= Math.atan2(4.1,8.62)
    for(let j=0;j<4;j++)b.block(slate,11.65+(j-1.5)*.085,at(back)+.018,23.69,.043,.012,9.566,0,t)
    tactile(b,9.6,at(back),17.97,3.07,slate)
    for(const s of [-1,1]){
      const x=13.7+s*3.647
      if(up){
        const spans=s<0?[[front,openingNear],[openingFar,69]]:[[front,69]]
        for(const [a,c] of spans){
          b.block(pine,x,centralLink+.421,(a+c)/2,.107,.923,c-a+.037)
          b.rod(steel,[x,centralLink+1.1,c],[x,centralLink+1.1,a],.052)
        }
      }
      const toe=up?back:promenadeEnd,wall=up?back:promenadeStart
      if(!up){
        // Tiled side entrances let the public promenade continue beneath
        // the bridge. Each side falls gently to meet the existing paving.
        for(const [a,c] of [[wall,back],[back,toe]]){
          floor(13.7+s*4.9,(at(a)+at(c)-promenadeDrop)/2,(a+c)/2,
            Math.hypot(2,promenadeDrop)+.022,Math.hypot(c-a,at(c)-at(a))+.018,
            a===back?tilt:0,-s*Math.atan2(promenadeDrop,2))
        }
      }
      strip(b,pine,x,(at(front)+at(toe))/2+.421,(front+toe)/2,.107,.923,
        Math.hypot(front-toe,at(front)-at(toe))+.054,0,tilt)
      b.rod(steel,[x,at(front)+1.1,front],[x,at(toe)+1.1,toe],.052)
      b.block(cream,x,at(wall)+.526,(wall+28)/2,.175,1.071,wall-27.98)
      b.block(steel,x,at(wall)+1.132,(wall+28)/2,.165,.079,wall-27.98,1)
      b.block(cream,11.65+s*3.15,at(back)+1.436,23.69,.181,2.922,9.615,0,t)
      b.block(pine,11.65+s*3.15,at(back)+.421,23.69,.204,.851,9.615,0,t)
    }
    if(up)strip(b,pale,13.7,h+3.027,(front+back)/2,7.823,.184,length+.052,0,tilt)
    b.block(pale,13.7,at(back)+3.011,(back+28)/2,7.83,.175,back-27.956)
    b.block(pale,12.12,at(back)+3.011,22.16,11.723,.175,11.823)
    for(const s of [-1,1]){
      const d=13.7+s*3.688
      b.block(cream,d,at(back)+1.952,38.16,.097,1.93,20.52)
      for(const j of s<0?[0,3]:[1,2]){
        const z=30.977+(j+.5)*4.139
        b.block(pine,d-s*.059,at(back)+1.806,z,.067,1.103,2.217)
        b.print(j%2?mapPanel:pierPoster,d-s*.108,at(back)+1.806,z,2.124,1.032,-s*Math.PI/2)
      }
    }
    for(let j=0;j<13;j++){
      const z=!up&&j===8?promenadeStart-.17:!up&&j===9?promenadeEnd+.17:18.56+j*4.139
      const x=centralAxis(z),y=at(z)
      for(const s of [-1,1]){
        const d=x+s*(z>28?3.641:3.055)
        b.tube(cream,d,y+1.496,z,.155,3.051)
        b.tube(pine,d,y+.492,z,.167,1.032)
        if(!up&&j===8)b.glass(d,y+1.785,z-1.37,2.415,1.534,s*Math.PI*.5)
        else if(!up&&j===9)b.glass(d,y+1.785,z+1.37,2.415,1.534,s*Math.PI*.5)
        else if(z>48){
          // Split only the two upper panes that meet the doorway. Retain
          // both columns and the corresponding windows one floor below.
          const edge=up&&s<0
          const a=edge&&j===11?openingFar:z-3.851/2
          const c=edge&&j===10?openingNear:z+3.851/2
          b.glass(d,y+1.785,(a+c)/2,c-a,1.534,s*Math.PI*.5)
        }
      }
      b.block(wood,x,y+2.829,z,z>28?7.372:6.35,.201,.193,2)
      lightBar(b,x,y+2.694,z)
      if(z>29&&z<45)for(let i=0;i<12;i++)b.trim(wood,x,y+2.913,z+i*.345,7.267,.084,.069,2)
    }
  }
}

// Match both edges of the raised ticket hall to the actual terrain.
// A single instanced tile material keeps the grout aligned with the foyer.
function forecourt(site:Arcade,tile:T.Material,atlas:Atlas){
  const {world}=terminalFrame(-1)
  const depth=streetKerb-apronBack
  for(const edge of [apronLeft-apronSide,apronRight]){
    const strip=new T.PlaneGeometry(apronSide,depth,12,52)
    strip.rotateX(-Math.PI/2).translate(edge+apronSide/2,0,apronBack+depth/2)
    const p=strip.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const x=Math.max(edge+.0001,Math.min(edge+apronSide-.0001,p.getX(i)))
      const z=Math.max(apronBack+.0001,Math.min(streetKerb-.0001,p.getZ(i)))
      const q=world(x,0,z)
      const floor=centralApronFloor(atlas,q.x,q.z)??atlas.ground(q.x,q.z)
      p.setY(i,floor+.008)
    }
    strip.computeVertexNormals()
    site.shell.form(strip,tile,[0,0,0])
  }
}

// The two Wan Chai approaches are public dead ends. The surveyed lines
// reach a waiting area, but no departure ramp or vessel is simulated.
function wanChai(root:T.Group,tile:T.Material){
  const site=new Arcade(root,[-62.6,6,25]),b=new Bay(site,0,0,0,1,0)
  const floor=tiles(site,tile)
  const board=plate('灣 仔 候 船 室','WAN CHAI WAITING AREA','#125747','#fffdeb',612,105)
  const assist=plate('輪椅乘客請按鐘求助','RING FOR ASSISTANCE','#165076','#fff9e6',429,110)
  const unavailable=plate('遊戲暫未提供灣仔航線','WAN CHAI ROUTE UNAVAILABLE','#802919','#fff9e8',622,114)
  for(const {upper,left,right,gate,back,side,y,seats} of wanChaiHalls){
    const x=(left+right)/2,w=right-left,z=(back+gate)/2,d=back-gate
    const end=upper?back:wanChaiRamp.top
    floor(x,y,(end+gate)/2,w,end-gate)
    tactile(b,x,y,(end+gate)/2,end-gate-.98,0xd6b658)
    if(!upper){
      // The apron meets the pavement flush. Its 4% rise keeps the level
      // waiting room above the existing ground beside the seaward gate.
      const {foot,top,y:low}=wanChaiRamp
      const length=Math.hypot(foot-top,y-low),tilt=Math.atan2(y-low,foot-top)
      floor(x,(y+low)/2,(foot+top)/2,w,length+.014,tilt)
      tactile(b,x,(y+low)/2,(foot+top)/2,length-.14,0xd6b658,false,tilt)
      b.block(steel,right-.164,y+1.342,44.45,.095,.346,1.084,1)
      b.print(assist,right-.217,y+1.342,44.45,1.031,.283,-Math.PI/2)
      b.block(pine,right-.158,y+.837,44.45,.166,.372,.237)
      b.trim(yellow,right-.253,y+.837,44.45,.054,.117,.117)
    }else{
      b.block(pale,x,y+1.45,back,w,2.92,.152)
      b.block(jade,x,y+.546,back-.067,w,1.125,.067)
      b.block(pine,x,y+1.53,back-.089,2.32,1.123,.09)
      b.print(mapPanel,x,y+1.53,back-.14,2.269,1.063,Math.PI)
    }
    b.block(pale,x,y+2.978,z,w+.12,.178,d+.09)
    for(const s of [-1,1]){
      const edge=s>0?left:right,len=(s>0?back:side)-gate,t=gate+len/2
      b.block(cream,edge,y+1.336,t,.149,3.176,len)
      b.block(jade,edge+s*.056,y+.427,t,.115,1.366,len)
      b.trim(pine,edge+s*.105,y+1.097,t,.065,.066,len)
      b.trim(steel,edge+s*.134,y+.89,t,.037,.05,len,1)
      const bays=Math.round(len/4)
      for(let j=0;j<bays;j++){
        const u=gate+(j+.5)*len/bays
        b.block(pale,edge+s*.088,y+1.504,u,.129,2.87,.203)
        b.block(pine,edge+s*.119,y+.552,u,.102,1.111,.233)
        if(s>0&&j%3===1){
          b.block(slate,edge+.111,y+1.639,u+1.77,.088,1.145,1.98)
          b.print(j===1?mapPanel:pierPoster,edge+.162,y+1.639,u+1.77,1.907,1.054,Math.PI/2)
        }
      }
    }
    for(const t of seats)waitingSeats(b,1,right-.485,y,t,-1)
    for(let t=gate+2;t<back-1.8;t+=4){
      b.block(pale,x,y+2.824,t,w,.144,.213)
      lightBar(b,x,y+2.687,t)
    }
    // The two-sided overhead sign leaves sightlines along the whole aisle.
    const t=back-6.2
    b.block(dark,x,y+2.436,t,2.706,.457,.111)
    b.print(board,x,y+2.436,t+.062,2.649,.411)
    b.print(exit,x,y+2.436,t-.062,1.131,.406,Math.PI)
    for(const a of [-1,1])b.tube(steel,x+a,y+2.765,t,.014,.242,1)
    b.block(slate,x,y+1.442,gate-.054,w,2.913,.115)
    b.block(pine,x,y+2.513,gate+.043,w,.576,.127)
    b.print(board,x,y+2.513,gate+.112,2.957,.486)
    for(let j=-10;j<=10;j++)b.block(jade,x+j*(w-.2)/20,y+1.108,gate+.06,.038,2.21,.064,1)
    for(const h of [.09,1.028,2.137])b.block(steel,x,y+h,gate+.085,w,.058,.066,1)
    b.block(red,x,y+1.529,gate+.11,2.415,.489,.074)
    b.print(unavailable,x,y+1.529,gate+.154,2.343,.441)
    b.block(yellow,x,y+.018,gate+.47,w-.28,.015,.088)
  }
  site.end()
}

export function terminalInterior(parent:T.Group,sign:TerminalSign,atlas?:Atlas){
  const {world,yaw}=terminalFrame(sign),p=world(0,0,0)
  const root=joint(parent,p.x,0,p.z)
  root.rotation.y=yaw
  // Keep both sides of the building inside the fine-detail LOD, even
  // when jumping straight to the street with the full camera arm.
  const site=new Arcade(root,[9,6,sign<0?37:32]),b=new Bay(site,0,0,0,1,0),tile=tileMaterial(sign>0)
  const floor=tiles(site,tile),other=new OppositeBay(site,rightDoor(sign))
  if(sign===1){
    upstairs(b,floor)
    wanChai(root,tile)
  }
  else{
    seven(b,floor)
    if(atlas)forecourt(site,tile,atlas)
  }
  for(const deck of ['lower','upper'] as const){
    gates(b,sign,deck)
    waitingRoom(b,other,floor,sign,deck)
  }
  site.end()
}
