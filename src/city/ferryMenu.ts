import { $ } from '../ui'
import { place } from './coverage'
import { arriveTime,cabinLabel,countdown,dockTime,ferryTime,nextDeparture,sailingTime,berthSide } from './ferryClock.ts'
import { icon } from '../icons'
import { shoreStart, type CityControls } from './controller'
import { berthCount, ferrySeat, type FerryDeck } from './ferryDeck'

// Order the map by physical window/aisle position. The original eight
// places keep their ticket numbers so existing reservations remain valid.
const rows=Array.from({length:berthCount},(_,i)=>i).sort((a,b)=>{
  const A=ferrySeat(a),B=ferrySeat(b)
  return B.x-A.x||A.z-B.z
})
function seatMap(aft:boolean){
  const places=rows.filter(i=>(i>=berthCount/2)===aft)
  return `<div class="ferry-seats" role="group" aria-label="${aft?'船尾':'船頭'}座位" ${aft?'hidden':''}>${places.map(i=>
    `<button type="button" data-cabin="${i}">${cabinLabel(i).split(' ').at(-1)}</button>`).join('')}</div>`
}

// Two illuminated cutaways use the same deck names as the physical gates.
function choice(deck:FerryDeck){
  const upper=deck==='upper'
  return `<button type="button" data-deck="${deck}">
    <svg viewBox="0 0 72 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
      <path d="M4 31h64l-6 7H10zM8 30V14q28-7 56 0v16M8 22h56M30 10V5h12v5"/>
      <path stroke-width="6" stroke-dasharray="5.2 2" stroke="#ffda86" d="M12  ${upper?17.5:26.5}h49"/>
      <path d="M3 42q6 3 11 0t11 0t11 0t11 0t11 0t11 0"/>
    </svg><span><strong>${upper?'上層':'下層'}</strong><small>${upper?'望天際線':'近水睇浪'}</small></span>
    </button>`
}

