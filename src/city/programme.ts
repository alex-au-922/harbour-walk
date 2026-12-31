import {validDuration} from '../world.ts'

/** Only the video identifier ever leaves the browser. Ignore share tokens, lists and offsets. */
export function youtubeId(input:string) {
  const value=input.trim()
  if(!value || value.length>2048 || /[\x00-\x20\\]/.test(value))return
  let url: URL
  try { url=new URL(/^https?:\/\//i.test(value)?value:'https://'+value) } catch { return }
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port)return
  const host=url.hostname.replace(/^www\./,'')
  const path=url.pathname.replace(/\/$/,'').slice(1).split('/')
  if(path[0]!=='watch' && url.searchParams.has('v'))return
  if(path[0]==='embed' && path[1]==='videoseries')return
  let id:string|null|undefined
  if (host==='youtu.be' && path.length===1)id=path[0]
  else if(['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)) {
    if(path[0]==='watch' && path.length===1 && url.searchParams.getAll('v').length===1)
      id=url.searchParams.get('v')
    if(['shorts','embed','live'].includes(path[0]) && path.length===2)id=path[1]
  }
  if (id && /^[A-Za-z0-9_-]{11}$/.test(id))return id
}

export function parseLength(minutes:string,seconds:string) {
  if(!/^\d{1,2}$/.test(minutes)||!/^\d{1,2}$/.test(seconds)||Number(seconds)>59)return
  const ms=(Number(minutes)*60+Number(seconds))*1000
  if(validDuration(ms))return ms
}

export function minuteClock(ms:number) {
  const seconds=Math.floor(Math.max(0,ms)/1000)
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}

