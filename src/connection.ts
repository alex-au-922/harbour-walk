import { start, type Person, slug, shortLength, liveLength, canPreview, showLead, activeShow, canSetNewYearTrack, videoId } from './world'
import { currentLook, firstRoomLook } from './lookStorage'
import {bay} from './city/coverage'
import { cityStart } from './city/city'
import { PeerMotion } from './city/motion'
import { HarbourScore } from './city/harbourScore.ts'
import { validRide, wheelExit, sameCar, inAisle, type WheelRide } from './city/wheelTrip'
import { nameProtocol, nameToken, validRoomCode } from '../worker/nickname.ts'
import { chooseNickname, forgetCode, visitCode, visitName } from './nickname.ts'
const entry=new URLSearchParams(location.search)
export const soloPreview=import.meta.env?.DEV===true||!entry.has('join')&&entry.get('solo')==='1'
export type ChatLine = { id:number; n:number; at:number; text:string; left?:boolean; nickname?:string }
export type ChatEvent =
  | ({ type:'chat' } & ChatLine)
  | { type:'chat-history'; messages:ChatLine[]; more:boolean; before?:number }
  | { type: 'chat-error'; reason: 'invalid' | 'rate' | 'page' }
  | { type: 'left'; id: number }
  | { type: 'owner-returned' }
  | { type: 'ready' }
  | { type: 'reset' }
