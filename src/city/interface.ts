import './city.css'
import { bay } from './coverage'
import { atlasMap } from './map'
import { $, toast } from '../ui'
import { approachRates, type CityControls } from './controller'
import { metres } from './itinerary'
import {levelOf} from './cabinWalk.ts'
import { cabinLabel,countdown,crossingMs,dockTime,sailingTime } from './ferryClock.ts'
import { icon } from '../icons'
import { wheelMenu } from './wheelMenu'
import { ferryMenu } from './ferryMenu'
import { wardrobe } from './wardrobe'

export function mount(c:CityControls){
  document.body.classList.add('city')
  document.title=bay?'維港漫遊 · 兩岸海濱':'維港兩岸 · 維港漫遊'
  $('game').setAttribute('aria-label',bay?'維港漫遊 · 尖沙咀及中環海濱':'維港兩岸 · 尖沙咀至半山')
  $('controls').querySelector('p')!.textContent='撳選單入面嘅地圖揀落腳點，可以沿真實街道慢慢行、搭船過海，或者直接去目的地。'
  if(bay)$('controls').querySelector('p')!.textContent='沿尖沙咀海旁行，搭天星小輪去中環海濱。撳左上角小地圖或者按 M 揀目的地。'
  $('controls').querySelector('dl')!.innerHTML=`
    <dt>移動</dt><dd>WASD 或方向鍵，連撳兩下按住跑，亦可以按住 Shift。觸控喺畫面左下拖動。</dd>
    <dt>轉向</dt><dd>拖曳畫面，或用 I J K L</dd>
    <dt>地圖</dt><dd>撳小地圖或按 M 搜尋街名同地標，例如「大聖誕樹」同「銅鑼灣無人機」</dd>
    <dt>鳥瞰</dt><dd>B 或捲動縮放。移動準星，按 E 落到附近行人路</dd>
    <dt>視角</dt><dd>V 切換第一身同第三身</dd>
    <dt>坐低</dt><dd>行近海旁、廣場或候船室嘅櫈，指住想坐嘅空位，見到金邊就撳一下或按 E。手機直接撳空位。再按 E、撳「起身」或行開就起身。</dd>
    <dt>搭船</dt><dd>靠岸時沿上層或下層通道行入船，指住或輕觸附近座位，見到金邊就撳「坐下」。撳 E 起身，行到船門可以落船。撳 F 可預先揀位。</dd>
    <dt>摩天輪</dt><dd>地圖揀「香港摩天輪」，沿樓梯上月台，等車門開咗，自己行入去。企喺門口唔會自動上車。入到車廂可以企，或者撳想坐嘅空位。按 E 起身。撳車廂號碼睇行程。</dd>
    <dt>角色同動作</dt><dd>載入時揀「入場先揀樣」，或者按 G 開「五官」配搭眼、耳、口、鼻。H 揮手，1 至 7 擺姿勢、比心同跳舞</dd>
    <dt>傾偈</dt><dd>Enter 打字同送出，Esc 收起對話</dd>
    <dt>影相</dt><dd>撳 P 或右下角影相，會自動收起介面</dd>
    <dt>返觀景台</dt><dd>撳 R</dd>`
  $('controls').querySelector('details')!.innerHTML=`
   <summary>地圖資料同使用限制</summary>
   <p>場景按香港 1980 方格網計算距離，單位為米。外牆、燈光、船速同裝飾係模擬效果。路線按公開行人路資料製作，未計真實封路、電梯方向同班次，請勿用作導航。</p>
   <p>近景樓宇按公開模型重建。牆身、窗框、磚紋同草木由程式繪製。街坊、車流、招牌同商店屬模擬，實際街況可能有分別。</p>
   <p>空間數據由香港特別行政區政府地政總署提供。原始資料嘅知識產權屬政府及相關機構所有。
   <a href="https://portal.csdi.gov.hk/" target="_blank" rel="noopener noreferrer">空間數據共享平台</a> · <a href="https://3d.map.gov.hk/" target="_blank" rel="noopener noreferrer">Open3Dhk</a></p>
   <p>街道及海岸線 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>，按 ODbL 授權。</p>`
  $('instructions').hidden=true
  $('hud').insertAdjacentHTML('beforeend',`
   <div id="city-tools">
     <button id="open-map" class="round" title="地圖及路線 M" aria-label="開啟地圖及路線">${icon('map')}<span id="here"></span>${icon('ahead')}</button>
     <button id="aerial" class="round" title="鳥瞰 B" aria-label="切換鳥瞰視角">${icon('overhead')}</button>
     <button id="viewpoint" class="round" title="第一身 V" aria-label="切換第一身視角">${icon('eye')}</button>
     <button id="outfit" class="round" title="角色同動作 G" aria-label="角色同動作" aria-haspopup="dialog">${icon('wardrobe')}<span>角色</span></button>
   </div>
   <div id="flight" hidden><b></b><span id="above"></span></div>
   <div id="guide" hidden>
     <button id="guide-goal" aria-label="睇路線"><strong id="destination"></strong><span id="remaining"></span></button>
     <button id="deck-choice" title="轉船艙" aria-label="轉船艙" hidden></button>
     <button id="rate" aria-label="切換行路速度"></button>
     <button id="cancel-walk" title="停低" aria-label="停低">${icon('close')}</button>
     <div id="journey-bar"></div>
   </div>`)
  $('third').textContent='第三身'
  wardrobe(c)
  const ferry=ferryMenu(c),wheel=wheelMenu(c)
  const refreshMap=atlasMap(c,()=>{document.querySelectorAll('dialog[open]').forEach(el=>(el as HTMLDialogElement).close())})
  $('open-map').onclick=()=>c.onMap()
  $('guide-goal').onclick=()=>c.room.me.wheel?c.ride.open():c.onMap()
  $('aerial').onclick=()=>c.aerial()
  $('viewpoint').onclick=()=>{c.first=!c.first}
  $('rate').onclick=()=>{c.index=(c.index+1)%approachRates.length}
  $('cancel-walk').onclick=()=>{c.stop();toast('已停止帶路')}
  $('showInfo').textContent='同房朋友一齊倒數。大家留喺原位，可以一路行一路睇。'
  const write=(id:string,value:string)=>{if($(id).textContent!==value)$(id).textContent=value}
  const press=(id:string,on:boolean)=>{if($(id).getAttribute('aria-pressed')!==String(on))$(id).setAttribute('aria-pressed',String(on))}
  let t=0
  return (now:number)=>{
    press('aerial',!!c.altitude);press('viewpoint',c.first)
    if(now<t&&t-now<1000)return
    t=now+150
    write('here',c.road)
    $('flight').hidden=!c.altitude||c.watchingFromAir||c.atSeaView
    if(c.altitude)write('above','鳥瞰 · '+metres(c.altitude))
    ferry(now)
    const me=c.room.me,foot=me.onDeck,ship=me.aboard||c.waiting||!!foot
    const riding=wheel(now)
    const guideLabel=me.wheel?'車廂座位及落車':'睇路線'
    if($('guide-goal').getAttribute('aria-label')!==guideLabel)$('guide-goal').setAttribute('aria-label',guideLabel)
    $('guide').hidden=!c.guide&&!riding
    if(riding){
      $('deck-choice').hidden=$('rate').hidden=$('cancel-walk').hidden=true
    }else if(c.guide){
      $('deck-choice').hidden=!ship
      if(foot)write('deck-choice',(levelOf(foot)==='lower'?'下層 ':'上層 ')+(c.seats.current>=0?cabinLabel(c.seats.current):'座位及出口'))
      else if(ship)write('deck-choice',(me.deck==='lower'?'下層 ':'上層 ')+cabinLabel(me.cabin??me.id)+' ↕')
      $('rate').hidden=ship
      $('cancel-walk').hidden=ship
      write('destination',(ship?'渡輪往':'行去')+(c.goal?.name??'碼頭'))
      const elapsed=now-sailingTime(foot?.[0]??me.sail??0)
      const fraction=ship?elapsed/crossingMs:c.active!.progress/c.active!.line.length
      const status=c.waiting?'候船 · '+countdown(dockTime(me.sail!)-now)+' 後上船':
        elapsed<0?countdown(-elapsed)+' 後開船':countdown(crossingMs-elapsed)+' 後靠岸'
      write('remaining',ship?status:
        metres(c.active!.line.length-c.active!.progress)+' · '+metres(c.active!.line.length))
      write('rate',c.rate+'×')
      $('journey-bar').style.transform='scaleX('+Math.min(1,Math.max(0,fraction))+')'
    }
    refreshMap(now)
  }
}
