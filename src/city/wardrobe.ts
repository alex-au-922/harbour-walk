import { $, toast } from '../ui'
import { currentLook, portraitFilters, readPortraitFilter, writePortraitFilter, type PortraitFilter } from '../lookStorage'
import { defaultHair, encodeStyle, headOf, heightOf, stature, styleOf, type StyleField, type Frame, type Hair, type HairColor } from '../avatar'
import './looks.css'
import {wardrobeImage} from './cache'
import {winterSets,winterSetIndex,winterBody,winterCharacter,faceCode,withFace} from './wardrobePresets'
import {fitLinks,sculptPanel} from './sculptPanel'
import { lookPreview } from './lookPreview'
import { portraitStyle } from './portraitStyle'
import { hairChoices, hex, options, swatches } from './lookChoices'
import { palettes } from './appearance'
import { hairShades } from './personHair'
import { icon } from '../icons'
import { avatarOf, outfits, type Avatar, type Gesture } from './city'
import type { CityControls } from './controller'

const names:Record<Avatar,string>={jacket:'風褸',parka:'羽絨',coat:'長褸',penguin:'企鵝'}
const stitches={
  jacket:'<path fill="#2f6393" d="M12 9 20 5l6 3 6-3 8 4 7 21-7 2-4-10v18H16V22l-4 10-7-2Z"/><path fill="none" stroke="#9fc9ee" d="m20 6 6 8 6-8M26 14v25"/><path stroke="#162c43" stroke-width="3.2" d="M16 8l18 24"/><rect x="26" y="25" width="12" height="10" rx="2" fill="#905331"/>',
  parka:'<path fill="#cc5145" d="M12 9 22 6h9l9 3 8 24-8 2-4-12v17H16V23l-4 12-8-2Z"/><path stroke="#863637" stroke-width="1.2" d="M16 20h20m-20 7h20m-20 7h20"/><path fill="#e7d7b8" d="M16 6q9 3 19 0v7l-7 1 1 14h-6l-1-14-6-1z"/>',
  coat:'<path fill="#b57d50" d="M12 9 21 5l5 4 6-4 8 4 7 23-7 2-4-12 2 20H14l2-20-4 12-7-2Z"/><path fill="#f5dfc3" d="m21 5 5 3 6-3-6 15Z"/><path fill="none" stroke="#714728" d="m20 5-3 6 5 1-3 3 7 6 7-6-3-3 5-1-3-6m-6 16v20m-11-14h22"/>',
  penguin:'<path fill="#213247" d="M12 23Q12 7 26 7t14 16l5 9-6-1q0 10-13 10t-13-10l-6 1Z"/><ellipse cx="26" cy="27" rx="10" ry="12" fill="#fff7de"/><path stroke="#d14b49" stroke-width="5" d="M14 23q12 5 24 0"/><path stroke="#f8b144" stroke-width="3" d="M24 19h4M15 40h8m6 0h8"/><path fill="#ecaf3c" d="M13 14q1-11 13-11t13 11Z"/><circle cx="22" cy="17" r="1.3"/><circle cx="30" cy="17" r="1.3"/>',
}
const moves=[
  ['wave','揮手','H'],['peace','擺 V','1'],['point','指方向','2'],['clap','拍手','3'],
  ['heart','比心','4'],['bow','鞠躬','5'],['cheer','歡呼','6'],['dance','跳舞','7'],
] as const

function shortcuts(poses:HTMLButtonElement[]){
  const bar=document.createElement('div')
  bar.id='gestures'
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label','動作')
  bar.innerHTML=moves.map(([id,title,key])=>
    `<button data-action="${id}" title="${title} · ${key}" aria-keyshortcuts="${key}">${icon(id)}<span>${title}</span><kbd>${key}</kbd></button>`).join('')
  $('hud').append(bar)
  const actions=[...bar.querySelectorAll<HTMLButtonElement>('[data-action]')]
  for(const [i,b] of actions.entries())b.onclick=()=>{
    poses[i].click()
    for(const n of actions)n.classList.remove('acting')
    b.classList.add('acting')
  }
  bar.addEventListener('animationend',event=>(event.target as Element).closest('button')?.classList.remove('acting'))
  $('wave').hidden=true
  $('wave').insertAdjacentHTML('afterend',`<button id="quick-photo" class="round" title="影相 P" aria-label="影相" aria-keyshortcuts="P">${icon('camera')}<span>影相</span></button>`)
  $('quick-photo').onclick=()=>$('shoot').click()
  $('camera').title='構圖同視角'
  $('camera').setAttribute('aria-label','構圖同視角')
  $('camera').innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><path d="M4 12V6q0-2 2-2h6M20 4h6q2 0 2 2v6M28 20v6q0 2-2 2h-6M12 28H6q-2 0-2-2v-6"/><circle cx="16" cy="16" r="6"/></svg>'
  return actions
}

