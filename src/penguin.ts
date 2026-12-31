import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Kit, joint, make, paint, plain, shade, tau, type Surface } from './model'
import { palette, angular, random, type Person } from './world'
const sphere = new T.SphereGeometry(1, 32, 20)
const eye = paint(0x0c1021, { roughness: 0.14 })
const snow = paint(0xfff4d8)
const soot = paint(0x191c30, { roughness: 1 })
const leather = paint(0x994a24)
const edge = paint(0x63341f)
const gold = paint(0xffbe42, { metalness: 0.25, roughness: 0.38 })
const feet = paint(0xffaa24)
const blush = paint(0xffb491)
const white = plain(0xffffff)
function oval(parent: T.Object3D, m: Surface, x: number, y: number, z: number, w: number, h = w, d = w) {
  const o = make(parent, sphere, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function knit() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#797979'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = -1; i <= 8; i++)
    for (let j = -1; j <= 8; j++) {
      for (const k of [-1, 1]) {
        const x = i * 16 + 8,
          y = j * 16
        ctx.lineCap = 'round'
        for (const [r, color] of [
          [8, '#383838'],
          [5, '#a3a3a3'],
          [2, '#ededed'],
        ] as const) {
          ctx.strokeStyle = color
          ctx.lineWidth = r
          ctx.beginPath()
          ctx.moveTo(x + k * 6, y)
          ctx.lineTo(x + k * 1.8, y + 12)
          ctx.stroke()
        }
      }
    }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(7, 3)
  tex.anisotropy = 4
  return tex
}
let wool: T.Texture
function torus(parent: T.Object3D, r: number, w: number, y: number, material: Surface) {
  const o = make(parent, new T.TorusGeometry(r, w, 12, 48), material, 0, y, 0)
  o.rotation.x = Math.PI * 0.5
  return o
}
export function penguin(id: number) {
  wool ??= knit()
  const color = palette[id]
  const knitwear = paint(color, { bumpMap: wool, bumpScale: 0.033, roughness: 0.94 })
  const bright = new T.Color(color).multiplyScalar(1.53).getHex()
  const dark = new T.Color(color).multiplyScalar(0.62).getHex()
  const root = new T.Group(),
    body = joint(root),
    head = joint(body, 0, 0.81, -0.022)
  const shadow = shade(root, 0, 0.015, 1.02, 0.82, 0.78, 0.016)
  const bodyKit = new Kit(body),
    hatKit = new Kit(head)
  const legs: T.Mesh[] = [],
    arms: T.Group[] = []
  oval(body, soot, 0, 0.423, 0.014, 0.348, 0.392, 0.324)
  oval(body, snow, 0, 0.368, -0.052, 0.322, 0.325, 0.306)
  oval(head, soot, 0, 0, 0, 0.326, 0.297, 0.301)
  for (const side of [-1, 1]) {
    const leg = oval(body, feet, 0.162 * side, 0.058, -0.063, 0.115, 0.057, 0.158)
    leg.rotation.y = -side * 0.2
    legs.push(leg)
    const arm = joint(body, side * 0.297, 0.614, 0)
    oval(arm, soot, side * 0.038, -0.156, -0.014, 0.079, 0.203, 0.092)
    arms.push(arm)
    oval(head, snow, side * 0.104, -0.068, -0.164, 0.177, 0.194, 0.146)
    oval(head, eye, side * 0.126, -0.025, -0.304, 0.0305, 0.039, 0.021)
    oval(head, white, side * 0.126 + 0.006, -0.013, -0.324, 0.0085)
    oval(head, blush, side * 0.19, -0.082, -0.294, 0.046, 0.02, 0.011)
    bodyKit.line(edge, [side * 0.265, 0.63, 0.17], [side * 0.098, 0.446, 0.365], 0.026)
    bodyKit.line(leather, [side * 0.265, 0.632, 0.182], [side * 0.098, 0.45, 0.375], 0.018)
  }
  oval(head, feet, 0, -0.089, -0.32, 0.082, 0.037, 0.059)
  oval(head, 0xde7623, 0, -0.112, -0.306, 0.056, 0.027, 0.047)
  // Ribbed cap and the two rolled folds of the scarf.
  oval(head, knitwear, 0, 0.157, 0, 0.325, 0.224, 0.308)
  torus(head, 0.296, 0.05, 0.107, knitwear).scale.y = 0.96
  for (let j = 0; j < 56; j++) {
    const a = (j / 56) * tau,
      s = Math.sin(a),
      c = Math.cos(a)
    hatKit.orb(j % 2 === 0 ? bright : color, 0.34 * s, 0.108, 0.327 * c, 0.0155, 0.052, 0.0155)
    if (j % 2 === 0) {
      for (let i = 0; i < 7; i++) {
        const t1 = i * 0.19,
          t2 = t1 + 0.19
        const ring = (a: number) =>
          [s * 0.325 * Math.cos(a), 0.153 + 0.224 * Math.sin(a), c * 0.309 * Math.cos(a)] as [
            number,
            number,
            number,
          ]
        hatKit.line(i % 2 ? color : bright, ring(t1), ring(t2), 0.0065)
      }
    }
  }
  oval(head, snow, 0, 0.407, 0, 0.126)
  const rng = random(3193)
  for (let i = 0; i < 115; i++) {
    const a = rng() * tau,
      h = 2 * rng() - 1,
      r = Math.sqrt(1 - h * h) * 0.113
    hatKit.orb(
      i % 4 === 0 ? 0xf2dfbe : 0xfff3da,
      r * Math.sin(a),
      0.407 + 0.11 * h,
      r * Math.cos(a),
      0.016 + rng() * 0.014,
    )
  }
  for (let j = 0; j < 2; j++) {
    const scarf = torus(body, 0.295, 0.061, 0.617 + 0.056 * j, knitwear)
    scarf.scale.y = 0.988
    scarf.rotation.y = 0.08 * (j ? 1 : -1)
  }
  for (let i = 0; i < 125; i++) {
    const a = (i / 125) * tau
    const x = Math.sin(a),
      z = Math.cos(a)
    for (let j = 0; j < 2; j++) {
      const y = 0.616 + 0.056 * j
      bodyKit.line(
        i % 3 ? color : bright,
        [x * 0.343, y - 0.029, z * 0.339],
        [(x + 0.013 * z) * 0.358, y + 0.024, (z - 0.013 * x) * 0.355],
        0.0042,
      )
    }
  }
  const tail = joint(body, -0.232, 0.62, 0.229)
  tail.rotation.z = -0.28
  make(tail, new RoundedBoxGeometry(0.128, 0.323, 0.056, 3, 0.02), knitwear, 0, -0.124, 0.028)
  const fringe = new Kit(tail)
  for (let i = -3; i <= 3; i++)
    fringe.line(
      i % 2 ? color : dark,
      [0.018 * i, -0.254, 0.028],
      [0.02 * i, -0.342 + rng() * 0.02, 0.048],
      0.008,
    )
  fringe.end()
  // Leather satchel with flap, stitched seam and brass clasp.
  make(body, new RoundedBoxGeometry(0.348, 0.302, 0.129, 4, 0.062), edge, 0, 0.408, 0.328)
  make(body, new RoundedBoxGeometry(0.324, 0.28, 0.126, 4, 0.05), leather, 0, 0.413, 0.341)
  make(body, new RoundedBoxGeometry(0.326, 0.15, 0.054, 4, 0.026), edge, 0, 0.492, 0.401)
  make(body, new RoundedBoxGeometry(0.313, 0.143, 0.051, 4, 0.025), leather, 0, 0.495, 0.409)
  for (let i = -5; i <= 5; i++) bodyKit.block(0xe0a869, i * 0.025, 0.437, 0.435, 0.012, 0.004, 0.004)
  bodyKit.block(edge, 0, 0.419, 0.437, 0.049, 0.121, 0.019)
  bodyKit.block(gold, 0, 0.407, 0.451, 0.057, 0.053, 0.012)
  bodyKit.block(edge, 0, 0.407, 0.459, 0.035, 0.031, 0.004)
  bodyKit.block(gold, 0, 0.415, 0.463, 0.005, 0.025, 0.004)
  bodyKit.end()
  hatKit.end()
  let phase = 0,
    gait = 0
  function animate(p: Person, now: number, dt: number, speed: number, reduce: boolean) {
    const jumping = (now - p.jump) / 790,
      sitting = p.seat >= 0
    const up = jumping >= 0 && jumping < 1 && !sitting ? 3.28 * jumping * (1 - jumping) : 0
    const duration=p.gesture==='dance'?5000:p.gesture==='peace'||p.gesture==='heart'?4000:p.gesture?3000:1770
    const gesture=Math.min(1,Math.max(0,(now-p.wave)/180))*Math.max(0,Math.min(1,(p.wave+duration-now)/240))
    const waving=p.gesture?0:gesture
    gait += ((sitting ? 0 : Math.min(1, speed * 0.54)) - gait) * (1 - Math.exp(-dt * 18))
    phase += dt * (speed * 2.85 + 2.4)
    const stride = Math.sin(phase) * gait * (reduce ? 0.35 : 1)
    root.position.set(p.x, 0, p.z)
    root.rotation.y += angular(p.a - root.rotation.y) * (1 - Math.exp(-dt * 16))
    body.position.y = up + Math.abs(stride) * 0.054 + (p.aboard && p.seat>=100 ? .701 : sitting ? .421 : 0)
    body.rotation.z = 0.08 * stride
    body.rotation.x = sitting ? 0.06 : -gait * 0.055
    head.rotation.y = reduce ? 0 : Math.sin(now * 0.0016 + id) * 0.064 + 0.11 * stride
    head.position.y = 0.813 + (reduce ? 0 : Math.sin(now * 0.0031 + id) * 0.005)
    shadow.material.opacity = (sitting ? 0.08 : 0.82) / (1 + up * 2.6)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      legs[i].position.y = sitting ? 0.126 : 0.055 + Math.max(0, side * stride) * 0.094
      legs[i].position.z = sitting ? -0.284 : -0.063 + stride * 0.108 * side
      legs[i].rotation.x = sitting ? 0.61 : stride * side * 0.24
      arms[i].rotation.x = -stride * side * 0.48
      arms[i].rotation.z =
        side *
        (0.255 + up * 0.74 + gait * 0.14 + (i === 0 ? waving * (1.86 + 0.36 * Math.sin(now * 0.016)) : 0))
    }
    head.rotation.x=0
    head.rotation.z=p.gesture==='peace'?.13*gesture:0
    if(gesture&&p.gesture){
      if(p.gesture==='peace'){
        arms[0].rotation.z-=2.04*gesture
        arms[1].rotation.z+=2.04*gesture
      }else if(p.gesture==='point'){
        arms[1].rotation.x+=1.48*gesture
      }else if(p.gesture==='bow'){
        body.rotation.x-=gesture*(sitting?.29:.53)
        head.rotation.x=-.24*gesture
        for(const a of arms)a.rotation.x-=gesture*.77
      }else if(p.gesture==='cheer'||p.gesture==='dance'||p.gesture==='heart'){
        const beat=reduce?0:Math.sin((now-p.wave)*.011)
        const dancing=p.gesture==='dance',heart=p.gesture==='heart'
        const raise=heart?2.65:dancing?1.07:2.07+beat*.24
        body.rotation.z+=gesture*(dancing?.22*beat:0)
        body.position.y+=sitting||heart||reduce?0:gesture*.115*Math.abs(beat)
        head.rotation.z=gesture*(heart?.21:dancing?.14*beat:0)
        arms[0].rotation.z-=gesture*(raise+(dancing?beat*.92:0))
        arms[1].rotation.z+=gesture*(raise-(dancing?beat*.92:0))
        if(heart)for(const a of arms)a.rotation.x-=gesture*.89
      }else{
        const beat=reduce?0:Math.cos((now-p.wave)*.015)
        for(let i=0;i<2;i++){
          arms[i].rotation.x+=gesture*1.34
          arms[i].rotation.z+=(i?-1:1)*gesture*(.9+.41*beat)
        }
      }
    }
    tail.rotation.x = -0.03 - 0.16 * Math.abs(stride)
  }
  return { root, body, animate }
}
