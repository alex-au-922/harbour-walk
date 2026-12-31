import { nickname, nameLimit, validRoomCode } from '../worker/nickname.ts'

// This page only. Never cache a shared device's previous guest, include
// the name in an invitation, or prompt again for a transport retry.
export let visitName:string|undefined
export let visitCode:string|undefined
export function forgetCode(){visitCode=undefined}

export function chooseNickname(taken=false,codeError?:string){
  const guest=!!codeError||typeof location!=='undefined'&&new URLSearchParams(location.search).has('join')
  if(codeError)forgetCode()
  const view=document.createElement('dialog')
  view.id='join-name'
  view.setAttribute('aria-labelledby','join-title')
  view.setAttribute('aria-describedby','join-note join-music')
  view.innerHTML=`
    <form autocomplete="off" novalidate>
      <div class="join-mark" aria-hidden="true">
        <svg viewBox="0 0 52 37" width="52" height="37" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
          <path d="M9 23h34l-4 7H14zm5 0V13h24v10M11 13h30M22 13V8h8v5M6 34q5-3 10 0t10 0t10 0t10 0"/>
          <path stroke-width="3" d="M20 18h.2m6 0h.2m6 0h.2"/>
          <path d="m40 1 1.3 3.5L45 6l-3.7 1.2L40 11l-1.3-3.8L35 6l3.7-1.5Z" fill="currentColor" stroke="none"/>
        </svg>
      </div>
      <h1 id="join-title">點稱呼你？</h1>
      <p id="join-note">${guest?'請貼上房主分享嘅 32 位房間密碼，留意英文字母大小楷。':'同房朋友會喺聊天同地圖見到呢個名。'}</p>
      <label for="room-nickname">暱稱 <span id="join-count"></span></label>
      <input id="room-nickname" type="text" dir="auto" autocomplete="off" spellcheck="false"
        autocapitalize="words" enterkeyhint="${guest?'next':'go'}" placeholder="輸入暱稱" required autofocus
        aria-describedby="join-message join-count">
      <small id="join-message" role="status"></small>
      ${guest?`
      <label for="room-code">房間密碼</label>
      <input id="room-code" type="password" inputmode="text" autocomplete="off" enterkeyhint="go"
        autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="貼上 32 位房間密碼" aria-describedby="code-message" required>
      <small id="code-message" class="warning" role="alert"></small>`:''}
      <small id="join-music">煙花配樂會自動跟房主播放，揀咗 YouTube 就會連接 YouTube。你可以喺選單調音量或靜音。</small>
      <button type="submit" class="gold">入房</button>
    </form>`
  const input=view.querySelector('input')!,form=view.querySelector('form')!
  const hint=view.querySelector('small')!,count=view.querySelector('span')!
  const code=view.querySelector<HTMLInputElement>('#room-code')
  const codeHint=view.querySelector('#code-message')
  const warnCode=(text:string)=>{
    if(codeHint)codeHint.textContent=text
    code?.setAttribute('aria-invalid',String(!!text))
  }
  if(code){
    code.value=taken?visitCode??'':''
    code.oninput=()=>warnCode('')
    if(codeError)warnCode(codeError)
  }
  let composing=false,confirmed=-Infinity
  const help=(text:string,bad:boolean)=>{
    hint.textContent=text
    input.setAttribute('aria-invalid',String(bad))
    hint.classList.toggle('warning',bad)
  }
  const update=()=>{
    const length=[...input.value.trim().normalize('NFC')].length
    count.textContent=length+' / '+nameLimit
    if(composing)return
    const valid=nickname(input.value)
    if(length&&!valid)help(length>nameLimit?'暱稱最多 '+nameLimit+' 個字。':'請換個暱稱，避免用特殊符號或房主等稱呼。',true)
    else help('用暱稱就得，唔使填真名。',false)
  }
  input.addEventListener('compositionstart',()=>{composing=true})
  input.addEventListener('compositionend',()=>{composing=false;confirmed=performance.now();update()})
  input.oninput=update
  view.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Enter'&&e.repeat)e.preventDefault()
  }
  // Escape must not silently enter a multiplayer visit without a name.
  view.oncancel=e=>e.preventDefault()
  if(taken||codeError)input.value=visitName??''
  update()
  if(taken)help('呢個名已經有人用緊，請揀另一個。',true)
  document.body.append(view)
  view.showModal()
  if(code&&codeError)code.focus()
  else input.focus({preventScroll:true})
  if(taken)input.select()
  return new Promise<void>(resolve=>{
    form.onsubmit=e=>{
      e.preventDefault()
      if(composing||performance.now()-confirmed<80)return
      const value=nickname(input.value)
      if(!value){
        update()
        if(!input.value.trim())help('入房前，請先輸入暱稱。',true)
        input.focus({preventScroll:true})
        return
      }
      const password=code?.value
      if(code&&!validRoomCode(password)){
        warnCode('密碼要有 32 位，包含大楷、細楷英文字母同數字。')
        code.focus()
        return
      }
      visitCode=password
      if(code)code.value=''
      visitName=value
      view.close()
      view.remove()
      resolve()
    }
  })
}
