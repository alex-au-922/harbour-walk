import * as T from 'three'
import { WheelRideControl, atGate, cabinHeading, cabinCamera } from './wheelRide.ts'
import { wheel, wheelPose, wheelSeats, inAisle, nearWheelSeat, wheelEntering, entrySpeed } from './wheelTrip.ts'
import {BenchAccess,benchRadius,benchView} from './benchAccess.ts'
import {WheelPointer} from './wheelPointer.ts'
import {BenchPointer,SeatPointer} from './seatPointer.ts'
import {alignDeck,besideSeat,deckPose,deckStep,levelOf,startDeck,walkLens,type Foot} from './cabinWalk.ts'
import {bridgeLevel,terminalFrame,sideX} from './terminal.ts'
import { canSit, ferrySeat, ferryFrontRow, type FerryDeck } from './ferryDeck.ts'
import { arriveTime,cabinLabel,dockTime,liveSailing,nextDeparture,berthSide,sailingTime,boardingOpen,type BerthSide } from './ferryClock.ts'
import { terminalAt, type TerminalSign } from './terminal.ts'
import { aerialArea } from './bounds.ts'
import { droneSites, sites } from '../sites.ts'
import { Chase } from './chase'
import { Portrait, eyeHeight, setLens } from './portrait'
import {pierBoarding,pierLobby,pierArcade} from './pierPassage'
import {type Hair,type HairColor,isStyle} from '../avatar'
import { writeLook } from '../lookStorage'
import { TapRun } from './dash'
import { arrivalFloor, joinFloor, mapPlan, stride, guideStep, routeFloor, settleVisitors, type GuideRoute } from './walking'
import type { VisitorBody } from './visitorContact'
import type { Room } from '../connection'
import type { Ambience } from '../audio'
import { activeShow, angular, clamp, dist, start, type Person } from '../world'
import { $, toast } from '../ui'
import { citySeats, cityStart, crossingMs, limits, type Place, type Gesture, type Avatar, avatarOf } from './city'
import {bay,coastArea,place,places} from './coverage'
import {walkView} from './walkView'
import { mix, type Atlas, type P } from './atlas'
import { arrival, departure, deckCameraHeight, deckRadius, Passage, type Leg } from './itinerary'
import type { Surfaces } from './surface'

