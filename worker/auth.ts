// Only a signed, time-limited cookie can grant production room creation.
// Neither invitations nor the per-visit code are owner credentials.
import { SignJWT, jwtVerify } from 'jose'
import { slug } from '../src/world.ts'

const ownerCookie = '__Host-harbour-owner='
const lifetime = 12 * 3600
const utf8 = new TextEncoder()
const digest = (text:string) => crypto.subtle.digest('SHA-256',utf8.encode(text))
const signingKey = async (secret:string) => new Uint8Array(await digest('harbour/owner/v1\0'+secret))
const privateHeaders = {
  'Cache-Control':'private, no-store',
  'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
  'X-Content-Type-Options':'nosniff',
}
export function configured(secret:string|undefined):secret is string {
  return typeof secret==='string' && secret.length<=256 && secret.trim().length>=16
}
export async function expires(req:Request,secret:string) {
  const cookies=(req.headers.get('Cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(ownerCookie))
  if(cookies.length!==1 || cookies[0].length>1024) return 0
  try {
    const {payload}=await jwtVerify(cookies[0].slice(ownerCookie.length),await signingKey(secret),{
      algorithms:['HS256'], issuer:'harbour', audience:new URL(req.url).origin, subject:'owner',
      requiredClaims:['exp','iat'], maxTokenAge:lifetime,
    })
    return (payload.exp??0)*1000
  } catch { return 0 }
}

export function login(room='harbour',status=200) {
  const nonce=crypto.randomUUID()
  const message=status===429?'試得太密，請等一分鐘再試。':status===401?'房主密碼唔正確，請再試。':''
  return new Response(`<!doctype html><html lang="zh-HK"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>房主登入 · 維港漫遊</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 70% 100%,#165b6e,transparent 70%),#081d32;color:#edf7fc;font:16px/1.7 system-ui,sans-serif;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:22px}
main{width:min(100%,24rem)}h1{font-size:2.2rem;line-height:1.25;margin:8px 0 26px}b{color:#87e3d8;letter-spacing:.1em}p{color:#c4d6e5;margin:22px 0 0}input,button{width:100%;border-radius:10px;padding:13px 15px;font:inherit}input{display:block;margin:6px 0 16px;background:#071b2c;color:inherit;border:1px solid #7696ab}button{background:#93edda;border:0;color:#092736;font-weight:700;cursor:pointer}input:focus-visible,button:focus-visible{outline:3px solid #ffd087;outline-offset:3px}[role=alert]{margin:0 0 12px;color:#ffd087}
</style></head><body><main><b>維港漫遊</b><h1>房主登入</h1>
<form method="post" action="/owner"><input type="hidden" name="room" value="${slug.test(room)?room:'harbour'}">
<label>房主密碼<input type="password" name="password" required maxlength="256" autocomplete="current-password"></label>
${message?'<p role="alert">'+message+'</p>':''}<button>進入房間</button></form>
<p>想同朋友一齊玩？請用房主傳俾你嘅邀請連結，再貼上 32 位房間密碼。</p></main></body></html>`,{status,headers:{
    ...privateHeaders, 'Content-Type':'text/html; charset=utf-8',
    // A native form POST under no-referrer can send Origin: null.
    'Referrer-Policy':'same-origin',
    'Content-Security-Policy':"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; style-src 'nonce-"+nonce+"'",
    ...(status===429?{'Retry-After':'60'}:{}),
  }})
}

export async function authenticate(req:Request,secret:string,limiter:RateLimit){
  const url=new URL(req.url)
  const reject=(status:number)=>new Response(null,{status,headers:privateHeaders})
  if(req.method!=='POST')return reject(405)
  if(url.protocol!=='https:'||req.headers.get('Origin')!==url.origin||url.search)return reject(403)
  if(req.headers.get('Content-Type')?.split(';')[0].trim()!=='application/x-www-form-urlencoded')return reject(415)
  // Some HTTP/2 form posts have no Content-Length. Bound the stream itself.
  const length=req.headers.get('Content-Length')
  const body=new Uint8Array(4096)
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)<1||Number(length)>body.length))return reject(413)
  if(!req.body)return reject(400)
  const reader=req.body.getReader()
  let size=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    if(size+value.length>body.length){
      await reader.cancel()
      return reject(413)
    }
    body.set(value,size)
    size+=value.length
  }
  const fields=new URLSearchParams(new TextDecoder().decode(body.subarray(0,size)))
  const room=fields.get('room')??'harbour'
  if(!slug.test(room)||fields.getAll('password').length!==1)return reject(400)
  const ip=req.headers.get('CF-Connecting-IP')??'unknown'
  if(!(await limiter.limit({key:url.host+'|'+ip})).success)return login(room,429)
  const [input,expected]=await Promise.all([digest(fields.get('password')!),digest(secret)])
  if(!crypto.subtle.timingSafeEqual(input,expected))return login(room,401)
  const token=await new SignJWT({}).setProtectedHeader({alg:'HS256'}).setIssuer('harbour')
    .setSubject('owner').setAudience(url.origin).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+lifetime)
    .sign(await signingKey(secret))
  return new Response(null,{status:303,headers:{
    ...privateHeaders,Location:'/r/'+room+'?city=1&area=bay',
    'Set-Cookie':ownerCookie+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+lifetime,
  }})
}
