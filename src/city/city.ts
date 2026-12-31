// Hong Kong 1980 Grid. The same frame is used on the room server and the client.
import {benchSlots} from './benchSlots.ts'
import {canSit} from './ferryDeck.ts'
import {validFoot} from './cabinFloor.ts'
import { crossingMs, validTicket } from './ferryClock.ts'
import { validRide, wheelPose } from './wheelTrip.ts'
import { isHair, isHairColor, isStyle } from '../avatar.ts'
import { angular, clamp, dist, start, type Person, type Pose } from '../world.ts'

export const limits = { west: 3300, east: -2100, north: 1500, south: -2700 }
export const width = limits.west - limits.east
export const depth = limits.north - limits.south
export const waterLevel = 1.25
export { crossingMs } from './ferryClock.ts'
export type XYZ = { x: number; y: number; z: number }
export type Place = XYZ & { id:string; name:string; area:string; yaw:number; pitch?:number; hint:string }
export const places:Place[] = [
  {id:'lookout',name:'觀景台',area:'尖沙咀',x:-33,y:8.8,z:-61,yaw:.42,pitch:.08,hint:'企喺鐘樓前面嘅上層，望過去中環。'},
  {id:'clock',name:'鐘樓廣場',area:'尖沙咀',x:-23.6,y:4.01,z:-20.9,yaw:2.265,pitch:.289,hint:'沿水池望向紅磚鐘樓，右邊有樓梯上觀景台。'},
  {id:'star',name:'天星碼頭',area:'尖沙咀',x:24.63,y:4,z:31.43,yaw:1.36,pitch:.102,hint:'搭船沿維港航線去中環七號碼頭。'},
  {id:'entrance',name:'天星碼頭入口',area:'尖沙咀',x:118.23,y:3.72,z:61.04,yaw:.915,pitch:-.05,hint:'沿騎樓行入大堂，穿過閘口，行到登船長廊撳 E 搭船。'},
  {id:'stars',name:'星光大道',area:'尖沙咀',x:-435.5,y:4.8,z:-62.3,yaw:.99,hint:'沿海旁向尖東行，過咗燒賣車，左轉過橋去商場海旁，直行就去尖東。'},
  {id:'lv',name:'大聖誕樹',area:'尖沙咀',x:-520.4,y:5.208,z:18.1,yaw:-2.78631,pitch:.35,hint:'沿星光大道向尖東行，過咗燒賣車，跟指示牌左轉過橋，就見到 K11 MUSEA 海旁嘅大聖誕樹同小火車。'},
  {id:'nathan',name:'彌敦道',area:'尖沙咀',x:-253.8,y:4.4,z:386.3,yaw:-2.727,pitch:.198,hint:'由尖沙咀站一帶，沿彌敦道向北行。'},
  {id:'park',name:'九龍公園',area:'尖沙咀',x:-5.22,y:19.2,z:719.18,yaw:-.173,pitch:-.044,hint:'喺鳥湖睇紅鶴，再沿小徑行去中國花園。'},
  {id:'east',name:'尖東海旁 · 銅鑼灣無人機',area:'尖沙咀',x:-971.378,y:3.779,z:474.526,yaw:-.58026,pitch:.26125,hint:'望向銅鑼灣，手動煙花匯演期間可以睇到無人機表演。沿海旁可以行返星光大道。'},
  {id:'pier',name:'七號碼頭',area:'中環',x:900.09837,y:5.472,z:-789.6005,yaw:-2.74459,pitch:.036,hint:'鐘樓左邊係七號碼頭，可以搭天星小輪去尖沙咀。'},
  {id:'carnival',name:'嘉年華',area:'中環',x:756,y:4.7,z:-943,yaw:.168,pitch:.132,hint:'穿過燈牌，沿攤位行去旋轉飛椅同馬戲大帳篷。'},
  {id:'wheel',name:'中環海濱',area:'中環',x:745,y:4.5,z:-939,yaw:1.928,pitch:.364,hint:'摩天輪喺眼前，行出碼頭望九龍。'},
  {id:'gondola',name:'香港摩天輪',area:'中環',x:806.551,y:4.6,z:-909.378,yaw:1.23877,pitch:.132,hint:'沿紅色入口上樓梯，對正車門行入去。入到車廂可以企，或者指住空位坐低。一圈約 5 分半鐘。'},
  {id:'ifc',name:'國金二期',area:'中環',x:996,y:5.26,z:-827,yaw:.66,pitch:.846,hint:'喺大廈下面睇，或者升上高空望全港。'},
  {id:'statue',name:'皇后像廣場',area:'中環',x:1010.1,y:5.2,z:-1358.7,yaw:-.854,pitch:.268,hint:'沿水池望向終審法院，右邊係滙豐總行。'},
  {id:'market',name:'中環街市',area:'中環',x:1520.1,y:11.8,z:-1103.8,yaw:.748,pitch:.125,hint:'由閣麟街出發，沿自動行人道上半山。'},
  {id:'tai-kwun',name:'大館',area:'半山',x:1628.5,y:44.1,z:-1293,yaw:.49,pitch:.14,hint:'沿奧卑利街上面嘅行人天橋行入大館。'},
  {id:'soho',name:'蘇豪',area:'半山',x:1753.8,y:59.05,z:-1360,yaw:.765,pitch:.3,hint:'扶手電梯中段，沿山坡繼續上。'},
  {id:'conduit',name:'干德道',area:'半山',x:1945.9,y:136.86,z:-1601.3,yaw:-2.654,pitch:-.35,hint:'自動行人道上端，轉身望返中環。'},
]
export const place = (id:string) => places.find(p=>p.id===id) ?? places[0]
export const cityBenches = [
  [-28.8,-61.35,.08,8.8],[-44.6,-59.95,.08,8.8],[-54,-59.5,.08,8.8],
  [-85.8,-56.5,.08,8.8],[-104.5,-55.25,.08,8.8],[-17.8,-62.3,.08,8.8],
] as const
const terrace=cityBenches.flatMap(([x,z,a,y])=>[-1,0,1].map(s=>({
  x:x+.83*s*Math.cos(a)-.17*Math.sin(a),y,z:z-.83*s*Math.sin(a)-.17*Math.cos(a),a
})))
// Retain the original eighteen IDs for existing room snapshots. The
// server and client read the same points without loading the atlas.
export const citySeats=[...terrace,...benchSlots.map(([,x,y,z,a])=>({x,y,z,a}))]
const terraceCount=terrace.length
export const seatBank=(id:number)=>id<terraceCount?Math.floor(id/3):benchSlots[id-terraceCount]?.[0]
export const seatHeight=(id:number)=>benchSlots[id-terraceCount]?.[5]??.442
// The first pair stands a step apart on a diagonal along the rail.
// Both can lift an arm and keep the Cultural Centre behind them.
export function cityStart(id=0):Person{
  const p=start(id)
  if(id===1){p.x=-.605;p.z=-.721}
  // Keep the last person in the front row clear of the bench end.
  if(id===4){p.x=2.3;p.z=.4}
  return {...p,x:-33+p.x,y:8.8,z:-61+p.z,a:-.42}
}
export type Avatar = NonNullable<Pose['avatar']>
export type Gesture = NonNullable<Pose['gesture']>
export const gestures:readonly Gesture[]=['peace','point','clap','heart','bow','cheer','dance']
export const outfits:readonly Avatar[]=['jacket','parka','coat','penguin']
export const isAvatar=(v:unknown):v is Avatar=>outfits.includes(v as Avatar)
export const avatarOf=(p:Pick<Person,'id'|'avatar'>):Avatar=>p.avatar??outfits[p.id%3]
export function readCityPose(o:any,now:number): Pose | null {
  if(!o || typeof o.aboard!=='boolean'||![o.x,o.y,o.z,o.a,o.seat,o.jump,o.wave].every(Number.isFinite))return null
  const {x,y,z,a,seat,jump,wave,aboard}=o
  const ticket=o.cabin!==undefined
  if(o.wheel!==undefined&&(!validRide(o.wheel,now)||seat!==-1||jump!==0||aboard||ticket||
    (o.sail!==undefined&&o.sail!==0)||o.deck!==undefined||o.onDeck!==undefined||o.walkIn!==undefined))return null
  const sail = aboard||ticket ? o.sail : 0
  if(o.onDeck!==undefined&&(ticket||aboard||seat!==-1||!validFoot(o.onDeck,now)))return null
  if(ticket&&(!canSit(o.cabin,o.deck)||seat!==-1||
    !o.deck||o.walkIn!==undefined||!validTicket(sail,now,aboard)))return null
  if(x<limits.east||x>limits.west||z<limits.south||z>limits.north||y<0||y>620||
    !Number.isInteger(seat)||seat< -1||seat>=citySeats.length||
    (seat>=0&&(aboard||dist(o,citySeats[seat].x,citySeats[seat].z)>.11||Math.abs(y-citySeats[seat].y)>.11))||
    (aboard&&!ticket&&(!Number.isSafeInteger(sail)||Math.abs(sail)>now+1200||Math.abs(sail)<now-crossingMs-2500)))return null
  if(o.walkIn!==undefined&&(o.walkIn!==true||!o.deck))return null
  if(o.deck!==undefined&&((!aboard&&!ticket)||(o.deck!=='upper'&&o.deck!=='lower')))return null
  if(o.avatar!==undefined&&!isAvatar(o.avatar))return null
  if(o.hair!==undefined&&!isHair(o.hair))return null
  if(o.hairColor!==undefined&&!isHairColor(o.hairColor))return null
  if(o.style!==undefined&&!isStyle(o.style))return null
  if(o.gesture!==undefined&&!gestures.includes(o.gesture))return null
  return {x,y,z,a:angular(a),seat,aboard,sail,jump:clamp(jump,0,now+160),wave:clamp(wave,0,now+160),
    ...(o.wheel?{wheel:o.wheel,...wheelPose(o.wheel,now)}:{}),
    ...(o.onDeck?{onDeck:o.onDeck}:{}),...(ticket?{cabin:o.cabin}:{}),...(o.deck?{deck:o.deck}:{}),...(o.walkIn?{walkIn:true as const}:{}),...(o.hair?{hair:o.hair}:{}),...(o.hairColor?{hairColor:o.hairColor}:{}),
    ...(o.style?{style:o.style}:{}),...(o.avatar?{avatar:o.avatar}:{}),...(o.gesture?{gesture:o.gesture}:{})}
}
