import { $, toast } from '../ui'
import { icon } from '../icons'
import { clamp, dist, palette } from '../world'
import { limits, type Place } from './city'
import {places,place,bay} from './coverage'
import {mapAttribution} from './credits.ts'
import { type P, type Edge, type Atlas, distance } from './atlas'
import { mapPlan } from './walking'
import { walkLength, metres, type Leg } from './itinerary'
import { type CityControls } from './controller'

function path(row:number[],close=false,p=new Path2D()){
  p.moveTo(row[0],row[1])
  for(let i=2;i<row.length;i+=2)p.lineTo(row[i],row[i+1])
  if(close)p.closePath()
  return p
}
const font=(s:number)=>`600 ${s}px "PingFang HK","Noto Sans TC",system-ui,sans-serif`
const hue=(id:number)=>'#'+palette[id].toString(16).padStart(6,'0')
function baseMap(atlas:Atlas){
  const m=atlas.shore
  const polygons=(rows:number[][])=>{const p=new Path2D();for(const row of rows)path(row,true,p);return p}
  const land=polygons([...m.land,...m.piers]),parks=polygons(m.green),lakes=polygons(m.water)
  const roads=[new Path2D(),new Path2D(),new Path2D()]
  for(const [kind,w,b,line]of m.streets)if(kind>=0)path(line,false,roads[w>7?2:w>4?1:0])
  const walls=new Path2D()
  for(const [a,b,c,d]of atlas.walls.segments){walls.moveTo(a,b);walls.lineTo(c,d)}
  return {land,parks,lakes,roads,walls,ferry:path(m.ferry)}
}

