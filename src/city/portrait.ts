import type { PerspectiveCamera } from 'three'
import { angular, clamp, type Person } from '../world.ts'
import { heightOf, stature, styleOf } from '../avatar.ts'
import { sites } from '../sites.ts'
import { boardingPosture } from './boarding.ts'
import {inAisle} from './wheelTrip.ts'
import { seatHeight } from './city.ts'
import { seatFit } from './seatFit.ts'
import { ferrySeat, ferryBeamUnit, ferryFrontRow, ferryLengthUnit } from './ferryDeck.ts'

// Heights relative to the character's floor. Give the antlers and the
// penguin's pompom headroom without tracking breathing, waves or a bow.
// Measured from the rig origin to the resting eyes. On the ferry
// the origin sits below the deck to put the shoes on its boards.
export function eyeHeight(p:Person,aisle=false,now=0){
  if(p.wheel&&!inAisle(p.wheel))return p.avatar==='penguin'?1.219:seatFit(heightOf(p.style)/stature.base,true).eyes-.267
  const riding=p.aboard&&!aisle
  if(p.avatar==='penguin')return .785+(riding?.701:p.seat>=0?seatHeight(p.seat)-.021:0)
  const size=heightOf(p.style)/stature.base
  const boarding=now?boardingPosture(p,now):undefined
  if(boarding){
    const walk=1.594*size-boarding.duck
    return walk+(seatFit(size,true).eyes-walk)*boarding.sit
  }
  // From the seat, only the torso contributes to the change in eye level.
  return riding||p.seat>=0?seatFit(size,riding,seatHeight(p.seat)).eyes:1.594*size
}
function cheerRoom(p:Person,now:number){
  if(p.gesture!=='cheer'||!p.wave)return 0
  const age=now-p.wave
  return .23*clamp(Math.min(age/215,(3000-age)/360),0,1)
}
function bounds(p:Person,now:number){
  const bird=p.avatar==='penguin'
  const eyes=eyeHeight(p,false,now)
  const size=bird?1:heightOf(p.style)/stature.base
  return {top:eyes+(bird?.67:.38*size),bottom:eyes-(bird?.69:.64*size),eyes,size}
}

// Signed distance along the row and the correction that puts both faces
// on the same focal plane. Ignore other floors and people in front of us.
const bearing=(p:Person)=>Math.atan2(sites[2].x-p.x,p.z-sites[2].z)
function beside(me:Person,other:Person,harbour:boolean){
  if(me.aboard!==other.aboard||me.id===other.id)return
  if(me.aboard){
    if(me.sail!==other.sail||(me.deck??'upper')!==(other.deck??'upper'))return
    const a=ferrySeat(me.id),b=ferrySeat(other.id)
    if(a.x!==b.x||Math.abs(a.z-b.z)>.45)return
    return {span:(b.z-a.z)*ferryBeamUnit,turn:0,dy:0,depth:0}
  }
  const dx=other.x-me.x,dz=other.z-me.z,dy=(other.y??0)-(me.y??0)
  if(harbour){
    // In this view the sea sets the bearing, regardless of either person's
    // heading. A guest directly behind the subject cannot share the shot.
    const angle=bearing(me),c=Math.cos(angle),s=Math.sin(angle)
    const span=-dx*c-dz*s,depth=dx*s-dz*c
    if(other.seat>=0||Math.abs(dy)>.42||Math.abs(span)<.50||Math.abs(depth)>1.18)return
    return {span,depth,dy,turn:Math.atan(depth/span)}
  }
  const c=Math.cos(me.a),s=Math.sin(me.a)
  const side=dx*c-dz*s,depth=dx*s+dz*c
  const distance=Math.hypot(dx,dz)
  const crowded=me.seat<0&&other.seat<0?distance<.59:Math.abs(side)<.5
  if(Math.abs(dy)>.47||crowded||Math.abs(depth)>Math.abs(side)*.78)return
  const turn=Math.atan(depth/side)
  if(Math.abs(angular(other.a-me.a+turn))>1.15)return
  return {span:Math.sign(side)*distance,turn,dy,depth:0}
}

