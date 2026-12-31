import {bayOnly} from './city/edition'
import * as T from 'three'
import { textures, environment } from './sky'
import { promenade } from './walkway'
import { penguin } from './penguin'
import { dist, seats, type Person } from './world'
import { drawIcons } from './icons'
import { ferry } from './ferry'
import { plaza } from './plaza'
import { fireworks } from './fireworks'
import { Controls } from './controls'
import { Room, soloPreview } from './connection'
import { chooseNickname } from './nickname'
import './nickname.css'
import { onDeck } from './voyage'
import { postcard } from './postcard'
import { Ambience } from './audio'
import { $, panels, toast, status } from './ui'

drawIcons()

function failure(message: string) {
  const loading = $('loading')
  loading.hidden = false
  $('first-look').hidden = true
  loading.querySelector('p')!.textContent = message
  $('loading-progress').hidden = true
  const button = document.createElement('button')
  button.className = 'gold wide'
  button.textContent = '重新載入'
  button.onclick = () => location.reload()
  loading.append(button)
}
async function run() {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(49, 1, 0.035, 550)
  const canvas = $<HTMLCanvasElement>('world')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    renderer.setAnimationLoop(null)
    failure('畫面連線中斷，請重新載入。')
  })
  let resolution = 1
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      resolution * Math.min(devicePixelRatio, 1.65, Math.sqrt(2764800 / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  addEventListener('resize', resize)
  resize()
  scene.fog = new T.FogExp2(0x172539, 0.004)
  scene.add(new T.HemisphereLight(0xffede7, 0xb4998c, 0.895))
  const key = new T.DirectionalLight(0xffdaae, 1.48)
  key.position.set(-4, 7, 4)
  scene.add(key)
  const rim = new T.DirectionalLight(0x89bfff, 2.05)
  rim.position.set(2, 5, -6)
  scene.add(rim)
  for (const [x, y, z, p, d] of [
    [-3, 2, -1, 13, 6],
    [4.6, 3.51, -1, 21, 8],
    [0.42, 1, -3.44, 3, 4],
  ]) {
    const l = new T.PointLight(0xffab4a, p, d, 1.81)
    l.position.set(x, y, z)
    scene.add(l)
  }
  const progress = $<HTMLProgressElement>('loading-progress')
  const tex = await textures(() => progress.value++)
  const sky = environment(scene, tex)
  promenade(scene, tex)
  const town = plaza(scene, tex)
  const boat = ferry(scene, tex)
  const room = new Room(toast, status)
  const sound = new Ambience()
  sound.enableOnVisit(false)
  const controls = new Controls(camera, room, sound, toast)
  const sparks = fireworks(scene, sky.reflections, (scale) => sound.boom(scale))
  const slots = new Map<number, { model: ReturnType<typeof penguin>; p: Person }>()
  function player(target: Person, now: number, dt: number, own = false, speed = 0) {
    let entity = slots.get(target.id)
    if (!entity) {
      const model = penguin(target.id)
      entity = { model, p: { ...target } }
      slots.set(target.id, entity)
      scene.add(model.root)
    }
    const { model, p } = entity
    const deck = target.aboard ? onDeck(now, target.id) : null
    if (deck) Object.assign(p, target, { x: deck.x, z: deck.z, a: deck.a, seat: seats.length + target.id })
    else if (!own) {
      const k = p.seat !== target.seat || dist(p, target.x, target.z) > 3 ? 1 : 1 - Math.exp(-dt * 16)
      speed = (dist(p, target.x, target.z) * k) / Math.max(0.003, dt)
      Object.assign(p, target, { x: p.x + (target.x - p.x) * k, z: p.z + (target.z - p.z) * k })
    } else Object.assign(p, target)
    model.root.visible = !(own && (controls.first || dist(p, camera.position.x, camera.position.z) < 0.4))
    model.animate(p, now, dt, speed, controls.reduced)
    if (deck) model.root.position.y += deck.y
  }
  const tickPanels = panels(room, controls, () => {
    renderer.render(scene, camera)
    canvas.toBlob((blob) => {
      if (!blob) {
        toast('未能儲存相片')
        return
      }
      const a = document.createElement('a')
      a.download = 'Victoria-Harbour-' + new Date().toISOString().replace(/[:.]/g, '-') + '.png'
      a.href = URL.createObjectURL(postcard(blob))
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 15000)
    }, 'image/png')
  })
  const boot = performance.now()
  let then = boot,
    windowStart = boot,
    frames = 0,
    warmed = false
  renderer.setAnimationLoop((clock) => {
    const now = room.now()
    const dt = Math.min(0.079, Math.max(0, (clock - then) * 0.001))
    then = clock
    const display = tickPanels(now)
    const speed = controls.update(dt, now)
    sky.sky.position.copy(camera.position)
    // Keep the surface animation continuous throughout the HKT midnight transition.
    const time = (now % 86400000) * 0.001
    const vessel = boat(now)
    sky.uniforms.vessel.value.set(vessel.x, vessel.z)
    sky.uniforms.t.value = controls.reduced ? time * 0.18 : time
    sky.uniforms.flash.value = sparks(
      display?.start ?? 0,
      now,
      (display?.length ?? 60000) * 0.001,
      canvas.height,
      controls.reduced,
    )
    town.time(now)
    town.animate(time, room.lit, controls.reduced)
    sky.uniforms.lights.value = room.lit ? 1 : 0
    player(room.me, now, dt, true, speed)
    for (const remote of room.others.values()) player(remote, now, dt)
    for (const [id, { model }] of slots)
      if (id !== room.me.id && !room.others.has(id)) model.root.visible = false
    renderer.render(scene, camera)
    if (!warmed) {
      warmed = true
      progress.value = 8
      $('loading').hidden = true
    }
    if (document.hidden) {
      windowStart = clock
      frames = 0
      return
    }
    frames++
    if (clock - windowStart > 4000) {
      const fps = (frames * 1000) / (clock - windowStart)
      if (fps < 25 && resolution > 0.69) {
        resolution -= 0.14
        resize()
      }
      if (fps > 54 && resolution < 0.99) {
        resolution = Math.min(1, resolution + 0.07)
        resize()
      }
      windowStart = clock
      frames = 0
    }
  })
}

const chosen=new URLSearchParams(location.search).get('city')
const cityMode=bayOnly||chosen!=='0'
if (cityMode) {
  $('first-look').hidden = false
  $<HTMLInputElement>('choose-look').checked = new URLSearchParams(location.search).get('editor') === '1'
}
const switchScene = $('districts')
switchScene.hidden = cityMode
switchScene.onclick = () => {
  const q=new URLSearchParams(location.search)
  q.set('city','1')
  location.assign(location.pathname+'?'+q.toString())
}
async function enterCity(){
  if(!soloPreview)await chooseNickname()
  const sound=new Ambience()
  sound.enableOnVisit(!soloPreview)
  try{
    // Verify before downloading the city or entering the game.
    const room=new Room(toast,status,true)
    if(!soloPreview)$('loading').querySelector('p')!.textContent='連接房間中…'
    if(!await room.admitted){sound.close();failure(room.ended);return}
    const city=await import('./city/runtime')
    await city.runCity(sound,room)
  }catch(error){sound.close();throw error}
}
;(cityMode ? enterCity() : run()).catch((e) => {
  console.error(e)
  failure('場景未能載入，請檢查連線及瀏覽器嘅 WebGL 2 設定。')
})
