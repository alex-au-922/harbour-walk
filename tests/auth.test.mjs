import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { SignJWT } from 'jose'
import { authenticate, configured, expires, login } from '../worker/auth.ts'
import { serve } from '../worker/routes.ts'
import { nameToken, nameProtocol } from '../worker/nickname.ts'
const origin='https://room.example.invalid'
const secret=randomBytes(24).toString('base64url')
const roomCode='aZ0'+randomBytes(15).toString('hex').slice(0,29)
const key=createHash('sha256').update('harbour/owner/v1\0'+secret).digest()
const limiter={async limit(){return {success:true}}}
const request=(fields,headers={})=>{
  const body=new URLSearchParams(fields).toString()
  return new Request(origin+'/owner',{method:'POST',body,headers:{
    Origin:origin,'Content-Type':'application/x-www-form-urlencoded',
    'Content-Length':String(Buffer.byteLength(body)),...headers,
  }})
}
async function assertLoginForm(response,status){
  assert.equal(response.status,status)
  assert.equal(response.headers.get('Referrer-Policy'),'same-origin')
  assert.match(response.headers.get('Content-Security-Policy'),/form-action 'self'/)
  assert.equal(response.headers.get('Set-Cookie'),null)
  const html=await response.text()
  assert.match(html,/<form method="post" action="\/owner">/)
  return html
}
test('owner form requires an explicit same-origin POST even with a same-site referrer',async()=>{
  for(const offered of [undefined,'null','https://other.invalid','http://room.example.invalid',origin+':8443']){
    const req=request({password:secret},{Referer:origin+'/'})
    if(offered===undefined)req.headers.delete('Origin')
    else req.headers.set('Origin',offered)
    const denied=await authenticate(req,secret,limiter)
    assert.equal(denied.status,403)
    assert.equal(denied.headers.get('Referrer-Policy'),'no-referrer')
    assert.equal(denied.headers.get('Set-Cookie'),null)
  }
})
test('the owner credential is separate from the 32-character visitor code and fails closed',async()=>{
  for(const value of [undefined,'','01234567',' '.repeat(32),' '.repeat(20)+'12345678','x'.repeat(257)])assert.equal(configured(value),false)
  assert.equal(configured(secret),true)
  const form=login('"><img src=x>')
  assert.ok(!(await assertLoginForm(form,200)).includes('<img'))
  assert.match(form.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/)
  const fields={password:secret}
  for(const [headers,status] of [[{'Content-Length':'0'},413],
    [{'Content-Length':'4097'},413],[{'Content-Type':'text/plain'},415]]){
    assert.equal((await authenticate(request(fields,headers),secret,limiter)).status,status)
  }
  assert.equal((await authenticate(request({...fields,room:'../evil'}),secret,limiter)).status,400)
  const limited=await authenticate(request(fields),secret,{async limit(){return {success:false}}})
  await assertLoginForm(limited,429)
  assert.equal(limited.headers.get('Retry-After'),'60')
})
test('host cookies require the signing key, intended site, purpose, and an active lifetime',async t=>{
  // Node does not implement the Cloudflare extension. The production-bundle
  // test exercises the real runtime implementation separately.
  if(!crypto.subtle.timingSafeEqual){
    crypto.subtle.timingSafeEqual=timingSafeEqual
    t.after(()=>{delete crypto.subtle.timingSafeEqual})
  }
  const denied=await authenticate(request({password:roomCode}),secret,limiter)
  await assertLoginForm(denied,401)
  const streamed=request({password:secret,room:'piers'})
  streamed.headers.delete('Content-Length')
  const ok=await authenticate(streamed,secret,limiter)
  const tooLarge=request({password:'x'.repeat(6000)})
  tooLarge.headers.delete('Content-Length')
  assert.equal((await authenticate(tooLarge,secret,limiter)).status,413)
  assert.equal(ok.status,303)
  assert.equal(ok.headers.get('Referrer-Policy'),'no-referrer')
  assert.equal(ok.headers.get('Location'),'/r/piers?city=1&area=bay')
  const header=ok.headers.get('Set-Cookie')
  assert.match(header,/^__Host-harbour-owner=.*; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=43200$/)
  assert.ok(!header.includes(secret))
  const cookie=header.split(';')[0]
  const verify=(Cookie,url=origin,password=secret)=>expires(new Request(url,{headers:{Cookie}}),password)
  assert.ok(await verify(cookie)>Date.now()+43000_000)
  assert.equal(await verify(cookie+'; '+cookie),0)
  assert.equal(await verify(cookie,'https://other.invalid'),0)
  assert.equal(await verify(cookie,origin,secret+'changed'),0)
  assert.equal(await verify(cookie+'x'),0)
  const now=Math.floor(Date.now()/1000)
  for(const change of [{exp:now-1},{exp:undefined},{iss:'other'},{sub:'visitor'},{iat:now-86400},{aud:'https://else.invalid'}]){
    const token=await new SignJWT({iss:'harbour',sub:'owner',aud:origin,iat:now,exp:now+15,...change})
      .setProtectedHeader({alg:'HS256'}).sign(key)
    assert.equal(await verify('__Host-harbour-owner='+token),0)
  }
})
test('guest socket forwards only a typed code and a per-invitation address digest',async()=>{
  const headers={Origin:origin,Upgrade:'websocket','X-Guest-IP':'spoof','CF-Connecting-IP':'192.0.2.1','X-Room-Code':roomCode,
    Cookie:'private','X-Room-Host':'yes',Authorization:'private'}
  const room={idFromName:v=>v,get:id=>({fetch:async(_,options)=>({id,headers:options.headers})})}
  const visit=crypto.randomUUID()
  const probe=(protocol,token=visit,patch={})=>serve(new Request(origin+'/r/piers/socket?city=1&area=bay&join='+token,
    {headers:{...headers,'Sec-WebSocket-Protocol':protocol,...patch}}),{ROOM:room},Date.now()+10000,false)
  const named=[nameProtocol,nameToken('阿明'),'room.'+roomCode].join(', ')
  const call=await probe(named)
  assert.equal(call.id,'bay:piers')
  assert.equal(call.headers['X-Room-Host'],'no')
  assert.equal(call.headers['X-Room-Code'],roomCode)
  assert.equal(call.headers['X-Chat-Name'],nameToken('阿明'))
  assert.match(call.headers['X-Guest-IP'],/^[a-f0-9]{64}$/)
  for(const key of ['Cookie','Authorization','CF-Connecting-IP','Sec-WebSocket-Protocol'])assert.ok(!(key in call.headers))
  const legacy=nameProtocol+', room.'+roomCode
  assert.equal((await probe(legacy)).headers['X-Room-Code'],roomCode)
  assert.equal((await probe(legacy)).headers['X-Guest-IP'],call.headers['X-Guest-IP'])
  assert.notEqual((await probe(legacy,crypto.randomUUID())).headers['X-Guest-IP'],call.headers['X-Guest-IP'])
  for(const invalid of [nameProtocol+', room.1234',legacy+', room.'+roomCode,nameProtocol+', room.'+roomCode.toLowerCase(),nameProtocol+', room.'+roomCode.toUpperCase(),nameProtocol+', room.'+roomCode.replace(/[0-9]/g,'z'),nameProtocol+', '+nameToken('阿明')]){
    assert.equal((await probe(invalid)).headers['X-Room-Code'],undefined)
  }
  assert.equal((await probe('room.'+roomCode)).status,400)
  assert.equal((await probe(legacy,'invalid')).status,403)
  assert.equal((await probe(legacy,visit,{Origin:'https://other.invalid'})).status,403)
})
