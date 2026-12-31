import * as T from 'three'
import {clamp} from '../world'
import {stature,styleOf} from '../avatar'
import {penguin} from '../penguin'
import {avatarOf} from './city'
import {human} from './person'
import {PortraitLight} from './portraitLight'
import type {CityControls} from './controller'

type Framing='face'|'body'|'feet'

// One small translucent canvas, created on first open. Its model shares
// garment geometry with the game but has independent pose and lighting.
// No idle render loop; only a gesture needs consecutive frames.
export function lookPreview(panel:HTMLDialogElement,c:CityControls){
  const canvas=panel.querySelector<HTMLCanvasElement>('#look-preview')!
  const presets=[...panel.querySelectorAll<HTMLButtonElement>('[data-zoom]')]
  const lighting=new PortraitLight()
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.05,10)
  const key=new T.DirectionalLight(0xffefe1,3.89)
  const fill=new T.DirectionalLight(0xc4daff,.49)
  const rim=new T.DirectionalLight(0xc2deff,4.72)
  key.position.set(4.54,3.74,-2.9)
  fill.position.set(-4,1.2,-3)
  rim.position.set(-1.96,3.1,3.53)
  scene.add(key,fill,rim,new T.HemisphereLight(0xf4f9ff,0xe5bdab,.51))
  let renderer:T.WebGLRenderer|undefined
  let bird:ReturnType<typeof penguin>|undefined
  let model:ReturnType<typeof human>|typeof bird
  let signature='',frame=0,scale=1,framing:Framing='body',lastDraw=0,hat=false
  const pointers=new Map<number,T.Vector2>()
  const release=()=>{
    if(model){
      model.root.removeFromParent()
      if('dispose' in model)model.dispose()
      model=undefined
    }
    signature=''
  }
  const repaint=()=>{
    if(panel.open&&!frame)frame=requestAnimationFrame(draw)
  }
  const draw=(time:number)=>{
    frame=0
    if(!panel.open||!renderer||!model||!canvas.clientWidth||!canvas.clientHeight)return
    const width=canvas.clientWidth,height=canvas.clientHeight,aspect=width/height
    const ratio=Math.min(Math.max(framing==='face'?1.86:1.38,devicePixelRatio),2.2,1350/Math.max(width,height))
    const w=Math.round(width*ratio),h=Math.round(height*ratio)
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
    const me=c.room.me,now=c.room.now()
    const span=me.gesture==='dance'?5000:me.gesture==='peace'||me.gesture==='heart'?4000:me.gesture?3000:1770
    const posing=!!me.wave&&now-me.wave<span
    const p={...me,x:0,z:0,a:c.fittingAngle,seat:-1,aboard:false,jump:0,wave:posing?me.wave:0}
    const isBird=model===bird
    const head=framing==='face',feet=framing==='feet'&&!isBird
    // Keep the full-body view and ground line fixed while changing height.
    // A face or footwear view tracks its subject at the same magnification.
    const factor=model.root.scale.y
    const y=isBird?(head?.88:.68):head?(hat?1.603:1.558)*factor:feet?.224*factor:posing?1.159:hat?1.056:1.015
    const size=isBird?(head?1.15:1.58):head?(hat?.64:.448)*factor:feet?.578*factor:posing?2.55:hat?2.36:2.26
    const breadth=isBird?1.22:head?.429*factor:feet?.58*factor:posing?1.71:1.14
    const half=.5*Math.max(size,breadth/aspect)/scale
    // Give the ears their true foreshortening. Change focal length as
    // the preview zooms instead of moving the lens closer to the nose.
    const portrait=head&&!isBird
    const range=portrait?1.39*factor:4
    const rise=feet?.95*factor:portrait?.039*factor:head?.07:.25
    camera.aspect=aspect
    camera.fov=2*T.MathUtils.RAD2DEG*Math.atan(half/(Math.hypot(range,rise)-(portrait?.083*factor:0)))
    camera.position.set(0,y+rise,-range)
    camera.lookAt(0,y,0)
    camera.updateProjectionMatrix()
    model.root.rotation.y=p.a
    // Face edits remain centred. Full length and shoe views show the
    // same weighted stance so the feet do not change on zooming.
    model.animate(p,now,Math.min(.09,(time-lastDraw)/1000),0,c.reduced||!posing,undefined,head?0:'fitting')
    lastDraw=time
    if(!isBird)lighting.add(model.root)
    lighting.render(renderer,camera)
    renderer.render(scene,camera)
    if(posing)frame=requestAnimationFrame(animate)
  }
  function animate(time:number){
    if(time-lastDraw>=31)draw(time)
    else frame=requestAnimationFrame(animate)
  }
  const update=(draft?:string)=>{
    if(!panel.open||!renderer)return
    const p=c.room.me,look=avatarOf(p)
    const code=draft??p.style
    hat=!!styleOf(code,look).festive
    const next=[p.id,look,p.hair,p.hairColor,code].join('/')
    if(signature!==next){
      release()
      if(look==='penguin'){
        // The bird owns shared materials and a knitted texture. Reuse
        // exactly one bird, as in the world renderer.
        bird??=penguin(p.id)
        model=bird
      }else model=human(p.id,look,p.hair,p.hairColor,code,true,lighting.uniforms)
      signature=next
      scene.add(model.root)
    }
    repaint()
  }
  const select=(view:Framing)=>{
    framing=view
    scale=view==='face'?(panel.classList.contains('sculpting')?1.42:1.23):1
    for(const b of presets)b.setAttribute('aria-pressed',String(b.dataset.zoom===framing))
    repaint()
  }
  const spin=(delta:number)=>{
    c.fittingAngle=(c.fittingAngle+delta)%(2*Math.PI)
    repaint()
  }
  const zoom=(factor:number)=>{
    scale=clamp(scale*factor,.68,1.65)
    repaint()
  }
  for(const b of presets)b.onclick=()=>select(b.dataset.zoom as Framing)
  panel.querySelector<HTMLButtonElement>('#spin-look')!.onclick=()=>spin(Math.PI/2)
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
  }
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId)
    if(!prev)return
    if(pointers.size===2){
      const other=[...pointers.values()].find(pt=>pt!==prev)!
      const before=prev.distanceTo(other)
      const after=prev.set(e.clientX,e.clientY).distanceTo(other)
      if(before>12&&after>12)zoom(after/before)
    }else{
      spin((e.clientX-prev.x)*Math.PI*1.6/canvas.clientWidth)
      prev.set(e.clientX,e.clientY)
    }
  }
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
  canvas.onwheel=e=>{
    e.preventDefault()
    zoom(Math.exp(clamp(-e.deltaY*(e.deltaMode?.029:.002),-.4,.4)))
  }
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')spin(e.key==='ArrowLeft'?-.21:.21)
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')zoom(e.key==='ArrowUp'?1.09:1/1.09)
    else if(e.key==='Home'){c.fittingAngle=0;select(framing)}
    else return
    e.preventDefault()
  }
  const resize=new ResizeObserver(repaint)
  const open=()=>{
    if(!renderer){
      const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
      if(!context){
        // Keep the existing world view available on devices with a low
        // simultaneous context limit.
        panel.classList.add('world-preview')
        return
      }
      renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
      canvas.addEventListener('webglcontextlost',()=>panel.classList.add('world-preview'))
      canvas.addEventListener('webglcontextrestored',()=>{
        panel.classList.remove('world-preview')
        repaint()
      })
    }
    panel.classList.toggle('world-preview',renderer.getContext().isContextLost())
    resize.observe(canvas)
    update()
  }
  const close=()=>{
    cancelAnimationFrame(frame)
    frame=0
    pointers.clear()
    resize.disconnect()
    release()
    lighting.release()
    renderer?.renderLists.dispose()
    renderer?.setSize(1,1,false)
  }
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return
    close()
    renderer?.dispose()
  })
  const resizeBody=(cm:number)=>{
    if(!model||model===bird)return
    model.root.scale.setScalar(cm/stature.base)
    repaint()
  }
  return {open,close,select,update,resizeBody}
}
