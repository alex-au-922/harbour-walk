import { authenticate, configured, expires, login } from './auth.ts'
import { deny, serve, type Env } from './routes.ts'
import { slug } from '../src/world.ts'
export { Harbour } from './room.ts'

export default {
  async fetch(req:Request, env:Env & {HOST_PASSWORD?:string; LOGIN_LIMIT:RateLimit}) {
    const url=new URL(req.url)
    if(url.protocol!=='https:')return deny(403)
    if(!configured(env.HOST_PASSWORD)||!env.LOGIN_LIMIT)return deny(503,'房主未完成安裝設定。')
    if(url.pathname==='/owner')return authenticate(req,env.HOST_PASSWORD,env.LOGIN_LIMIT)
    const room=/^\/r\/([^/]+)(\/socket)?\/?$/.exec(url.pathname)
    if(room&&!slug.test(room[1]))return deny(403)
    const join=!!room && url.searchParams.has('join')
    // An invitation always opens a guest page. Only an already authenticated
    // host explicitly resuming a known visit can bring its token on reconnect.
    const returning=room?.[2] && url.searchParams.get('owner')==='1'
    const until=(room||url.pathname==='/')&&(!join||returning)?await expires(req,env.HOST_PASSWORD):0
    if(!until&&!join&&(room||url.pathname==='/')){
      if(room?.[2])return deny(403)
      if(req.method!=='GET'&&req.method!=='HEAD')return deny(405)
      return login(room?.[1])
    }
    return serve(req,env,until||Date.now()+86400000,!!until,until?'host':'guest')
  },
}