const tabs={clothes:'衣著',face:'五官',hair:'髮型',extras:'配飾',poses:'動作'}
type Tab=keyof typeof tabs
const section=(tab:Tab,content:string)=>`<section id="${tab}-editor" role="tabpanel" aria-labelledby="${tab}-tab" hidden>${content}</section>`

function optionIndex(key:string,i:number,n:number){
  return key==='ArrowRight'?(i+1)%n:key==='ArrowLeft'?(i-1+n)%n:
    key==='Home'?0:key==='End'?n-1:-1
}

const filters:Record<PortraitFilter,{label:string,amount:number}>={
  natural:{label:'原色',amount:0},soft:{label:'柔彩',amount:.6},anime:{label:'動漫',amount:1},
}
const filterRow=`<div class="portrait-filter" role="group" aria-label="人像濾鏡">
  <strong>人像濾鏡<small>只限本機</small></strong>
  <div>${portraitFilters.map(key=>`<button type="button" data-filter="${key}">${filters[key].label}</button>`).join('')}</div>
</div>`

const faceLabels=['清朗','柔和','斯文','圓潤','沉穩','俏皮','俊秀','秀麗']
const frameLabels=['自然','纖細','健碩','豐盈']
const tailoringLabels={
  jacket:['連帽','棒球褸','運動褸','麻花冷衫'],
  coat:['翻領','雙排鈕','綁帶','牛角褸'],
  parka:['橫紋','菱格','雪花','羊羔絨'],
}
function presets(kind:'face-preset'|'set'){
  const faces=kind==='face-preset'
  const heading=faces?'揀面形':'冬日造型'
  return `<div class="look-shelf" role="group" aria-label="${heading}">
    <div class="look-caption"><strong>${heading}</strong>${faces?
      '<small>保留髮型、膚色、配飾同衣著</small>':
      '<small id="set-variation" role="status"></small>'}</div>
    <div class="look-grid" ${faces?'id="portrait-grid"':''}>${winterSets.map(({label},i)=>{
      const text=faces?faceLabels[i]:label
      const pos=(i%4)*100/3+'% '+(Math.floor(i/4)+(faces?0:2))*100/3+'%'
      return `<button type="button" data-${kind}="${i}" aria-description="${faces?'保留髮型、膚色、配飾同衣著':'一併套用五官、髮型同衣著，保留身高'}">
        <span aria-hidden="true" style="background-position:${pos}"></span><b>${text}</b></button>`
    }).join('')}</div>
  </div>`
}
const frameRow=`<div class="look-row frame-choice" role="group" aria-label="身形">
  <strong>身形</strong>
  <div class="look-options" style="--columns:4">${frameLabels.map((label,i)=>`<button data-frame="${i}">${label}</button>`).join('')}</div>
</div>
<div class="look-row height-choice">
  <label for="look-height"><strong>身高</strong></label>
  <div class="height-track">
    <button type="button" id="height-less" aria-label="矮一厘米">−</button>
    <input id="look-height" type="range" min="${stature.min}" max="${stature.max}" step="1" value="${stature.base}">
    <button type="button" id="height-more" aria-label="高一厘米">+</button>
    <output for="look-height" id="height-cm">${stature.base} cm</output>
  </div>
</div>`

