import { bayOnly } from '../src/city/edition.ts'
import { nameProtocol, readNameToken, validRoomCode } from './nickname.ts'
import { slug } from '../src/world.ts'
export type Env = { ASSETS: Fetcher; ROOM: DurableObjectNamespace }
const headers = {
  'Cache-Control': 'private, no-store',
  'Content-Type': 'text/plain; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
}
export function deny(code: number, message = '無法進入呢間房。') {
  return new Response(message, { status: code, headers })
}
export async function serve(req: Request, env: Env, expires: number, canHost:boolean, scope?:'host'|'guest') {
  const url = new URL(req.url)
  if (req.method !== 'GET' && req.method !== 'HEAD') return deny(405)
  if (url.pathname === '/') {
    const q = new URLSearchParams()
    if (url.searchParams.get('city') === '1'||url.searchParams.get('area')==='bay') q.set('city','1')
    else if(url.searchParams.get('city')==='0')q.set('city','0')
    if(q.get('city')!=='0'){
      for (const key of ['at','view','area','solo','editor']){
        const value=url.searchParams.get(key)
        if(value && /^[a-z0-9-]{1,26}$/.test(value))q.set(key,value)
      }
    }else if(url.searchParams.get('solo')==='1')q.set('solo','1')
    return new Response(null, {
      status: 302,
      headers: { ...headers, Location: '/r/harbour' + (q.size ? '?' + q.toString() : '') },
    })
  }
  const match = /^\/r\/([^/]+)(\/socket)?\/?$/.exec(url.pathname)
  const score=url.pathname==='/harbour-lights.mp3'
  if (match) {
    const [, name, ws] = match
    if (!slug.test(name)) return deny(403)
    const visit=url.searchParams.get('join')
    if (visit!==null&&(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(visit)||url.searchParams.getAll('join').length!==1))return deny(403)
    if (ws) {
      if (req.headers.get('Origin') !== url.origin) return deny(403)
      if (req.method !== 'GET' || req.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
        return deny(426, 'WebSocket only.')
      // Deliberately do not pass cookies, JWTs, email or client-supplied internal headers.
      const city = url.searchParams.get('city') === '1'
      // A waterfront-only release has exactly one eight-seat visit per name.
      if (bayOnly && (!city || url.searchParams.get('area')!=='bay')) return deny(404)
      const offer=req.headers.get('Sec-WebSocket-Protocol')
      const tokens=offer?.split(',').map(t=>t.trim())
      const named=city&&tokens?.includes(nameProtocol)
      const token=named?tokens?.find(t=>t.startsWith('nick.')):undefined
      const codes=tokens?.filter(t=>t.startsWith('room.'))??[]
      if(codes.length&&!named)return deny(400)
      if(named&&((!token&&!codes.length)||tokens?.length!==1+Number(!!token)+codes.length||token&&!readNameToken(token)))
        return deny(400,'請輸入有效暱稱。')
      const candidate=codes[0]?.slice(5)
      const code=codes.length===1&&validRoomCode(candidate)?candidate:''
      // A different digest for each visit. The object receives no raw address.
      const source=visit+'|'+(req.headers.get('CF-Connecting-IP')??'unknown')
      const guestKey=canHost?'':Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
        new TextEncoder().encode(source))),b=>b.toString(16).padStart(2,'0')).join('')
      const group=city?(url.searchParams.get('area')==='bay'?'bay:':'city:'):''
      return env.ROOM.get(env.ROOM.idFromName(group+name)).fetch('https://room.internal/', {
        headers: {
          Upgrade: 'websocket',
          'X-City': city ? '1' : '0',
          ...(token?{'X-Chat-Name':token}:{}),
          'X-Visit': visit??'',
          'X-Expires': String(expires),
          ...(named?{'X-Room-Protocol':'yes'}:{}),
          ...(code?{'X-Room-Code':code}:{}),
          ...(guestKey?{'X-Guest-IP':guestKey}:{}),
          'X-Room-Host': canHost ? 'yes' : 'no',
          'X-Restricted': 'yes',
        },
      })
    }
    url.pathname = '/'
    url.search = ''
  } else if (score) {
    if(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin)return deny(403)
    url.search=''
  } else if (bayOnly) {
    if (!/^\/(?:assets\/(?:[\w-]+\.(?:js|css)|quay-talk-[\w-]+\.mp3|vision_wasm_module_internal-[\w-]+\.wasm|face_landmarker-[\w-]+\.task|shore-[a-f0-9]{24}\.bin)|city\/bay\/paths\.bin|star\.svg)$/.test(url.pathname)) return deny(404)
  } else if (!/^\/(assets\/[\w.-]+|city\/(bay\/(?:paths|shore|walls|trees|fronts|layers)|blocks|elevation|horizon|paths|shore|walls|trees|fronts|layers|detail\/11-(sw|nw|se|ne)-\d+[a-d]\/[\w-]+)\.bin|[\w-]+\.(webp|svg))$/.test(url.pathname)) return deny(404)
  // Only shared, non-personal map resources may be stored in the browser.
  // Authorisation and the room checks above still run before a revalidation.
  const reusable=!match && url.pathname!=='/'
  const validators=new Headers()
  if(reusable)for(const name of ['If-None-Match','If-Modified-Since']){
    const value=req.headers.get(name)
    if(value)validators.set(name,value)
  }
  const upstream = await env.ASSETS.fetch(new Request(url, { method: req.method,headers:validators }))
  const response = new Response(upstream.body, upstream)
  response.headers.set('Cache-Control', reusable&&(response.status===200||response.status===304)
    ? 'private, no-cache, must-revalidate'
    : 'private, no-store')
  if(response.ok&&url.pathname.endsWith('.wasm'))response.headers.set('Content-Type','application/wasm')
  if(response.ok&&url.pathname.endsWith('.task'))response.headers.set('Content-Type','application/octet-stream')
  if(score){
    response.headers.set('Cross-Origin-Resource-Policy','same-origin')
    if(response.ok)response.headers.set('Content-Type','audio/mpeg')
  }
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set(
    'Content-Security-Policy',
    // Only the dedicated, short-lived face fitting worker needs WASM.
    // It can load local weights, but not contact another origin or the room.
    /^\/assets\/faceFit-[\w-]+\.js$/.test(url.pathname) ?
      `default-src 'none'; connect-src ${url.origin}/assets/; script-src ${url.origin}/assets/ 'wasm-unsafe-eval'; worker-src 'none'; frame-ancestors 'none'` :
    "default-src 'self'; img-src 'self' blob: data:; connect-src 'self' " +
      (url.protocol === 'https:' ? 'wss://' : 'ws://') +
      url.host +
      "; media-src 'self' blob:; frame-src https://www.youtube-nocookie.com https://www.youtube.com; " +
      "script-src 'self' https://www.youtube.com/iframe_api https://www.youtube.com/s/player/; " +
      "style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'",
  )
  if (match && req.method==='GET' && response.ok && scope) {
    return new HTMLRewriter().on('head', {element(el){
      el.append('<meta name="harbour-profile" content="'+scope+'">',{html:true})
    }}).transform(response)
  }
  return response
}
