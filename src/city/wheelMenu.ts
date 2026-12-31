import './wheelMenu.css'
import { icon } from '../icons'
import { $ } from '../ui'
import type { CityControls } from './controller'
import { countdown } from './ferryClock.ts'
import { inAisle, nearWheelSeat, wheelEntering, returnTime, revolutionMs, wheelCount, wheelSeats, type WheelRide } from './wheelTrip.ts'

const seatName=(seat:number)=>'ABCD'[seat]
const number=(stop:number)=>String(1+(wheelCount-stop%wheelCount)%wheelCount).padStart(2,'0')
const title=(q:WheelRide)=>number(q[0])+' 號車廂 · '+(inAisle(q)?'企位':seatName(q[1])+' 位')

export function wheelMenu(c:CityControls){
  const panel=document.createElement('dialog')
  panel.id='wheel-menu'
  panel.setAttribute('aria-labelledby','wheel-title')
  panel.innerHTML=`<button type="button" class="close" aria-label="關閉">${icon('close')}</button>
    <h1 id="wheel-title">香港摩天輪</h1>
    <div class="wheel-line"><strong id="wheel-trip"></strong><time id="wheel-time"></time></div>
    <div id="wheel-plan">
      <div class="wheel-seats" role="group" aria-label="由入口望入車廂">
        ${wheelSeats.map((_,i)=>`<button type="button" data-wheel-seat="${i}">
          <strong>${seatName(i)}</strong><span></span></button>`).join('')}
        <small>入口</small>
      </div>
      <p>撳空位坐低，揀另一排會自己行過去。亦可以指住車廂入面嘅金色座位撳 E。</p>
    </div>
    <button type="button" class="wide gold" id="wheel-posture"></button>
    <button type="button" class="wide" id="wheel-view"></button>
    <button type="button" class="wide" id="wheel-exit">提早返回月台</button>`
  document.body.append(panel)
  const seats=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-wheel-seat]'))
  const close=()=>panel.close()
  const write=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text}
  const panelTick=(now:number)=>{
    if(!panel.open)return
    const q=c.room.me.wheel
    if(!q){close();return}
    write($('wheel-trip'),title(q))
    write($('wheel-time'),countdown(returnTime(q)-now)+' 後到站')
    write($('wheel-view'),c.first?'轉第三身':'轉第一身')
    write($('wheel-posture'),inAisle(q)?'繼續企':'起身換位')
    $('wheel-plan').hidden=!inAisle(q)
    if(!inAisle(q))return
    for(const [i,b] of seats.entries()){
      const taken=c.ride.busy(q[0],i,now),near=!wheelEntering(q,now)&&nearWheelSeat(q,i)
      b.disabled=taken||wheelEntering(q,now)
      write(b.querySelector('span')!,taken?'有人坐':wheelEntering(q,now)?'入緊車廂':near?(i%2?'右邊':'左邊'):'行過去')
    }
  }
  panel.querySelector<HTMLButtonElement>('.close')!.onclick=close
  $('wheel-view').onclick=()=>{c.first=!c.first;close()}
  $('wheel-posture').onclick=()=>{
    const q=c.room.me.wheel
    if(!q||inAisle(q)||c.standWheel())close()
  }
  $('wheel-exit').onclick=()=>{c.leaveWheel();close()}
  for(const [i,b] of seats.entries())b.onclick=()=>{if(c.chooseWheel(i))close()}
  c.ride.open=()=>{
    if(!c.room.me.wheel||panel.open)return
    c.releaseKeys()
    panel.showModal()
    panelTick(c.room.now())
  }
  return (now:number)=>{
    panelTick(now)
    const q=c.room.me.wheel
    if(!q)return false
    const ms=returnTime(q)-now
    write($('destination'),title(q)+' · 行程')
    write($('remaining'),Math.round(c.position.y-4.6)+' 米高 · '+countdown(ms)+' 後到站')
    $('journey-bar').style.transform='scaleX('+Math.min(1,Math.max(0,1-ms/revolutionMs))+')'
    return true
  }
}
