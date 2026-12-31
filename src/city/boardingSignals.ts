import {waitingClocks} from './waitingClock.ts'
import * as T from 'three'
import {boardingRow,bridgeLevel,hallLevel,sideX,terminalFrame,type TerminalSign} from './terminal.ts'
import {boardingOpen,type BerthSide} from './ferryClock.ts'

export const gateLamps={columns:[7.5,13.2],z:boardingRow+.2,height:2.365,width:1.48,depth:.442}

// One illuminated strip per gate. The arrows and stop bars remain distinct
// without relying on colour. Share two small signs across both piers.
function display(open:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=320
  const ctx=canvas.getContext('2d')!
  const light=open?'#65ffb0':'#ff7568'
  for(let i=0;i<2;i++){
    ctx.save()
    ctx.translate(0,i*160)
    ctx.fillStyle='#0b161b';ctx.fillRect(0,0,512,160)
    ctx.fillStyle=open?'#07362d':'#410f18';ctx.fillRect(7,7,498,146)
    ctx.strokeStyle=light;ctx.lineWidth=3;ctx.strokeRect(10,10,492,140)
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.shadowColor=light;ctx.shadowBlur=8
    ctx.fillStyle=light
    const x=i?176:336
    ctx.font='bold 76px "PingFang HK",sans-serif';ctx.fillText(open?'上 船':'等 候',x,57)
    ctx.font='bold 40px Arial';ctx.fillText(open?'B O A R D':'W A I T',x,122)
    ctx.translate(i?426:86,80)
    ctx.scale(i?-1:1,1)
    if(open){
      ctx.beginPath()
      ctx.moveTo(-56,0);ctx.lineTo(-4,-48);ctx.lineTo(-4,-17)
      ctx.lineTo(54,-17);ctx.lineTo(54,17);ctx.lineTo(-4,17);ctx.lineTo(-4,48)
      ctx.closePath();ctx.fill()
    }else{
      ctx.beginPath();ctx.arc(0,0,51,0,Math.PI*2);ctx.fill()
      ctx.shadowBlur=0;ctx.fillStyle='#410f18';ctx.fillRect(-37,-10,74,20)
    }
    ctx.restore()
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return new T.MeshBasicMaterial({map:texture,toneMapped:false})
}

function panels(sign:TerminalSign,side:BerthSide){
  const xyz:number[]=[],uv:number[]=[],ix:number[]=[]
  const {columns,z,height,width,depth}=gateLamps
  for(const deck of ['upper','lower'] as const){
    const y=hallLevel(sign,deck)+height
    for(const [i,x] of columns.entries()){
      if((i===0)!==(side==='left'))continue
      const n=xyz.length/3
      for(const v of [0,1])for(const u of [0,1]){
        xyz.push(x+(u-.5)*width,y+(v-.5)*depth,z)
        uv.push(u,(1-i+v)*.5)
      }
      ix.push(n,n+1,n+2,n+1,n+3,n+2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  return g
}

// A closed landing ends in two red/white safety rails, in line with
// the hard stop at the edge of the ramp. Open only the docked side.
function stopRails(sign:TerminalSign,side:BerthSide,paint:T.Material){
  const positions:number[]=[],colors:number[]=[]
  const bar=new T.BoxGeometry(.067,.1,1.56,1,1,12).toNonIndexed()
  const pos=bar.getAttribute('position'),red=new T.Color(0xbd2923),ivory=new T.Color(0xfff6d6)
  for(const deck of ['upper','lower'] as const)for(const height of [.52,1.04]){
    const x=sideX(sign,side,.065),y=bridgeLevel(deck)+height
    for(let i=0;i<pos.count;i+=3){
      const z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3
      const color=Math.floor((z+.78)/.13)%2?red:ivory
      for(let j=i;j<i+3;j++){
        positions.push(x+pos.getX(j),y+pos.getY(j),pos.getZ(j))
        colors.push(color.r,color.g,color.b)
      }
    }
  }
  bar.dispose()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(g,paint)
  mesh.name='Landing barrier '+sign+' '+side
  return mesh
}

export function boardingSignals(scene:T.Scene){
  const clocks=waitingClocks(scene)
  const wait=display(false),go=display(true)
  const paint=new T.MeshBasicMaterial({vertexColors:true})
  const banks=([1,-1] as const).flatMap(sign=>(['left','right'] as const).map(side=>{
    const f=terminalFrame(sign),p=f.world(0,0,0)
    const mesh=new T.Mesh(panels(sign,side),wait),stop=stopRails(sign,side,paint)
    mesh.name=(sign>0?'TST':'Central')+' gate lamps '+side
    for(const item of [mesh,stop]){
      item.position.set(p.x,0,p.z)
      item.rotation.y=f.yaw
      scene.add(item)
    }
    return {sign,side,mesh,stop}
  }))
  return (now:number)=>{
    clocks(now)
    for(const {sign,side,mesh,stop} of banks){
      const open=boardingOpen(now,sign,side)
      mesh.material=open?go:wait
      stop.visible=!open
    }
  }
}
