import { $, toast } from '../ui'
import { headOf, character, encodeStyle, neutralSculpt, sculptFields, styleOf, type SculptField } from '../avatar'
import type {FitFailure,FitResult} from './photoSculpt'
import type {CityControls} from './controller'
import type {lookPreview} from './lookPreview'
import {icon} from '../icons'
import './sculptPanel.css'

const labels:Record<SculptField,string>={
  cheeks:'顴骨闊度',jaw:'下顎闊度',chin:'下巴長度',eyes:'眼距',
  aperture:'眼睛高度',nose:'鼻翼闊度',bridge:'鼻樑高度',mouth:'嘴唇闊度',
}
const errors:Record<FitFailure,string>={
  empty:'搵唔到清晰嘅面孔。試下光線充足、五官清楚嘅正面相。',
  two:'相入面有幾個人。請揀一張單人相。',
  angle:'請揀正面相，影齊兩邊面頰同下巴。',
  small:'面孔太細。請揀一張近啲嘅正面相。',
  expression:'試下望正鏡頭、張開眼、雙唇自然合埋嘅相。',
  decode:'請揀 20 MB 以內嘅 JPG、PNG、WebP 或 AVIF 相片。',
  load:'未能載入本機模型。可以再試，或者用下面嘅滑桿手動調整。',
}
const caption='只喺呢部機處理，唔會上傳或儲存原相。'
const showValue=(n:number)=>n>0?'+'+n:String(n)
export const fitLinks=`<div class="fit-links">
  <button id="adjust-shape"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
  <path d="M3 6h3m6 0h9M3 12h10m6 0h2M3 18h4m6 0h8"/><circle cx="9" cy="6" r="2.4"/><circle cx="16" cy="12" r="2.4"/><circle cx="10" cy="18" r="2.4"/></svg>微調輪廓</button>
  <button id="photo-shape">${icon('camera')}用相片捏面</button>
</div>`