const ahead=(p:P,q:P)=>Math.atan2(q.x-p.x,p.z-q.z)
const horizontal=(p:P,q:P)=>dist(p,q.x,q.z)
export const shoreStart=(p:P)=>dist(p,60.5,4.1)<dist(p,891.8,-769.6)?1:-1
export const cameraFov=()=>innerWidth/innerHeight<.85?76:61
export const approachRates=[1,4,12]
export class CityControls {
  yaw=place('lookout').yaw
  pitch=.043
  reduced=false
  hidden=false
  altitude=0
  index=0
  private cursor?:P
  private backPitch=0
  private eye=false
  private tap=new TapRun()
  releaseKeys(){
    this.steps.clear();this.stick.set(0,0);this.tap.reset()
  }
  private steps=new Set<string>()
  private stick=new T.Vector2()
  private pointers=new Map<number,T.Vector2>()
  private drag=0
  private step=0
  private walking=false
  onLook=()=>{}
  fitting=false
  fittingAngle=0
  private framing?:Portrait|'wide'
  private portraitSky?:boolean
  private followShow=false
  private shorePreview=0
  private extraFov=0
  // Orbiting behind a pier can put the eye on the inland side of a
  // skyscraper. An explicit aerial watch uses a harbour-side viewpoint.
  // Keep the offset when dragging so the first pixel never jumps.
  private showOffset?:{x:number;z:number}
  // A local-only view. The room pose, seats, moving ferry and the visitor's
  // first/third person and aerial settings keep their ordinary state.
  private spectator?:{bank:number;pan:number;tilt:number}
  get atSeaView(){return !!this.spectator}
  get watchingFromAir(){return !!this.showOffset}
  seaView(){
    this.releaseKeys()
    this.shorePreview=this.extraFov=0
    this.spectator=this.spectator?undefined:{
      bank:this.position.z>=sites[2].z?1:-1,pan:0,tilt:0
    }
  }
  private get portraitView(){
    return this.framing instanceof Portrait&&!this.fitting&&!this.eye&&!this.cursor&&!this.spectator?this.framing:undefined
  }
  get inPortrait(){return !!this.portraitView}
  candid=true
  get harbourPortrait(){return !!this.portraitView?.harbour}
  get portraitFriendId(){return this.portraitView?.friendId??-1}
  get posing(){return !this.spectator&&!this.cursor&&(this.fitting||!!this.framing&&!this.eye)}
  private readonly group={x:0,y:0,z:0,span:{left:0,right:0},members:new Set<number>()}
  private get wideGroup(){
    return this.framing==='wide'&&this.posing&&!this.fitting&&!this.room.me.aboard&&this.group.members.size>1?this.group:undefined
  }
  get photoSubject(){return this.portraitView?.subject??this.wideGroup??(this.posing?this.position:undefined)}
  groupLens(p:Person){
    if(!this.wideGroup?.members.has(p.id))return
    const eye=this.camera.position
    // Leave a friend facing away alone. The rig limits the neck turn.
    if(Math.abs(angular(Math.atan2(p.x-eye.x,p.z-eye.z)-p.a))<1.12)return eye
  }
  private frameGroup(q:P,forwardX:number,forwardZ:number,radius:number){
    const group=this.group,{members,span}=group
    members.clear()
    members.add(this.room.me.id)
    Object.assign(group,q)
    span.left=span.right=0
    const edge=radius*Math.tan(this.camera.fov*Math.PI/360)*this.camera.aspect
    for(const friend of this.room.others.values()){
      if(friend.aboard||Math.abs((friend.y??0)-q.y)>.6)continue
      const x=friend.x-q.x,z=friend.z-q.z
      const depth=x*forwardX+z*forwardZ
      if(depth< -1.6||depth>2.5||x*x+z*z>16)continue
      // Project each row onto the host's plane. A nearer shoulder takes
      // more space and a group may stand entirely on one side.
      const side=(z*forwardX-x*forwardZ)*radius/(radius+depth)
      if(Math.abs(side)>edge)continue
      members.add(friend.id)
      span.left=Math.min(span.left,side)
      span.right=Math.max(span.right,side)
    }
  }
  private turnAfter=0
  private dot=new T.Vector3()
  private focusY=NaN
  private queue:Leg[]=[]
  private aisle=false
  active?:GuideRoute & {goal:Place;terminal?:{sign:TerminalSign;deck:FerryDeck}}
  onFerry: (deck?:FerryDeck,sail?:number,guided?:boolean)=>void=()=>{}
  goal?:Place
  readonly ride:WheelRideControl
  onMap=()=>{}
  obstruction?:(eye:T.Vector3,camera:T.Vector3)=>number
  private origin=new T.Vector3()
  private chase=new Chase()
  constructor(readonly camera:T.PerspectiveCamera,readonly room:Room,readonly sound:Ambience,readonly atlas:Atlas,readonly coast:Surfaces,readonly passage:Passage,params:URLSearchParams){
    this.ride=new WheelRideControl(room)
    let view=params.get('view')
    if(!view)try{view=localStorage.getItem('harbour.view')}catch{}
    this.eye=view==='first'
    const at=params.get('at')
    if(at!==null){
      if(bay&&room.solo&&at.startsWith('walk-')){
        const target=walkView(atlas,coast,at)
        if(target)this.go(target,false)
        else toast('呢段路未開放或者位置有變，請喺地圖揀另一段。')
      }else this.go(place(at),false)
    }
    this.zoom(Number(params.get('alt'))||0)
    this.bind()
  }
  get first(){return this.eye}
  set first(value:boolean){
    this.zoom(0);this.eye=value;this.framing=undefined;this.chase.reset()
    if(this.room.me.wheel)this.faceWheel()
    else if(this.room.me.seat>=0)this.faceBench(this.room.me.seat)
    try{localStorage.setItem('harbour.view',value?'first':'third')}catch{}
  }
  get position():P{const {x,y,z}=this.room.me;return {x,y:y??0,z}}
  get focus():P{return this.cursor??this.position}
  get rate(){return approachRates[this.index]}
  get guide(){return !!this.active||!!this.room.me.onDeck||this.room.me.aboard||this.waiting}
  get target(){return this.queue.at(-1)?.goal??this.goal}
  get road(){
    const p=this.focus
    if(!this.altitude&&(this.room.me.wheel||atGate(this.room.me)))return '中環 · 香港摩天輪'
    if(p.y<6&&pierLobby(p.x,p.z))return pierBoarding(p.x,p.z,p.y)?'天星碼頭 · 登船長廊':'天星碼頭 · 大堂'
    if(p.y<6&&pierArcade(p.x,p.z))return '天星碼頭 · 騎樓'
    let best=Infinity,name=''
    for(const s of places){
      const d=dist(s,p.x,p.z)
      if(d<best){name=s.area+' · '+s.name;best=d}
    }
    if(best<49)return name
    const hit=this.atlas.paths.nearest(p.x,p.z,p.y,e=>!!e.name)
    if(hit&&hit.edge.name)return hit.edge.name
    if(this.room.me.aboard&&!this.altitude)return '維多利亞港'
    return best<180?name:p.z>0?'九龍半島':p.z< -1200?'香港島':'維港兩岸'
  }
  private bind(){
    const canvas=$<HTMLCanvasElement>('world')
    // A touch drag in the bottom-left quarter is relative to the finger.
    // A controller or laptop never has to look through an on-screen stick.
    let walkFinger=-1,downX=0,downY=0,multi=false,seatPreview=false
    const cancelPreview=()=>{
      this.clearBenchPointer()
      this.clearWheelPointer(true)
      if(seatPreview)this.seats.clear()
      seatPreview=false
    }
    const endWalk=(e?:PointerEvent)=>{
      if(e&&e.pointerId!==walkFinger)return
      walkFinger=-1;this.tap.release('Stick');this.stick.set(0,0)
    }
    canvas.onpointerdown=e=>{
      if(e.button!==0)return
      canvas.setPointerCapture(e.pointerId)
      // The stick has its own pointer outside the camera map. A second
      // contact disqualifies the whole gesture, in either release order.
      multi=this.pointers.size>0||walkFinger>=0
      if(multi){
        cancelPreview()
        this.pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
        return
      }
      this.drag=0
      const ferry=e.pointerType==='touch'&&!!this.room.me.onDeck
      const prior=this.seats.current
      const cushion=ferry&&this.aimSeat(e,false)>=0
      seatPreview=cushion&&(prior<0||this.seats.current!==prior)
      if(cushion||e.pointerType==='touch'&&this.room.me.wheel&&this.aimWheel(e)>=0){
        this.pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
        return
      }
      // A finger on a cushion must not start the lower-left walk stick.
      if(!$('hud').hidden&&this.aimBench(e)>=0){
        this.pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
        return
      }
      if(e.pointerType==='touch'&&walkFinger<0&&e.clientX<innerWidth*.39&&e.clientY>innerHeight*.42&&!$('hud').hidden){
        walkFinger=e.pointerId;downX=e.clientX;downY=e.clientY
        this.tap.press('Stick',performance.now())
        return
      }
      this.pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
    }
    canvas.onpointermove=e=>{
      // A seat can fill the thumb-stick corner. A tap selects it while
      // dragging from the same spot still walks down the aisle.
      const start=this.pointers.get(e.pointerId)
      if(!multi&&start&&this.room.me.wheel&&e.pointerType==='touch'&&this.pointers.size===1&&walkFinger<0&&
        start.x<innerWidth*.39&&start.y>innerHeight*.42&&!$('hud').hidden){
        if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<7)return
        walkFinger=e.pointerId;downX=start.x;downY=start.y
        this.pointers.delete(walkFinger)
        this.clearWheelPointer()
        this.tap.press('Stick',performance.now())
      }
      if(e.pointerId===walkFinger){
        this.stick.set((e.clientX-downX)/48,(e.clientY-downY)/48).clampLength(0,1)
        if(this.stick.lengthSq()<.012)this.stick.set(0,0)
        return
      }
      const a=this.pointers.get(e.pointerId)
      if(!a){
        if(e.pointerType==='mouse'&&!$('hud').hidden){
          this.benchCursor=false
          if(this.room.me.wheel){
            const i=this.aimWheel(e),busy=i>=0&&this.ride.busy(this.room.me.wheel[0],i,this.room.now())
            this.showWheelCursor(i,busy)
            return
          }
          this.wheelCursor=false
          if(this.room.me.onDeck){
            const q=this.room.me.onDeck,spot=this.aimSeat(e,false)
            const busy=spot>=0&&this.busySeat(q[0],levelOf(q),spot)
            canvas.style.cursor=spot<0?'':busy?'not-allowed':'pointer'
            canvas.title=spot<0?'':busy?'已有人坐':cabinLabel(spot)+' · 坐下'
            return
          }
          const hit=this.pick(e)
          this.benchCursor=hit>=0
          canvas.style.cursor=hit>=0&&this.busyBench(hit)?'not-allowed':hit!==-1?'pointer':''
          canvas.title=hit<=-2?'搭天星小輪':hit<0?'':this.busyBench(hit)?'已有人坐':this.room.me.seat===hit?'起身':'坐低'
        }
        return
      }
      const dx=e.clientX-a.x,dy=e.clientY-a.y
      if(this.drag<7&&this.drag+Math.abs(dx)+Math.abs(dy)>=7)cancelPreview()
      if(this.pointers.size>1){
        const other=[...this.pointers.values()].find(p=>p!==a)!
        const old=a.distanceTo(other),next=a.set(e.clientX,e.clientY).distanceTo(other)
        this.zoom((this.altitude+14)*clamp(old/Math.max(1,next),.6,1.6)-14)
        return
      }
      this.turn(-dx*3.12/Math.max(535,Math.min(innerWidth,innerHeight)),dy*2.45/Math.max(510,innerHeight))
      this.drag+=Math.abs(dx)+Math.abs(dy)
      a.set(e.clientX,e.clientY)
    }
    canvas.onpointerleave=()=>{
      this.clearBenchPointer()
      this.clearWheelPointer(true)
    }
    canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      endWalk(e)
      if(this.pointers.delete(e.pointerId))cancelPreview()
    }
    canvas.onpointerup=e=>{
      if(e.pointerId===walkFinger){endWalk(e);return}
      if(!multi&&this.pointers.has(e.pointerId)&&this.drag<7){
        seatPreview=false
        if($('hud').hidden)$('hud').hidden=false
        else if(this.room.me.wheel){
          const hit=this.aimWheel(e)
          if(hit>=0)this.chooseWheel(hit)
        }else if(this.room.me.onDeck){
          const hit=this.aimSeat(e,true)
          if(hit>=0&&this.seats.current<0)toast('呢個位已經有人坐')
        }else{
          const i=this.pick(e)
          if(i===-2||i===-3)this.board(i===-3?'right':'left')
          else if(i>=0)this.findSeat(i)
        }
      }
      this.pointers.delete(e.pointerId)
    }
    canvas.onwheel=e=>{
      e.preventDefault()
      const q=clamp(e.deltaY*(e.deltaMode?16:1)*.0022,-.72,.72)
      this.zoom((this.altitude+10)*Math.exp(q)-10)
    }
    const clear=()=>{endWalk();this.releaseKeys();this.pointers.clear();cancelPreview();this.clearWheelPointer()}
    window.addEventListener('blur',clear)
    document.addEventListener('visibilitychange',clear)
    window.addEventListener('keydown',e=>{
      if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||
        e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||
        (e.target instanceof HTMLElement&&e.target.isContentEditable))return
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
      if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()
      if(e.repeat)return
      this.steps.add(e.code)
      this.tap.press(e.code,performance.now())
      switch(e.code){
        case 'Escape': $('hud').hidden=false;if(this.spectator){this.seaView();break}if(this.altitude)this.zoom(0);else this.stop();break
        case 'KeyM': this.onMap();break
        case 'KeyE': this.action();break
        case 'KeyP': $('quick-photo').click();break
        case 'KeyG': this.onLook();break
        case 'KeyH': this.gesture();break
        case 'Digit1': this.gesture('peace');break
        case 'Digit2': this.gesture('point');break
        case 'Digit3': this.gesture('clap');break
        case 'Digit4': this.gesture('heart');break
        case 'Digit5': this.gesture('bow');break
        case 'Digit6': this.gesture('cheer');break
        case 'Digit7': this.gesture('dance');break
        case 'KeyF': this.board();break
        case 'KeyV': this.first=!this.first;break
        case 'KeyR': this.home();break
        case 'KeyB': this.aerial();break
      }
    })
    window.addEventListener('keyup',e=>{this.steps.delete(e.code);this.tap.release(e.code)})
    $('wave').onclick=()=>this.gesture()
    $('use').onclick=()=>this.action()
    $('home').onclick=()=>this.home()
  }
  private turn(dx:number,dy:number){
    if(!dx&&!dy)return
    if(this.spectator){
      this.spectator.pan=angular(this.spectator.pan+dx)
      this.spectator.tilt=clamp(this.spectator.tilt+dy,-.96,1.05)
      return
    }
    this.framing=undefined;this.followShow=false;this.shorePreview=0
    this.clearWheelPointer(true)
    this.yaw=angular(this.yaw+dx)
    // A low aerial view may already be looking up at the show. Do not
    // snap it down to the ordinary aerial limit on the first drag.
    const downOnly=this.altitude&&this.pitch<=-.22
    this.pitch=clamp(this.pitch+dy,-1.46,downOnly?-.22:1.21)
    this.turnAfter=performance.now()+4200
  }
  zoom(height:number){
    this.spectator=undefined
    this.shorePreview=this.extraFov=0
    this.setAltitude(height)
  }
  // Automatic ferry transfers reset the player's camera underneath the
  // water view. Leave its bank, pan and tilt intact until a user action.
  private setAltitude(height:number){
    height=clamp(height,0,bay?900:2800)
    if(height<.25)height=0
    if(!height||!this.altitude)this.followShow=false
    if(!this.altitude&&height){
      this.backPitch=this.pitch
      this.cursor=this.position
    }
    if(height){
      const a=Math.min(1,height/24),b=Math.min(1,height/1350)
      if(!this.altitude||height<25||this.altitude<25||performance.now()>this.turnAfter)
        this.pitch=mix(this.backPitch,-.602-.43*b,a)
    }else if(this.altitude){
      this.pitch=this.backPitch;this.cursor=undefined;this.showOffset=undefined
    }
    this.altitude=height
    if(this.followShow)this.frameShow(this.focus)
  }
  aerial(){this.zoom(this.altitude?0:290)}
  private commitLook(){
    // Save a complete choice on the first edit. Otherwise changing the
    // coat first on a migrated look could change the head on next load.
    const p=this.room.me
    p.avatar=avatarOf(p)
    writeLook('avatar',p.avatar)
    if(p.hair)writeLook('hair',p.hair)
    if(p.hairColor)writeLook('hairColor',p.hairColor)
    if(p.style)writeLook('style',p.style)
    this.room.move(true)
  }
  changeLook(look:Avatar){
    this.room.me.avatar=look
    this.commitLook()
  }
  // Send the whole outfit in one pose. Peers never see a new body
  // combined with the old face or a transient, undyed haircut.
  wearSet(look:{avatar:Avatar,hair:Hair,hairColor:HairColor,style:string}){
    const p=this.room.me
    p.avatar=look.avatar
    p.hair=look.hair
    p.hairColor=look.hairColor
    p.style=look.style
    this.commitLook()
  }
  chooseCharacter(style:string,cut:Hair){
    const p=this.room.me
    if(!isStyle(style))return
    if(!p.avatar||p.avatar==='penguin')p.avatar='jacket'
    p.hair=cut
    p.style=style
    this.commitLook()
  }
  styleOutfit(style:string){
    const p=this.room.me
    if(!isStyle(style)||style===p.style)return
    p.style=style
    this.commitLook()
  }
  styleHair(cut:Hair|undefined,tone?:HairColor){
    if(!cut&&!tone)return
    if(cut)this.room.me.hair=cut
    if(tone)this.room.me.hairColor=tone
    this.commitLook()
  }
  gesture(kind?:Gesture){
    const me=this.room.me
    if(kind)me.gesture=kind
    else delete me.gesture
    me.wave=this.room.now()
    this.room.move(true)
    if(!this.fitting&&(this.first||this.altitude))toast(kind?{peace:'擺咗個 V 字',point:'指向前面',clap:'拍手',heart:'比心',bow:'鞠躬',cheer:'歡呼',dance:'跳舞'}[kind]:'向朋友揮手')
  }
  readonly benchPointer=new BenchPointer()
  private benchCursor=false
  private clearBenchPointer(){
    this.benchPointer.clear()
    if(this.benchCursor){
      const canvas=$('world')
      canvas.style.cursor='';canvas.title=''
      this.benchCursor=false
    }
  }
  private aimBench(e:PointerEvent){
    if(this.spectator||this.altitude||this.posing)return -1
    return this.benchPointer.point(this.nearSeats(),this.camera,e.clientX,e.clientY,this.busyBench,this.obstruction)
  }
  private pick(e:PointerEvent){
    if(this.spectator||this.altitude||this.room.me.aboard||this.room.me.wheel)return -1
    const bench=this.aimBench(e)
    if(bench>=0)return bench
    const p=this.position
    let nearest=46,index=-1
    const test=(spot:P,id:number,r:number)=>{
      const d=this.dot.set(spot.x,spot.y,spot.z).project(this.camera)
      if(Math.abs(d.z)>=1)return
      const delta=Math.hypot((d.x+1)*innerWidth/2-e.clientX,(1-d.y)*innerHeight/2-e.clientY)
      if(delta<nearest&&delta<r){index=id;nearest=delta}
    }
    const now=this.room.now()
    for(const side of ['left','right'] as const){
      const b=this.passage.frame(now,liveSailing(now,side))
      if(horizontal(b,p)<1300)test({...b,y:b.y+4},side==='left'?-2:-3,clamp(5400/horizontal(b,p),12,44))
    }
    return index
  }
  private readonly benches=new BenchAccess()
  private nearSeats(){
    const p=this.room.me
    if(p.aboard||p.onDeck||p.wheel||p.cabin!==undefined||this.active)return []
    if(p.seat>=0)return [p.seat]
    return this.benches.near(this.atlas,this.coast,this.position)
  }
  private readonly busyBench=(i:number)=>{
    for(const peer of this.room.others.values())if(peer.seat===i)return true
    return false
  }
  private seatIndex(){
    const ids=this.nearSeats(),pointed=this.benchPointer.pointed
    // A newly occupied target must fail on that exact seat. Never silently
    // send the walker to whichever neighbour happens to be free instead.
    if(pointed>=0&&ids.includes(pointed))return pointed
    return ids.find(i=>!this.busyBench(i))??-1
  }
  readonly seats=new SeatPointer()
  private arriveOnFoot=false
  private readonly busySeat=(sail:number,deck:FerryDeck,id:number)=>this.cabinBusy(sail,deck,id)
  private aimSeat(e:PointerEvent,pin:boolean){
    const q=this.room.me.onDeck
    if(!q||this.altitude||this.spectator||this.fitting)return -1
    return this.seats.point(this.passage.frame(this.room.now(),q[0]),q,this.camera,e.clientX,e.clientY,this.busySeat,pin)
  }
  private stepOn(q:Foot){
    const p=this.room.me
    this.seats.clear()
    this.framing=undefined
    this.active=undefined;this.queue=[];this.goal=arrival(q[0])
    this.arriveOnFoot=true
    this.aisle=false
    delete p.cabin;delete p.deck;delete p.walkIn
    const b=this.passage.frame(this.room.now(),q[0])
    Object.assign(p,deckPose(b,q),{onDeck:q,seat:-1,aboard:false,jump:0,sail:0})
    this.focusY=NaN;this.chase.reset()
    this.pitch=-.235
    this.room.move(true)
  }
  private standInCabin(){
    const p=this.room.me
    if(!p.aboard||!p.sail||!p.deck||p.cabin===undefined)return
    const q=besideSeat(p.sail,p.deck,p.cabin)
    alignDeck(q,this.room.now())
    this.stepOn(q)
    this.yaw=-p.a
    this.releaseKeys()
    toast('已起身 · 可以自由行動')
  }
  private offDeck(){
    const p=this.room.me,q=p.onDeck
    if(!q||this.room.now()>=sailingTime(q[0]))return
    const f=terminalFrame(q[0]),side=berthSide(q[0]),spot=f.world(sideX(q[0],side,1.11),bridgeLevel(levelOf(q)),0)
    delete p.onDeck
    Object.assign(p,spot,{a:f.yaw+(side==='right'?1:-1)*Math.PI/2})
    this.yaw=-p.a;this.pitch=-.155;this.releaseKeys()
    this.walkedOff()
  }
  private walkedOff(){
    const p=this.room.me
    delete p.onDeck
    this.seats.clear();this.goal=undefined;this.ferryExit=undefined;this.arriveOnFoot=false
    this.chase.reset();this.focusY=NaN;this.room.move(true)
    toast('已落船')
  }
  private stroll(q:Foot,now:number,dt:number,dx:number,dz:number,moving:boolean,dash:boolean){
    const p=this.room.me
    if(alignDeck(q,now)){
      this.goal=arrival(q[0]);this.seats.clear()
      this.ferryExit=undefined
      toast('已到岸 · 可以由船門行出去')
    }
    const b=this.passage.frame(now,q[0]),c=Math.cos(b.yaw),s=Math.sin(b.yaw)
    if(!this.cursor)this.yaw=angular(this.yaw+angular(p.a-b.yaw-q[4]))
    const x=q[2],z=q[3]
    if(moving&&!this.cursor){
      this.framing=undefined
      this.seats.clear()
      const len=dt*(dash?3.35:1.58),n=Math.max(1,Math.ceil(len/.085))
      const u=(dx*c-dz*s)*len/n,v=(dx*s+dz*c)*len/n
      q[4]=angular(Math.atan2(-dx,-dz)-b.yaw)
      for(let i=0;i<n;i++){
        const ashore=deckStep(q,u,v,now)
        if(ashore){
          Object.assign(p,ashore,{a:Math.atan2(-dx,-dz)})
          this.walkedOff()
          return 1.58
        }
      }
    }
    Object.assign(p,deckPose(b,q))
    this.seats.update(b,q,this.busySeat)
    this.seats.group.visible&&=!this.altitude&&!this.spectator&&!this.fitting&&!this.framing
    return Math.hypot(q[2]-x,q[3]-z)/Math.max(.001,dt)
  }
  private deckAction(q:Foot){
    if(this.seats.occupied)return '已有人坐'
    if(this.seats.current>=0||this.seats.nearest(q,this.busySeat)>=0)return '坐下'
    return this.room.now()<sailingTime(q[0])?'落船':'座位及出口'
  }
  private action(){
    if(this.spectator){this.seaView();return}
    if(this.watchingFromAir){this.zoom(0);return}
    if(this.altitude){this.land();return}
    const me=this.room.me,q=me.onDeck
    if(me.wheel){
      if(wheelEntering(me.wheel,this.room.now()))return
      if(!inAisle(me.wheel))this.standWheel()
      else if(this.wheelPointer.walking>=0)this.clearWheelPointer()
      else if(this.wheelPointer.pointed>=0)this.chooseWheel(this.wheelPointer.pointed)
      else this.ride.open()
      return
    }
    if(!this.active&&atGate(me)){toast('開門時可以直接行入車廂');return}
    if(q){
      if(this.seats.occupied)return toast('呢個位已經有人坐，請揀另一個')
      const id=this.seats.current>=0?this.seats.current:this.seats.nearest(q,this.busySeat)
      if(id>=0)this.takeFerry(levelOf(q),id,q[0],this.ferryExit)
      else if(this.room.now()<sailingTime(q[0]))this.offDeck()
      else this.board()
      return
    }
    if(me.aboard&&me.cabin!==undefined){this.standInCabin();return}
    if(this.room.me.aboard||this.waiting){
      if(this.room.me.cabin===undefined)this.disembark()
      else this.board()
      return
    }
    if(this.room.me.seat>=0){this.rise();return}
    const id=this.seatIndex()
    const p=this.position
    const door=terminalAt(p.x,p.y,p.z)
    if(id>=0)this.findSeat(id)
    else if(door&&!this.active)this.onFerry(door.deck,nextDeparture(this.room.now(),door.sign))
    else if(this.nearSeats().length)toast('附近嘅座位已經有人坐')
    else if(this.active)this.stop()
    else this.onMap()
  }
  findSeat(i=this.seatIndex()){
    const p=this.room.me
    if(p.seat>=0&&(!arguments.length||p.seat===i)){this.rise();return}
    if(i<0||!this.nearSeats().includes(i)){
      toast(this.nearSeats().length?'附近嘅座位已經有人坐':'行近長櫈前面，再撳坐低')
      return
    }
    this.sitOnBench(i)
  }
  private faceBench(i:number){
    const view=benchView(this.atlas,i,this.eye)
    this.yaw=view.yaw;this.pitch=view.pitch
    this.chase.reset();this.focusY=NaN
  }
  private sitOnBench(i:number){
    const p=this.room.me,s=citySeats[i]
    if(!s||p.wheel||!this.benches.exit(this.atlas,this.coast,i))return
    if(this.busyBench(i)){toast('呢個位有人坐緊');return}
    this.clearBenchPointer()
    this.stop();this.zoom(0)
    this.framing=undefined;this.spectator=undefined
    this.faceBench(i)
    this.aisle=false;this.ferryExit=undefined;delete p.deck;delete p.walkIn;delete p.cabin
    delete p.onDeck;this.seats.clear();this.arriveOnFoot=false
    Object.assign(p,s,{seat:i,jump:0,sail:0,aboard:false})
    this.room.move(true)
  }
  private rise(){
    const p=this.room.me,exit=this.benches.exit(this.atlas,this.coast,p.seat)
    if(!exit)return false
    this.clearBenchPointer()
    Object.assign(p,exit,{seat:-1,jump:0})
    this.room.move(true)
    return true
  }
  private relocate(spot:Place,broadcast=true,floor=routeFloor(this.atlas,spot)){
    this.framing=undefined
    const p=this.room.me
    this.aisle=false;this.ferryExit=undefined;delete p.deck;delete p.walkIn;delete p.cabin
    delete p.onDeck;this.seats.clear();this.arriveOnFoot=false
    delete p.wheel
    const {x,y,z}=floor
    Object.assign(p,{x,y,z,a:-spot.yaw,aboard:false,sail:0,seat:-1,jump:0})
    this.chase.reset();this.focusY=NaN
    this.yaw=spot.yaw
    this.pitch=spot.pitch??.019
    this.turnAfter=0
    if(broadcast)this.room.move(true)
  }
  go(spot:Place,alert=true){
    if(bay&&!coastArea(spot.x,spot.z))return toast('呢個位置喺海濱範圍以外')
    const landing=arrivalFloor(this.atlas,this.coast,spot)
    if(!landing)return toast('呢度冇安全落腳位，請揀附近嘅行人路')
    this.stop();this.zoom(0);this.relocate(spot,true,landing)
    if(alert)toast(spot.name)
  }
  home(){
    this.go({...place('lookout'),...this.startPoint()},false)
  }
  private startPoint():P{
    const {x,y,z}=cityStart(this.room.me.id)
    return {x,y:y!,z}
  }
  plaza(){this.go(place('clock'))}
  portrait(close=false,harbour=false){
    this.zoom(0);this.eye=false
    if(this.room.me.wheel){this.framing='wide';this.faceWheel();return}
    this.framing=close?new Portrait(this.room.me,this.room.others.values(),harbour):'wide'
    // Select the composition when the player opens the camera. A countdown
    // or a change in the room's programme must never reframe an existing shot.
    this.portraitSky=undefined
    this.turnAfter=performance.now()+15000
    // Aim across the aisle so both rows can see the lens. Looking
    // straight aft aligns the heads of the two window passengers.
    const me=this.room.me
    const angle=me.aboard&&!close?-Math.sign(ferrySeat(me.cabin??me.id).z)*.94:0
    this.yaw=angular(Math.PI-me.a+angle)
    this.pitch=-.09
  }
  private frameShow(q:P){
    const center=sites[2], d=dist(q,center.x,center.z)
    this.yaw=Math.atan2(center.x-q.x,q.z-center.z)
    if(!this.altitude){
      // A ferry passes closer to the elevated numbers than either pier.
      this.pitch=clamp(Math.atan2(137,Math.max(1,d)),.165,.37)
      return
    }
    // Looking along the player's bearing, stay near the water at low
    // heights and widen the shot with altitude. The cursor and the
    // player's position (including their landing point) don't move.
    const h=this.altitude,level=q.y+h+1.65
    const range=Math.hypot(435,h)+90*Math.min(1,h/150)
    this.showOffset={x:Math.sin(this.yaw)*(d-range),z:Math.cos(this.yaw)*(range-d)}
    // Balance the closest barge against the upper edge of the fireworks
    // and the countdown. A shallow overhead view may need to look up.
    const top=Math.atan2(clamp(.625*range,186,435)+90-level,range)
    const bottom=Math.atan2(4-level,range-250)
    this.pitch=(top+bottom)*.5
  }
  watch(){
    this.spectator=undefined
    this.framing=undefined
    this.followShow=this.room.me.aboard||!!this.room.me.wheel||!!this.altitude
    this.shorePreview=this.followShow?0:this.room.preview||0
    this.frameShow(this.focus)
    this.turnAfter=performance.now()+60000
  }
  private watchFov(now:number,dt:number){
    const base=cameraFov(),aspect=this.camera.aspect
    if(this.room.me.wheel&&!this.spectator&&!this.cursor&&!this.fitting){
      // Keep the edges of both benches tappable on a narrow phone.
      if(!this.eye&&inAisle(this.room.me.wheel)&&aspect<.85)
        return clamp(360/Math.PI*Math.atan(.49/aspect),83,98)
      return Math.max(base,aspect<.85?83:72)
    }
    if(this.shorePreview&&(this.shorePreview!==this.room.preview||now>=this.shorePreview+this.room.previewLength))
      this.shorePreview=0
    if(aspect>=.85||this.spectator||this.framing||this.fitting||this.cursor||this.room.me.aboard){
      this.extraFov=0
      return base
    }
    if(!this.shorePreview&&!this.extraFov)return base
    let extra=0
    if(this.shorePreview){
      // A portrait phone at the TST railing otherwise cuts both fleets
      // in half. Fit the tangent to each formation's bounding sphere,
      // keeping the spectator at their real position on the promenade.
      const q=this.position,c=Math.cos(this.yaw),s=Math.sin(this.yaw)
      for(const p of droneSites){
        const x=p.x-q.x,z=q.z-p.z
        const side=Math.abs(x*c-z*s)
        const depth=(x*s+z*c)*Math.cos(this.pitch)+(p.y-q.y-1.65)*Math.sin(this.pitch)
        if(depth<=88)continue
        const edge=Math.atan2(side,depth)+Math.asin(88/Math.hypot(side,depth))
        const fov=360/Math.PI*Math.atan(Math.tan(edge)/(.95*aspect))
        extra=Math.max(extra,Math.min(112,fov)-base)
      }
    }
    const change=this.reduced?180:150*dt
    this.extraFov+=clamp(extra-this.extraFov,-change,change)
    return base+this.extraFov
  }
  land(){
    if(!this.cursor)return
    const hit=this.atlas.paths.mapPin(this.cursor.x,this.cursor.z,this.position,125)
    if(!hit){toast('準星下面冇行人路，試吓移近岸邊');return}
    this.go({...place('lookout'),...hit.p,yaw:this.yaw,id:'custom',name:hit.edge.name||'附近行人路',pitch:0})
  }
  board(side?:BerthSide){
    const p=this.room.me
    if(p.wheel){toast('落咗摩天輪先可以搭船');return}
    if(p.onDeck){this.onFerry(levelOf(p.onDeck),p.onDeck[0]);return}
    if(p.aboard&&p.cabin===undefined){this.disembark();return}
    if(p.aboard||p.cabin!==undefined){this.onFerry(p.deck,p.sail);return}
    const point=this.position
    const door=terminalAt(point.x,point.y,point.z)
    this.onFerry(door?.deck,door||side?nextDeparture(this.room.now(),door?.sign??shoreStart(point),side):undefined)
  }
  get waiting(){const p=this.room.me;return !p.aboard&&p.cabin!==undefined}
  ferryExit?:Place
  cabinBusy(sail:number,deck:FerryDeck,cabin:number){
    if(!canSit(cabin,deck))return true
    for(const o of this.room.others.values()){
      if(o.sail===sail&&(o.deck??'upper')===deck&&(o.cabin??o.id)===cabin)return true
    }
    return false
  }
  // Reserving a seat keeps the passenger on the quay until the actual
  // vessel has arrived. One move at docking puts everyone on their seats.
  takeFerry(deck:FerryDeck,cabin:number,sail:number,exit:Place=arrival(sail),guided=false){
    const p=this.room.me,now=this.room.now()
    if(p.wheel)return false
    const same=p.onDeck?.[0]===sail||p.sail===sail&&(p.aboard||this.waiting)
    if((!same&&now>=sailingTime(sail)&&!this.sailing(sail))||now>=arriveTime(sail)){
      toast('呢班船已經開咗，請揀下一班')
      return false
    }
    if(this.cabinBusy(sail,deck,cabin)){
      toast('呢個位有人坐緊，請揀另一個')
      return false
    }
    const sign=Math.sign(sail)
    if(!same){
      this.active=undefined
      if(!guided)this.queue=[]
      if(guided)this.setAltitude(0)
      else this.zoom(0)
    }
    this.releaseKeys()
    this.framing=undefined
    if(exit.id!==arrival(sail).id)this.queue=[]
    if(now<dockTime(sail)){
      if(!same){
        const pier=departure(sign)
        if(horizontal(this.position,pier)>45||p.aboard||p.seat!==-1)this.relocate(this.landing(pier),false)
      }
      p.aboard=false
      this.aisle=false
    }else{
      Object.assign(p,this.passage.seat(now,sail,cabin,deck))
      p.aboard=true
      this.aisle=false
    }
    this.arriveOnFoot=!guided&&exit.id===arrival(sail).id&&
      (p.onDeck?.[0]===sail||p.aboard&&p.sail===sail&&this.arriveOnFoot)
    delete p.onDeck;this.seats.clear()
    Object.assign(p,{cabin,sail,deck,seat:-1,jump:0})
    delete p.walkIn
    this.ferryExit=exit
    this.goal=arrival(sign)
    this.chase.reset();this.focusY=NaN
    if(p.aboard)this.seatView()
    this.room.move(true)
    toast((p.aboard?'入座':'已留位 · 等候靠岸')+'　'+(deck==='upper'?'上層 ':'下層 ')+cabinLabel(cabin))
    return true
  }
  sailing(sail:number){
    for(const o of this.room.others.values())if(o.aboard&&o.sail===sail||o.onDeck?.[0]===sail)return o
  }
  private seatView(){
    const p=this.room.me
    const seat=ferrySeat(p.cabin??p.id)
    // From a rear aisle seat, aim between the two window passengers.
    const inside=Math.abs(seat.x)<ferryFrontRow&&Math.abs(seat.z)<Math.abs(ferrySeat(0).z)
    this.yaw=angular(-p.a+Math.sign(seat.z*seat.x)*(inside?1.04:.74))
    this.pitch=-.157
    this.turnAfter=0
  }
  private landing(goal:Place){
    // On the narrow K11 spur line up along the rails. Everyone still
    // faces the tree and the host keeps the original camera position.
    const angle=goal.id==='lv'?-Math.PI*.5:goal.yaw
    const offset=start(this.room.me.id),c=Math.cos(angle),s=Math.sin(angle)
    // A full step between rows keeps the last group clear of the railing
    // and the tactile route on the Star Ferry apron.
    const x=offset.x*(offset.z?1:.8),z=offset.z*(goal.id==='star'?.72:.6)
    const pin={...goal,x:goal.x+x*c-z*s,z:goal.z+x*s+z*c}
    return {...pin,...arrivalFloor(this.atlas,this.coast,pin)}
  }
  leaveFerry(){
    const p=this.room.me
    if(p.onDeck){
      if(this.room.now()>=sailingTime(p.onDeck[0]))return false
      this.offDeck();return true
    }
    if(!p.sail||(!p.aboard&&!this.waiting))return false
    if(this.waiting){this.stop();return true}
    const now=this.room.now()
    if(now>=sailingTime(p.sail)&&now<arriveTime(p.sail))return false
    if(now<sailingTime(p.sail)){
      this.queue=[];this.disembark(departure(p.sail))
    }else this.disembark()
    return true
  }
  private disembark(goal=this.ferryExit??arrival(this.room.me.sail!)){
    this.setAltitude(0)
    this.relocate(this.landing(goal))
    this.goal=undefined
    if(this.queue.length)this.nextLeg()
    else toast('到咗'+goal.area+goal.name)
  }
  join(id:number){
    const friend=this.room.others.get(id)
    if(!friend)return toast('朋友已離開')
    if(friend.wheel){
      this.go(place('gondola'),false)
      toast('朋友喺摩天輪上，行上樓梯可以揀位')
      return
    }
    const sail=friend.onDeck?.[0]??friend.sail
    if((friend.onDeck||friend.aboard||friend.cabin!==undefined)&&sail){
      this.stop()
      if(this.room.me.wheel)this.ride.exit()
      this.spectator=undefined
      // A friend walking on the ferry has a moving local position.
      // Join the sailing just as for a seated friend, never the water below.
      if(friend.onDeck)this.onFerry(levelOf(friend.onDeck),sail)
      else if(friend.cabin===undefined){
        // Finish a trip shared by a client from before the seat picker.
        const p=this.room.me
        Object.assign(p,this.passage.seat(this.room.now(),sail,p.id,friend.deck),
          {aboard:true,sail,deck:friend.deck,seat:-1,jump:0})
        delete p.walkIn;delete p.cabin;this.ferryExit=undefined
        this.aisle=false;this.goal=arrival(sail);this.seatView()
        this.room.move(true)
      }else this.onFerry(friend.deck,sail)
      return
    }
    if(friend.seat>=0){
      const taken=new Set([...this.room.others.values()].map(o=>o.seat))
      const next=this.benches.beside(this.atlas,this.coast,friend.seat,taken)
      if(next>=0){
        if(this.room.me.wheel)this.ride.exit()
        this.sitOnBench(next);return
      }
      const beside=this.benches.exit(this.atlas,this.coast,friend.seat)
      if(beside){this.go({...place('lookout'),...beside,yaw:-friend.a},false);return}
    }
    const y=friend.y??this.atlas.ground(friend.x,friend.z)
    const here=arrivalFloor(this.atlas,this.coast,{x:friend.x,y,z:friend.z})
    if(!here)return toast('朋友身邊冇安全落腳位，等佢行開少少再試')
    for(const angle of [0,Math.PI,Math.PI*.5,-Math.PI*.5]){
      const x=friend.x+Math.cos(angle-friend.a),z=friend.z+Math.sin(angle-friend.a)
      const spot=joinFloor(this.atlas,this.coast,here,x,z)
      if(!spot)continue
      this.go({...place('lookout'),...spot,yaw:-friend.a},false)
      return
    }
    this.go({...place('lookout'),...here,yaw:-friend.a},false)
  }
  stop(){
    if(this.waiting){
      const p=this.room.me
      delete p.cabin;delete p.deck;delete p.walkIn
      p.sail=0;this.ferryExit=undefined
      this.room.move(true)
    }
    this.active=undefined;this.queue=[]
    if(!this.room.me.aboard)this.goal=undefined
    this.releaseKeys()
    this.turnAfter=0
  }
  guideTo(target:Place){
    if(this.room.me.wheel){toast('落咗摩天輪先可以帶路');return}
    if(this.room.me.onDeck){toast('請先落船再帶路');return}
    if(this.room.me.seat>=0&&!this.rise())return
    const legs=mapPlan(this.atlas,this.coast,this.position,target)
    if(!legs.length){toast('兩邊未有相連嘅行人路，可以直接去目的地');return}
    this.stop();this.zoom(0)
    this.room.me.seat=-1
    this.queue=legs
    this.nextLeg()
  }
  nextLeg(){
    const next=this.queue.shift()
    this.goal=next?.goal
    this.turnAfter=0
    if(!next)return
    if(next.type==='boat')this.onFerry(undefined,nextDeparture(this.room.now(),next.sign),true)
    else{
      this.active={line:next.line,goal:next.goal,progress:0}
      const start=next.line.at(0)
      this.yaw=ahead(start,next.line.at(3))
      this.pitch=-.074
    }
  }
  private walkAlong(dt:number,people:readonly VisitorBody[]){
    const route=this.active!
    const v=1.48*this.rate,p=this.room.me
    const boarding=this.queue[0]?.type==='boat'&&route.progress+dt*v>=route.line.length
    const adjusted=guideStep(this.atlas,this.coast,p as P,route,dt*v,people)
    const travelled=dist(p,adjusted.x,adjusted.z)
    if(route.progress>=route.line.length||boarding){
      this.active=undefined
      if(route.terminal){
        this.onFerry(route.terminal.deck,nextDeparture(this.room.now(),route.terminal.sign),true)
        return 0
      }
      const last=this.goal!
      // Finish on the free point actually reached. An occupied map pin
      // must never pull the player back through the last visitor.
      this.relocate({...last,x:adjusted.x,y:adjusted.y,z:adjusted.z})
      if(!this.queue.length)toast('到咗'+last.name)
      this.nextLeg()
      return 0
    }
    const spot=route.line.at(route.progress)
    const behind=route.line.at(route.progress-.58),aheadOf=route.line.at(route.progress+1.26)
    const aim=route.line.at(route.progress+2.8+this.rate*.12)
    const dir=ahead(behind,aheadOf)
    Object.assign(p,adjusted,{a:-dir})
    if(performance.now()>this.turnAfter&&!this.pointers.size){
      const k=1-Math.exp(-dt*(this.reduced?2.7:4.9))
      let angle=horizontal(spot,aim)>.2?ahead(spot,aim):dir
      // Look past the next person in the boarding queue. Preserve free
      // camera control and the window view when travelling alone.
      if(route.terminal&&!this.first&&this.room.others.size){
        const s=Math.sin(dir),c=Math.cos(dir)
        for(const peer of this.room.others.values()){
          if(peer.aboard||Math.abs((peer.y??0)-adjusted.y)>1.25)continue
          const x=peer.x-adjusted.x,z=peer.z-adjusted.z,behind=z*c-x*s
          if(behind>.2&&behind<5&&Math.abs(x*c+z*s)<.55){angle+=.65;break}
        }
      }
      this.yaw=angular(this.yaw+angular(angle-this.yaw)*k)
      const slope=Math.atan2(aim.y-spot.y,horizontal(spot,aim))
      this.pitch=mix(this.pitch,clamp(slope*.8-.059,-.46,.39),k)
    }
    return Math.min(v,travelled/Math.max(.001,dt))
  }
  private faceWheel(){
    const q=this.room.me.wheel!
    // Look diagonally through the near window, clear of the next cabin.
    this.clearWheelPointer()
    this.yaw=this.eye&&!inAisle(q)?angular(Math.PI+.31*Math.sign(wheelSeats[q[1]].x)-wheel.yaw):cabinHeading(q)
    // A standing rider must see the cushions as well as the glass.
    this.pitch=inAisle(q)?(this.eye?-.83:-.64):this.eye?-.045:-.17
  }
  readonly wheelPointer=new WheelPointer()
  // The world canvas is shared with bench and ferry prompts. Only clear
  // hints set by wheel hover, even if a server update already ended the ride.
  private wheelCursor=false
  private showWheelCursor(i:number,busy=false){
    const canvas=$('world')
    this.wheelCursor=i>=0
    canvas.style.cursor=i<0?'':busy?'not-allowed':'pointer'
    canvas.title=i<0?'':busy?'已有人坐':'坐低 · '+'ABCD'[i]+' 位'
  }
  private clearWheelPointer(keepWalk=false){
    if(this.wheelCursor)this.showWheelCursor(-1)
    if(!keepWalk||this.wheelPointer.walking<0)this.wheelPointer.clear()
  }
  private aimWheel(e:PointerEvent){
    const q=this.room.me.wheel,now=this.room.now()
    if(!q||!inAisle(q)||wheelEntering(q,now)||this.altitude||this.spectator||this.fitting||this.framing)return -1
    const pointer=this.wheelPointer
    const id=pointer.point(q[0],now,this.camera,e.clientX,e.clientY)
    pointer.update(q[0],now,pointer.target>=0&&this.ride.busy(q[0],pointer.target,now))
    return id
  }
  chooseWheel(seat:number){
    const q=this.room.me.wheel,now=this.room.now()
    if(!q||!inAisle(q)||wheelEntering(q,now)||!Number.isInteger(seat)||!wheelSeats[seat])return false
    this.wheelPointer.walking=-1
    if(nearWheelSeat(q,seat))return this.sitWheel(seat)
    if(this.ride.busy(q[0],seat,now)){toast('呢個位已經有人坐');return false}
    this.releaseKeys()
    this.framing=undefined;this.followShow=false
    this.wheelPointer.walking=seat
    this.clearWheelPointer(true)
    return true
  }
  // Walk with normal aisle collisions. Send the adjacent standing pose
  // before requesting the seat so the room verifies the same approach.
  private approachWheelSeat(dt:number,now:number){
    const q=this.room.me.wheel,seat=this.wheelPointer.walking
    if(!q||!inAisle(q)||seat<0||dt<=0)return 0
    if(this.ride.busy(q[0],seat,now)){
      this.clearWheelPointer();toast('呢個位已經有人坐');return 0
    }
    if(nearWheelSeat(q,seat)){
      this.clearWheelPointer()
      this.sitWheel(seat)
      return 0
    }
    const direction=Math.sign(wheelSeats[seat].z-q[3])
    const speed=this.ride.walk(q,Math.sin(wheel.yaw)*direction,Math.cos(wheel.yaw)*direction,dt,now)
    if(!speed&&dt>.002){this.clearWheelPointer();toast('行道有人，等佢行開少少')}
    return speed
  }
  sitWheel(seat:number){
    if(!this.ride.sit(seat))return false
    this.releaseKeys();this.framing=undefined;this.followShow=false
    this.faceWheel()
    return true
  }
  standWheel(){
    if(!this.ride.stand())return false
    this.faceWheel()
    this.releaseKeys();this.framing=undefined;this.followShow=false
    return true
  }
  leaveWheel(){
    if(!this.ride.exit())return
    this.clearWheelPointer()
    this.releaseKeys()
    this.framing=undefined;this.chase.reset();this.focusY=NaN
    this.zoom(0)
    this.yaw=-this.room.me.a;this.pitch=-.13
    toast('已返到摩天輪月台')
  }
  private steer(dt:number,now:number,people:readonly VisitorBody[]=[]){
    const p=this.room.me
    const key=(...codes:string[])=>Number(codes.some(code=>this.steps.has(code)))
    this.turn((key('KeyL')-key('KeyJ'))*1.68*dt,(key('KeyI')-key('KeyK'))*1.09*dt)
    const lateral=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+this.stick.x
    const forward=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')-this.stick.y
    const m=Math.hypot(lateral,forward),moving=m>.045
    if(moving||this.fitting||this.active||p.aboard)this.shorePreview=0
    if(moving||this.fitting)this.spectator=undefined
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw)
    const dx=(s*forward+c*lateral)/Math.max(1,m),dz=(s*lateral-c*forward)/Math.max(1,m)
    const dash=key('ShiftLeft','ShiftRight')||this.tap.running
    if(this.cursor&&moving){
      this.followShow=false
      const speed=(dash?2.6:1)*Math.min(1050,Math.max(3.8,this.altitude*.73))
      this.cursor.x=clamp(this.cursor.x+dx*speed*dt,bay?aerialArea.minX:limits.east+1,bay?aerialArea.maxX:limits.west-1)
      this.cursor.z=clamp(this.cursor.z+dz*speed*dt,bay?aerialArea.minZ:limits.south+1,bay?aerialArea.maxZ:limits.north-1)
      this.cursor.y=Math.max(1.25,this.atlas.ground(this.cursor.x,this.cursor.z))
    }
    if(p.wheel){
      if(this.ride.arrival(now)){this.leaveWheel();return 0}
      if(moving||this.cursor||this.fitting||this.spectator||this.framing||!inAisle(p.wheel))this.clearWheelPointer()
      const speed=wheelEntering(p.wheel,now)&&inAisle(p.wheel)?entrySpeed(p.wheel[3])
        :this.wheelPointer.walking>=0?this.approachWheelSeat(dt,now)
        :moving&&!this.cursor&&!this.fitting&&!this.spectator&&inAisle(p.wheel)
        ?this.ride.walk(p.wheel,dx,dz,dt,now):0
      if(p.wheel)Object.assign(p,wheelPose(p.wheel,now))
      if(this.followShow&&!this.cursor)this.frameShow(this.position)
      return speed
    }
    if(this.waiting&&p.sail){
      if(moving&&!this.cursor){
        this.stop();toast('已取消候船')
        return 0
      }
      if(now<dockTime(p.sail))return 0
      if(now>=arriveTime(p.sail)){
        this.stop();toast('呢班船已離開，請重新揀位')
        return 0
      }
      this.takeFerry(p.deck!,p.cabin!,p.sail,this.ferryExit,true)
    }
    if(p.onDeck)return this.stroll(p.onDeck,now,dt,dx,dz,moving,!!dash)
    if(this.seats.group.visible)this.seats.clear()
    if(p.aboard&&p.sail){
      // A later choice overrides deck tracking. In particular, leaving
      // water view partway across must not reopen it at the dock.
      if(!this.cursor&&(this.spectator||moving||this.fitting))this.followShow=false
      if(now-sailingTime(p.sail)>=crossingMs){
        if(this.arriveOnFoot&&p.cabin!==undefined){
          this.standInCabin()
          toast('已到岸 · 行去船門落船，亦可以撳「座位及出口」')
          return 0
        }
        // A pier can block the show. Continue an explicit deck Watch
        // from the water, after disembarking on the correct bank.
        const watching=this.followShow&&!this.cursor&&
          activeShow(now,this.room.preview,this.room.previewLength,this.room.newYearVideo)
        this.disembark()
        if(watching)this.seaView()
        return 0
      }
      const trip=this.passage.passenger(now,p.sail,p.cabin??p.id,p.deck,p.walkIn)
      const spot=trip.pose
      const settled=this.aisle&&!trip.walking
      this.aisle=trip.walking
      if(this.followShow&&!this.cursor)this.frameShow(spot)
      else if(!this.cursor){
        if(this.aisle&&performance.now()>this.turnAfter){
          this.yaw=angular(this.yaw+angular(-spot.a-this.yaw)*(1-Math.exp(-dt*9)))
        }else this.yaw=angular(this.yaw+angular(p.a-spot.a))
      }
      Object.assign(p,spot)
      if(settled&&!this.followShow&&!this.cursor&&!this.framing)this.seatView()
      return this.aisle?2.18:0
    }
    if(p.seat>=0&&moving&&!this.cursor&&!this.rise())return 0
    if(p.seat<0)settleVisitors(this.atlas,this.coast,p as P,people)
    if(this.active&&(!moving||this.cursor))return this.walkAlong(dt,people)
    if(!moving||this.cursor)return 0
    this.framing=undefined
    if(this.active){
      this.queue=[];this.active=undefined;this.goal=undefined
    }
    const u=p.x,v=p.z
    const pace=dash?6.2:1.68
    const n=Math.ceil(pace*dt/.125)
    for(let i=0;i<n;i++){
      const x=dx*pace*dt/n,z=dz*pace*dt/n
      const q=startDeck(now,p as P,p.x+x,p.z+z)
      if(q){
        const b=this.passage.frame(now,q[0])
        q[4]=angular(Math.atan2(-dx,-dz)-b.yaw)
        this.stepOn(q)
        toast('左右兩邊都有座位 · 指住或點一下空位，再撳「坐下」')
        return pace
      }
      if(!this.altitude&&!this.fitting&&this.ride.walkOn(now,x,z)){
        if(p.wheel)break
        continue
      }
      stride(this.atlas,this.coast,p as P,x,z,people)
    }
    p.a=Math.atan2(-dx,-dz)
    return dist(p,u,v)/Math.max(.001,dt)
  }
  private guideCamera(now:number,dt:number){
    const camera=this.camera,p=this.room.me
    const portrait=this.portraitView
    if(portrait){
      this.portraitSky??=portrait.harbour&&!!activeShow(now,this.room.preview,this.room.previewLength,this.room.newYearVideo)
      portrait.place(camera,p,this.room.others,this.reduced?1:dt,this.portraitSky,now)
      this.yaw=-camera.rotation.y;this.pitch=camera.rotation.x
      this.hidden=false
      return
    }
    setLens(camera,this.watchFov(now,dt))
    if(this.spectator){
      const {bank,pan,tilt}=this.spectator,center=sites[2]
      // Use the horizontal field of view, including the wider phone lens.
      // Start broadside and slide along each waterfront as the frame
      // narrows. The two tracks clear the Cultural Centre and the wheel
      // while keeping the two rows apart and the outer willows in shot.
      const span=camera.aspect*Math.tan(camera.fov*Math.PI/360)
      const side=clamp((1.04-span)/.73,0,1),travel=side*(1.32-.32*side)
      const extra=Math.max(0,.36-span)*1600
      const x=bank>0?165+952*travel+extra:-112-875*travel-extra
      const z=bank>0?488-42*side:-576+273*side**2
      camera.position.set(center.x-x,72+18*side,center.z+z)
      camera.rotation.set(.205-.098*side+tilt,-Math.atan2(x,z)-pan,0,'YXZ')
      this.hidden=true
      return
    }
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw),tilt=this.pitch,h=this.altitude
    const q=this.focus
    camera.rotation.set(tilt,-this.yaw,0,'YXZ')
    if(this.cursor&&h>0){
      const d=Math.min(h*2.2,(h+1.25)/Math.max(.18,Math.tan(-Math.min(-.22,tilt))))
      const offset=this.showOffset
      camera.position.set(q.x+(offset?.x??-s*d),q.y+h+1.65,q.z+(offset?.z??c*d))
      this.hidden=true;return
    }
    if(p.wheel&&!this.fitting){
      this.hidden=cabinCamera(camera,p,now,this.eye||this.followShow,this.yaw,this.pitch,this.room.others)
      return
    }
    const seated=p.seat>=0||p.aboard||!!p.wheel&&!inAisle(p.wheel)
    if((this.fitting||this.framing&&!this.eye&&!h)&&!this.cursor){
      // Reuse the live view and the real player, keeping the canvas and
      // the scene shared with the walk. Leave space for the controls.
      const small=innerWidth<=620&&innerHeight>innerWidth
      const crop=this.fitting&&(small||innerWidth<970)
      const angle=this.fitting?Math.PI-p.a-.21+this.fittingAngle:this.yaw
      const bird=avatarOf(p)==='penguin'
      const aim=bird?(seated?1.07:.72):(seated?.94:1.12)
      const radius=this.fitting?(small?2.89:2.33)*(bird?.91:1):3.57
      const lift=this.fitting?.18:-Math.tan(this.pitch)*radius
      const forwardX=Math.sin(angle),forwardZ=-Math.cos(angle)
      const off=crop&&!small?Math.min(.52,154/innerWidth):0
      const pan=off*2*radius*Math.tan(this.camera.fov*Math.PI/360)*this.camera.aspect
      // Centre the wide shot on our side of the saloon, even on a phone.
      // Flipping the row (4) and neighbour (1) gives the opposite corner.
      const corner=p.aboard&&p.sail&&!this.aisle&&!this.fitting?this.passage.seat(now,p.sail,(p.cabin??p.id)^5,p.deck):q
      camera.position.set((q.x+corner.x)*.5-forwardX*radius+Math.cos(angle)*pan,q.y+aim+lift-(this.fitting&&small?.63:0),
        (q.z+corner.z)*.5-forwardZ*radius+Math.sin(angle)*pan)
      camera.rotation.set(this.fitting?-Math.atan2(lift,radius):this.pitch,-angle,0,'YXZ')
      if(!this.fitting&&!p.aboard)this.frameGroup(q,forwardX,forwardZ,radius)
      this.hidden=false
      return
    }
    const j=(now-p.jump)/790,dy=j>0&&j<1&&!this.reduced&&!seated?.5*Math.sin(j*Math.PI):0
    const eye=this.eye?eyeHeight(p,this.aisle,now):1.65
    this.focusY=p.aboard||!Number.isFinite(this.focusY)||Math.abs(q.y-this.focusY)>1.9||this.reduced?q.y:mix(this.focusY,q.y,1-Math.exp(-dt*22))
    let radius=(innerWidth/innerHeight<.85?4.32:4.91)+h*.9
    if(p.aboard)radius=3.02
    let y=2.14+(seated?.19:0)+h+dy*.25
    if(tilt<0){
      radius*=Math.cos(tilt)
      y+=4.53*Math.sin(-tilt)
    }else {
      if(tilt>.13)radius=Math.max(2.75,radius-3.9*(tilt-.13))
      y=Math.max(.48,y-4.18*Math.sin(tilt))
    }
    if(p.aboard){
      if(this.followShow){
        // The ordinary seats have a roof. A deliberate Watch uses a
        // point above it, while returning to the player keeps their seat.
        radius=3.02
        y=(p.deck==='lower'?6.27:3.77)
      }else if(this.aisle){
        radius=1.54
        y=1.83
      }else{
        const heading=this.yaw+p.a-ferrySeat(p.cabin??p.id).a
        radius=deckRadius(p.cabin??p.id,heading,2.02)
        y=deckCameraHeight(tilt,p.deck)
      }
    }
    if(p.seat>=0&&!h&&!p.aboard&&!this.followShow){
      radius=benchRadius*Math.max(.58,Math.cos(tilt))
      y=clamp(.96-benchRadius*Math.sin(tilt),.7,3.2)
    }
    if(p.onDeck){
      const b=this.passage.frame(now,p.onDeck[0])
      radius=walkLens(p.onDeck,this.yaw+b.yaw)
      y=clamp(1.7-tilt*.78,1.23,1.89)
    }
    this.hidden=this.eye&&!this.followShow||!!p.onDeck&&radius<.56
    const level=this.focusY
    if(this.hidden){
      this.chase.reset()
      camera.position.set(q.x,level+eye+dy,q.z)
      return
    }
    if(p.aboard||p.onDeck) {
      this.chase.reset()
      camera.position.set(q.x-s*radius,level+y,q.z+c*radius)
      return
    }
    this.origin.set(q.x,level+eye+dy,q.z)
    this.hidden=this.chase.place(this.atlas,camera,this.origin,this.yaw,tilt,radius,level+y,dt,this.obstruction)
  }
  private prompt(){
    const p=this.room.me,use=$('use')
    let text=''
    if(this.spectator||this.watchingFromAir)text='返回角色'
    else if(this.altitude)text='落返街'
    else if(p.wheel){
      const {walking,occupied,pointed}=this.wheelPointer
      text=wheelEntering(p.wheel,this.room.now())?'':!inAisle(p.wheel)?'起身':
        walking>=0?'行去 '+'ABCD'[walking]+' 位':occupied?'已有人坐':
        pointed>=0?'坐低 · '+'ABCD'[pointed]+' 位':'揀位坐低'
    }
    else if(p.onDeck)text=this.deckAction(p.onDeck)
    else if(p.aboard||this.waiting)text=p.cabin===undefined?'直接上岸':this.waiting?'候船選項':'起身'
    else if(p.seat>=0)text='起身'
    else if(!this.active){
      const id=this.seatIndex()
      if(id>=0)text=this.busyBench(id)?'已有人坐':'坐低'
      else {
        const t=terminalAt(p.x,p.y!,p.z)
        if(t){
          // Either entrance can book the first departure. Only the
          // corresponding physical plank admits a walker to that hull.
          const now=this.room.now(),gate=berthSide(nextDeparture(now,t.sign))
          text=(gate==='right'?'右閘':'左閘')+(boardingOpen(now,t.sign,gate)?'上船':'候船')+(t.deck==='upper'?' · 上層':' · 下層')
        }
        else if(this.nearSeats().length)text='已有人坐'
      }
    }
    if(use.textContent!==text)use.textContent=text
    if(use.hidden===!!text)use.hidden=!text
  }
  update(dt:number,now:number,people:readonly VisitorBody[]=[]){
    if(document.querySelector('dialog[open]')){
      this.releaseKeys()
    }
    const speed=this.steer(dt,now,people)
    if(!this.altitude&&speed>.1){
      this.step+=Math.min(speed,3)*dt
      if(this.step>.72){this.step=0;this.sound.step()}
    }
    // Flush the last fraction of a stride on release, including short taps.
    // Seat and boarding claims already sent their own final approach.
    const me=this.room.me,onFoot=me.seat<0&&!me.aboard&&(!me.wheel||inAisle(me.wheel))
    this.room.move(this.walking&&onFoot&&speed===0)
    this.walking=onFoot&&speed>0
    this.guideCamera(now,dt)
    if(this.benchPointer.pointed>=0){
      if(this.altitude||this.spectator||this.posing||$('hud').hidden)this.clearBenchPointer()
      else{
        const pointer=this.benchPointer,id=pointer.pointed,busy=pointer.occupied
        pointer.update(this.nearSeats(),this.busyBench,this.pointers.size?undefined:this.camera,this.obstruction)
        if(pointer.pointed!==id||pointer.occupied!==busy){
          const canvas=$('world')
          this.benchCursor=pointer.pointed>=0
          canvas.style.cursor=pointer.occupied?'not-allowed':pointer.pointed<0?'':'pointer'
          canvas.title=pointer.occupied?'已有人坐':pointer.pointed<0?'':this.room.me.seat===pointer.pointed?'起身':'坐低'
        }
      }
    }

    const ride=this.room.me.wheel,pointer=this.wheelPointer
    if(ride&&inAisle(ride)){
      if($('hud').hidden||pointer.walking>=0)this.clearWheelPointer(true)
      const busy=pointer.target>=0&&this.ride.busy(ride[0],pointer.target,now)
      if(this.wheelCursor&&busy!==pointer.occupied)this.showWheelCursor(pointer.pointed,busy)
      pointer.frame(ride[0],now,busy)
    }
    else if(pointer.target>=0||this.wheelCursor)this.clearWheelPointer()
    this.prompt()
    return speed
  }
}