export const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const sameWheel=(a?:WheelRide,b?:WheelRide)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1]
export class Room {
  me = start()
  others = new Map<number, Person>()
  private tracks=new Map<number,PeerMotion>()
  // The peer list excludes us. Keep smaller city rooms on the shorter delay.
  private get crowded(){return this.city&&this.others.size>=5}
  private observe(p:Person){
    this.others.set(p.id,p)
    if(!this.city)return
    // Seat motion follows the room clock. Never interpolate a walk through
    // the gondola floor after boarding or returning to the platform.
    if(p.wheel){this.tracks.delete(p.id);return}
    let track=this.tracks.get(p.id)
    if(!track){track=new PeerMotion();this.tracks.set(p.id,track)}
    track.push(p,performance.now())
  }
  samplePeer(p:Person,out:Person,t:number){
    if(!p.wheel)delete out.wheel
    const track=this.tracks.get(p.id)
    if(track)return track.sample(out,t,this.crowded?115:78)
    Object.assign(out,p)
    return 0
  }
  lit = true
  preview = 0
  previewLength = shortLength
  presenter = -1
  video?: string
  newYearVideo?: string
  readonly score?:HarbourScore
  onShowEvent?: (event: {type:'reset'} | {type:'show-error'; reason?:string}) => void
  private readShow(m: { preview:number; previewLength?:number; presenter?:number; video?:string }) {
    this.preview = m.preview
    this.previewLength = m.previewLength ?? shortLength
    this.presenter = m.presenter ?? -1
    this.video = videoId(m.video) ? m.video : undefined
  }
  visit=new URLSearchParams(location.search).get('join')||''
  host=false
  roomCode?:string
  private admit!: (accepted:boolean)=>void
  readonly admitted=new Promise<boolean>(resolve=>{this.admit=resolve})
  hostOnline=false
  closesAt=0
  onDeadline?:()=>void
  ended=''
  get canHost(){return this.solo || this.connected && this.host}
  onEnded?: (message:string)=>void
  private finish(message:string) {
    if(this.ended)return
    this.ended=message
    this.score?.close()
    this.admit(false)
    this.roomCode=undefined
    if(this.city)forgetCode()
    this.stopping=true
    clearTimeout(this.retry)
    clearInterval(this.ping)
    this.connected=false
    this.others.clear()
    this.tracks.clear()
    this.newYearVideo=undefined
    this.readShow({preview:0})
    this.onChat?.({type:'reset'})
    this.onShowEvent?.({type:'reset'})
    this.onEnded?.(message)
  }
  setCloseAt(at:number) {
    const now=this.now()
    if (!this.connected || !this.host || !Number.isSafeInteger(at) || at<=now || at>now+86400000) return false
    this.send({type:'set-close',at})
    return true
  }
  leaveOpen() {
    if (!this.host) return
    this.finish('已離開。房間會照原定時間關閉。')
    this.socket?.close(1000,'bye')
  }
  leave(){
    if (this.host) {
      // A dropped packet must not look like a successful room closure.
      // Wait for the server's ended message or its terminal close code.
      if (this.connected && this.socket?.readyState===1) {
        this.send({type:'leave'})
        this.alert('等緊伺服器確認關房…')
      } else this.alert('未能確認關房，請重新連線後再試。')
      return
    }
    this.send({type:'leave'})
    this.finish('你已經離開房間。')
    this.socket?.close(1000,'bye')
  }
  restricted = true
  connected = false
  name = 'harbour'
  clockDelta = 0
  alert: (message: string) => void
  status: (message: string) => void
  onChat?: (event: ChatEvent) => void
  private socket?: WebSocket
  private ping = 0
  private retry = 0
  private retries = 0
  private lastPing = 0
  private sent = ''
  private sentWheel?:WheelRide
  private wheelPass?:string
  private lastSent = 0
  private stopping = false
  readonly solo=soloPreview
  private naming=false
  get sessionQuery(){return this.city?'?city=1'+(bay?'&area=bay':'')+(this.visit?'&join='+encodeURIComponent(this.visit):''):''}
  get shareQuery(){
    const p=new URLSearchParams(location.search)
    if(!this.city)return p.get('city')==='0'?'?city=0':''
    return this.sessionQuery
  }
  private ready = false
  private movedBeforeHello = false
  constructor(alert: (text: string) => void, status: (text: string) => void, readonly city = false) {
    if (city) {
      this.me = Object.assign(cityStart(),currentLook())
      if(typeof AudioContext!=='undefined')this.score=new HarbourScore(this)
    }
    this.alert = alert
    this.status = status
    const name = location.pathname.split('/')[2]
    if (name && slug.test(name)) this.name = name
    if (this.solo){this.score?.admit();this.admit(true);return}
    this.connect()
    window.addEventListener('pagehide', () => {
      this.stopping = true
      clearTimeout(this.retry)
      this.socket?.close(1000, 'bye')
      clearInterval(this.ping)
    })
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && !this.ended) {
        this.stopping = false
        if(!this.naming)this.connect()
      }
    })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.synchronise()
    })
  }
  now() {
    return Date.now() + this.clockDelta
  }
  private synchronise() {
    if (this.connected) {
      const t = Date.now()
      this.lastPing = t
      this.send({ type: 'ping', t })
    }
  }
  private connect() {
    clearTimeout(this.retry)
    // Only the loopback host reconnects without an invitation. Its bare
    // URL can create a room, so never retry it past the known deadline.
    const localHost = this.city && this.host && local
    if (localHost && this.closesAt && this.now()>=this.closesAt)
      return this.finish('未能重新連接本機房間。請重新載入再試。')
    const ws = (this.socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + '/r/' + this.name + '/socket' +
        (localHost ? this.sessionQuery.split('&join=')[0] : this.sessionQuery+(this.host&&this.visit?'&owner=1':'')),
      this.city&&visitName?[nameProtocol,nameToken(visitName),
        ...(this.visit&&!this.host&&visitCode?['room.'+visitCode]:[])]:undefined,
    ))
    if(this.city)ws.binaryType='arraybuffer'
    ws.onmessage = (msg) => {
      if (ws !== this.socket || this.ended) return
      if(typeof msg.data!=='string'){
        if(this.connected&&msg.data instanceof ArrayBuffer)this.score?.fragment(msg.data)
        return
      }
      const m = JSON.parse(msg.data)
      switch (m.type) {
        case 'score':
          if(this.connected)this.score?.header(m.size)
          break
        case 'ended':
          if(this.city) {
            this.finish('房間已經關閉。')
            ws.close(1000,'bye')
          }
          break
        case 'hello':
          if (this.city && this.visit && m.visit!==this.visit) {
            this.finish('房間已經關閉。')
            ws.close(1000,'bye')
            return
          }
          this.me.nickname=m.p.nickname
          this.connected = true
          this.host = !!m.host
          this.roomCode=this.host&&validRoomCode(m.roomCode)?m.roomCode:undefined
          this.admit(true)
          this.hostOnline = !!m.hostOnline
          this.closesAt = m.closesAt ?? 0
          if(this.city && m.visit) {
            this.visit=m.visit
            if(!this.host){
              const url=new URL(location.href)
              url.searchParams.set('join',m.visit)
              history.replaceState(null,'',url)
            }
          }
          this.status('')
          this.retries = 0
          this.clockDelta = m.now - Date.now()
          this.onDeadline?.()
          this.lit = m.lit
          this.newYearVideo=videoId(m.newYearVideo)?m.newYearVideo:undefined
          this.readShow(m)
          this.restricted = m.restricted
          // Keep an open wardrobe and its undo snapshot on the same look.
          if (this.city && !this.ready && !document.querySelector('#wardrobe[open]')) {
            Object.assign(this.me, firstRoomLook(m.p.id, this.me))
          }
          if (!this.ready && !(this.city && (new URLSearchParams(location.search).has('at') || this.movedBeforeHello))) Object.assign(this.me, m.p)
          else {
            this.me.id = m.p.id
            this.sent = ''
            const ride=this.me.wheel
            if(ride&&(!this.wheelPass||!sameWheel(ride,this.sentWheel)||!validRide(ride,m.now))){
              Object.assign(this.me,wheelExit(ride))
              delete this.me.wheel
              this.alert('已返到摩天輪月台')
            }
            this.move(true)
          }
          if (this.city && (this.me.avatar||this.me.hair||this.me.hairColor||this.me.style)) this.move(true)
          this.ready = true
          this.others.clear();this.tracks.clear()
          for (const p of m.peers) this.observe(p)
          if(this.city)this.onChat?.({type:'ready'})
          this.synchronise()
          this.score?.admit(()=>this.send({type:'score'}))
          this.ping = window.setInterval(this.synchronise.bind(this), 30000)
          break
        case 'deadline':
          if (m.closesAt!==this.closesAt) this.alert('房主更新咗關房時間，撳選單查看。')
          else if (this.hostOnline!==m.hostOnline) this.alert(m.hostOnline?'房主返嚟喇':'房主暫時離線，房間會照原定時間關閉。')
          this.closesAt = m.closesAt
          this.hostOnline = !!m.hostOnline
          this.onDeadline?.()
          break
        case 'deadline-error':
          this.alert(m.reason==='host'?'得房主可以改關房時間。':'請重新選擇未來 24 小時內嘅時間。')
          this.onDeadline?.()
          break
        case 'pong':
          if (m.t === this.lastPing && Date.now() - m.t < 2400) this.clockDelta = m.now - (Date.now() + m.t) / 2
          break
        case 'join':
          if (this.others.has(m.p.id)) {
            // The old socket can finish closing after its seat has been reused.
            this.onChat?.({type:'left', id:m.p.id})
            this.tracks.delete(m.p.id)
          }
          this.alert(this.city ? (m.p.nickname?m.p.nickname+' 加入咗漫遊':'有朋友加入漫遊') : '有朋友嚟到海旁')
          this.observe(m.p)
          if (this.city && m.p.id===0) this.onChat?.({type:'owner-returned'})
          break
        case 'move':
          this.observe(m.p)
          break
        case 'sailing':
          // Ignore an acknowledgement after the player has left or
          // changed crossing. Keep their latest appearance and deck.
          if (this.city && this.me.aboard && this.me.sail===m.requested) {
            this.me.sail=m.sail
            delete this.me.walkIn
          }
          break
        case 'wheel-pass':
          if(sameCar(this.me.wheel,m.ride))this.wheelPass=m.pass
          break
        case 'wheel-error':
        case 'occupied': {
          // Ignore a delayed reply to a claim already cancelled or replaced.
          const ride=this.me.wheel
          if(m.type==='wheel-error'){
            if(!ride||!sameWheel(ride,m.ride))break
          }else if(ride)break
          const returnTo=ride&&this.wheelPass?wheelExit(ride):undefined
          // An optimistic reservation may have added fields that were absent
          // in the last accepted pose. Never retain them on a rejection.
          delete this.me.wheel
          delete this.me.onDeck
          delete this.me.cabin
          delete this.me.deck
          delete this.me.sail
          delete this.me.walkIn
          Object.assign(this.me, m.p)
          this.sent = ''
          // If an immediate transfer to another seat failed, the previous
          // server pose can still be a gondola the player already left.
          if(!ride&&this.me.wheel){
            Object.assign(this.me,wheelExit(this.me.wheel))
            delete this.me.wheel
            this.move(true)
          }
          if(this.me.wheel)this.sentWheel=this.me.wheel
          else{
            this.sentWheel=undefined
            this.wheelPass=undefined
            if(returnTo){Object.assign(this.me,returnTo);this.move(true)}
          }
          this.alert(m.type==='wheel-error'&&m.reason!=='occupied'?'未能上摩天輪，請喺月台等下一架':'呢個位有人坐緊，試吓隔籬')
          break
        }
        case 'left':
          this.others.delete(m.id);this.tracks.delete(m.id)
          this.onChat?.(m)
          break
        case 'show-error':
          if (this.city) this.onShowEvent?.(m)
          break
        case 'chat':
        case 'chat-history':
        case 'chat-error':
          if (this.city) this.onChat?.(m)
          break
        case 'state':
          this.newYearVideo=videoId(m.newYearVideo)?m.newYearVideo:undefined
          this.readShow(m)
          this.score?.tick()
          if(typeof m.lit==='boolean')this.lit=m.lit
          break
      }
    }
    ws.onclose = (e) => {
      if (ws !== this.socket) return
      this.connected = false
      this.score?.disconnect()
      this.roomCode=undefined
      this.others.clear();this.tracks.clear()
      this.onChat?.({ type: 'reset' })
      this.onShowEvent?.({ type: 'reset' })
      clearInterval(this.ping)
      if (this.stopping) return
      if(this.city&&this.host&&(e.code===4012||e.code===4013))
        return this.finish('房主登入已過期，請重新登入。')
      if(this.city&&e.code===4015&&!this.host)
        return this.finish('房主已經連線。想做訪客，請用邀請連結同房間密碼。')
      if(this.city&&e.code===4014)return this.finish('請用房主分享嘅邀請連結同房間密碼入房。')
      if(this.city&&(e.code===4011||e.code===4012||e.code===4013)){
        this.naming=true
        const message=e.code===4012?'房間密碼唔啱，請再試。':
          e.code===4013?'試得太多次，請等一分鐘再試。':undefined
        void chooseNickname(e.code===4011,message).then(()=>{
          this.naming=false
          if(!this.stopping&&!this.ended)this.connect()
        })
        return
      }
      if (this.city && e.code===4009)return this.finish('房間已經關閉。')
      if (this.city && e.code===4008)return this.finish('房間已滿，最多可以有 8 個人。')
      if (this.city && e.code===4001)return this.finish('登入已過期，請重新登入。')
      if (this.city && e.code===4010)return this.finish('房主未開房，開房後再用邀請連結加入。')
      if (e.code === 4008) {
        this.status('房間已滿，請稍後再入。')
        return
      }
      if (e.code === 4001) {
        this.status('登入已過期，請重新載入。')
        return
      }
      // An outage can hide a deadline extension. Keep the retry limit and
      // the original visit token until the server accepts or rejects it.
      if (this.retries > 5) {
        if(this.city)return this.finish('未能連接房間，請稍後再試。')
        this.status('未能連線，請重新載入。')
        return
      }
      this.status(local?'正重新連接本機多人房間…':'正重新連接多人房間…')
      this.retry = window.setTimeout(() => this.connect(), Math.min(16000, 800 * 2 ** this.retries++))
    }
  }
  private send(item: unknown) {
    if (this.connected && this.socket?.readyState === 1) this.socket.send(JSON.stringify(item))
  }
  setNewYearTrack(video:string|null) {
    if(!this.city || !this.canHost || !canSetNewYearTrack(this.now(),video))return false
    if (this.solo) this.newYearVideo=video??undefined
    else if (this.socket?.readyState===1) this.send({type:'new-year-video',video})
    else return false
    return true
  }
  beginShow(length = liveLength, video?:string) {
    const now = this.now()
    if (!this.canHost){ this.alert('只有房主可以開場'); return false }
    if (!this.city || (video!==undefined&&!videoId(video)) || !canPreview(now, length, video) || activeShow(now, this.preview, this.previewLength)) {
      this.alert('會撞正另一場煙花，試吓縮短時間或者遲啲再開')
      return false
    }
    if (this.solo) {
      this.readShow({ preview: now + showLead(video), previewLength: length, presenter: this.me.id, video })
    } else if (this.connected && this.socket?.readyState === 1) {
      this.send({ type:'show', length, video })
    } else {
      this.alert('請先連接房間')
      return false
    }
    return true
  }
  endShow() {
    if (!this.city || !this.canHost || this.presenter !== this.me.id) return
    if (this.solo) this.readShow({ preview: 0 })
    else this.send({ type: 'stop-show', show: this.preview })
  }
  earlierChat(before?:number) {
    if (!this.city || !this.connected || this.socket?.readyState !== 1) return false
    this.send({ type:'chat-history', before })
    return true
  }
  say(text: string) {
    if (!this.city) return false
    if (this.solo) this.onChat?.({ type: 'chat', id: this.me.id, n:this.now(), text, at: this.now() })
    else if (this.connected && this.socket?.readyState === 1) this.send({ type: 'chat', text })
    else return false
    return true
  }
  move(force = false) {
    if (this.city && !this.ready && !this.connected && !this.solo) {
      const origin=cityStart()
      this.movedBeforeHello ||= this.me.x!==origin.x || this.me.z!==origin.z || force
    }
    // Ferry and wheel motion follow the room clock. Only send relative moves.
    // Stops, gestures, outfit changes, boarding and landing bypass the interval.
    const wheelChange=this.city&&!sameWheel(this.me.wheel,this.sentWheel)
    if (this.city && (this.me.aboard||this.me.wheel&&!inAisle(this.me.wheel)) && !force && !wheelChange) return
    const time = performance.now()
    if (!this.connected || (!force && !wheelChange && time < this.lastSent + (this.crowded?96:65))) return
    const p = { ...this.me }
    delete p.nickname
    p.x = +p.x.toFixed(3)
    p.z = +p.z.toFixed(3)
    if (p.y !== undefined) p.y = +p.y.toFixed(3)
    p.a = +p.a.toFixed(3)
    // A standing passenger moves with the ship between key presses. Only
    // a change relative to the deck needs another movement packet.
    const next = JSON.stringify(p.onDeck||p.wheel?{...p,x:0,y:0,z:0,a:0}:p)
    if (next === this.sent) return
    if(wheelChange&&!sameCar(this.me.wheel,this.sentWheel))this.wheelPass=undefined
    const wheelPass=p.wheel&&!this.sent?this.wheelPass:undefined
    this.sentWheel=p.wheel
    this.sent = next
    this.lastSent = time
    this.send({ type: 'move', p, wheelPass })
  }
  action(action: 'lights' | 'show') {
    if (this.solo) {
      if (action === 'lights') this.lit = !this.lit
      else this.preview = this.now() + 5000
    } else if (this.connected) {
      this.move(true)
      this.send({ type: action })
    } else this.alert('請先連接房間')
  }
}
