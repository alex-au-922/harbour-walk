import './minimap.css'
import { palette } from '../world.ts'
import type { Shore } from './atlas'
import type { CityControls } from './controller'

const radius=72,margin=56,density=2
const circle=Math.PI*2
const colours=palette.map(n=>'#'+n.toString(16).padStart(6,'0'))

// Same north-up axes as the street map. The game grid increases to the
// west and north, so both axes are reversed when drawn on a canvas.
function neighbourhood(shore:Shore){
  const tile=document.createElement('canvas')
  const half=radius+margin
  tile.width=tile.height=2*half*density
  const g=tile.getContext('2d',{alpha:false})!
  let cx=0,cz=0,scale=0
  function trace(path:Path2D,row:number[],close=false){
    path.moveTo(row[0],row[1])
    for(let i=2;i<row.length;i+=2)path.lineTo(row[i],row[i+1])
    if(close)path.closePath()
  }
  function fill(rows:number[][],colour:string){
    const path=new Path2D()
    for(const row of rows)trace(path,row,true)
    g.fillStyle=colour;g.fill(path)
    return path
  }
  function stroke(path:Path2D,colour:string,size:number){
    g.strokeStyle=colour;g.lineWidth=size/scale;g.stroke(path)
  }
  function refresh(x:number,z:number,s:number){
    scale=s
    const unit=s*density
    cx=Math.round(x*unit)/unit;cz=Math.round(z*unit)/unit
    g.setTransform(1,0,0,1,0,0)
    g.fillStyle='#103551';g.fillRect(0,0,tile.width,tile.height)
    g.setTransform(-unit,0,0,-unit,tile.width/2+cx*unit,tile.height/2+cz*unit)
    g.lineJoin=g.lineCap='round'
    const land=fill(shore.land,'#344858')
    const piers=fill(shore.piers,'#415966')
    fill(shore.green,'#30625d')
    fill(shore.water,'#17516a')
    stroke(land,'#6d9aaa',1.2);stroke(piers,'#7fa2ac',.85)
    const minor=new Path2D(),main=new Path2D()
    for(const [kind,width,,row] of shore.streets){
      if(kind<0||s<.15&&width<5)continue
      trace(width>7?main:minor,row)
    }
    stroke(minor,'#57707f',.79);stroke(main,'#8198a4',1.52)
    const ferry=new Path2D()
    trace(ferry,shore.ferry)
    g.setLineDash([2.4/s,3.6/s]);stroke(ferry,'#84bccb',1.14);g.setLineDash([])
  }
  // The offscreen tile is larger than the compass. Most frames only copy a
  // small crop. On a ferry widen the view to keep the two shores in range.
  return (ctx:CanvasRenderingContext2D,x:number,z:number,aboard:boolean)=>{
    const s=aboard?.091:.28
    if(s!==scale||Math.max(Math.abs(x-cx),Math.abs(z-cz))*s>margin-1)refresh(x,z,s)
    ctx.drawImage(tile,(x-cx)*s-half,(z-cz)*s-half,half*2,half*2)
    return s
  }
}

function markers(ctx:CanvasRenderingContext2D,c:CityControls,now:number,scale:number){
  const me=c.room.me
  function arrow(x:number,y:number,rotation:number,colour:string,size:number){
    ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(size,size)
    ctx.beginPath();ctx.moveTo(0,-1.08);ctx.lineTo(.79,.83)
    ctx.lineTo(0,.48);ctx.lineTo(-.79,.83);ctx.closePath()
    ctx.strokeStyle='#081b2d';ctx.lineWidth=4.2/size;ctx.stroke()
    ctx.strokeStyle='#f4fbff';ctx.lineWidth=1.45/size;ctx.stroke()
    ctx.fillStyle=colour;ctx.fill();ctx.restore()
  }
  ctx.save();ctx.rotate(Math.PI+c.yaw)
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,32,-2.14,-1);ctx.closePath()
  ctx.fillStyle='#63e5fd32';ctx.fill()
  ctx.restore()
  const used:[number,number][]=[]
  for(const [id,peer] of c.room.others){
    const p=c.passage.onMap(now,peer)
    const dx=(me.x-p.x)*scale,dy=(me.z-p.z)*scale
    const d=Math.hypot(dx,dy),bearing=Math.atan2(dy,dx)
    const r=Math.min(51,Math.max(17,d))
    let x=r*Math.cos(bearing),y=r*Math.sin(bearing)
    // Keep the arrows legible even when friends are sharing a ferry bench.
    for(let j=1;j<16&&used.some(([u,v])=>(x-u)**2+(y-v)**2<13**2);j++){
      const a=bearing+Math.ceil(j/2)*(j%2?1:-1)*13.5/r
      x=r*Math.cos(a);y=r*Math.sin(a)
    }
    used.push([x,y])
    const colour=colours[id]
    if(d<17||d>51||Math.hypot(x-dx,y-dy)>1){
      const end=Math.min(d,65)
      ctx.beginPath();ctx.moveTo(end*Math.cos(bearing),end*Math.sin(bearing));ctx.lineTo(x,y)
      ctx.strokeStyle=colour;ctx.lineWidth=1.7;ctx.stroke()
    }
    // Remote poses carry the model's rotation, opposite to camera yaw.
    arrow(x,y,Math.PI-p.a,colour,5.42)
  }
  arrow(0,0,Math.PI+c.yaw,'#43d4fb',8.4)
}

export function minimap(c:CityControls){
  const hud=document.getElementById('hud')!
  const button=document.createElement('button')
  button.type='button'
  button.id='minimap'
  button.hidden=false
  button.title='開啟地圖及路線'
  button.setAttribute('aria-label','小地圖，北面向上。開啟地圖及路線')
  button.setAttribute('aria-haspopup','dialog')
  button.onclick=()=>c.onMap()
  hud.append(button)
  let base:ReturnType<typeof neighbourhood>|undefined
  let g:CanvasRenderingContext2D|undefined
  let stamp=-Infinity,x=Infinity,z=Infinity,yaw=Infinity,peers=0,aboard=false
  function update(now:number){
    if(hud.hidden||c.fitting||now>=stamp&&now-stamp<65)return
    const p=c.room.me
    stamp=now
    if(!peers&&!c.room.others.size&&x===p.x&&z===p.z&&yaw===c.yaw&&aboard===p.aboard)return
    if(!g){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=radius*2*density
      canvas.setAttribute('aria-hidden','true')
      button.append(canvas)
      g=canvas.getContext('2d',{alpha:false})!
      g.setTransform(density,0,0,density,radius*density,radius*density)
      g.lineJoin='round'
    }
    base??=neighbourhood(c.atlas.shore)
    x=p.x;z=p.z;yaw=c.yaw;peers=c.room.others.size;aboard=p.aboard
    const scale=base(g,x,z,aboard)
    markers(g,c,now,scale)
    g.fillStyle='#ffe3a0'
    g.font='700 11px system-ui,sans-serif';g.textAlign='center'
    g.strokeStyle='#0b2036';g.lineWidth=2.6
    g.strokeText('N',0,-58);g.fillText('N',0,-58)
  }
  return {update}
}