export function atlasMap(c:CityControls,open:()=>void){
  const dialog=document.createElement('dialog')
  dialog.id='atlas'
  dialog.setAttribute('aria-label','維港兩岸地圖')
  dialog.innerHTML=`
    <div class="map-pane">
      <canvas id="street-map" role="img" aria-label="維港兩岸地圖。拖動平移，捲動縮放，點選街道設定目的地"></canvas>
      <div class="map-tools">
        <button id="fit" aria-label="顯示全區" title="顯示全區">${icon('map')}</button>
        <button id="zoom-in" aria-label="放大">＋</button>
        <button id="zoom-out" aria-label="縮細">−</button>
      </div>
      <button id="you">${icon('north')} 我嘅位置</button>
      <div class="map-attribution">${mapAttribution}</div>
    </div>
    <div class="place-pane">
      <div class="map-title"><h1>維港兩岸</h1><button class="close" aria-label="關閉地圖">${icon('close')}</button></div>
      <label class="search-field">${icon('search')}<input type="search" placeholder="搜尋地標或街名" aria-label="搜尋地標或街名" autocomplete="off" id="street-search"></label>
      <div id="destinations"></div>
      <div class="destination-info">
        <strong id="dest-name"></strong><span id="dest-metric"></span>
        <p id="dest-hint"></p>
        <div class="map-actions">
          <button id="walkRoute">沿路行</button>
          <button id="fastTravel" class="gold">直接去 ${icon('ahead')}</button>
        </div>
      </div>
    </div>`
  document.body.append(dialog)
  const input=$<HTMLInputElement>('street-search'),list=$('destinations')
  const canvas=$<HTMLCanvasElement>('street-map'),g=canvas.getContext('2d')!
  const atlas=c.atlas
  const base=baseMap(atlas)
  const streets=new Map<string,Edge[]>()
  for(const edge of atlas.paths.edges){
    if(edge.closed||!edge.name||['行人道','樓梯','天橋','過路處','斑馬線','行人天橋','行人隧道','行人樓梯'].includes(edge.name))continue
    if(!streets.has(edge.name))streets.set(edge.name,[])
    streets.get(edge.name)!.push(edge)
  }
  let w=0,h=0,x=610,z=-465,scale=.16,minimum=.08
  const firstGoal=bay?'pier':'conduit'
  let spot=place(firstGoal),legs:Leg[]=[]
  let mark=new Map<Place,[number,number]>()
  const X=(a:number)=>w*.5+(x-a)*scale,Y=(b:number)=>h*.5+(z-b)*scale
  const toPoint=(u:number,v:number)=>({x:x-(u-w/2)/scale,z:z-(v-h/2)/scale})
  function fit(all=false){
    x=bay?70:all?600:486;z=bay?-229:all?-600:-398
    scale=bay&&!all?Math.min((w-40)/2370,(h-54)/1840):all?minimum:Math.min((w-49)/3330,(h-53)/2780)
    draw()
  }
  function zoom(amount:number,u=w/2,v=h/2){
    const p=toPoint(u,v)
    scale=clamp(scale*amount,minimum,6)
    x=p.x+(u-w/2)/scale;z=p.z+(v-h/2)/scale
    draw()
  }
  function dot(a:number,b:number,size:number,color:string,rim:string){
    g.beginPath();g.arc(a,b,size,0,2*Math.PI)
    g.fillStyle=color;g.fill();g.lineWidth=1.8;g.strokeStyle=rim;g.stroke()
  }
  function line(d:Path2D,color:string,stroke:number){
    g.strokeStyle=color;g.lineWidth=stroke;g.stroke(d)
  }
  function draw(){
    if(!dialog.open||w<1||h<1)return
    x=clamp(x,limits.east,limits.west);z=clamp(z,limits.south,limits.north)
    const gradient=g.createLinearGradient(0,0,0,h)
    gradient.addColorStop(0,'#153951');gradient.addColorStop(1,'#112b41')
    g.fillStyle=gradient;g.fillRect(0,0,w,h)
    g.save();g.translate(X(0),Y(0));g.scale(-scale,-scale)
    g.beginPath();g.rect(limits.east,limits.south,5400,4200);g.clip()
    g.lineJoin='round';g.lineCap='round'
    line(base.land,'#3687a040',10/scale)
    g.fillStyle='#263849';g.fill(base.land)
    line(base.land,'#5893a6',1.1/scale)
    g.fillStyle='#29534f';g.fill(base.parks)
    g.fillStyle='#174660';g.fill(base.lakes)
    if(scale>.33)line(base.walls,'#354f60',Math.max(.6/scale,.37))
    for(const [i,road]of base.roads.entries()){
      if(i===0&&scale<.17)continue
      line(road,['#3a5264','#466172','#567482'][i],Math.max([.48,.66,1.1][i]/scale,[1.2,2.2,3.4][i]))
    }
    if(scale>.95){
      const seen=new Set<Edge>(),walks=new Path2D()
      for(let u=-18;u<w+32*scale;u+=30*scale)for(let v=-18;v<h+32*scale;v+=30*scale){
        const p=toPoint(u,v)
        for(const e of atlas.paths.nearby(p.x,p.z)){
          if(seen.has(e))continue
          seen.add(e);walks.moveTo(e.line[0].x,e.line[0].z)
          for(const node of e.line)walks.lineTo(node.x,node.z)
        }
      }
      line(walks,'#99babb72',1.2/scale)
    }
    g.setLineDash([4/scale,6/scale]);line(base.ferry,'#9fd6e3',1.35/scale);g.setLineDash([])
    for(const leg of legs){
      const ferry=leg.type==='boat'
      const points=ferry?c.passage.track.points:leg.line.points
      const p=new Path2D()
      if(ferry)p.moveTo(place('star').x,place('star').z)
      for(const node of points)p.lineTo(node.x,node.z)
      if(ferry)p.lineTo(place('pier').x,place('pier').z)
      line(p,'#0a1c35',5/scale)
      if(ferry)g.setLineDash([6/scale,5/scale])
      line(p,ferry?'#7fe3f1':'#ffdb89',3.15/scale)
      g.setLineDash([])
    }
    g.restore()
    const occupied:number[][]=[]
    const label=(u:number,v:number,t:string,size:number,color:string,force=false)=>{
      g.font=font(size)
      const width=g.measureText(t).width+8
      if(!force&&(u<0||u+width>w||v<9||v>h-25||occupied.some(([a,b,k])=>Math.abs(v-b)<19&&u<a+k&&a<u+width)))return
      occupied.push([u,v,width]);g.lineWidth=3.2
      g.strokeStyle='#14263ef0';g.strokeText(t,u,v)
      g.fillStyle=color;g.fillText(t,u,v)
    }
    g.textBaseline='middle'
    mark=new Map()
    const selected=[spot,...places.filter(a=>a.id!==spot.id)]
    for(const p of selected){
      const a=X(p.x),b=Y(p.z)
      if(a< -5||a>w+5||b< -5||b>h+5)continue
      const chosen=p===spot
      mark.set(p,[a,b])
      dot(a,b,chosen?7.1:3.7,chosen?'#ffdb89':'#163147',chosen?'#15263c':'#dcecef')
      const name=p.name
      const dx=a>w-116?-name.length*13-12:10
      label(a+dx,b-2,name,chosen?14:12,chosen?'#ffdd8a':'#e4f1f5',chosen)
    }
    for(const [u,v,t]of [[-1220,950,'尖沙咀東'],[294,680,'尖沙咀'],[530,-1460,'金鐘'],[1220,-1067,'中環'],[2311,-1495,'半山'],[2260,-805,'上環'],[-501,-1494,'灣仔'],[185,-402,'維 多 利 亞 港']] as const)
      label(X(u),Y(v),t,13,'#8eb3bf')
    const now=c.room.now()
    for(const [id,peer] of c.room.others){
      const p=c.passage.onMap(now,peer)
      dot(X(p.x),Y(p.z),6,hue(id),'#ffffff')
    }
    const own=c.position,a=X(own.x),b=Y(own.z)
    g.save();g.translate(a,b);g.rotate(c.yaw+Math.PI)
    g.fillStyle='#74e6ff60';g.beginPath();g.moveTo(0,0);g.arc(0,0,24,-2.18,-.96);g.closePath();g.fill()
    g.restore()
    dot(a,b,5.9,'#3bccf3','#ffffff')
    if(c.altitude)dot(X(c.focus.x),Y(c.focus.z),4.4,'#122233','#ffe5a2')
    const unit=[1,2,5,10,20,50,100,200,500,1000].filter(v=>v*scale<89).pop()??1
    const bar=unit*scale
    g.strokeStyle='#d7edef';g.lineWidth=1.7
    g.beginPath();g.moveTo(18,h-24);g.lineTo(18,h-20);g.lineTo(18+bar,h-20);g.lineTo(18+bar,h-24);g.stroke()
    label(18,h-35,metres(unit),11,'#e8f6fc',true)
    label(19,22,'N',12,'#e8f6fc',true)
    g.beginPath();g.moveTo(24,34);g.lineTo(18,50);g.lineTo(24,46);g.lineTo(30,50);g.fillStyle='#d5edf4';g.fill()
  }
  function choose(p:Place,recenter=true){
    spot=p
    legs=c.room.me.aboard||c.room.me.wheel?[]:mapPlan(atlas,c.coast,c.position,p)
    const ferry=legs.some(l=>l.type==='boat')
    const walk=walkLength(legs)
    $('dest-name').textContent=p.name
    $('dest-metric').textContent=legs.length?walk<1&&!ferry?'已到達':
      [walk>=1?'步行 '+metres(walk):'',ferry?'渡輪 '+metres(c.passage.track.length):''].filter(Boolean).join(' ＋ ')
      :'直線 '+metres(distance(p,c.position))
    $('dest-hint').textContent=p.hint
    $<HTMLButtonElement>('walkRoute').disabled=!legs.length||!ferry&&walk<1
    $('walkRoute').textContent=ferry?'行路＋搭船':'沿路行'
    for(const item of list.querySelectorAll<HTMLButtonElement>('[data-place]'))
      item.setAttribute('aria-pressed',String(item.dataset.place===p.id))
    if(recenter&&(X(spot.x)<20||X(spot.x)>w-45||Y(spot.z)<20||Y(spot.z)>h-40)){
      x=spot.x;z=spot.z
    }
    draw()
  }
  function custom(p:P,name:string,yaw=c.yaw):Place{
    return {...p,area:'自選',id:'street-'+name,name,yaw,pitch:.04,hint:'按行人路網揀咗呢個位置。海拔約 '+Math.round(p.y)+' 米。'}
  }
  function populate(){
    list.replaceChildren()
    const q=input.value.trim().normalize('NFKC').toLowerCase()
    const ok=(s:string)=>s.normalize('NFKC').toLowerCase().includes(q)
    const group=(s:string)=>{
      const el=document.createElement('div');el.className='zone'
      el.textContent=s;list.append(el)
    }
    function add(p:Place){
      const b=document.createElement('button')
      b.textContent=p.name;b.dataset.place=p.id
      b.setAttribute('aria-pressed',String(p.id===spot.id))
      b.onclick=()=>choose(p);list.append(b)
    }
    if(!q&&c.room.others.size){
      group('同房朋友')
      for(const [id,friend]of c.room.others){
        const b=document.createElement('button')
        const dot=document.createElement('i');dot.style.backgroundColor=hue(id)
        const name=friend.nickname??'朋友 '+(id+1)
        b.append(dot,friend.wheel?name+' · 去摩天輪入口':friend.aboard?name+' · 一齊搭船（'+(friend.deck==='lower'?'下層':'上層')+'）':'去搵'+name)
        b.onclick=()=>{dialog.close();c.join(id)}
        list.append(b)
      }
    }
    let previous=''
    for(const p of places){
      if(q&&!ok(p.name+p.area+p.hint)&&!ok(p.id))continue
      if(previous!==p.area){group(p.area);previous=p.area}
      add(p)
    }
    if(q){
      const found=[...streets].filter(([s])=>ok(s)&&!places.some(p=>p.name===s))
        .sort(([a],[b])=>a.length-b.length||a.localeCompare(b,'zh-HK'))
      if(found.length)group('街道同公共空間')
      for(const [name,edges]of found.slice(0,52)){
        const edgesAtGround=edges.filter(e=>[1,5,7,23,24].includes(e.kind))
        const road=(edgesAtGround.length?edgesAtGround:edges).slice().sort((a,b)=>b.length-a.length)[0]
        const index=Math.floor((road.line.length-1)/2)
        const a=road.line[index],b=road.line[index+1]
        add(custom({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2},name,Math.atan2(b.x-a.x,a.z-b.z)))
      }
      if(!list.children.length)group('搵唔到街名，試吓直接撳地圖。')
    }
    list.scrollTop=0
  }
  input.oninput=populate
  input.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();list.querySelector<HTMLButtonElement>('button')?.click();input.blur()}
  }
  function pick(u:number,v:number){
    let nearest:Place|undefined,best=20
    for(const [p,[a,b]] of mark){
      const h=Math.hypot(a-u,b-v)
      if(h<best){nearest=p;best=h}
    }
    if(nearest){choose(nearest);return}
    const p=toPoint(u,v)
    const click=atlas.paths.mapPin(p.x,p.z,c.position,clamp(24/scale,8,116))
    if(!click){
      $('dest-hint').textContent='嗰度附近搵唔到行人路，試吓撳近岸或者街道。'
      return
    }
    const name=click.edge.name||'自選落腳點'
    choose(custom(click.p,name),false)
  }
  function size(){
    const rect=canvas.getBoundingClientRect();w=rect.width;h=rect.height
    if(!w||!h)return
    const pixel=Math.min(devicePixelRatio,2)
    canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel)
    g.setTransform(pixel,0,0,pixel,0,0)
    minimum=Math.min((w-18)/5400,(h-18)/4200)
    if(scale<minimum)scale=minimum
  }
  $('zoom-in').onclick=()=>zoom(1.75);$('zoom-out').onclick=()=>zoom(1/1.75)
  $('you').onclick=()=>{x=c.focus.x;z=c.focus.z;scale=Math.max(.88,scale);draw()}
  $('fit').onclick=()=>fit(true)
  const pointer=new Map<number,[number,number]>()
  let dragged=0
  canvas.onpointerdown=e=>{
    pointer.set(e.pointerId,[e.clientX,e.clientY])
    canvas.setPointerCapture(e.pointerId);dragged=pointer.size>1?9:0
  }
  canvas.onpointermove=e=>{
    const old=pointer.get(e.pointerId);if(!old)return
    const dx=e.clientX-old[0],dy=e.clientY-old[1]
    dragged+=Math.hypot(dx,dy)
    if(pointer.size>1){
      const q=[...pointer.values()].find(o=>o!==old)!
      const a=Math.hypot(q[0]-old[0],q[1]-old[1])
      const b=Math.hypot(q[0]-e.clientX,q[1]-e.clientY)
      const r=canvas.getBoundingClientRect()
      zoom(b/Math.max(1,a),(q[0]+e.clientX)*.5-r.left,(q[1]+e.clientY)*.5-r.top)
    }else if(dragged>4){
      x+=dx/scale;z+=dy/scale;draw()
    }
    pointer.set(e.pointerId,[e.clientX,e.clientY])
  }
  canvas.onpointerup=e=>{
    const r=canvas.getBoundingClientRect()
    if(pointer.has(e.pointerId)&&dragged<6)pick(e.clientX-r.left,e.clientY-r.top)
    pointer.delete(e.pointerId)
  }
  canvas.onlostpointercapture=e=>pointer.delete(e.pointerId)
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.002*e.deltaY),e.offsetX,e.offsetY)}
  $('walkRoute').onclick=()=>{
    if(c.room.me.aboard){toast('上岸之後可以再揀路線');dialog.close();return}
    dialog.close();c.guideTo(spot)
  }
  $('fastTravel').onclick=()=>{dialog.close();c.go(spot)}
  const sizeObserver=new ResizeObserver(()=>{if(dialog.open){size();draw()}})
  sizeObserver.observe(canvas)
  c.onMap=()=>{
    if(dialog.open)return
    open()
    input.value=''
    populate()
    dialog.showModal()
    size()
    fit()
    const dest=c.target??(dist(spot,c.position.x,c.position.z)<2?
      spot.id===firstGoal?place('lookout'):place(firstGoal):spot)
    choose(dest)
  }
  dialog.addEventListener('keydown',e=>{
    if(e.code==='KeyM'&&document.activeElement!==input){dialog.close();e.preventDefault()}
  })
  let refresh=0,lastPeers=''
  return (now:number)=>{
    if(!dialog.open||refresh>now)return
    refresh=now+480
    const peers=JSON.stringify([...c.room.others.values()].map(o=>[o.id,o.nickname,o.wheel?'wheel':o.aboard?o.deck??'upper':'shore']))
    if(peers!==lastPeers){lastPeers=peers;populate()}
    draw()
  }
}
