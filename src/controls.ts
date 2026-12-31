import * as T from 'three'
import { frameAt, onDeck } from './voyage'
import { angular, clamp, constrain, dist, obstacles, seats, start, tree } from './world'
import { nearby, routeTo, exitSeat, type Target } from './navigation'
import type { Room } from './connection'
import type { Ambience } from './audio'
type Keys = Set<string>
export class Controls {
  camera: T.PerspectiveCamera
  room: Room
  sound: Ambience
  notify: (text: string) => void
  private keys: Keys = new Set()
  private drag?: { x: number; y: number; total: number; id: number }
  private stick = new T.Vector2()
  private path?: { id: number; points: Target[] }
  private action = -1
  private follow: 'show' | 'shore' | null = null
  private lastStep = 0
  private use = document.querySelector<HTMLButtonElement>('#use')!
  private hud = document.querySelector<HTMLElement>('#hud')!
  first = false
  yaw = 0
  pitch = -0.025
  reduced = false
  constructor(camera: T.PerspectiveCamera, room: Room, sound: Ambience, notify: (message: string) => void) {
    this.camera = camera
    this.room = room
    this.sound = sound
    this.notify = notify
    camera.rotation.order = 'YXZ'
    const pointer = document.querySelector<HTMLCanvasElement>('#world')!
    const stick = document.querySelector<HTMLDivElement>('#stick')!
    const thumb = stick.querySelector('span')!
    const reset = () => {
      this.stick.set(0, 0)
      thumb.style.transform = ''
    }
    function modal() {
      return document.querySelector('dialog[open]') !== null
    }
    const move = (e: PointerEvent) => {
      if (!stick.hasPointerCapture(e.pointerId)) return
      const r = stick.getBoundingClientRect(),
        radius = r.width * 0.331
      const xy = this.stick
        .set((e.clientX - r.left - r.width / 2) / radius, (e.clientY - r.top - r.height / 2) / radius)
        .clampLength(0, 1)
      thumb.style.transform = 'translate(' + xy.x * radius + 'px,' + xy.y * radius + 'px)'
    }
    stick.onpointerdown = (e) => {
      e.preventDefault()
      stick.setPointerCapture(e.pointerId)
      move(e)
    }
    stick.onpointermove = move
    stick.onlostpointercapture = reset
    pointer.onpointerdown = (e) => {
      if (this.drag || e.button !== 0) return
      pointer.setPointerCapture(e.pointerId)
      this.drag = { x: e.clientX, y: e.clientY, total: 0, id: e.pointerId }
    }
    pointer.onpointermove = (e) => {
      const d = this.drag
      if (!d) {
        if (e.pointerType === 'mouse' && !this.hud.hidden) {
          const hit = this.targetAt(e)
          const text =
            hit === -4
              ? '上船睇夜景'
              : hit === -2
                ? '去聖誕樹開關燈飾'
                : hit >= 0
                  ? hit === this.room.me.seat
                    ? '起身'
                    : '行去呢個位坐低'
                  : ''
          if (pointer.title !== text) {
            pointer.title = text
            pointer.style.cursor = text ? 'pointer' : ''
          }
        }
        return
      }
      if (d.id !== e.pointerId) return
      const x = e.clientX - d.x,
        y = e.clientY - d.y
      if (x || y) this.follow = null
      this.yaw = angular(this.yaw + (x * 3.32) / Math.max(500, Math.min(innerWidth, innerHeight)))
      this.pitch = clamp(this.pitch + (y * 1.99) / Math.max(490, innerHeight), -0.96, 1.125)
      d.total += Math.abs(x) + Math.abs(y)
      d.x = e.clientX
      d.y = e.clientY
    }
    pointer.onpointerup = (e) => {
      if (this.drag?.id !== e.pointerId) return
      if (this.drag.total < 7) {
        if (this.hud.hidden) this.hud.hidden = false
        else this.pick(e)
      }
      this.drag = undefined
    }
    pointer.onpointercancel = () => {
      this.drag = undefined
    }
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.hud.hidden = false
        this.path = undefined
      }
      if (modal() || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))
        return
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'Space') this.jump()
      if (e.code === 'KeyE') this.action === -1 ? this.findSeat() : this.interact(this.action)
      if (e.code === 'KeyH') this.wave()
      if (e.code === 'KeyF' && !e.altKey) this.board()
      if (e.code === 'KeyV') this.first = !this.first
      if (e.code === 'KeyR') this.home()
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => {
      this.keys.clear()
      this.drag = undefined
      reset()
    })
    document.addEventListener('visibilitychange', () => {
      this.keys.clear()
      reset()
    })
    this.use.onclick = () => this.interact(this.action)
    document.querySelector<HTMLButtonElement>('#jump')!.onclick = () => this.jump()
    document.querySelector<HTMLButtonElement>('#wave')!.onclick = () => this.wave()
    document.querySelector<HTMLButtonElement>('#home')!.onclick = () => this.home()
  }
  home() {
    this.path = undefined
    Object.assign(this.room.me, start(this.room.me.id))
    this.yaw = 0
    this.pitch = -0.025
    this.notify('')
    this.room.move(true)
  }
  plaza() {
    const p = this.room.me
    this.path = undefined
    Object.assign(p, {
      x: -6 + (p.id % 4) * 0.93,
      z: 5.7 + Math.floor(p.id / 4) * 1.23,
      a: -2.27,
      seat: -1,
      aboard: false,
      jump: 0,
    })
    this.yaw = -2.285
    this.pitch = 0.194
    this.room.move(true)
  }
  board() {
    this.follow = null
    const p = this.room.me
    this.path = undefined
    if (p.aboard) {
      p.aboard = false
      this.pitch = -0.025
      this.yaw = 0
      this.notify('返到海旁')
    } else {
      exitSeat(p)
      p.aboard = true
      p.jump = 0
      p.a = 0
      this.yaw = 0
      this.pitch = -0.044
      this.notify('上層觀景甲板　·　拖曳可以望返岸邊')
    }
    this.room.move(true)
  }
  portrait() {
    const p = this.room.me
    this.first = false
    this.path = undefined
    this.follow = p.aboard ? 'shore' : null
    if (p.aboard) {
      // On a phone keep the clock behind the group as the ferry passes.
      const deck = onDeck(this.room.now(), p.id)
      const focus = innerWidth / innerHeight < 0.94 ? 24 : 5
      this.yaw = angular(Math.PI + Math.atan2(focus - deck.x, 16 - deck.z))
      this.pitch = -0.004
    } else {
      this.yaw = angular(p.a + Math.PI)
      this.pitch = p.seat >= 0 ? -0.036 : -0.072
    }
  }
  watch() {
    const p = this.room.me
    this.follow = p.aboard ? 'show' : null
    const target = p.aboard ? onDeck(this.room.now(), p.id) : p
    this.yaw = Math.atan2(target.x, 307 + target.z)
    this.pitch = p.aboard ? 0.19 : innerWidth / innerHeight < 0.9 ? 0.124 : 0.109
  }
  findSeat() {
    const p = this.room.me
    if (p.aboard) {
      this.board()
      return
    }
    if (p.seat >= 0) {
      this.interact(-3)
      return
    }
    const used = new Set([...this.room.others.values()].map((o) => o.seat))
    const choices = seats.map((s, i) => ({ s, i, d: dist(p, s.x, s.z) })).sort((a, b) => a.d - b.d)
    for (const { s, i } of choices) {
      if (used.has(i)) continue
      const points = routeTo(p, s, 1.73)
      if (points) {
        this.path = { id: i, points }
        if (points.length) {
          this.yaw = Math.atan2(p.x - s.x, p.z - s.z)
          this.pitch = -0.091
          this.notify('行緊去木櫈，移動就可以取消')
        }
        return
      }
    }
    this.notify('呢度行唔到去，試吓返海旁')
  }
  private wave() {
    this.room.me.wave = this.room.now()
    if (this.first) this.notify('向朋友揮手')
    this.room.move()
  }
  private jump() {
    const p = this.room.me
    if (p.aboard) {
      this.board()
      return
    }
    if (p.seat !== -1) {
      this.interact(-3)
      return
    }
    const n = this.room.now()
    if (n - p.jump > 790) {
      p.jump = n
      this.room.move()
    }
  }
  private interact(id: number) {
    const p = this.room.me
    this.path = undefined
    if (id === -4) {
      this.board()
      return
    }
    if (id === -1) return
    if (id === -3) {
      exitSeat(p)
      this.room.move(true)
      return
    }
    if (id === -2) {
      this.room.action('lights')
      return
    }
    if ([...this.room.others.values()].some((v) => v.seat === id)) {
      this.notify('呢個位有人坐緊，試吓隔籬')
      return
    }
    Object.assign(p, seats[id], { seat: id, jump: 0 })
    this.yaw = p.a * 0.46
    this.pitch = -0.031
    this.room.move(true)
  }
  private targetAt(e: PointerEvent) {
    if (this.room.me.aboard) return -1
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
      this.camera,
    )
    let near = Infinity,
      id = -1
    const hit = (i: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const point = ray.ray.intersectBox(
        new T.Box3(new T.Vector3(x - w, y - h, z - d), new T.Vector3(x + w, y + h, z + d)),
        new T.Vector3(),
      )
      if (!point) return
      const a = point.distanceTo(this.camera.position)
      if (a < near) {
        id = i
        near = a
      }
    }
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i]
      hit(i, s.x + 0.21 * Math.sin(s.a), 0.603, s.z + 0.21 * Math.cos(s.a), 0.464, 0.514, 0.47)
    }
    hit(-2, tree[0], 2.95, tree[1], 1.95, 2.95, 1.95)
    const boat = frameAt(this.room.now())
    hit(-4, boat.x, 0.91, boat.z, 10.4, 3.6, 2.41)
    return id
  }
  private pick(e: PointerEvent) {
    const id = this.targetAt(e)
    if (id === -4) {
      this.board()
      return
    }
    if (id === -1) {
      this.path = undefined
      return
    }
    const p = this.room.me
    if (id === p.seat) {
      this.interact(-3)
      return
    }
    if (id >= 0 && [...this.room.others.values()].some((v) => v.seat === id)) {
      this.notify('呢個位有人坐緊，試吓隔籬')
      return
    }
    exitSeat(p)
    const points = routeTo(p, id < 0 ? { x: tree[0], z: tree[1] } : seats[id], id < 0 ? 3.3 : 1.73)
    if (points) this.path = { id, points }
    else this.notify('行近少少再試')
  }
  update(dt: number, now: number) {
    const p = this.room.me,
      keys = this.keys
    if (document.querySelector('dialog[open]')) {
      keys.clear()
      this.stick.set(0, 0)
      this.path = undefined
    }
    const key = (a: string, b?: string) => Number(keys.has(a) || (!!b && keys.has(b)))
    if (!p.aboard || key('KeyJ') || key('KeyI') || key('KeyK') || key('KeyL')) this.follow = null
    if (this.follow && !this.reduced) {
      const deck = onDeck(now, p.id)
      const focus = innerWidth / innerHeight < 0.94 ? 24 : 5
      this.yaw =
        this.follow === 'show'
          ? Math.atan2(deck.x, 307 + deck.z)
          : angular(Math.PI + Math.atan2(focus - deck.x, 16 - deck.z))
    }
    this.yaw = angular(this.yaw + (key('KeyJ') - key('KeyL')) * 1.85 * dt)
    this.pitch = clamp(this.pitch + (key('KeyI') - key('KeyK')) * 1.3 * dt, -0.96, 1.125)
    const side = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + this.stick.x
    const forward = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') - this.stick.y
    let dx = side * Math.cos(this.yaw) - forward * Math.sin(this.yaw)
    let dz = -side * Math.sin(this.yaw) - forward * Math.cos(this.yaw)
    let stride = (keys.has('ShiftLeft') ? 5 : 3.19) * dt
    if (Math.hypot(dx, dz) > 0.095) {
      this.path = undefined
      if (p.aboard) this.board()
      exitSeat(p)
    } else if (this.path) {
      const path = this.path
      const goal = path.points[0]
      if (goal) {
        dx = goal.x - p.x
        dz = goal.z - p.z
        const d = Math.max(0.0001, Math.hypot(dx, dz))
        dx /= d
        dz /= d
        stride = Math.min(stride, d)
        if (d <= stride + 0.01) path.points.shift()
      } else this.interact(path.id)
    }
    let speed = 0
    if (Math.hypot(dx, dz) > 0.095) {
      const s = stride / Math.max(1, Math.hypot(dx, dz))
      const pos = constrain(p.x + dx * s, p.z + dz * s)
      speed = dist(p, pos.x, pos.z) / Math.max(0.001, dt)
      Object.assign(p, pos)
      p.a = Math.atan2(-dx, -dz)
      if (speed > 0.18 && now - p.jump > 800 && now - this.lastStep > 290) {
        this.sound.step()
        this.lastStep = now
      }
    }
    this.room.move()
    const idx = p.aboard ? -4 : nearby(p, this.room.others.values())
    this.action = idx
    this.use.hidden = idx === -1 || !!this.path
    this.use.classList.toggle('seated', idx === -3)
    const text =
      idx === -4 ? '上岸' : idx === -3 ? '起身' : idx === -2 ? (this.room.lit ? '熄燈' : '亮燈') : '坐低'
    if (this.use.textContent !== text) this.use.textContent = text
    if (p.aboard) {
      const deck = onDeck(now, p.id)
      this.placeCamera(deck.x, deck.z, true, now)
      this.camera.position.y += deck.y
    } else this.placeCamera(p.x, p.z, p.seat >= 0, now - p.jump)
    return speed
  }
  private placeCamera(x: number, z: number, sit: boolean, jump: number) {
    const a = this.yaw,
      t = this.pitch,
      cam = this.camera
    const aspect = cam.aspect
    const shift = clamp((t + 0.025) / 0.145, 0, 1)
    const fov = (aspect < 1 ? 62 + 4 * shift : 49 + 7 * shift) + clamp((t - 0.11) * 56, 0, 7)
    if (cam.fov !== fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    const eye = sit ? 1.52 : 1.65
    const h = jump < 790 && !sit && !this.reduced ? Math.sin((jump * Math.PI) / 790) * 0.48 : 0
    cam.rotation.set(t, a, 0, 'YXZ')
    if (this.first) {
      cam.position.set(x, eye + h, z)
      return
    }
    const vertical = Math.max(0, -t - 0.025)
    const distance = ((aspect < 1 ? 5.25 : 5.8) + clamp(t - 0.095, 0, 0.22) * 9.7) * Math.cos(vertical)
    const sx = Math.sin(a) * distance,
      sz = Math.cos(a) * distance
    const y =
      (aspect < 1 ? 2.48 : 2.35) +
      5 * Math.sin(vertical) +
      (sit ? 0.28 : 0) +
      h * 0.34 -
      0.56 * shift -
      0.155 * clamp((t - 0.11) / 0.119, 0, 1)
    let fraction = 1
    for (let i = 1; !this.room.me.aboard && i < 26; i++) {
      const u = i / 25,
        px = x + sx * u,
        pz = z + sz * u,
        py = eye + (y - eye) * u
      // Ignore low seats and planters. Avoid crossing through the solid landmarks.
      const hit =
        pz > 20.75 ||
        px > 44.82 ||
        obstacles.some(
          ([ox, oz, w, d, height]) =>
            height > py - 0.17 && Math.abs(px - ox) < w * 0.5 + 0.29 && Math.abs(pz - oz) < d * 0.5 + 0.29,
        )
      if (hit) {
        fraction = (i - 1) / 25
        break
      }
    }
    if (fraction < 0.29) {
      cam.position.set(x, eye + h, z)
      return
    }
    cam.position.set(x + sx * fraction, eye + (y - eye) * fraction, z + sz * fraction)
    if (fraction < 1) cam.rotation.x -= 0.185 * (1 - fraction)
  }
}