function editor(){
  return `<div class="look-top">
    <h1 id="look-title">角色造型</h1>
    <button id="revert-look" aria-label="還原今次改動">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/></svg>還原
    </button>
    <button class="close" aria-label="關閉">${icon('close')}</button>
  </div>
  <div class="look-stage">
    <canvas id="look-preview" tabindex="0" aria-label="角色預覽，左右拖動轉身，碌滑鼠滾輪或用兩隻手指縮放。亦可以用左右鍵轉身，上下鍵縮放。"></canvas>
    <div class="look-views" role="group" aria-label="預覽角度">
      <button id="spin-look" aria-label="轉身九十度">
        <svg aria-hidden="true" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 10 7 6l4-4M7 6h7c7 0 12 2 12 6.5S21 19 14 19 2 17 2 12.5q0-1.5 1-2.5"/></svg>轉身
      </button>
      <button data-zoom="body">全身</button><button data-zoom="face">近鏡</button><button data-zoom="feet">鞋履</button>
    </div>
  </div>
  <div class="look-tabs" role="tablist" aria-label="造型選項">
    ${Object.entries(tabs).map(([tab,label])=>`<button role="tab" data-tab="${tab}" id="${tab}-tab" aria-controls="${tab}-editor">${label}</button>`).join('')}
  </div>
  <div id="look-choices">
    ${section('clothes',`
      ${presets('set')}
      <div class="look-row build-choice" role="group" aria-label="角色" aria-description="切換角色會配對面形、髮型同衣著">
        <strong>角色</strong>
        <div class="look-options" style="--columns:4">
          <button data-body="1">男</button>
          <button data-body="2">女</button>
        </div>
      </div>
      <div id="frame-row">${frameRow}</div>
      <div class="outfits" role="group" aria-label="外套同角色">
        ${outfits.map(v=>`<button data-look="${v}"><svg aria-hidden="true" viewBox="0 0 52 46">${stitches[v]}</svg>${names[v]}</button>`).join('')}
      </div>
      <div id="human-outfit">
        ${options('tailoring')}${swatches('topColor')}
        ${options('bottom')}${swatches('bottomColor')}
        ${options('shoes')}${swatches('shoeColor')}
      </div>
      <div id="penguin-outfit" hidden>
        <p>企鵝戴住冷帽同頸巾。想改樣或者換衫，揀返上面其中一件外套就得。</p>
        <button id="bird-pose">試下做動作 ${icon('ahead')}</button>
      </div>`)}
    ${section('face',presets('face-preset')+filterRow+swatches('skin')+
      '<details id="look-fine"><summary>微調五官　眼、耳、口、鼻</summary><div>'+fitLinks+options('face')+
      options('eyes')+swatches('iris')+options('brows')+options('nose')+options('mouth')+options('ears')+'</div></details>')}
    ${section('hair',hairChoices())}
    ${section('extras',options('detail')+options('glasses')+options('earrings')+options('festive'))}
    ${section('poses',`
      <div class="poses" role="group" aria-label="做動作">
        ${moves.map(([id,title,key])=>`<button data-pose="${id}" aria-keyshortcuts="${key}">${icon(id)}<span>${title}</span><kbd>${key}</kbd></button>`).join('')}
      </div>`)}
  </div>
  <div class="look-tools">
    <button id="compose">合照角度</button>
    <button id="keepPhoto" aria-keyshortcuts="P">${icon('camera')}影相</button>
    <button id="finish-look" class="gold">完成</button>
  </div>`
}

