import { cityStart, readCityPose } from '../src/city/city.ts'
import { canBoard, onPlatform, validRide, wheelConflict, wheelTransition, wheelExit, wheelPose, type WheelRide } from '../src/city/wheelTrip.ts'
import { DurableObject } from 'cloudflare:workers'
import { nicknameKey, nameProtocol, readNameToken, roomCodeLength, validRoomCode } from './nickname.ts'
import { chatText } from './chat.ts'
import { RoomHistory } from './history.ts'
import { readShow, writeShow, removeShow, type Show } from './show.ts'
import { bayOnly } from '../src/city/edition.ts'
import {
  type Person,
  activeShow,
  dist,
  palette,
  readPose,
  start,
  tree,
  canPreview,
  showLead,
  videoId, canSetNewYearTrack, midnight, liveLength, defaultClosingTime,
  shortLength,
} from '../src/world.ts'
type Session = {
  city?: boolean
  visit?: string
  host?: boolean
  speaker: number
  nextPage?: number
  p: Person
  wheelPass?: string
  expires: number
  second: number
  count: number
  nextChat?: number
  owner?: number
  requestedScore?: boolean
}
type Shared = Show & { lit: boolean; changed: number; visit?: string }
function showUpdate(state:Shared,now=Date.now()){
  if(!state.visit)return {type:'state',now,...state}
  const {preview,previewLength,presenter,video,newYearVideo}=state
  return {type:'state',now,preview,previewLength,presenter,video,newYearVideo}
}
type ActiveVisit = { visit:string; closesAt:number; chat:boolean; show:boolean }
type Bindings = { DB:D1Database; ASSETS:Fetcher }
const scoreLimit=4*1024*1024, frameSize=128*1024
// Never resolve a client URL or follow redirects. The fixed asset is the
// bundled original score. Check the complete body before promising its size.
async function readScore(assets:Fetcher){
  const response=await assets.fetch(new Request('https://room.internal/harbour-lights.mp3',{redirect:'manual'}))
  const length=response.headers.get('Content-Length')
  const expected=length===null?undefined:Number(length)
  const type=response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if(response.status!==200||!response.body||
    (type&&type!=='audio/mpeg'&&type!=='audio/mp3'&&type!=='application/octet-stream')||
    (expected!==undefined&&(!Number.isSafeInteger(expected)||expected<=0||expected>scoreLimit))){
    await response.body?.cancel()
    return
  }
  const bytes=new Uint8Array(expected??scoreLimit)
  const reader=response.body.getReader()
  let size=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    if(value.byteLength>bytes.length-size){await reader.cancel();return}
    bytes.set(value,size)
    size+=value.byteLength
  }
  if(size&&(expected===undefined||size===expected))return bytes.subarray(0,size)
}
// Separate from the public room snapshot, chat log and per-socket metadata.
// Only a confirmed owner needs the recoverable code after a cold start.
type Invitation = { visit:string; code:string; misses:[number,string][] }
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
function invitation(visit:string):Invitation {
  const bytes=new Uint8Array(roomCodeLength)
  // Each letter has four representatives in [0,248). Reject a whole
  // candidate that lacks any class instead of forcing specific positions.
  let code:string
  do {
    code=''
    while(code.length<roomCodeLength){
      crypto.getRandomValues(bytes)
      for(const b of bytes){
        if(b>=248)continue
        code+=alphabet[b%62]
        if(code.length===roomCodeLength)break
      }
    }
  }while(!validRoomCode(code))
  return {visit,code,misses:[]}
}
type WheelReturn = { pass:string; ride:WheelRide }
// The last movement packet may be minutes old when a tab is backgrounded.
function wheelSnapshot(p:Person, now:number) {
  const q=p.wheel
  if(q){
    if(validRide(q,now))Object.assign(p,wheelPose(q,now))
    else {delete p.wheel;Object.assign(p,wheelExit(q))}
  }
  return p
}
export class Harbour extends DurableObject<Bindings> {
  private history?: RoomHistory
  private invite?: Invitation
  private savedShow = false
  private closesAt = 0
  private state: Shared = { preview: 0, previewLength:shortLength, presenter:-1, lit: true, changed: 0 }
  constructor(ctx: DurableObjectState, env: Bindings) {
    super(ctx, env)
    // The visit lives until its own deadline, even with no sockets. This
    // small record changes only at open, on timer edits and on first use /
    // final removal of a chat log or show. Credentials never enter it.
    const visit = ctx.storage.kv.get<ActiveVisit>('active')
    if (visit) {
      this.state.visit = visit.visit
      const invite=ctx.storage.kv.get<Invitation>('invitation')
      if(invite?.visit===visit.visit&&validRoomCode(invite.code))this.invite=invite
      this.closesAt = visit.closesAt
      if (visit.chat) this.history = new RoomHistory(ctx.storage.sql, true)
      this.savedShow = visit.show
      if (!(this.closesAt > Date.now())) this.endVisit(visit.visit)
    } else if (!bayOnly) {
      ctx.blockConcurrencyWhile(async () => {
        const classic = await ctx.storage.get<Shared>('show')
        if (classic) Object.assign(this.state, classic)
      })
    }
  }
  // Both the per-source and room-wide rolling windows survive hibernation.
  // The edge supplies only a visit-specific digest, never a raw address.
  private checkCode(req:Request, now:number) {
    const invite=this.invite
    if(!invite||invite.visit!==this.state.visit)return 4012
    const source=req.headers.get('X-Guest-IP')||'unknown'
    const misses=invite.misses.filter(([at])=>at>now-60000)
    const locked=()=>misses.length>=30||misses.filter(([,id])=>id===source).length>=5
    if(locked())return 4013
    const code=req.headers.get('X-Room-Code')
    if(validRoomCode(code)){
      const utf8=new TextEncoder()
      if(crypto.subtle.timingSafeEqual(utf8.encode(code),utf8.encode(invite.code)))return 0
    }
    misses.push([now,source])
    invite.misses=misses
    this.ctx.storage.kv.put('invitation',invite)
    return locked()?4013:4012
  }
  private markVisit() {
    const visit = this.state.visit
    if (visit) this.ctx.storage.kv.put('active', {
      visit, closesAt:this.closesAt, chat:!!this.history, show:this.savedShow,
    } satisfies ActiveVisit)
  }
  // Waking for movement, a ping or chat does not require loading a show.
  private get needsShow() {
    return this.savedShow && !this.state.preview && !this.state.newYearVideo
  }
  private showError(socket=this.hostSocket()) {
    try { socket?.send(JSON.stringify({type:'show-error',reason:'storage'})) } catch { /* host left */ }
  }
  private async retryShow() {
    const at=Date.now()+30000
    this.ctx.storage.kv.put('showRetry',at)
    await this.wakeBy(at)
  }
  private restoreShow(explicit=false) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const retry=this.ctx.storage.kv.get<number>('showRetry')
      if(retry && retry>Date.now() && !explicit)return false
      let show
      try {
        show=await readShow(this.env.DB, this.ctx.id.toString(), 0)
      } catch {
        // A rejected concurrency gate restarts the whole object. Keep access
        // and chat available, but never edit an unread reservation.
        if(!retry||explicit)this.showError()
        await this.retryShow()
        return false
      }
      if (show) Object.assign(this.state, show)
      else { this.savedShow = false; this.markVisit() }
      if(retry){
        this.ctx.storage.kv.delete('showRetry')
        // D1 may still contain an expired preview awaiting housekeeping.
        // Filter the recovery message without consuming the cleanup work.
        const current={...this.state}, now=Date.now()
        this.finishPast(now,current)
        // A host admitted during an outage did not know the show's epoch.
        const host=this.hostSocket()
        if(host){
          const session=host.deserializeAttachment() as Session
          session.owner=current.preview
          host.serializeAttachment(session)
        }
        this.announce(showUpdate(current,now))
      }
      return true
    })
  }
  private hostSocket() {
    return this.ctx.getWebSockets('host').find(socket => {
      const s = socket.deserializeAttachment() as Session | null
      return socket.readyState === 1 && s?.host && s.expires > Date.now()
        && (!this.state.visit || s.visit === this.state.visit)
    })
  }
  peers(exclude?: WebSocket) {
    const now = Date.now()
    return this.ctx
      .getWebSockets()
      .filter((s) => s !== exclude && s.readyState === 1)
      .map((socket) => ({ socket, session: socket.deserializeAttachment() as Session }))
      .filter(({ session }) => session && session.expires > now && (!session.city || session.visit === this.state.visit))
  }
  announce(data: unknown, except?: WebSocket) {
    const line = JSON.stringify(data)
    for (const { socket } of this.peers(except)) {
      try {
        socket.send(line)
      } catch {
        socket.close(1011, 'disconnected')
      }
    }
  }
  // Only dropped sockets leave a temporary return pass. Nothing per frame,
  // no nickname matching and no pass in a public Person or a shared link.
  private wheelReturns(now:number) {
    return (this.ctx.storage.kv.get<WheelReturn[]>('wheelReturns')??[]).filter(r=>validRide(r.ride,now))
  }
  private boardWheel(socket:WebSocket,s:Session,q:WheelRide,pass:unknown,now:number){
    const p=s.p
    if(p.wheel){
      // A change of posture keeps the same ride and its one-use pass.
      // Only the adjacent row is reachable, never another car in midair.
      if(!wheelTransition(p.wheel,q))return 'closed'
      return wheelConflict(q,this.peers(socket).map(v=>v.session.p),now)?'occupied':undefined
    }
    const returns=typeof pass==='string'?this.wheelReturns(now):undefined
    const match=returns?.find(r=>r.pass===pass&&r.ride[0]===q[0]&&r.ride[1]===q[1])
    if(!match&&(!canBoard(q,now,p)||p.aboard||p.onDeck||p.cabin!==undefined||p.seat!==-1||
      !onPlatform(p.x,p.y!,p.z)))return 'closed'
    if(wheelConflict(q,this.peers(socket).map(v=>v.session.p),now))return 'occupied'
    if(returns&&match){
      const remaining=returns.filter(r=>r.pass!==pass)
      if(remaining.length)this.ctx.storage.kv.put('wheelReturns',remaining)
      else this.ctx.storage.kv.delete('wheelReturns')
    }
    s.wheelPass=crypto.randomUUID()
    socket.send(JSON.stringify({type:'wheel-pass',ride:q,pass:s.wheelPass}))
  }
  // An interrupted D1 delete must never bring the old session back to life.
  // The cleanup flag contains no visit data. All D1 writes run under the
  // same concurrency gate, so an old alarm cannot erase a replacement show.
  private async retireShow() {
    if (!this.ctx.storage.kv.get('retire')) return true
    try {
      await removeShow(this.env.DB, this.ctx.id.toString())
      this.ctx.storage.kv.delete('retire')
      return true
    } catch {
      return false
    }
  }
  // Only manual closure or the deadline ends the visit. A departing
  // browser (including the owner's browser) never hands over control.
  private endVisit(visit:string | undefined) {
    if (!visit || visit!==this.state.visit) return
    this.closesAt = 0
    const hadShow = this.savedShow
    this.history?.clear()
    this.history = undefined
    this.savedShow = false
    delete this.state.visit
    this.ctx.storage.kv.delete('active')
    this.ctx.storage.kv.delete('showRetry')
    this.invite=undefined
    this.ctx.storage.kv.delete('invitation')
    this.ctx.storage.kv.delete('wheelReturns')
    if (hadShow) this.ctx.storage.kv.put('retire', true)
    delete this.state.newYearVideo
    this.clearShow()
    for(const socket of this.ctx.getWebSockets()) {
      const s=socket.deserializeAttachment() as Session|null
      if(!s?.city || s.visit!==visit || socket.readyState!==1)continue
      // Deliver a terminal event even over a proxy that loses a close code.
      if (s.host && s.expires <= Date.now()) { socket.close(4001, 'session expired'); continue }
      try { socket.send('{"type":"ended"}') } catch { /* no longer writable */ }
      try { socket.close(4009,'room closed') } catch { /* already gone */ }
    }
    return this.ctx.blockConcurrencyWhile(async () => {
      if (this.ctx.storage.kv.get('retire')) {
        // Schedule first, even if this object is evicted in the middle of the delete.
        await this.ctx.storage.setAlarm(Date.now()+60000)
        if (!await this.retireShow()) return
      }
      await this.ctx.storage.deleteAlarm()
    })
  }
  async fetch(req: Request) {
    const now = Date.now(),
      expires = Number(req.headers.get('X-Expires'))
    if (!Number.isFinite(expires) || expires <= now) return new Response(null, { status: 403 })
    const [client, socket] = Object.values(new WebSocketPair())
    const city = req.headers.get('X-City') === '1'
    const token=city?req.headers.get('X-Chat-Name'):null
    const name=token?readNameToken(token):null
    if(token&&!name)return new Response(null,{status:400})
    const joining=req.headers.get('X-Visit')
    if (city && this.state.visit && now>=this.closesAt) await this.endVisit(this.state.visit)
    const expired = city && !!joining && joining!==this.state.visit
    // Only the HTTP entry point can assert this flag after checking the
    // configured owner. Seat zero stays reserved while the owner is away.
    const owner = city && req.headers.get('X-Room-Host')==='yes'
    const host = owner && !this.hostSocket()
    const waiting = city && !host && !this.state.visit
    const protocol=name||req.headers.get('X-Room-Protocol')==='yes'
    const reply=()=>new Response(null, { status:101, webSocket:client,
      headers:protocol?{'Sec-WebSocket-Protocol':nameProtocol}:undefined })
    if(city&&!host&&!expired&&!waiting){
      // A network change may leave the owner's old socket open for a few
      // seconds. Retry a verified owner without consuming guest attempts.
      if(owner&&!req.headers.has('X-Room-Code')){
        socket.accept()
        socket.close(4015,'owner already connected')
        return reply()
      }
      const denied=joining?this.checkCode(req,now):4014
      if(denied){
        socket.accept()
        socket.close(denied,denied===4014?'invitation required':denied===4013?'try later':'invalid room code')
        return reply()
      }
    }
    const peers = this.peers().map(v=>wheelSnapshot(v.session.p,now))
    const id = host ? 0 : palette.findIndex((_,k) => (!city || k!==0) && !peers.some(p=>p.id===k))
    const taken=name&&peers.some(p=>p.nickname&&nicknameKey(p.nickname)===nicknameKey(name))
    if (expired || waiting || id < 0 || taken) {
      socket.accept()
      if (expired) socket.close(4009,'room closed')
      else if (waiting) socket.close(4010,'waiting for host')
      else if(id<0) socket.close(4008,'full')
      else socket.close(4011,'nickname taken')
    } else {
      const loaded=!this.needsShow||await this.restoreShow()
      if (this.finishPast(now)) await this.save()
      if (host && !this.state.visit) {
        delete this.state.newYearVideo
        this.clearShow()
        this.state.visit = crypto.randomUUID()
        this.closesAt = defaultClosingTime(now)
        this.markVisit()
      }
      if(host&&this.state.visit&&!this.invite){
        this.invite=invitation(this.state.visit)
        this.ctx.storage.kv.put('invitation',this.invite)
      }
      const p = city ? cityStart(id) : start(id)
      if(name)p.nickname=name
      this.ctx.acceptWebSocket(socket, host ? ['host'] : [])
      socket.serializeAttachment({
        city, p, expires, host, visit:this.state.visit, second:0, count:0,
        speaker:host ? 0 : crypto.getRandomValues(new Uint32Array(1))[0],
        owner:host ? this.state.preview : undefined,
      } satisfies Session)
      socket.send(
        JSON.stringify({
          type: 'hello',
          host,
          ...(host?{roomCode:this.invite?.code}:{}),
          closesAt:this.closesAt,
          hostOnline:host || !!this.hostSocket(),
          p,
          peers,
          now,
          restricted: req.headers.get('X-Restricted') === 'yes',
          ...this.state,
        }),
      )
      this.announce({ type: 'join', p }, socket)
      if(host&&!loaded)this.showError(socket)
      if (host && peers.length) this.announce({type:'deadline',closesAt:this.closesAt,hostOnline:true},socket)
      await this.wakeBy(city ? Math.min(expires,this.closesAt) : expires)
    }
    return reply()
  }
  private async sendScore(socket:WebSocket,s:Session){
    const bytes=await readScore(this.env.ASSETS).catch(()=>undefined)
    // Do not hold the room lock during asset I/O. Other messages, a close or
    // a new visit may have arrived while the binding was serving the file.
    const now=Date.now()
    if(socket.readyState!==1||!s.visit||s.visit!==this.state.visit||now>=s.expires||now>=this.closesAt)return
    try {
      socket.send(JSON.stringify({type:'score',size:bytes?.length??0}))
      if(bytes)for(let offset=0;offset<bytes.length;offset+=frameSize)
        socket.send(bytes.subarray(offset,offset+frameSize))
    } catch { /* transport closed during delivery */ }
  }
  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    const s = socket.deserializeAttachment() as Session,
      now = Date.now()
    if (socket.readyState !== 1) return
    if (s?.city && this.state.visit && now>=this.closesAt) return this.endVisit(this.state.visit)
    if (s?.city && (!s.visit || s.visit !== this.state.visit)) {
      socket.close(4009,'room closed')
      return
    }
    if (!s || s.expires <= now) {
      socket.close(4001, 'session expired')
      return
    }
    // 160 JSON-escaped surrogate pairs can take 1920 characters before the envelope.
    if (typeof data !== 'string' || data.length > (s.city ? 2048 : 512)) {
      socket.close(1009, 'invalid size')
      return
    }
    const second = Math.floor(now / 1000)
    if (s.second !== second) {
      s.second = second
      s.count = 0
    }
    if (++s.count > 40) {
      socket.close(1008, 'rate limit')
      return
    }
    let m
    try {
      m = JSON.parse(data)
    } catch {
      socket.serializeAttachment(s)
      if (data.length > 512) socket.close(1009, 'invalid size')
      return
    }
    if(s.city&&m?.type==='score'&&data.length<=512){
      const already=s.requestedScore
      s.requestedScore=true
      socket.serializeAttachment(s)
      if(!already)await this.sendScore(socket,s)
      return
    }
    // Record the new pose and rate counter together. Ordinary movement only
    // needs the socket attachment. A ride reconnect checks its one-use pass.
    if (m?.type === 'move' && data.length <= 512) {
      const pose = s.city ? readCityPose(m.p, now) : readPose(m.p, now)
      if(s.p.wheel)wheelSnapshot(s.p,now)
      const problem=s.city&&m.p?.wheel!==undefined?
        (pose?.wheel?this.boardWheel(socket,s,pose.wheel,m.wheelPass,now):'closed'):undefined
      if(problem){
        socket.send(JSON.stringify({type:'wheel-error',reason:problem,ride:m.p.wheel,p:s.p}))
      } else if (pose) {
        // Seat changes and reservations share the same atomic attachment check.
        // A rejected change leaves the rider in their original seat.
        const taken=pose.cabin!==undefined&&this.peers(socket).some(({session:{p}})=>
          p.sail===pose.sail&&p.deck===pose.deck&&(p.cabin??(p.aboard?p.id:-1))===pose.cabin)
        if (taken || (pose.seat >= 0 && pose.seat !== s.p.seat &&
            this.peers(socket).some(v => v.session.p.seat === pose.seat))) {
          socket.send(JSON.stringify({ type: 'occupied', p: s.p }))
        } else {
          // Two people can reach the same gangway before either receives
          // the other's move. One room has one departure per berth. Use
          // the first rider's attachment as the clock, never a D1 write.
          if (s.city && pose.cabin===undefined && pose.aboard && pose.sail && s.p.sail===pose.sail) {
            // A gesture sent before the boarding acknowledgement can still
            // carry the old walkIn flag. A settled rider stays in their seat.
            if (!s.p.walkIn) delete pose.walkIn
          } else if (s.city && pose.cabin===undefined && pose.aboard && pose.sail) {
            const requested = pose.sail
            const peers = this.peers(socket)
            const sameDoor = peers.find(({session:{p}}) =>
              p.aboard && p.cabin===undefined && p.sail && Math.abs(p.sail-requested)<2500)
            const sail = sameDoor?.session.p.sail
            // Socket order is unrelated to boarding order. A returning
            // walker can resume if the other passengers are already seated.
            if (sail && (sail !== requested || (pose.walkIn && peers.some(({session:{p}}) =>
              p.sail===sail && p.walkIn)))) {
              pose.sail = sail
              delete pose.walkIn
              socket.send(JSON.stringify({type:'sailing',requested,sail}))
            }
          }
          if(!pose.wheel)delete s.wheelPass
          s.p = { ...pose, id: s.p.id, nickname:s.p.nickname }
          this.announce({ type: 'move', p: s.p }, socket)
        }
      }
      socket.serializeAttachment(s)
      return
    }
    socket.serializeAttachment(s)
    if (s.city && m?.type==='leave') {
      if (s.host)await this.endVisit(s.visit)
      else socket.close(4009,'left')
      return
    }
    if (s.city && m?.type==='set-close') {
      if (!s.host || !Number.isSafeInteger(m.at) || m.at<=now || m.at>now+86400000) {
        socket.send(JSON.stringify({type:'deadline-error',reason:s.host?'invalid':'host'}))
        return
      }
      if (this.closesAt!==m.at) {
        this.closesAt=m.at
        this.markVisit()
        await this.wakeBy(m.at)
      }
      this.announce({type:'deadline',closesAt:this.closesAt,hostOnline:true})
      return
    }
    if (s.city && (m?.type==='show' || m?.type==='stop-show' || m?.type==='new-year-video')) {
      if(!s.host){
        socket.send(JSON.stringify({type:'show-error',reason:'host'}))
        return
      }
      if(this.needsShow){
        if(!await this.restoreShow(true))return
        s.owner=this.state.preview
      }
    }
    // Only the identifier is shared. It survives a rehearsal but expires
    // with this visit. A client must opt in to this exact ID before loading it.
    if (m?.type === 'new-year-video' && s.city && s.host) {
      if(!canSetNewYearTrack(now,m.video)) {
        socket.send(JSON.stringify({type:'show-error',reason:'reservation'}))
        return
      }
      if ((m.video ?? undefined) === this.state.newYearVideo) {
        socket.send(JSON.stringify(showUpdate(this.state,now)))
        return
      }
      const previous={...this.state}
      if (m.video===null) delete this.state.newYearVideo
      else this.state.newYearVideo=m.video
      if(!await this.save(previous))return
      if (m.video) await this.wakeBy(midnight+liveLength)
      return
    }
    if (m?.type === 'chat-history' && s.city) {
      if (m.before !== undefined && (!Number.isSafeInteger(m.before) || m.before < 1)) return
      if (now < (s.nextPage ?? 0)) {
        socket.send(JSON.stringify({type:'chat-error',reason:'page'}))
        return
      }
      s.nextPage = now + 250
      socket.serializeAttachment(s)
      const active = new Map(this.peers().map(({session:v}) => [v.p.id,v.speaker]))
      const page = this.history?.page(m.before,active) ?? {messages:[], more:false}
      socket.send(JSON.stringify({ type:'chat-history', before:m.before, ...page }))
      return
    }
    if (m?.type === 'chat') {
      const text = s.city ? chatText(m.text) : null
      if (!text || now < (s.nextChat ?? 0)) {
        socket.send(JSON.stringify({ type: 'chat-error', reason: text ? 'rate' : 'invalid' }))
        return
      }
      // Keep the cooldown on the sender. Store each accepted line once in this
      // visit's embedded SQLite, separately from D1 and the live hello packet.
      s.nextChat = now + 1000
      socket.serializeAttachment(s)
      if (!this.history) {
        this.history = new RoomHistory(this.ctx.storage.sql)
        this.markVisit()
      }
      const n = this.history.append(s.p.id, s.speaker, now, text, s.p.nickname)
      this.announce({ type: 'chat', n, id: s.p.id, text, at: now, nickname:s.p.nickname })
    } else if (data.length > 512) {
      socket.close(1009, 'invalid size')
    } else if (m?.type === 'ping' && Number.isSafeInteger(m.t)) {
      socket.send(JSON.stringify({ type: 'pong', now, t: m.t }))
    } else if (m?.type === 'show') {
      const video=s.city?m.video:undefined
      const length=s.city&&m.length!==undefined?m.length:shortLength
      if ((video!==undefined && !videoId(video)) ||
          !canPreview(now,length,video)||activeShow(now,this.state.preview,this.state.previewLength)) {
        socket.send(JSON.stringify({type:'show-error'}))
        return
      }
      const preview=now+showLead(video)
      const previous=this.state
      this.state={...this.state,preview,previewLength:length,presenter:s.p.id,video}
      if(!await this.save(previous))return
      s.owner=preview
      socket.serializeAttachment(s)
      await this.wakeBy(preview+length)
    } else if (m?.type === 'stop-show' && s.city && m.show===this.state.preview && s.owner===m.show && this.state.presenter===s.p.id) {
      const previous={...this.state}
      this.clearShow()
      await this.save(previous)
    } else if (
      m?.type === 'lights' &&
      !s.city &&
      !s.p.aboard &&
      dist(s.p, tree[0], tree[1]) <= 4.6 &&
      now - this.state.changed > 900
    ) {
      this.state.lit = !this.state.lit
      this.state.changed = now
      await this.save()
    }
  }
  private clearShow(state=this.state){
    state.preview=0
    state.previewLength=shortLength
    state.presenter=-1
    delete state.video
  }
  private finishPast(now:number,state=this.state) {
    let expired=false
    if (state.newYearVideo && now>=midnight+liveLength) {
      delete state.newYearVideo
      expired=true
    }
    if(state.preview && now>=state.preview+state.previewLength){
      this.clearShow(state)
      return true
    }
    return expired
  }
  private async save(previous?:Shared) {
    if (this.state.visit) {
      // A room has at most one checkpoint. Only the host can change it.
      // Serialize the infrequent transitions so a late save cannot resurrect a closed room.
      const accepted=await this.ctx.blockConcurrencyWhile(async () => {
        const saved = !!(this.state.preview || this.state.newYearVideo)
        if (!saved && !this.savedShow) return true
        // Mark before INSERT and clear after DELETE, so interrupted writes
        // can always be cleaned up on the next incarnation of this object.
        if (!saved&&!previous) {
          this.savedShow=false
          this.markVisit()
          this.ctx.storage.kv.put('retire',true)
          if (!await this.retireShow()) await this.wakeBy(Date.now()+60000)
          return true
        }
        const first=!this.savedShow
        if (first) {
          // Until the previous row has gone, never associate it with this visit.
          if (!await this.retireShow()) return false
          this.savedShow=true
          this.markVisit()
        }
        try {
          await writeShow(this.env.DB, this.ctx.id.toString(), this.state)
        } catch {
          if(first){
            // The remote result may be ambiguous. Do not load a rejected
            // first show, even if its INSERT reached D1 before the failure.
            this.savedShow=false
            this.markVisit()
            this.ctx.storage.kv.put('retire',true)
            await this.wakeBy(Date.now()+60000)
          }
          return false
        }
        if(!saved){this.savedShow=false;this.markVisit()}
        return true
      })
      if(!accepted){
        if(previous)this.state=previous
        else await this.retryShow()
        this.showError()
        return false
      }
      if(this.ctx.storage.kv.get('showRetry'))this.ctx.storage.kv.delete('showRetry')
    } else if (!bayOnly) {
      await this.ctx.storage.put('show', this.state)
    }
    this.announce(showUpdate(this.state))
    return true
  }
  private async wakeBy(when:number) {
    const current=await this.ctx.storage.getAlarm()
    if (!current || current>when) await this.ctx.storage.setAlarm(when)
  }
  async alarm() {
    const now=Date.now()
    if (this.state.visit && now>=this.closesAt) return this.endVisit(this.state.visit)
    let next=this.closesAt || Infinity
    if (this.ctx.storage.kv.get('retire') && !this.savedShow) {
      const removed=await this.ctx.blockConcurrencyWhile(()=>this.retireShow())
      if (!removed) next=Math.min(next,now+60000)
    }
    for (const socket of this.ctx.getWebSockets()) {
      const s = socket.deserializeAttachment() as Session
      if (!s || s.expires<=now) {
        if (socket.readyState===1) socket.close(4001,'session expired')
      } else if (socket.readyState===1) next=Math.min(next,s.expires)
    }
    const retry=this.ctx.storage.kv.get<number>('showRetry')
    const pendingWrite=retry&&retry<=now&&!this.needsShow
    if (this.needsShow) await this.restoreShow()
    if (this.finishPast(now)||pendingWrite) await this.save()
    next=Math.min(next,this.ctx.storage.kv.get<number>('showRetry')??Infinity)
    if (this.state.newYearVideo) next=Math.min(next,midnight+liveLength)
    if (this.state.preview) next=Math.min(next,this.state.preview+this.state.previewLength)
    // finishPast() can have queued an earlier retry if D1 was unavailable.
    if (this.ctx.storage.kv.get('retire')) next=Math.min(next,now+60000)
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next)
  }
  async webSocketClose(socket: WebSocket) {
    const s = socket.deserializeAttachment() as Session | null
    if (s?.city) {
      const now=Date.now()
      if(s.visit===this.state.visit&&s.expires>now&&s.wheelPass&&validRide(s.p.wheel,now)){
        const returns=this.wheelReturns(now)
        returns.push({pass:s.wheelPass,ride:s.p.wheel})
        this.ctx.storage.kv.put('wheelReturns',returns.slice(-palette.length))
      }
      if (s.visit===this.state.visit && !this.peers(socket).some(v=>v.session.p.id===s.p.id)) {
        this.announce({type:'left',id:s.p.id},socket)
        if (s.host) this.announce({type:'deadline',closesAt:this.closesAt,hostOnline:false},socket)
      }
      try {socket.close(1000,'bye')}catch{}
      return
    }
    if (s?.owner && s.owner===this.state.preview && s.p.id===this.state.presenter) {
      // Keep the show running on the room clock. A reused seat is not the host.
      this.state.presenter=-1
      await this.save()
    }
    if (s && !this.peers(socket).some((v) => v.session.p.id === s.p.id))
      this.announce({ type: 'left', id: s.p.id }, socket)
    try {
      socket.close(1000, 'bye')
    } catch {}
  }
  webSocketError(socket: WebSocket) {
    return this.webSocketClose(socket)
  }
}