export function ferryMenu(c:CityControls){
  const panel=document.createElement('dialog')
  panel.id='ferry-menu'
  panel.setAttribute('aria-labelledby','ferry-title')
  panel.innerHTML=`<button class="close" aria-label="關閉">${icon('close')}</button>
    <h1 id="ferry-title">天星小輪</h1>
    <div class="trip-row"><strong id="ferry-trip"></strong><time id="ferry-time"></time></div>
    <div class="trip-row"><span id="ferry-status"></span><span id="ferry-next"></span></div>
    <div class="ferry-ends" role="group" aria-label="揀登船閘口">
      <button type="button" data-berth="left">← 左閘</button><button type="button" data-berth="right">右閘 →</button>
    </div>
    <div class="decks" role="group" aria-label="揀船艙">${choice('upper')}${choice('lower')}</div>
    <div class="ferry-ends" role="group" aria-label="揀船艙位置">
      <button type="button" data-end="0">船頭</button><button type="button" data-end="1">船尾</button>
    </div>
    <div class="seat-label"><span>左窗</span><span>走廊 ↑</span><span>右窗</span></div>
    ${seatMap(false)}${seatMap(true)}
    <span class="ferry-help">灰色位已有人坐　·　靠岸時亦可以直接行入船揀位</span>
    <label for="ferry-exit">落船去邊</label><select id="ferry-exit"></select>
    <div class="ferry-actions"><button type="button" id="ferry-leave" class="wide"></button>
      <button type="button" id="ferry-confirm" class="wide gold"></button></div>`
  document.body.append(panel)
  const exit=$<HTMLSelectElement>('ferry-exit')
  const confirm=$<HTMLButtonElement>('ferry-confirm'),leave=$<HTMLButtonElement>('ferry-leave')
  const buttons=(name:string)=>[...panel.querySelectorAll<HTMLButtonElement>('['+name+']')]
  const berths=buttons('data-berth'),decks=buttons('data-deck'),ends=buttons('data-end'),seats=buttons('data-cabin')
  const maps=panel.querySelectorAll<HTMLElement>('.ferry-seats')
  function reveal(end:number){
    for(const [i,b] of ends.entries()){
      maps[i].hidden=i!==end
      b.setAttribute('aria-pressed',String(i===end))
    }
  }
  let deck:FerryDeck='upper',cabin=-1,sail=0,booked=0,guided=false,editing=false,friend=false
  const close=()=>panel.close()
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=close
  const change=(id:string,value:string)=>{if($(id).textContent!==value)$(id).textContent=value}
  const update=(now:number)=>{
    if(!panel.open)return
    const me=c.room.me
    if(editing&&((me.onDeck?.[0]??me.sail)!==booked||booked!==sail&&!c.waiting)){close();return}
    const departed=now>=sailingTime(sail)
    if((!editing||booked!==sail)&&departed&&(!friend||!c.sailing(sail)||now>=arriveTime(sail))){
      sail=nextDeparture(now,sail)
      friend=false;cabin=booked===sail?me.cabin??-1:-1
    }
    const castOff=sailingTime(sail),inMotion=now>=castOff,waiting=now<dockTime(sail)
    const route=sail>0?'尖沙咀 → 中環七號碼頭':'中環七號碼頭 → 尖沙咀'
    change('ferry-trip',route)
    change('ferry-time',ferryTime(sail)+' 開')
    const first=nextDeparture(now,sail)
    change('ferry-next',inMotion?'航行中':first===sail?'下一班 '+ferryTime(nextDeparture(castOff,sail)):'較早班 '+ferryTime(first))
    change('ferry-status',inMotion?countdown(arriveTime(sail)-now)+' 後到埗':
      (waiting?'候船':'可登船')+'　'+countdown(castOff-now)+' 後開船')
    for(const b of berths){
      const side=b.dataset.berth==='right'?'right':'left',chosen=side===berthSide(sail)
      const time=ferryTime(chosen?sail:nextDeparture(now,sail,side))
      const label=side==='left'?'← 左閘 '+time:'右閘 '+time+' →'
      if(b.textContent!==label)b.textContent=label
      b.setAttribute('aria-pressed',String(chosen))
      b.disabled=!chosen&&(editing&&!c.waiting||inMotion)
    }
    for(const b of decks)b.setAttribute('aria-pressed',String(b.dataset.deck===deck))
    for(const b of seats){
      const i=Number(b.dataset.cabin)
      const taken=c.cabinBusy(sail,deck,i)
      if(cabin===i&&taken)cabin=-1
      const pressed=String(cabin===i)
      if(b.disabled===taken&&b.getAttribute('aria-pressed')===pressed)continue
      b.disabled=taken
      b.setAttribute('aria-pressed',pressed)
      const z=ferrySeat(i).z
      const side=(z<0?'左':'右')+(Math.abs(z)>.9?'窗':Math.abs(z)<.3?'走廊':'中間')
      b.setAttribute('aria-label',cabinLabel(i)+' '+side+(taken?' 已有人':''))
    }
    confirm.disabled=cabin<0
    const title=editing&&booked===sail?'確認更改':waiting?'留位候船':inMotion?'同朋友搭船':'直接上船'
    change('ferry-confirm',cabin<0?'請揀座位':title+'　'+cabinLabel(cabin))
    leave.hidden=!editing||inMotion
    change('ferry-leave',me.aboard||me.onDeck?'返回碼頭':'取消候船')
  }
  for(const b of berths)b.onclick=()=>{
    const side=b.dataset.berth==='right'?'right':'left'
    if((!editing||c.waiting)&&berthSide(sail)!==side){
      sail=nextDeparture(c.room.now(),sail,side)
      cabin=sail===booked?c.room.me.cabin??-1:-1
      friend=false
    }
    update(c.room.now())
  }
  for(const b of decks)b.onclick=()=>{
    deck=b.dataset.deck as FerryDeck
    update(c.room.now())
  }
  for(const [end,b] of ends.entries())b.onclick=()=>{
    if(maps[end].hidden){cabin=-1;reveal(end);update(c.room.now())}
  }
  for(const b of seats)b.onclick=()=>{cabin=Number(b.dataset.cabin);update(c.room.now())}
  leave.onclick=()=>{if(c.leaveFerry())close()}
  confirm.onclick=()=>{
    const before=sail
    update(c.room.now())
    if(panel.open&&before===sail&&cabin>=0&&c.takeFerry(deck,cabin,sail,place(exit.value),guided))close()
  }
  $('deck-choice').onclick=()=>c.board()
  c.onFerry=(local,selected,route=false)=>{
    const me=c.room.me,now=c.room.now()
    sail=selected??nextDeparture(now,shoreStart(c.position))
    editing=(me.onDeck?.[0]??me.sail)===sail
    booked=editing?sail:0
    friend=!!selected&&!editing&&!route&&!!c.sailing(selected)
    guided=route;deck=local??'upper';cabin=me.onDeck?c.seats.current:editing?(me.cabin??me.id):-1
    reveal(cabin>=0?Number(cabin>=berthCount/2):Number(!!me.onDeck&&me.onDeck[2]<0))
    const ids=sail>0?['pier','wheel','carnival']:['star','clock','stars','lv']
    exit.replaceChildren(...ids.map(id=>new Option(id==='wheel'?'中環海濱 · 摩天輪':place(id).name,id)))
    exit.value=editing&&c.ferryExit?c.ferryExit.id:ids[0]
    c.releaseKeys()
    if(!panel.open)panel.showModal()
    update(now)
  }
  return update
}