// Limit both the long edge and the temporary render targets. Save at a
// predictable resolution even if the live renderer has scaled itself down.
export function photoRatio(w:number,h:number,livePixels:number,maxTexture:number){
  const compact=livePixels<1_000_000
  const desktop=livePixels>=2_700_000
  const edge=compact?1680:desktop?3240:livePixels>2_000_000?2400:2160
  const pixels=compact?1_600_000:desktop?5_880_000:livePixels>2_000_000?3_300_000:2_850_000
  return Math.min(Math.min(edge,maxTexture)/Math.max(1,w,h),Math.sqrt(pixels/Math.max(1,w*h)))
}

export function setLens(camera:PerspectiveCamera,fov:number){
  if(Math.abs(camera.fov-fov)<.0001)return
  camera.fov=fov
  camera.updateProjectionMatrix()
}

// Turn only the local display pose about its feet. The head tracks the
// lens separately, so shoulders can turn a little toward the other sitter.
type Point={x:number;z:number}
type Centre=Point&{halfWidth?:number}
const separation=(p:Person,subject:Point)=>2*Math.hypot(p.x-subject.x,p.z-subject.z)
export function portraitHeading(p:Person,camera:Point,subject:Centre){
  if(p.seat>=0||p.aboard||p.avatar==='penguin')return p.a
  const facing=Math.atan2(p.x-camera.x,p.z-camera.z)
  const side=(p.x-subject.x)*Math.cos(facing)-(p.z-subject.z)*Math.sin(facing)
  const pair=clamp((subject.halfWidth??0)/.23,0,1)
  const inward=clamp(side/Math.max(.18,subject.halfWidth??0),-1,1)
  // At arm's length stagger the shoulders so two raised elbows have
  // separate room in depth, even when their silhouettes touch.
  const stagger=clamp((.9-separation(p,subject))/.2,0,1)
  // The V is made with the right hand. A smaller turn on the left of
  // the picture keeps that hand beside the cheek and clear of the eyes.
  const toward=inward*(inward>0?.156:.317)
  return facing+.16*(1-pair)+pair*(toward+(.07-toward)*stagger)
}

// A small inward tip at the waist. Keep already touching shoulders upright.
export function portraitLean(p:Person,camera:Point,subject:Centre,candid=true){
  if(p.seat>=0||p.aboard||p.avatar==='penguin')return 0
  // Keep the solo pose and lens tracking when the pair stands straight.
  if(!candid&&subject.halfWidth)return 0
  const pair=clamp((subject.halfWidth??0)/.23,0,1)
  const left=(p.x-subject.x)*(p.z-camera.z)>(p.z-subject.z)*(p.x-camera.x)
  const room=clamp((separation(p,subject)-.635)/.185,0,1)
  return -.019*(1-pair)+(left?.136:-.121)*pair*room
}

export class Portrait {
  friendId=-1
  readonly harbour:boolean
  readonly subject={x:0,y:0,z:0,halfWidth:0}
  private span=0
  private depth=0
  private turn=0
  private oblique=0
  private top=0
  private bottom=0
  private eyes=0
  private margin=0
  private sky=0
  private relaxed=0

  constructor(me:Person,others:Iterable<Person>,harbour=false){
    this.harbour=harbour&&!me.aboard&&me.seat<0
    // Lock on entry. A closer passer-by must never take over the picture.
    let nearest=1.95
    for(const peer of others){
      const offset=beside(me,peer,this.harbour)
      if(!offset)continue
      const distance=Math.hypot(offset.span,offset.depth)
      if(distance>=nearest)continue
      this.friendId=peer.id
      nearest=distance
    }
  }