// A private draft lives entirely inside the preview. Neither Room.me nor
// local preferences change until the user explicitly accepts the sliders.
export function sculptPanel(panel:HTMLDialogElement,c:CityControls,preview:ReturnType<typeof lookPreview>,refresh:()=>void){
  const face=$('face-editor'),scroll=$('look-choices')
  const editor=document.createElement('section')
  editor.id='sculpt-editor'
  editor.hidden=true
  editor.setAttribute('aria-label','微調輪廓')
  editor.innerHTML=`
    <div class="sculpt-source">
      <input id="local-photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden>
      <button id="choose-photo">${icon('camera')}<span>揀相片</span></button>
      <div><strong>單人正面相</strong><small>首次使用需載入約 15 MB</small></div>
    </div>
    <p id="fit-info" role="status" aria-live="polite">${caption}</p>
    <div class="sculpt-sliders">${sculptFields.map(k=>`
      <label><span>${labels[k]}</span>
        <input type="range" id="sculpt-${k}" data-sculpt="${k}" min="-4" max="4" step="1" value="0" aria-label="${labels[k]}">
        <output for="sculpt-${k}">0</output>
      </label>`).join('')}
    </div>`
  scroll.append(editor)
  const tabs=panel.querySelector<HTMLElement>('.look-tabs')!
  const tools=panel.querySelector<HTMLElement>('.look-tools')!
  const note=document.createElement('div')
  note.className='sculpt-status'
  note.hidden=true
  note.innerHTML='<span>私人預覽</span><span>套用後只會分享造型設定</span>'
  const actions=document.createElement('div')
  actions.hidden=true
  actions.className='look-tools'
  actions.innerHTML='<button id="fit-cancel">取消</button><button id="fit-neutral">全部歸零</button><button id="fit-save" class="gold">套用</button>'
  panel.append(note,actions)

  const chooser=$<HTMLInputElement>('local-photo'),info=$('fit-info')
  const button=$<HTMLButtonElement>('choose-photo'),apply=$<HTMLButtonElement>('fit-save')
  const controls=sculptFields.map(key=>({key,input:$<HTMLInputElement>('sculpt-'+key)}))
  let draft=styleOf(),active=false,worker:Worker|undefined,timer=0,redraw=0
  let first='adjust-shape'
  const present=(message:string,warning=false)=>{
    info.textContent=message
    info.classList.toggle('warning',warning)
  }
  const update=()=>{
    if(!active)return
    const shape=draft.sculpt!
    for(const {key,input} of controls){
      const n=shape[key]
      input.value=String(n)
      input.style.setProperty('--value',(n+4)*12.5+'%')
      input.nextElementSibling!.textContent=showValue(n)
    }
    if(!redraw)redraw=requestAnimationFrame(()=>{
      redraw=0
      if(active)preview.update(encodeStyle(draft))
    })
  }
  const stop=()=>{
    worker?.terminate()
    worker=undefined
    clearTimeout(timer)
    chooser.value=''
    button.querySelector('span')!.textContent='揀相片'
    editor.removeAttribute('aria-busy')
    apply.disabled=false
    for(const {input} of controls)input.disabled=false
  }
  const toggle=(on:boolean)=>{
    active=on
    panel.classList.toggle('sculpting',on)
    $('look-title').textContent=on?'微調輪廓':'角色造型'
    $('revert-look').hidden=tabs.hidden=tools.hidden=face.hidden=on
    editor.hidden=actions.hidden=note.hidden=!on
    scroll.scrollTop=0
  }
  const leave=(save=false)=>{
    if(!active)return
    stop()
    cancelAnimationFrame(redraw)
    redraw=0
    if(save)c.styleOutfit(encodeStyle(draft))
    toggle(false)
    draft=styleOf()
    if(panel.open){
      refresh()
      $(first).focus({preventScroll:true})
    }
  }
  function enter(id:string){
    if(panel.classList.contains('world-preview')){
      toast('未能開啟私人預覽，請重新載入網頁再試。')
      return
    }
    const me=c.room.me
    draft=styleOf(me.style,me.avatar)
    if(!draft.body)draft=styleOf(character(me.avatar==='jacket'?1:2,draft).style)
    draft.sculpt??=neutralSculpt()
    first=id
    c.fittingAngle=0
    toggle(true)
    present(caption)
    preview.select('face')
    update()
    const photo=id==='photo-shape'
    ;(photo?button:controls[0].input).focus({preventScroll:true})
    if(photo)chooser.click()
  }
  for(const id of ['adjust-shape','photo-shape'])$(id).onclick=()=>enter(id)
  for(const {key,input} of controls){
    input.oninput=()=>{
      if(!active||worker)return
      draft.sculpt![key]=input.valueAsNumber
      update()
    }
  }
  $('fit-neutral').onclick=()=>{
    stop()
    draft.sculpt=neutralSculpt()
    present(caption)
    update()
  }
  $('fit-cancel').onclick=()=>leave()
  apply.onclick=()=>leave(true)
  button.onclick=()=>{
    if(worker){stop();present('已停止分析，保留上次調整。')}
    else chooser.click()
  }
  const fail=(reason:FitFailure)=>{
    stop()
    present(errors[reason],true)
  }
  chooser.onchange=()=>{
    const photo=chooser.files?.[0]
    chooser.value=''
    if(!active||!photo)return
    if(!/^image\/(jpeg|png|webp|avif)$/.test(photo.type)||photo.size>20*1024*1024||!photo.size)return fail('decode')
    stop()
    present('正喺本機分析五官，原相唔會上傳…')
    editor.setAttribute('aria-busy','true')
    apply.disabled=true
    for(const {input} of controls)input.disabled=true
    button.querySelector('span')!.textContent='停止'
    try{
      const current=new Worker(new URL('./faceFit.ts',import.meta.url),{type:'module'})
      worker=current
      timer=window.setTimeout(()=>{if(current===worker)fail('load')},60000)
      current.onmessage=(e:MessageEvent<FitResult>)=>{
        if(current!==worker||!active)return
        if('error' in e.data)return fail(e.data.error)
        stop()
        Object.assign(draft.sculpt!,e.data.shape)
        update()
        present('已按比例配對。轉去側面，可以手調鼻樑高度。')
      }
      current.onerror=()=>{if(current===worker)fail('load')}
      current.onmessageerror=()=>{if(current===worker)fail('load')}
      // Use an anonymous local Blob. Even the filename stays out of the worker.
      current.postMessage({image:photo.slice(0,photo.size,photo.type),body:headOf(draft)})
    }catch{fail('load')}
  }
  panel.addEventListener('cancel',e=>{
    if(active){e.preventDefault();leave()}
  })
  panel.addEventListener('close',()=>leave())
  window.addEventListener('pagehide',()=>leave())
  return ()=>active
}
