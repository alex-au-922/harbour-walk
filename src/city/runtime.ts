import {seatHeight} from './city.ts'
import {drawRange} from './viewRange.ts'
import {addEntrances} from './entranceKit.ts'
import { departureCue,berthSide } from './ferryClock.ts'
import { terminalBerth } from './terminal.ts'
import { preload, megabytes, cacheInfo, sceneTexture } from './cache.ts'
import * as T from 'three'
import {useComplexion} from './complexion.ts'
import { $, toast, status, panels } from '../ui'
import { concert } from './concert'
import { minimap } from './minimap'
import { settings } from './menu'
import { showboats } from './showboats'
import { loadAtlas } from './atlas'
import { landmarks } from './landmarks'
import { weather } from './weather'
import { buildings } from './buildings'
import { details } from './details'
import { facadeDetails } from './facades'
import { plantMaps,grass } from './flora'
import { grove } from './trees'
import {displaySpace} from './colours'
import { reflectingPools } from './watercourt'
import { walkers } from './walkers'
import { loadVisitorDetail } from './visitorDetail.ts'
import { streetTraffic } from './vehicles'
import { pierFinishes } from './pierFinish'
import { streetFurniture } from './streets'
import { surface, Surfaces } from './surface'

async function readTextures(done:()=>void){
  const loader=new T.TextureLoader()
  const images=await Promise.all(['granite','oak','palm','leaf','complexion','cloth','strand','cast','iris','weave'].map(async key=>{
    const t=await sceneTexture(loader,'/'+key+'.webp')
    if(key==='granite'||key==='oak')t.wrapS=t.wrapT=T.RepeatWrapping
    if(key==='oak'||key==='palm'||key==='leaf')t.colorSpace=T.SRGBColorSpace
    t.anisotropy=key==='granite'?8:2
    done();return t
  }))
  useComplexion(images[4],images[5],images[6],images[7],images[8],images[9])
  return {granite:images[0], oak:images[1], palm:images[2], leaf:images[3]}
}
import {symphony} from './symphony.ts'
import {approachFoot,deckPose} from './cabinWalk.ts'
import { CityControls, cameraFov } from './controller'
import { crossings } from './crossings'
import { Passage } from './itinerary'
import { inAisle, validRide, wheelPose, wheelEntering, entrySpeed } from './wheelTrip'
import { waterTraffic } from './travel'
import { mount } from './interface'
import { cast } from './shade'
import { graphics } from './quality'
import { entryViews } from './entryViews.ts'
import { liveRatio,nextScale } from './screen'
import { optics } from './optics'
import { arcade, arcadeWall } from './shops'
import { bay } from './coverage'
import { frontages } from './fronts'
import { Room } from '../connection'
import { Ambience } from '../audio'
import { footfall } from './footfall'
import { christmas } from './christmas'
import { chat } from './chat'
import { burstVolumes, fireworks } from '../fireworks'
import { drones } from './drones'
import { dist, type Person } from '../world'
import { penguin } from '../penguin'
import { avatarOf, type Avatar } from './city'
import { heightOf, stature } from '../avatar'
import { human } from './person'
import { detailedPlayer } from './playerDetail'
import { postcard } from '../postcard'
import { photoRatio, portraitHeading, portraitLean } from './portrait'
import { PortraitLight } from './portraitLight'
import { photoCredits } from './credits.ts'
function snapshot(canvas:HTMLCanvasElement,done:()=>void){
  canvas.toBlob(blob=>{
    done()
    if(!blob){toast('未能儲存相片');return}
    const link=document.createElement('a')
    link.download='Victoria-Harbour-City-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png'
    link.href=URL.createObjectURL(postcard(blob,photoCredits))
    document.body.append(link)
    link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),15000)
  },'image/png')
}
export async function runCity(sound=new Ambience(),room=new Room(toast,status,true)){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(cameraFov(),innerWidth/innerHeight,.12,20500)
  const canvas=$<HTMLCanvasElement>('world')
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    if(document.getElementById('room-ended'))return
    room.score?.close()
    renderer.setAnimationLoop(null)
    $('loading').hidden=false
    $('loading-progress').hidden=true
    $('first-look').hidden=true
    $('loading').querySelector('p')!.textContent='畫面連線中斷，請重新載入。'
    const retry=document.createElement('button')
    retry.className='wide gold';retry.textContent='重新載入'
    retry.onclick=()=>location.reload()
    $('loading').append(retry)
  })
  const bar=$<HTMLProgressElement>('loading-progress'),message=$('loading').querySelector('p')!
  bar.max=100
  await preload((done,total)=>{
    message.textContent=done?'載入高清材質包　'+megabytes(done)+' / '+megabytes(total):'檢查高清材質包'
    bar.value=total?70*done/total:0
  })
  const cache=cacheInfo()
  $('game').dataset.cache=JSON.stringify(cache)
  message.textContent='解碼人物、植物同海旁材質'
  const step=()=>bar.value=Math.min(88,bar.value+1)
  let resolution=1,resizePending=false,shutter=false,encoding=false
  function resize(photo=false){
    camera.aspect=innerWidth/innerHeight
    camera.fov=cameraFov()
    camera.updateProjectionMatrix()
    const live=liveRatio(innerWidth,innerHeight,devicePixelRatio,graphics,resolution,renderer.capabilities.maxTextureSize)
    const capture=photo?photoRatio(innerWidth,innerHeight,graphics.pixels,renderer.capabilities.maxTextureSize):live
    renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.max(live,capture))
  }
  addEventListener('resize',()=>{resizePending=true})
  resize()
  const [atlas,pictures,plants,visitors]=await Promise.all([loadAtlas(step),readTextures(step),plantMaps(),loadVisitorDetail()])
  const tex={...pictures,plants}
  const sky=weather(scene,camera,renderer,atlas)
  const assets=details(scene,sky.light,$('game'),atlas)
  addEntrances(scene,sky.light,atlas)
  buildings(scene,atlas.blocks,sky.light,assets.replaced)
  const updatePlaces=landmarks(scene,atlas,tex,sky.light)
  const updateChristmas=christmas(scene,atlas,sky.light,plants.fir)
  const coast=new Surfaces(atlas)
  const moveLand=surface(scene,atlas,coast,tex.granite,sky.light,plants)
  const moveGrass=grass(scene,atlas,coast.lawns,plants,sky.light)
  const moveBridges=crossings(scene,atlas,sky.light)
  cast(scene)
  pierFinishes(atlas,tex.granite,sky.light)
  const moveFurniture=streetFurniture(scene,atlas,sky.light)
  const subjects=new PortraitLight()
  const moveWalkers=walkers(scene,atlas,sky.light,visitors,subjects.uniforms,{camera,canvas})
  const traffic=streetTraffic(scene,atlas,sky.light,renderer)
  const updatePools=reflectingPools(scene,camera,renderer,sky.light,atlas,plants)
  const moveTrees=grove(scene,atlas,sky.light,plants)
  const passage=new Passage(atlas.shore.ferry)
  const fleet=waterTraffic(scene,passage,tex.oak,sky.ship,sky.light)
  const horn=departureCue()
  const controls=new CityControls(camera,room,sound,atlas,coast,passage,new URLSearchParams(location.search))
  controls.obstruction=assets.obstruction
  const initialView=assets.warm(controls.focus)
  const particles=new T.Group()
  scene.add(particles)
  particles.position.set(214,3,40)
  particles.scale.setScalar(1.68)
  const reflections=Array.from({length:5},()=>new T.Vector4())
  scene.add(controls.seats.group)
  scene.add(controls.benchPointer.group)
  scene.add(controls.wheelPointer.group)
  const moveSymphony=symphony(scene,sky.light)
  const volumes=burstVolumes()
  const moveDrones=drones(scene,volumes)
  const sparks=fireworks(particles,reflections,x=>sound.boom(x),volumes)
  particles.traverse(obj=>obj.layers.enable(1))
  type Actor = ReturnType<typeof penguin> | ReturnType<typeof human>
  const slots=new Map<number,{model:Actor;look:Avatar;p:Person;close:boolean}>()
  // The original birds share their textures and materials. Reuse at most
  // one per room seat, releasing each articulated human when replaced.
  const birds=new Map<number,ReturnType<typeof penguin>>()
  function actor(id:number,look:Avatar,appearance:Person,close:boolean):Actor{
    if(look!=='penguin')return human(id,look,appearance.hair,appearance.hairColor,appearance.style,close,subjects.uniforms)
    if(!birds.has(id))birds.set(id,penguin(id))
    return birds.get(id)!
  }
  function retire(id:number,model:Actor){
    model.root.removeFromParent()
    if('dispose' in model)model.dispose()
    slots.delete(id)
  }
  // A simultaneous threshold crossing should never build seven outfits
  // in one frame. The next frame catches up before eyes can be resolved.
  let changedDetail=false
  const player=(target:Person,now:number,dt:number,stamp:number,own=false,speed=0)=>{
    let entity=slots.get(target.id)
    if(entity&&'trimDetail' in entity.model)entity.model.trimDetail(stamp)
    // Skip model creation and interpolation outside the visible volume.
    // The margin includes the maximum distance across buffered samples.
    if(!own&&!target.aboard&&!target.onDeck&&!target.wheel&&
       (dist(target,camera.position.x,camera.position.z)>461||
        !visibleAt(target.x,(target.y??0)+.86,target.z,11))){
      if(entity)entity.model.root.visible=false
      return
    }
    const look=avatarOf(target)
    // A normal view, a harbour group shot and the dressing mirror should
    // all show the same person. Reserve the shadow pass and posing for
    // deliberate portraits. Distant visitors still use their pooled rig.
    const subject=controls.inPortrait&&(own||target.id===controls.portraitFriendId)
    const groupLens=controls.groupLens(target)
    const pose=subject||!!groupLens
    const trip=target.aboard&&target.sail?passage.passenger(now,target.sail,target.cabin??target.id,target.deck,target.walkIn):undefined
    const walking=target.onDeck
    const deckAt=walking?deckPose(passage.frame(now,walking[0]),walking):undefined
    const rideAt=target.wheel?passage.onMap(now,target):undefined
    const at=rideAt??deckAt??trip?.pose??target
    const viewZ=camera.matrixWorldInverse.elements
    const scale=heightOf(target.style)/stature.base
    const depth=-(viewZ[2]*at.x+viewZ[6]*((at.y??0)+1.6*scale)+viewZ[10]*at.z+viewZ[14])/scale
    const close=look!=='penguin'&&(pose||own||detailedPlayer(depth,canvas.height,camera.projectionMatrix.elements[5],!!entity?.close))
    if(!entity||look!==entity.look||(look!=='penguin'&&
      (target.style!==entity.p.style||target.hair!==entity.p.hair||target.hairColor!==entity.p.hairColor))){
      if(entity)retire(target.id,entity.model)
      const model=actor(target.id,look,target,close)
      entity={model,look,close,p:{...target}}
      model.root.rotation.y=target.a
      slots.set(target.id,entity)
      scene.add(model.root)
      displaySpace(model.root)
    }else if(close!==entity.close&&'setDetail' in entity.model&&(!changedDetail||pose||depth<4)){
      if(entity.model.setDetail(close,stamp)){
        entity.close=close
        changedDetail=true
        displaySpace(entity.model.root)
      }
    }
    const {model,p}=entity
    p.gesture=target.gesture
    p.avatar=target.avatar
    p.hair=target.hair
    p.hairColor=target.hairColor
    p.style=target.style
    if(!target.wheel)delete p.wheel
    if(!walking)delete p.onDeck
    if(rideAt){
      const prior=p.wheel,q=target.wheel
      if(validRide(q,now)&&inAisle(q)){
        if(!own&&prior&&inAisle(prior)&&q[0]===prior[0]){
          // Smooth relative aisle movement without lagging behind a moving car.
          const f=1-Math.exp(-22*dt)
          const x=prior[2]+(q[2]-prior[2])*f,z=prior[3]+(q[3]-prior[3])*f
          // Preserve the physical sill crossing on remote riders.
          const foot:typeof q=[...q]
          foot[2]=x;foot[3]=z
          speed=wheelEntering(q,now)?entrySpeed(q[3]):Math.hypot(x-prior[2],z-prior[3])/Math.max(.001,dt)
          Object.assign(p,target,wheelPose(foot,now),{wheel:foot,seat:-1})
        }else Object.assign(p,target,rideAt,{seat:-1})
      }else{
        Object.assign(p,target,rideAt)
        speed=0
        if(validRide(q,now)){
          // Use the flat 454 mm seat rig, matching the 460 mm gondola cushion.
          p.seat=100+target.id
          p.y=rideAt.y!-.267
        }else{
          delete p.wheel
          p.seat=-1
        }
      }
    }else if(walking&&deckAt){
      if(own)Object.assign(p,target,deckAt)
      else{
        const step=approachFoot(p.onDeck,walking,dt)
        speed=step.speed
        Object.assign(p,target,deckPose(passage.frame(now,walking[0]),step.foot),{onDeck:step.foot})
      }
    }else if(trip){
      Object.assign(p,target,trip.pose,{seat:trip.walking?-1:100+target.id,aboard:!trip.walking})
      speed=trip.walking?2.18:0
    }else if(own)Object.assign(p,target)
    else speed=room.samplePeer(target,p,stamp)
    model.root.visible=!(own&&controls.hidden)&&dist(p,camera.position.x,camera.position.z)<450&&
      (own||visibleAt(p.x,(p.y??0)+.86,p.z,1.8))
    if(!model.root.visible)return
    if(!own)motionInView=true
    // Only the local render copy turns for a harbour portrait. Leave the
    // synchronized pose, the walker's heading and peer interpolation alone.
    const heading=p.a
    if(subject&&controls.harbourPortrait&&p.seat<0&&!p.aboard){
      p.a=Math.atan2(p.x-camera.position.x,p.z-camera.position.z)
      model.root.rotation.y=p.a
    }else if(subject&&close&&controls.photoSubject&&p.seat<0&&!p.aboard){
      // The portrait affects only the local render copy. A second browser
      // continues to see the player's actual location and heading.
      model.root.rotation.y=p.a=portraitHeading(p,camera.position,controls.photoSubject)
    }
    const lean=subject&&close&&!controls.harbourPortrait&&controls.photoSubject
      ?portraitLean(p,camera.position,controls.photoSubject,controls.candid):0
    // Only group members facing this lens pose for the wide shot.
    // World heading and network state stay intact.
    const lens=groupLens??(subject&&close?camera.position:undefined)
    const framing=own&&controls.fitting?'fitting':groupLens?'wide':subject?controls.harbourPortrait?'harbour':lean:'walk'
    model.animate(p,now,dt,Math.min(speed,look==='penguin'?4.9:6.2),controls.reduced,lens,framing)
    p.a=heading
    model.root.position.y=p.y!+(look==='penguin'&&p.seat>=0&&!p.wheel&&!p.aboard?seatHeight(p.seat)-.442:0)
    if(pose&&close)subjects.add(model.root)
  }
  const moveFacades=facadeDetails(scene,atlas,sky.light)
  const fronts=frontages(scene,atlas,sky.light,$('game'))
  // The Nathan Road arcade sits inland and has its own reflection pass.
  if(!bay)arcadeWall(atlas.walls)
  const windows=bay?undefined:arcade(renderer,scene,camera,sky.light)
  const moorings=showboats()
  scene.add(moorings.root)
  const draw=optics(renderer,scene,camera,atlas,traffic.beams,traffic.prototypes)
  const cityTick=mount(controls)
  const updateChat=chat(controls)
  $('game').dataset.quality='high'
  const tickPanels=panels(room,controls,()=>{
    if(!encoding)shutter=true
  })
  const video=concert(controls)
  const show={
    ...video,
    setVolume(value:number){video.setVolume(value);room.score?.setVolume(value)},
  }
  const mini=minimap(controls)
  const surroundings=entryViews(renderer,scene,drawRange.phone)
  const tickSettings=settings(controls,show,()=>{
    renderer.setAnimationLoop(null)
    for(const [id,{model}] of slots)retire(id,model)
    surroundings.dispose()
    moveDrones.dispose()
    moveSymphony.dispose()
    moveWalkers.dispose()
    subjects.release()
    renderer.dispose()
    renderer.forceContextLoss()
  })
  let lastVoices=-Infinity,voiceLevel=0
  let lastTime=performance.now(),lastStat=lastTime,frames=0,warmed=false
  step()
  let deadline=0,activeUntil=performance.now()+4600,monitor=performance.now()
  const wake=()=>{
    const now=performance.now()
    if(now>=activeUntil)deadline=0
    activeUntil=now+4200
  }
  const view=new T.Frustum(),clip=new T.Matrix4()
  const movingObject=new T.Sphere()
  function visibleAt(x:number,y:number,z:number,radius:number){
    movingObject.center.set(x,y,z);movingObject.radius=radius
    return view.intersectsSphere(movingObject)
  }
  let motionInView=false
  for(const evt of ['pointerdown','pointerup','keydown','wheel','focus','visibilitychange'])
    addEventListener(evt,wake,{passive:true})
  addEventListener('pointermove',event=>{if(event.buttons)wake()},{passive:true})
  message.textContent='準備建築、街景同路人'
  bar.value=90
  await Promise.all([initialView,fronts.ready])
  message.textContent='預載四周街景同遠景'
  bar.value=95
  // Wait for the camera-facing close-ups as well as the base meshes. A
  // second completed draw catches swaps made after an async GPU read.
  let settledFrames=0
  const entryStarted=performance.now()
  if(room.ended)return
  let target=graphics.rate as number,shown=0
  renderer.setAnimationLoop((t)=>{
    // Stop GPU work under a hidden tab. Keep room clocks in real time.
    if(document.hidden&&warmed){lastStat=lastTime=t;frames=0;return}
    if(warmed&&!resizePending&&!shutter&&t+1.4<deadline)return
    // Input resumes full rate immediately. A stationary camera can still
    // show moving waves without drawing the full skyline sixty times a second.
    const busy=t<activeUntil||!!controls.active||room.me.aboard||!!room.me.wheel
    // The fitting room normally has its own canvas. Only the fallback
    // mirror needs continuous animation of the full world behind it.
    const inStudio=controls.fitting&&!document.getElementById('wardrobe')?.classList.contains('world-preview')
    // Watching a ferry or a pedestrian counts as activity, even when the
    // mouse is still. The app can remain visible beside another window.
    const rate=inStudio?12:!document.hasFocus()&&!busy?15:busy||motionInView||controls.fitting?graphics.rate:
      40
    if(rate!==target){target=rate;lastStat=t;frames=0;deadline=0}
    const interval=1000/rate
    deadline=(deadline===0||t-deadline>.9*interval?t:deadline)+interval
    // Resizing a WebGL canvas clears the drawing buffer. Only resize
    // before rendering so a quality transition never presents an empty frame.
    // Capture the next complete frame. This keeps all time-based effects
    // and the particle pixel scale in sync, even during a finale.
    if(resizePending||shutter){resize(shutter);resizePending=false}
    const now=room.now()
    const dt=Math.max(0,Math.min(.087,(t-lastTime)*.001))
    lastTime=t
    const display=tickPanels(now)
    room.score?.tick(now,display)
    show.tick(now,display)
    moveDrones(now,display,controls.reduced,canvas.height)
    moveSymphony(now,display,controls.reduced)
    traffic.prepare(now,controls.reduced,room.me,room.others,toast)
    // Sample the player’s floor and position, never the orbit camera.
    const people=room.me.aboard||room.me.onDeck||room.me.wheel?[]:moveWalkers.nearby(now,controls.reduced,controls.position)
    const speed=controls.update(dt,now,people)
    if(t-lastVoices>=125){
      lastVoices=t
      voiceLevel=footfall(now,room.me,people,room.others.values(),passage)
      sound.crowd(voiceLevel)
    }
    const start=horn(now)
    if(start){
      const berth=terminalBerth(start,berthSide(start))
      sound.horn(Math.hypot(room.me.x-berth.x,room.me.z-berth.z))
    }
    if(speed||display)activeUntil=Math.max(activeUntil,t+1800)
    const scenicMs=sky.setTime(now,display,room.video)
    const daylight=sky.light.sun.value
    camera.updateMatrixWorld()
    moorings.tick(camera,now,daylight,!!display)
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    moveLand(camera.position)
    moveTrees(camera,controls.focus)
    moveGrass(camera.position)
    const movingCars=traffic.move(now,camera.position,controls.reduced,view)
    motionInView=moveWalkers(now,camera.position,controls.reduced,view,controls.photoSubject,controls.position,controls.harbourPortrait)||movingCars
    moveFurniture(camera.position,t)
    moveBridges(controls.focus)
    moveFacades(camera.position)
    const streetChanged=fronts(camera.position,t)
    const dirty=assets.update(camera.position,t)||streetChanged
    updateChristmas(camera.position,now,controls.reduced,false,scenicMs)
    updatePlaces(camera.position,now,controls.reduced,assets.realClock,assets.realWheel,scenicMs,!!room.me.wheel)
    fleet(now)
    const {ferry,second,junk}=sky.ship
    motionInView||=visibleAt(ferry.x,5,ferry.y,22)||visibleAt(second.x,5,second.y,22)||visibleAt(junk.x,13,junk.y,22)
    sky.light.flash.value=.26*sparks(display?.start??0,now,(display?.length??60000)/1000,canvas.height*particles.scale.x,controls.reduced,camera,view)
    changedDetail=false
    player(room.me,now,dt,t,true,speed)
    for(const p of room.others.values())player(p,now,dt,t)
    for(const [id,{model}]of slots)if(id!==room.me.id&&!room.others.has(id))retire(id,model)
    cityTick(now)
    mini.update(now)
    tickSettings()
    updateChat(now,slots)
    subjects.render(renderer,camera,sky.light.solarRay.value,daylight)
    sky.update(now,controls.reduced,dirty)
    traffic.refresh(camera.position,t,dirty)
    updatePools(t,dirty,view)
    windows?.(t,dirty)
    // The close lens holds focus even through the fireworks. The wide
    // harbour lens keeps the skyline and individual trails in focus.
    const subject=controls.inPortrait&&!controls.harbourPortrait?controls.photoSubject:undefined
    draw(daylight,subject?dist(subject,camera.position.x,camera.position.z):0)
    if(shutter){
      shutter=false
      resizePending=encoding=true
      snapshot(canvas,()=>{encoding=false})
    }
    if(!warmed){
      if(assets.pending||!surroundings.advance(camera))settledFrames=0
      else settledFrames++
      if(settledFrames<2&&t-entryStarted<15000){
        bar.value=Math.min(99,bar.value+.25)
        return
      }
      // A stalled optional high-res readback must not lock users out.
      // All downloaded faces still have a complete base texture.
      $('game').dataset.entry=settledFrames>=2?'ready':'fallback'
      surroundings.dispose()
      warmed=true;lastStat=monitor=t;frames=0;bar.value=100
      $('loading').hidden=true
      if($<HTMLInputElement>('choose-look').checked&&!document.querySelector('dialog[open],#room-ended')){
        controls.onLook()
        const tab=$<HTMLButtonElement>('face-tab')
        if(!tab.disabled){
          tab.click()
          $<HTMLDetailsElement>('look-fine').open=true
          tab.focus({preventScroll:true})
        }
      }
    }
    frames++;shown++
    if(t-monitor>1000){
      const info=$('game').dataset
      info.fps=String(Math.round(shown*1000/(t-monitor)))
      info.crowd=JSON.stringify({...moveWalkers.stats,voiceLevel})
      monitor=t
      shown=0
    }
    if(document.hidden){frames=0;lastStat=t}
    if(target!==graphics.rate){lastStat=t;frames=0}
    if(t-lastStat>4000){
      const fps=frames*1000/(t-lastStat)
      const next=nextScale(resolution,fps,graphics.rate)
      if(next!==resolution){resolution=next;resizePending=true}
      frames=0;lastStat=t
    }
  })
}
