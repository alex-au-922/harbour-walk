// Exercise the production bundle, including the real WebSocket Durable Object.
// Credentials and sessions exist only in this fixture. No Cloudflare account.
import { strict as assert } from 'node:assert'
import { createHash, randomBytes } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { readFile, readdir, stat } from 'node:fs/promises'
import { SignJWT } from 'jose'
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare'
import { bayOnly } from '../src/city/edition.ts'
import { canPreview, shortLength } from '../src/world.ts'

const config = JSON.parse(await readFile('wrangler.jsonc', 'utf-8'))
assert.equal(config.main, 'worker/index.ts')
assert.equal(config.assets.run_worker_first, true)
assert.equal(config.preview_urls, false)
const secret=randomBytes(24).toString('base64url')
const [rate]=config.ratelimits
assert.equal(rate.name,'LOGIN_LIMIT')
const key=createHash('sha256').update('harbour/owner/v1\0'+secret).digest()
const origin = 'https://demo.example.invalid'
const assets = await readFile('dist/index.html', 'utf-8')
const emitted = (await readdir('dist/assets')).sort().map(name => '/assets/' + name)
const scripts = emitted.filter(name => name.endsWith('.js'))
const styles = emitted.filter(name => name.endsWith('.css'))
const packs = emitted.filter(name => name.endsWith('.bin'))
assert.ok(scripts.length && styles.length, 'missing application code or styles')
const scorePath='/harbour-lights.mp3'
const shared = ['/star.svg', '/city/bay/paths.bin',scorePath]
for (const path of shared) assert.ok((await stat('dist' + path)).size > 0, path)
assert.ok((await stat('dist'+scorePath)).size<=4*1024*1024)
// Test framing with synthetic binary data. No audio is played or fetched.
const scoreBytes=randomBytes(2*131072+17)
if (bayOnly) {
  assert.ok(packs.length, 'missing bundled waterfront data')
  const referenced = new Set()
  for (const path of scripts) {
    const js = await readFile('dist' + path, 'utf-8')
    for (const [pack] of js.matchAll(/\/assets\/shore-[a-f0-9]{24}\.bin/g)) referenced.add(pack)
  }
  assert.deepEqual(referenced, new Set(packs), 'runtime and emitted waterfront packs differ')
  for (const path of packs) {
    const hash = createHash('sha256').update(await readFile('dist' + path)).digest('hex').slice(0, 24)
    assert.equal(path, '/assets/shore-' + hash + '.bin')
  }
}
const facial = emitted.filter(name => /\.(?:wasm|task)$/.test(name))
assert.equal(facial.length,2,'Expected a separately requested WASM binary and landmark model')
const crowd = emitted.filter(name => /^\/assets\/quay-talk-[\w-]+\.mp3$/.test(name))
assert.equal(crowd.length,1,'Expected a single locally served crowd field recording')
const staticPaths = new Set([...shared, ...scripts, ...styles, ...packs, ...facial, ...crowd])
if(bayOnly){
  const all=await readdir('dist',{recursive:true,withFileTypes:true})
  const published=all.filter(file=>file.isFile())
  assert.ok(published.length<=20_000)
  const sizes=await Promise.all(published.map(async file=>(await stat(file.parentPath+'/'+file.name)).size))
  assert.ok(Math.max(...sizes)<=25*1024**2)
  const bytes=gzipSync(await readFile('.tmp/worker/index.js')).byteLength
  assert.ok(bytes<=3*1024**2)
  console.log('PASS',sizes.length,'files / largest',Math.max(...sizes),'bytes / Worker gzip',bytes,'bytes')
}
const sample = bayOnly ? packs[0] : scripts[0]
const etag = '"test-static"'
let requested=0,external=0
const opts = {
  cf: false,
  host: '127.0.0.1',
  modules: true,
  scriptPath: '.tmp/worker/index.js',
  compatibilityDate: config.compatibility_date,
  serviceBindings: {
    ASSETS: (req) => {
      assert.equal(req.headers.get('Cookie'), null)
      assert.equal(req.headers.get('Cf-Access-Jwt-Assertion'), null)
      assert.equal(req.headers.get('Authorization'), null)
      requested++
      const path = new URL(req.url).pathname
      if (path === '/') {
        assert.equal(req.headers.get('If-None-Match'), null)
        return new Response(assets)
      }
      if (!staticPaths.has(path)) return new Response('Missing asset', { status: 404 })
      const headers = { ETag: etag }
      if (req.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers })
      if(path===scorePath)return new Response(req.method==='HEAD'?null:scoreBytes,
        {headers:{...headers,'Content-Type':'audio/mpeg'}})
      return new Response(req.method === 'HEAD' ? null : path, { headers })
    },
  },
  outboundService: () => { external++; return new Response(null,{status:403}) },
  ratelimits: { [rate.name]:{ namespace_id:rate.namespace_id,simple:rate.simple } },
  d1Databases: ['DB'],
  durableObjects: { ROOM: { className: 'Harbour', useSQLite: true } },
}
const mf = new Miniflare(convertV4MiniflareOptions(opts))
async function get(path, cookie = '', socket = false, init = {}) {
  const headers = { ...init.headers }
  if (cookie) headers.Cookie=cookie
  if (socket) Object.assign(headers, { Origin: origin, Upgrade: 'websocket' })
  return mf.dispatchFetch(origin + path, { ...init, headers, redirect: 'manual' })
}
function listen(socket, type) {
  return new Promise((resolve, reject) => {
    const deadline = setTimeout(
      () => reject(Error('Timed out waiting for ' + type)),
      type === 'close' ? 55000 : 12000,
    )
    socket.addEventListener(
      type,
      (e) => {
        clearTimeout(deadline)
        resolve(e)
      },
      { once: true },
    )
  })
}
try {
  for (const path of ['/', '/r/piers', '/central.webp', scripts[0], sample, '/city/bay/paths.bin', scorePath, '/r/piers/socket']) {
    assert.equal((await get(path)).status, 503)
  }
  assert.equal(requested, 0)
  console.log('PASS unconfigured production Worker withholds documents, assets and the room')
  const signIn=(password,site=origin)=>{
    const body=new URLSearchParams({room:'piers',password}).toString()
    return get('/owner','',false,{method:'POST',body,headers:{
      'Content-Type':'application/x-www-form-urlencoded','Content-Length':String(Buffer.byteLength(body)),Origin:site,
    }})
  }
  const configured=HOST_PASSWORD=>mf.setOptions(convertV4MiniflareOptions({...opts,bindings:{HOST_PASSWORD}}))
  await configured('12345678')
  assert.equal((await get('/r/piers')).status,503)
  await configured(secret)
  const page=await get('/')
  assert.equal(page.status,200)
  assert.match(await page.text(),/type="password"/)
  assert.equal((await signIn(secret,'https://other.invalid')).status,403)
  assert.equal((await signIn('12345678')).status,401)
  const signed=await signIn(secret)
  assert.equal(signed.status,303)
  assert.equal(signed.headers.get('Location'),'/r/piers?city=1&area=bay')
  const valid=signed.headers.get('Set-Cookie').split(';')[0]
  const endpoint='/r/piers/socket?city=1&area=bay'
  for(const cookie of ['',valid+'x','__Host-harbour-owner=invalid']){
    const refused=await get(endpoint,cookie,true,{headers:{'Cf-Access-Jwt-Assertion':'unused','X-Room-Host':'yes'}})
    assert.equal(refused.status,403)
  }
  assert.equal((await get('/r/piers?join=invalid',valid)).status,403)
  assert.equal((await get('/r/INVALID',valid)).status,403)
  assert.equal((await get('/.dev.vars',valid)).status,404)
  assert.equal((await get('/.dev.vars.example',valid)).status,404)
  assert.equal((await get('/wrangler.jsonc',valid)).status,404)
  assert.equal((await get('/other.mp3',valid)).status,404)
  assert.equal((await get(scorePath,'',false,{headers:{Origin:'https://other.invalid'}})).status,403)
  assert.equal((await get('/r/piers/socket?city=1&area=bay&owner=1','',true)).status,403)
  if (bayOnly) {
    for(const query of ['', '?city=0', '?city=1', '?city=1&area=inland'])
      assert.equal((await get('/r/piers/socket'+query,valid,true)).status,404)
    // An authenticated participant still cannot fetch the unpacked world,
    // older photographic backdrops or data outside the published URL shapes.
    const rejected = [
      '/city/layers.bin', '/city/bay/layers.bin', '/city/paths.bin', '/city/bay/shore.bin',
      '/city/blocks.bin', '/city/detail/11-sw-4d/B354561730702063A0.bin',
      '/city/sharp/11-sw-4d/B354561730702063A0.bin',
      '/central.webp', '/east.webp', '/west.webp', '/granite.webp', '/other.svg',
      '/assets/index.js.map', '/assets/legacy.bin', '/assets/other.mp3', '/assets/quay-talk.mp3', '/index.html',
      ...['a'.repeat(23), 'a'.repeat(25), 'A'.repeat(24), 'z'.repeat(24)]
        .map(id => '/assets/shore-' + id + '.bin'),
    ]
    for (const path of rejected) {
      const response = await get(path, valid)
      assert.equal(response.status, 404, path)
      assert.equal(response.headers.get('cache-control'), 'private, no-store', path)
    }
  }
  assert.equal((await get(sample, valid, false, { method: 'POST' })).status, 405)
  assert.equal(requested, 0, 'a denied request reached ASSETS')
  const conditional = { headers: { 'If-None-Match': etag, Authorization: 'not-forwarded' } }
  const doc = await get('/r/piers', valid, false, conditional)
  assert.equal(doc.status, 200)
  const profile=/<meta name="harbour-profile" content="(host|guest)">/
  const html=await doc.text()
  const scope=html.match(profile)?.[1]
  assert.equal(scope,'host')
  assert.ok(!html.includes(secret))
  assert.equal(html.replace(profile,''), assets)
  assert.equal(requested, 1)
  assert.match(doc.headers.get('cache-control'), /no-store/)
  const revalidate = 'private, no-cache, must-revalidate'
  for (const path of staticPaths) {
    const response = await get(path, path===scorePath?'':valid)
    assert.equal(response.status, 200, path)
    if(path===scorePath){
      assert.equal(response.headers.get('Content-Type'),'audio/mpeg')
      assert.equal(response.headers.get('Cross-Origin-Resource-Policy'),'same-origin')
      assert.ok(Buffer.from(await response.arrayBuffer()).equals(scoreBytes))
    }else assert.equal(await response.text(), path)
    assert.equal(response.headers.get('cache-control'), revalidate, path)
    if(path.endsWith('.wasm'))assert.equal(response.headers.get('content-type'),'application/wasm')
    const policy=response.headers.get('content-security-policy')
    assert.equal(policy.includes("'wasm-unsafe-eval'"),path.startsWith('/assets/faceFit-'))
    assert.ok(!policy.includes("'unsafe-eval'"))
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', path)
  }
  assert.equal(requested, 1 + staticPaths.size)
  const head = await get(sample, valid, false, { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '')
  assert.equal(head.headers.get('etag'), etag)
  const unchanged = await get(sample, valid, false, conditional)
  assert.equal(unchanged.status, 304)
  assert.equal(unchanged.headers.get('cache-control'), revalidate)
  assert.equal(requested, 3 + staticPaths.size)
  // A valid URL shape can still name a pack missing from the current release.
  const missing = await get('/assets/shore-' + '0'.repeat(24) + '.bin', valid)
  assert.equal(missing.status, 404)
  assert.equal(missing.headers.get('cache-control'), 'private, no-store')
  assert.equal(external,0)
  assert.match(doc.headers.get('content-security-policy'), /wss:\/\/demo.example.invalid/)
  console.log('PASS owner password and signed session enforced by bundled production code')
  console.log('PASS approved static routes and private revalidation for', packs.length, 'waterfront packs')
  const guestPage=await (await get('/r/piers?join='+crypto.randomUUID(),valid)).text()
  assert.equal(guestPage.match(profile)?.[1],'guest')
  assert.equal(guestPage.replace(profile,''),assets)
  const reload=await (await get('/r/piers',valid)).text()
  assert.equal(reload.match(profile)?.[1],scope)
  console.log('PASS separate host and guest appearance profiles')
  const headers={'X-Room-Host':'yes','X-Visit':'ignored','X-Room-Code':'ignored'}
  // A signed short test session exercises the real expiration alarm.
  const temporary=await new SignJWT({}).setIssuer('harbour').setAudience(origin).setSubject('owner')
    .setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+6).setProtectedHeader({alg:'HS256'}).sign(key)
  const res=await get(endpoint,'__Host-harbour-owner='+temporary,true)
  assert.equal(res.status, 101)
  const socket = res.webSocket
  const hello = listen(socket, 'message'), closed = listen(socket, 'close')
  socket.accept()
  const payload = (await hello).data
  assert.ok(!payload.includes('example.invalid'))
  const host = JSON.parse(payload)
  assert.equal(host.restricted, true)
  assert.equal(host.type, 'hello')
  assert.ok(host.host && host.visit && host.hostOnline && host.closesAt>host.now)
  assert.equal(host.p.id,0)
  const invite=endpoint+'&join='+host.visit
  const duplicate=(await get(invite+'&owner=1',valid,true)).webSocket
  const busy=listen(duplicate,'close')
  duplicate.accept()
  assert.equal((await busy).code,4015)
  assert.match(host.roomCode,/^[A-Za-z0-9]{32}$/)
  for(const char of [/[0-9]/,/[A-Z]/,/[a-z]/])assert.match(host.roomCode,char)
  assert.equal((await signIn(host.roomCode)).status,401,'the room invitation cannot log in as owner')
  const protocols=code=>({...headers,'Sec-WebSocket-Protocol':'harbour-name-v1, room.'+code})
  const wrong=host.roomCode.replace(/[a-z]/,letter=>letter==='z'?'a':'z')
  for(const forged of [{...headers,'X-Room-Code':host.roomCode},protocols(wrong)]){
    const denied=(await get(invite,'',true,{headers:forged})).webSocket
    const refusal=listen(denied,'close')
    denied.accept()
    assert.equal((await refusal).code,4012)
  }
  const allowed=protocols(host.roomCode)
  assert.equal((await get('/r/other/socket?city=1&area=bay','',true,{headers:allowed})).status,403)
  const guestReply = await get(invite,'',true,{headers:allowed})
  assert.equal(guestReply.status, 101)
  const guest = guestReply.webSocket
  const greeting = listen(guest, 'message'), guestClosed = listen(guest, 'close')
  guest.accept()
  const peer = JSON.parse((await greeting).data)
  assert.equal(peer.host, false)
  assert.ok(!('roomCode' in peer))
  assert.equal(peer.visit, host.visit)
  const refusedChange=packet(guest,'deadline-error')
  guest.send(JSON.stringify({type:'set-close',at:Date.now()+2000}))
  assert.equal((await refusedChange).reason,'host')
  const offline=packet(guest,'deadline',false)
  const closedEvent = await closed
  assert.equal(closedEvent.code,4001)
  assert.equal((await offline).closesAt,host.closesAt)
  const spoken=packet(guest,'chat')
  guest.send(JSON.stringify({type:'chat',text:'still here'}))
  assert.equal((await spoken).text,'still here')
  console.log('PASS signed login expiry removes only the owner. Guests continue without inheriting control')
  const online=packet(guest,'deadline',true)
  const again=(await get(invite+'&owner=1',valid,true)).webSocket
  const resumed=packet(again,'hello')
  again.accept()
  const owner=await resumed
  assert.equal(owner.visit,host.visit)
  assert.equal(owner.roomCode,host.roomCode)
  assert.equal(owner.p.id,0)
  assert.ok(owner.host)
  assert.equal((await online).closesAt,host.closesAt)
  const frames=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('missing score frames')),10000)
    const chunks=[]
    let header=false,size=0
    function receive({data}){
      try{
        if(typeof data==='string'){
          const message=JSON.parse(data)
          if(message.type!=='score')return
          assert.deepEqual(message,{type:'score',size:scoreBytes.length})
          header=true
          return
        }
        assert.ok(header)
        const length=data.byteLength??data.size
        assert.ok(length>0&&length<=131072)
        size+=length
        chunks.push(data)
        if(size<scoreBytes.length)return
        clearTimeout(timeout)
        guest.removeEventListener('message',receive)
        resolve(chunks)
      }catch(error){clearTimeout(timeout);reject(error)}
    }
    guest.addEventListener('message',receive)
    guest.send(JSON.stringify({type:'score'}))
  })
  const binary=await Promise.all(frames.map(async frame=>Buffer.from(frame.arrayBuffer?await frame.arrayBuffer():frame)))
  assert.ok(Buffer.concat(binary).equals(scoreBytes))
  console.log('PASS authenticated guest receives bundled score in bounded binary frames')

  // A fresh Git import has a DB binding but no migrations. Login, chat and a
  // guest's rejected attempt must all leave that database untouched.
  const db=await mf.getD1Database('DB')
  const start={type:'show',length:shortLength}
  const refusedShow=packet(guest,'show-error')
  guest.send(JSON.stringify(start))
  assert.equal((await refusedShow).reason,'host')
  assert.equal(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='harbour_show'").first(),null)
  const rows=async ()=>(await db.prepare('SELECT start_ms, duration_ms, video_id, new_year_id FROM harbour_show').all()).results
  // The live New Year programme blocks rehearsals. Leave a few seconds for
  // both attempts at the edge of that window.
  const rehearse=canPreview(Date.now(),shortLength+5000)
  if(rehearse){
    async function changeShow(command){
      const hostState=packet(again,'state'), guestState=packet(guest,'state')
      again.send(JSON.stringify(command))
      const [ownerView,guestView]=await Promise.all([hostState,guestState])
      assert.deepEqual(guestView,ownerView)
      return ownerView
    }
    const first=await changeShow(start)
    assert.ok(first.preview>first.now)
    assert.equal(first.presenter,owner.p.id)
    assert.equal(first.previewLength,shortLength)
    const stored=[{start_ms:first.preview,duration_ms:shortLength,video_id:null,new_year_id:null}]
    assert.deepEqual(await rows(),stored)
    await db.prepare(await readFile('migrations/0001_show.sql','utf8')).run()
    assert.deepEqual(await rows(),stored,'applying the migration must preserve the active show')
    assert.equal((await changeShow({type:'stop-show',show:first.preview})).preview,0)
    assert.deepEqual(await rows(),[],'stopping a show must remove its row')
    const second=await changeShow(start)
    assert.deepEqual(await rows(),[{...stored[0],start_ms:second.preview}])
    console.log('PASS first host show creates D1 table, syncs both clients and survives an idempotent migration')
  }else console.log('SKIP manual show during the New Year programme window')

  const scheduled=packet(guest,'deadline',true), ended=packet(guest,'ended')
  const at=Date.now()+1800
  again.send(JSON.stringify({type:'set-close',at}))
  assert.equal((await scheduled).closesAt,at)
  await ended
  assert.equal((await guestClosed).code,4009)
  const old=(await get(invite,'',true,{headers:allowed})).webSocket
  const stale=listen(old,'close')
  old.accept()
  assert.equal((await stale).code,4009)
  if(rehearse)assert.deepEqual(await rows(),[],'closing the room must remove the second show')
  console.log('PASS owner returns to the same session, real alarm closes visit and expires invitation')
  let rateLimited=false
  for(let i=0;i<=rate.simple.limit;i++)if((await signIn(wrong)).status===429){rateLimited=true;break}
  assert.ok(rateLimited,'repeated failed password submissions must be limited')
  assert.equal(external,0)
  console.log('PASS host login throttled without an external identity service')
} finally {
  await mf.dispose()
}

function packet(socket,type,hostOnline) {
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Timed out waiting for '+type)),30000)
    function receive(event){
      const data=JSON.parse(event.data)
      if (data.type!==type || (hostOnline!==undefined && data.hostOnline!==hostOnline)) return
      clearTimeout(timer)
      socket.removeEventListener('message',receive)
      resolve(data)
    }
    socket.addEventListener('message',receive)
  })
}