  place(camera:PerspectiveCamera,me:Person,others:ReadonlyMap<number,Person>,dt:number,showing=true,now=0){
    const peer=others.get(this.friendId)
    const pair=peer&&beside(me,peer,this.harbour)
    const together=peer&&pair&&Math.hypot(pair.span,pair.depth)<2.22
    if(!together)this.friendId=-1
    const a=bounds(me,now),b=together?bounds(peer,now):a,dy=together?pair.dy:0
    const k=this.top?1-Math.exp(-dt*12):1
    const turn=together?pair.turn:0
    // A wide frame has room to turn across the pair so their faces are
    // similar in size. Leave room for all four digits on narrow displays.
    const limit=showing?clamp((camera.aspect-.67)*.31,.015,.30):clamp(camera.aspect*.26,.07,.41)
    this.turn+=((this.harbour?clamp(turn,-limit,limit):turn)-this.turn)*k
    this.span+=((together?pair.span:0)-this.span)*k
    // Give raised fists room above and beside the heads. Hold the
    // framing through all the pumps and ease back as both arms lower.
    const cheer=together&&!this.harbour&&!me.aboard&&me.seat<0&&peer.seat<0
      ?Math.max(cheerRoom(me,now),cheerRoom(peer,now)):0
    this.top+=(Math.max(a.top,b.top+dy)+cheer-this.top)*k
    this.bottom+=(Math.min(a.bottom,b.bottom+dy)-this.bottom)*k
    this.eyes+=((a.eyes+b.eyes+dy)*.5-this.eyes)*k
    const shoulders=me.avatar==='penguin'||together&&peer.avatar==='penguin'?1.14:.86*Math.max(a.size,b.size)
    this.margin+=(shoulders+cheer-this.margin)*k

    const angle=this.harbour?bearing(me):angular(Math.PI-me.a+this.turn),c=Math.cos(angle),s=Math.sin(angle)
    const subject=this.subject
    subject.x=me.x-c*this.span*.5
    subject.z=me.z-s*this.span*.5
    subject.y=me.y??0
    subject.halfWidth=Math.abs(this.span)*.5
    if(this.harbour){
      this.depth+=((together?pair.depth:0)-this.depth)*k
      this.sky+=((showing?1:0)-this.sky)*k
      subject.x+=s*this.depth*.5
      subject.z-=c*this.depth*.5
      const u=Math.cos(this.turn),v=Math.sin(this.turn)
      const span=this.span*u+this.depth*v,depth=this.depth*u-this.span*v
      subject.halfWidth=Math.abs(span)*.5
      const yaw=angle+this.turn,right=Math.cos(yaw),forward=Math.sin(yaw)
      const range=Math.hypot(sites[2].x-subject.x,sites[2].z-subject.z)
      // A pair on a phone needs the width of the entire shot. Use some
      // of the extra height to include their shoes between shows.
      const phone=clamp((.86-camera.aspect)*3.6,0,1)*clamp(Math.abs(span)/.6,0,1)
      const upright=phone*(1-this.sky)
      const lens=this.eyes-.285+.31*upright
      const crop=Math.min(.32,Math.max(0,1-camera.aspect)*.58)
      // A shorter row brings the phone closer. Keep the near shoe
      // inside the frame when it projects lower than the far one.
      const toes=clamp((1.16-Math.abs(span))/.48,0,1)
      const drop=lens-this.bottom+.26+crop+(.5+.33*Math.abs(depth)+.166*toes)*upright
      const width=Math.abs(span)+this.margin+.13*phone
      let radius=1.72+.58*Math.abs(depth)
      // Tilt up during the countdown for the highest sparks above the
      // centre barge. An off-axis digit projects higher near the edge.
      const sparks=Math.atan2(Math.min(435,range*.625)+99,range)+.025
      const tilt=.22*Math.abs(this.turn)*this.sky
      const high=Math.max(.45+(sparks-.45)*this.sky-.07*upright,
        Math.atan2(this.top-lens+.05,radius-Math.abs(depth)*.5))+tilt
      // Fit both outer elbows as the lens narrows. Their projected
      // midpoint sits a little closer to the nearer person's shoulder.
      for(let i=0;i<6;i++){
        const half=(high+Math.atan2(drop,radius)-tilt)*.5
        const fit=.12+width/(2*camera.aspect*Math.tan(half))
        if(fit<=radius)break
        radius=fit
      }
      const low=-Math.atan2(drop,radius)+tilt,pitch=(high+low)*.5
      const shift=(span+Math.sign(span)*phone)*depth/(4*radius)
      setLens(camera,(high-low)*180/Math.PI)
      camera.position.set(subject.x-forward*radius+right*shift,subject.y+lens,subject.z+right*radius+forward*shift)
      camera.rotation.set(pitch,-yaw,0,'YXZ')
      return
    }
    // Look along the row without moving the people. From this side the
    // raised arms on adjacent shoulders pass at different depths. Limit
    // the depth difference for more distant friends so both stay sharp.
    const standing=together&&!me.aboard&&me.seat<0&&peer.seat<0&&
      me.avatar!=='penguin'&&peer.avatar!=='penguin'
    const row=Math.abs(this.span)
    const spread=clamp((row-.72)/.53,0,1)
    const angleLimit=Math.asin(1.1/Math.max(1.1,row))
    // On a still two-person portrait the full reach of a lifted arm
    // leaves too much sky. Ease out before the hands reach the top of
    // their arc. Stay put through repeated gestures and short pauses.
    const plain=standing&&!styleOf(me.style).festive&&!styleOf(peer.style).festive
    const resting=plain&&now>0&&[me,peer].every(p=>!p.wave||now-p.wave>
      (p.gesture==='dance'?5420:p.gesture==='peace'||p.gesture==='heart'?4420:3420))
    const calm=resting?clamp((camera.aspect-1.07)*2,0,1)*clamp((1.25-row)*4,0,1)*clamp((row-.81)*9,0,1):0
    const eased=this.top&&k!==1?1-Math.exp(-dt*(calm>this.relaxed?5:20)):1
    this.relaxed+=(calm-this.relaxed)*eased
    const offset=standing?-Math.min(angleLimit,.65+.29*spread*(2-spread)+.194*this.relaxed):0
    this.oblique+=(offset-this.oblique)*k
    const yaw=angle+this.oblique
    const span=this.span*Math.cos(this.oblique),depth=-this.span*Math.sin(this.oblique)
    const right=Math.cos(yaw),forward=Math.sin(yaw)
    subject.halfWidth=Math.abs(span)*.5
    // A longer lens keeps the two faces comparable in size. Allow for
    // the outward swing of the elbows while lifting a heart as well.
    const snug=plain?clamp((camera.aspect-1.05)*2,0,1)*clamp((1.25-row)*4,0,1)*clamp((row-.75)*5,0,1):0
    const crop=this.top-this.bottom-.068*snug-.35*this.relaxed
    const margin=this.margin-.008*snug-.538*this.relaxed+(.26-.06*spread)*clamp(Math.abs(this.oblique)*2,0,1)
    const height=Math.max(crop+.05*Math.abs(depth),(Math.abs(span)+margin)/camera.aspect)
    const aim=(this.top+this.bottom)*.5-.014*snug+.004*this.relaxed-Math.min(.42,(height-crop)*.24)
    // A seated passenger in front is only one row (1.22 m) away.
    // Keep the lens in the gap behind their head, preserving the crop.
    const pitch=me.aboard?(ferryFrontRow-ferrySeat(me.id).x)*ferryLengthUnit:0
    // A longer portrait lens limits the perspective difference between
    // two staggered faces. Keep the tight aisle lens on the ferry.
    const reach=Math.min(6.45,Math.abs(depth)*8.65)*this.relaxed
    const radius=me.aboard?(pitch>0?pitch-.27:2.08):Math.max(3.1,height*.94,Math.abs(depth)*5.55,reach)
    const lens=this.eyes+.021-.04*Math.abs(depth)
    // The closer sitter leans towards the middle of a resting pair.
    const shift=(span+Math.sign(span)*margin)*depth*(1-this.relaxed)/(4*radius)
    setLens(camera,Math.atan2(height*.5,radius)*360/Math.PI)
    camera.position.set(subject.x-forward*radius+right*shift,subject.y+lens,subject.z+right*radius+forward*shift)
    camera.rotation.set(Math.atan2(aim-lens,radius),-yaw,0,'YXZ')
  }
}
