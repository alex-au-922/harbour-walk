// Only a public, per-visit display name. Keep it out of URLs, invite
// links, account identity and movement packets supplied by participants.
export const nameProtocol='harbour-name-v1'
export const nameLimit=16

// Shared by the form, the handshake parser and the private visit gate.
export const roomCodeLength=32
export function validRoomCode(value:unknown):value is string {
  return typeof value==='string'&&value.length===roomCodeLength&&/^[A-Za-z0-9]+$/.test(value)
    &&/[A-Z]/.test(value)&&/[a-z]/.test(value)&&/[0-9]/.test(value)
}

export function nicknameKey(text:string){
  return text.normalize('NFKC').toLowerCase().replace(/[\p{White_Space}\p{Default_Ignorable_Code_Point}]/gu,'')
}

export function nickname(value:unknown):string|null{
  if(typeof value!=='string'||value.length>128||/[\p{Cs}\p{Cc}<>]/u.test(value))return null
  const text=value.replace(/(?![\u200c\u200d\u{E0020}-\u{E007F}])\p{Cf}/gu,'')
    .replace(/\p{White_Space}+/gu,' ').trim().normalize('NFC')
  const key=nicknameKey(text)
  if(!/[\p{L}\p{N}\p{S}]/u.test(key)||[...text].length>nameLimit)return null
  if(/^(房主|我|系統|系統訊息|預覽|朋友\d+|host|system)$/u.test(key))return null
  return text
}

// WebSocket protocol tokens can only contain ASCII. The server selects
// the version token, never the name. A legacy socket offers neither.
export function nameToken(name:string){
  const bytes=new TextEncoder().encode(name)
  return 'nick.'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function readNameToken(token:string){
  if(!/^nick\.[\w-]{1,86}$/.test(token))return null
  try{
    const bytes=Uint8Array.from(atob(token.slice(5).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
    const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    const name=nickname(value)
    return name&&nameToken(name)===token?name:null
  }catch{return null}
}