export function wardrobe(c:CityControls){
  const panel=document.createElement('dialog')
  panel.style.setProperty('--wardrobe-sheet',`url("${wardrobeImage()}")`)
  panel.id='wardrobe'
  panel.setAttribute('aria-labelledby','look-title')
  panel.innerHTML=editor()
  document.body.appendChild(panel)
  const buttons=(selector:string)=>[...panel.querySelectorAll<HTMLButtonElement>(selector)]
  const builds=buttons('[data-body]'),looks=buttons('[data-look]'),poses=buttons('[data-pose]'),tabButtons=buttons('[data-tab]')
  const hair=buttons('[data-hair]'),dye=buttons('[data-dye]'),styles=buttons('[data-style]')
  const sets=buttons('[data-set]'),faces=buttons('[data-face-preset]'),frames=buttons('[data-frame]')
  const characterRow=panel.querySelector<HTMLElement>('.build-choice')!
  const cutting=buttons('[data-style="tailoring"]')
  const actions=shortcuts(poses),preview=lookPreview(panel,c)
  const height=$<HTMLInputElement>('look-height')
  const less=$<HTMLButtonElement>('height-less'),more=$<HTMLButtonElement>('height-more')
  const indicateHeight=()=>{
    const cm=height.valueAsNumber
    $('height-cm').textContent=cm+' cm'
    height.style.setProperty('--progress',100*(cm-stature.min)/(stature.max-stature.min)+'%')
    height.setAttribute('aria-valuetext',cm+' 厘米')
    less.disabled=cm===stature.min
    more.disabled=cm===stature.max
  }
  const revert=$<HTMLButtonElement>('revert-look')
  const pressed=(b:HTMLButtonElement,on:boolean)=>b.setAttribute('aria-pressed',String(on))
  const selection=()=>{
    const me=c.room.me,look=avatarOf(me)
    return {look,cut:me.hair??defaultHair(look),tone:me.hairColor??'black',style:encodeStyle(styleOf(me.style,look))}
  }
  let before=selection(),active:Tab='clothes'
  const selectTab=(tab:Tab,focus=false)=>{
    active=tab
    if(tab==='face')$('face-editor').prepend(characterRow)
    else if(tab==='clothes')$('frame-row').before(characterRow)
    for(const button of tabButtons){
      const on=button.dataset.tab===tab
      button.setAttribute('aria-selected',String(on))
      button.tabIndex=on?0:-1
      $(button.dataset.tab+'-editor').hidden=!on
      if(on&&focus)button.focus({preventScroll:true})
    }
    $('look-choices').scrollTop=0
    if(tab==='face')c.fittingAngle=0
    preview.select(tab==='clothes'||tab==='poses'?'body':'face')
  }
  const refresh=()=>{
    const {look,cut,tone,style}=selection()
    const bird=look==='penguin',values=styleOf(style)
    panel.style.setProperty('--hair',hex(hairShades[tone][0]))
    panel.style.setProperty('--fabric',hex(palettes.topColor[values.topColor][1]))
    $('frame-row').hidden=bird
    height.valueAsNumber=heightOf(style)
    indicateHeight()
    const outfit=winterSetIndex(look,values)
    const preset=winterSets[outfit]?.look
    const changed=preset&&(preset.style!==style||preset.hair!==cut||preset.hairColor!==tone)
    $('set-variation').textContent=bird?'企鵝':!preset?'自訂造型':changed?winterSets[outfit].label+' · 已微調':''
    for(const [i,b] of sets.entries())pressed(b,i===outfit)
    const body=winterBody(look,values),face=faceCode(values)
    for(const [i,b] of faces.entries()){
      b.hidden=winterSets[i].values.body!==body
      b.disabled=bird||b.hidden
      pressed(b,!b.disabled&&face===winterSets[i].face)
    }
    for(const b of frames)pressed(b,!bird&&Number(b.dataset.frame)===(values.frame??0))
    if(!bird)for(const [i,b] of cutting.entries())b.textContent=tailoringLabels[look][i]
    $('human-outfit').hidden=bird
    $('penguin-outfit').hidden=!bird
    panel.querySelector<HTMLButtonElement>('[data-zoom="feet"]')!.hidden=bird
    for(const b of tabButtons)b.disabled=bird&&b.dataset.tab!=='clothes'&&b.dataset.tab!=='poses'
    for(const b of builds)pressed(b,!bird&&Number(b.dataset.body)===body)
    for(const b of looks)pressed(b,b.dataset.look===look)
    for(const b of hair)pressed(b,b.dataset.hair===cut)
    for(const b of dye)pressed(b,b.dataset.dye===tone)
    for(const b of styles)pressed(b,values[b.dataset.style as StyleField]===Number(b.dataset.value))
    for(const caption of panel.querySelectorAll<HTMLElement>('[data-caption]')){
      const button=caption.closest('.swatches')!.querySelector<HTMLButtonElement>('[aria-pressed="true"]')!
      caption.textContent=button.title
    }
    const peace=bird?'舉翼':'擺 V'
    poses[1].querySelector('span')!.textContent=actions[1].querySelector('span')!.textContent=peace
    actions[1].title=peace+' · 1'
    revert.disabled=look===before.look&&cut===before.cut&&tone===before.tone&&style===before.style
    preview.update()
  }
  const editingShape=sculptPanel(panel,c,preview,refresh)
  for(const b of tabButtons){
    b.onclick=()=>selectTab(b.dataset.tab as Tab)
    b.onkeydown=e=>{
      const enabled=tabButtons.filter(btn=>!btn.disabled)
      const target=optionIndex(e.key,enabled.indexOf(b),enabled.length)
      if(target<0)return
      e.preventDefault()
      selectTab(enabled[target].dataset.tab as Tab,true)
    }
  }
  for(const [i,b] of sets.entries())b.onclick=()=>{
    const {look,values}=winterSets[i]
    c.wearSet({...look,style:encodeStyle({...values,height:heightOf(selection().style)})})
    c.fittingAngle=0
    preview.select('body')
    refresh()
  }
  for(const [i,b] of faces.entries())b.onclick=()=>{
    const {style,look}=selection()
    const current=styleOf(style),body=winterBody(look,current)
    if(b.hidden||b.disabled||look==='penguin'||winterSets[i].values.body!==body)return
    c.styleOutfit(encodeStyle(withFace({...current,body},winterSets[i].values)))
    c.fittingAngle=0
    preview.select('face')
    refresh()
  }
  // Preview a drag within this canvas. Only send a finished choice to
  // the room, never a separate outfit for every pixel of the slider.
  height.oninput=()=>{
    indicateHeight()
    preview.select('body')
    preview.resizeBody(height.valueAsNumber)
  }
  const setHeight=()=>{
    const values=styleOf(selection().style)
    c.styleOutfit(encodeStyle({...values,height:height.valueAsNumber}))
    preview.select('body')
    refresh()
  }
  height.onchange=setHeight
  less.onclick=()=>{height.stepDown();setHeight()}
  more.onclick=()=>{height.stepUp();setHeight()}
  for(const b of frames)b.onclick=()=>{
    const current=styleOf(selection().style)
    current.body||=winterBody(selection().look,current)
    current.frame=Number(b.dataset.frame) as Frame
    c.styleOutfit(encodeStyle(current))
    preview.select('body')
    refresh()
  }
  for(const b of builds)b.onclick=()=>{
    const {style,look}=selection()
    const build=b.dataset.body==='1'?1:2
    const current=styleOf(style)
    if(build!==current.body||headOf(current)!==build||look==='penguin'){
      c.wearSet(winterCharacter(build,look,current))
      c.fittingAngle=0
      refresh()
    }
    preview.select(active==='face'?'face':'body')
  }
  for(const b of hair)b.onclick=()=>{c.styleHair(b.dataset.hair as Hair);refresh()}
  for(const b of dye)b.onclick=()=>{c.styleHair(undefined,b.dataset.dye as HairColor);refresh()}
  for(const b of styles)b.onclick=()=>{
    const field=b.dataset.style as StyleField
    const values=styleOf(c.room.me.style,avatarOf(c.room.me))
    values[field]=Number(b.dataset.value)
    c.styleOutfit(encodeStyle(values))
    if(active==='clothes')preview.select(field==='shoes'||field==='shoeColor'?'feet':'body')
    refresh()
  }
  for(const b of looks)b.onclick=()=>{
    const next=b.dataset.look as Avatar
    const {look,style,cut}=selection()
    if(next!==look){
      const values=styleOf(style)
      if(look!=='penguin'){
        // A legacy outfit implicitly picked a face, haircut and shoes.
        // Pin those choices before switching the upper-body rig.
        if(!c.room.me.hair)c.styleHair(cut)
        if(next!=='penguin'&&values.topColor===styleOf(undefined,look).topColor)
          values.topColor=styleOf(undefined,next).topColor
        c.styleOutfit(encodeStyle(values))
      }
      c.changeLook(next)
      refresh()
    }
    preview.select('body')
  }
  for(const b of poses)b.onclick=()=>{
    c.gesture(b.dataset.pose==='wave'?undefined:b.dataset.pose as Gesture)
    if(panel.open){
      preview.select('body')
      for(const button of poses)button.classList.toggle('acting',button===b)
    }
  }
  panel.addEventListener('animationend',e=>(e.target as Element).classList.remove('acting'))
  revert.onclick=()=>{
    c.wearSet({avatar:before.look,hair:before.cut,hairColor:before.tone,style:before.style})
    c.fittingAngle=0
    selectTab(before.look==='penguin'?'clothes':active)
    refresh()
  }
  $('bird-pose').onclick=()=>selectTab('poses',true)
  // Keep both compositions in the existing camera row. The shutter
  // always captures the current view.
  const views=document.createElement('div'),wide=$('portrait')
  const closeUp=document.createElement('button')
  views.className='pair'
  closeUp.id='close-portrait'
  closeUp.textContent='人像近鏡'
  closeUp.title=$('compose').title='企喺朋友隔籬再揀近鏡，就可以一齊入鏡'
  wide.before(views)
  wide.classList.remove('wide')
  views.append(wide,closeUp)
  const harbour=document.createElement('button')
  harbour.id='harbour-portrait'
  harbour.className='wide'
  harbour.textContent='維港合照'
  harbour.title='以海港同煙花做背景，臨時轉身望鏡頭'
  views.after(harbour)
  harbour.insertAdjacentHTML('afterend',`<div id="duo-pose" class="portrait-filter" role="group" aria-label="雙人近鏡姿勢">
    <strong>雙人近鏡<small>只限本機</small></strong>
    <div><button type="button">正常</button><button type="button">自然抓拍</button></div>
  </div>`+filterRow)
  const duo=$('duo-pose'),duoButtons=[...duo.querySelectorAll('button')]
  const setDuo=(i:number)=>{
    c.candid=i===1
    duoButtons.forEach((b,j)=>pressed(b,j===i))
  }
  setDuo(c.candid?1:0)
  duoButtons.forEach((b,i)=>{
    b.onclick=()=>setDuo(i)
    b.onkeydown=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return
      const next=optionIndex(e.key,i,duoButtons.length)
      if(next<0)return
      e.preventDefault()
      duoButtons[next].focus()
      setDuo(next)
    }
  })
  $('photos').setAttribute('aria-label','相機')
  const filterRows=[$('photos'),panel].map(root=>[...root.querySelectorAll<HTMLButtonElement>('[data-filter]')])
  const applyFilter=(key:PortraitFilter)=>{
    portraitStyle.value=filters[key].amount
    for(const row of filterRows)for(const b of row)pressed(b,b.dataset.filter===key)
    preview.update()
  }
  applyFilter(readPortraitFilter())
  for(const row of filterRows)for(const [i,b] of row.entries()){
    b.onclick=()=>{
      const key=b.dataset.filter as PortraitFilter
      applyFilter(key)
      writePortraitFilter(key)
    }
    b.onkeydown=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return
      const target=optionIndex(e.key,i,row.length)
      if(target<0)return
      e.preventDefault()
      row[target].focus()
      row[target].click()
    }
  }
  $('camera').addEventListener('click',()=>{
    harbour.hidden=c.room.me.seat>=0||c.room.me.aboard
    duo.hidden=harbour.hidden||!!c.room.me.wheel||c.room.me.avatar==='penguin'
  })
  const compose=(sea=false)=>{
    panel.close()
    $<HTMLDialogElement>('photos').close()
    c.fitting=false
    c.portrait(true,sea)
    const label=sea?'維港合照':c.portraitFriendId>=0?'雙人合照':'人像近鏡'
    toast(label+' · 撳影相或者按 P')
  }
  closeUp.onclick=$('compose').onclick=()=>compose()
  harbour.onclick=()=>compose(true)
  $('keepPhoto').onclick=()=>$('shoot').click()
  $('finish-look').onclick=()=>{
    const me=c.room.me
    if(!me.avatar)c.changeLook(avatarOf(me))
    const saved=currentLook()
    panel.close()
    if(saved.avatar!==me.avatar||saved.hair!==me.hair||saved.hairColor!==me.hairColor||saved.style!==me.style)
      toast('瀏覽器未能儲存造型，今次漫遊仍然用到。')
  }
  c.onLook=$('outfit').onclick=()=>{
    if(panel.open)return
    if(c.altitude)c.zoom(0)
    c.releaseKeys()
    c.fittingAngle=0
    c.fitting=true
    before=selection()
    refresh()
    selectTab('clothes')
    panel.showModal()
    $('clothes-tab').focus({preventScroll:true})
    preview.open()
  }
  panel.addEventListener('close',()=>{
    if(panel.open)return
    c.fitting=false
    preview.close()
    // Closing the editor can return focus to the menu button. Enter should
    // open chat again when the player is back on the waterfront.
    if (document.activeElement === $('menu')) $('menu').blur()
  })
  panel.onkeydown=e=>{
    if(editingShape()||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
    if(e.code==='KeyP'){
      e.preventDefault()
      e.stopPropagation()
      if(!e.repeat)$('keepPhoto').click()
      return
    }
    const i=moves.findIndex(([, ,key])=>e.key.toUpperCase()===key)
    if(i>=0){
      e.preventDefault()
      if(!e.repeat)poses[i].click()
    }
  }
  refresh()
}
