import * as T from 'three'
import { lanterns } from './lanterns'
import type { Surfaces } from './sky'
import { random, tree, tower } from './world'
import { Kit, make, paint, plain, shade, tau, joint, label, metal, type V } from './model'
const rng = random(7017)

export function clockTower(scene: T.Object3D, k: Kit, metric = false) {
  const [x, z] = metric ? [0,0] : tower
  const limestone = 0xe4cbab,
    brick = 0xa75239
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  const dial = new T.CanvasTexture(c)
  dial.colorSpace = T.SRGBColorSpace
  dial.anisotropy = 4
  const surface = new T.MeshBasicMaterial({ map: dial })
  const clock = new T.CircleGeometry(1.12, 48)
  const rim = new T.TorusGeometry(1.19, 0.1, 10, 48)
  const towerBase = joint(scene, x, 0, z)
  const cladding = new T.CanvasTexture(brickwork())
  cladding.colorSpace = T.SRGBColorSpace
  cladding.wrapS = cladding.wrapT = T.RepeatWrapping
  cladding.repeat.set(2.5, 10)
  const brickMaterial = paint(0xffe8da, {
    map: cladding,
    bumpMap: cladding,
    bumpScale: 0.045,
    emissive: 0x58240a,
  })
  k.block(brickMaterial, x, 10.12, z, 5.52, 20.24, 5.52)
  for (const [y, w, h] of [
    [0.3, 6.35, 0.61],
    [0.81, 6, 0.38],
    [1.05, 5.92, 0.09],
    [4.86, 5.6, 0.16],
    [19.81, 5.95, 0.19],
    [20.03, 6.09, 0.194],
    [20.42, 6.29, 0.34],
    [20.68, 6.47, 0.144],
    [20.87, 5.81, 0.22],
  ])
    k.block(limestone, x, y, z, w, h, w)
  for (let j = 0; j < 4; j++) {
    const group = joint(towerBase)
    group.rotation.y = (tau * j) / 4
    const f = new Kit(group)
    for (const s of [-1, 1]) {
      f.block(0xbe8261, s * 1.976, 10.32, 2.793, 1.12, 18.605, 0.22)
      for (let t = 0; t < 37; t++) f.block(0x956043, s * 1.976, 1.43 + t * 0.497, 2.91, 1.09, 0.016, 0.022)
      f.block(limestone, s * 1.976, 19.68, 2.844, 1.24, 0.342, 0.344)
      f.lit(0xffc87e, s * 1.976, 1.23, 2.92, 0.87, 0.09, 0.06)
      f.glow(s * 1.976, 1.26, 3.02, 0xff9631, 3.17, 0.57)
    }
    for (const [y, width, height] of [
      [2.43, 1.8, 2.86],
      [7.14, 1.56, 2.12],
      [10.92, 1.56, 2.12],
      [13.83, 1.56, 1.86],
      [18.67, 2.48, 1.18],
    ]) {
      f.block(limestone, 0, y, 2.819, width + 0.3, height + 0.28, 0.132)
      f.block(0x302330, 0, y, 2.905, width, height, 0.06)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 4; i++) {
          const shade = [0x472a24, 0x694232, 0xba7243, 0x41302b, 0x784632][Math.floor(rng() * 5)]
          f.lit(
            y < 4 ? 0xf4b666 : shade,
            ((j - 1) * width) / 3,
            y + ((i - 1.5) * height) / 4,
            2.942,
            width / 3 - 0.045,
            height / 4 - 0.053,
            0.025,
          )
        }
      f.block(limestone, 0, y - height / 2 - 0.125, 2.93, width + 0.48, 0.145, 0.195)
      f.block(0xe5c7a7, 0, y + height / 2 + 0.109, 2.93, width + 0.48, 0.115, 0.195)
    }
    const dialScale: V = metric ? [1,.744,1] : [1,1,1]
    f.form(rim, limestone, [0, 16.385, 2.89],dialScale)
    f.form(clock, surface, [0, 16.385, 2.938],dialScale)
    f.block(limestone, 0, 21.123, 2.331, 3.38, 0.351, 0.23)
    f.block(0x755447, 0, 22.134, 2.13, 2.62, 1.752, 0.176)
    for (let i = -7; i <= 7; i++) f.block(0x352e2a, i * 0.131, 22.17, 2.244, 0.068, 1.32, 0.119)
    for (let i = -1; i <= 1; i += 2) {
      f.block(limestone, i * 1.253, 22.24, 2.193, 0.298, 2.204, 0.364)
      f.block(limestone, i * 1.253, 23.31, 2.193, 0.482, 0.23, 0.473)
    }
    f.block(limestone, 0, 23.53, 2.202, 3.14, 0.24, 0.404)
    f.end()
  }
  k.line(brick, [x, 20.86, z], [x, 23.5, z], 2.67, new T.CylinderGeometry(0.96, 1, 1, 8, 1))
  k.line(limestone, [x, 23.49, z], [x, 23.78, z], 2.86)
  k.form(new T.SphereGeometry(1, 32, 15, 0, tau, 0, Math.PI / 2), 0xcc9576, [x, 23.77, z], [2.57, 1.77, 2.57])
  const rod = metric ? 25.54 + 7*25.54/44 : 28.28
  k.line(metal, [x, 25.37, z], [x, rod, z], 0.05)
  k.bulb(x, rod+.05, z, 0.081, 0xff6a3d, 0.7)
  shade(scene, x, z, 12.56, 12.31, 0.68)
  // The city uses the same street lighting for both tower models. A light
  // on the replaceable mesh would invalidate every lit shader at swap time.
  if (!metric) {
    const uplight = new T.PointLight(0xffac51, 96, 24, 1.48)
    uplight.position.set(x - 4, 6, z - 5)
    scene.add(uplight)
  }
  let minute = -1
  return (ms: number) => {
    if (minute === Math.floor(ms / 60000)) return
    minute = Math.floor(ms / 60000)
    const time = new Date(ms + 8 * 3600000)
    ctx.save()
    ctx.translate(256, 256)
    ctx.fillStyle = metric ? '#201d1a' : '#ffe49e'
    ctx.fillRect(-256, -256, 512, 512)
    ctx.fillStyle = ctx.strokeStyle = metric ? '#ffefc0' : '#2e2325'
    for (const r of [243, 230, 161, 153]) {
      ctx.beginPath()
      ctx.lineWidth = 7
      ctx.arc(0, 0, r, 0, tau)
      ctx.stroke()
    }
    ctx.font = 'bold 50px Georgia'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const numbers = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) ctx.fillText(numbers[i / 5], 0, -195)
      ctx.fillRect(-2, -245, 4, 17)
      ctx.rotate(tau / 60)
    }
    for (const [angle, length, width] of [
      [(time.getUTCHours() + time.getUTCMinutes() / 60) / 12, 132, 19],
      [time.getUTCMinutes() / 60, 206, 12],
    ]) {
      ctx.save()
      ctx.rotate(angle * tau)
      ctx.fillRect(-width / 2, -length, width, length + 36)
      ctx.restore()
    }
    ctx.beginPath()
    ctx.arc(0, 0, 20, 0, tau)
    ctx.fill()
    ctx.restore()
    dial.needsUpdate = true
  }
}

function brickwork() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#794737'
  ctx.fillRect(0, 0, 512, 512)
  for (let j = 0; j < 24; j++)
    for (let i = -1; i < 12; i++) {
      ctx.fillStyle = 'hsl(' + (12 + rng() * 6) + ',46%,' + (31 + rng() * 14) + '%)'
      ctx.fillRect(((i + 0.5 * (j % 2)) * 512) / 12, (j * 512) / 24, 41.5, 20.5)
    }
  return c
}

function pine(scene: T.Scene, k: Kit, images: Surfaces) {
  const [x, z] = tree
  const lighting = new T.Group()
  scene.add(lighting)
  const lamps = new Kit(lighting)
  const foliage = paint(0x81ac80, { map: images.leaf, alphaTest: 0.41, side: T.DoubleSide })
  const leaf = new T.PlaneGeometry(1.12, 1.21)
  k.line(0xb56c43, [x, 0, z], [x, 0.65, z], 1.57)
  for (let j = 0; j < 9; j++) {
    const y = 0.59 + 0.54 * j,
      r = (9 - j) * 0.202
    k.form(new T.CylinderGeometry(0.61, 1, 1, 20), 0x104835, [x, y + 0.43, z], [r, 1.12, r])
    const amount = 14 + Math.floor(r * 11)
    for (let i = 0; i < amount; i++) {
      const a = tau * (i / amount + j * 0.061)
      k.form(
        leaf,
        foliage,
        [x + Math.sin(a) * r, y + 0.3 + rng() * 0.25, z + Math.cos(a) * r],
        [0.92, 1.04, 0.9],
        new T.Quaternion().setFromEuler(new T.Euler(0.47, a, Math.PI, 'YXZ')),
      )
    }
  }
  for (let j = 0; j < 340; j++) {
    const t = j / 340,
      a = t * 11.5 * tau,
      r = 2.19 - 1.92 * t,
      y = 0.645 + t * 4.95
    const px = x + r * Math.cos(a),
      pz = z + r * Math.sin(a)
    lamps.bulb(px, y, pz, 0.03, 0xffeaa5, 0.53, 0.83)
    if (j % 3 === 0) {
      const w = j % 9 === 0 ? 0.114 : 0.072
      k.orb([0xb81d27, 0xe8a738, 0xd4caa1][(j / 3) % 3], px, y + 0.133, pz, w)
      lamps.glow(px, y + 0.128, pz, 0xff5d17, 0.33, 0.48)
    }
  }
  const star = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.48 : 0.24
    const a = (tau * i) / 10
    if (!i) star.moveTo(0, r)
    else star.lineTo(r * Math.sin(a), r * Math.cos(a))
  }
  star.closePath()
  const topper = new T.ExtrudeGeometry(star, { depth: 0.09, bevelSize: 0.033, bevelThickness: 0.023 })
  k.form(topper, 0xc0923d, [x, 5.956, z - 0.038])
  lamps.form(topper, 0xffdf74, [x, 5.956, z - 0.038], [1.04, 1.04, 1.24], [0, 0, 0], 0xffffff, true)
  lamps.glow(x, 5.956, z - 0.18, 0xffca46, 2.48, 0.89)
  lamps.end()
  const l = new T.PointLight(0xffad41, 27, 8, 1.84)
  l.position.set(x, 2.29, z - 2)
  scene.add(l)
  shade(scene, x, z, 6.02, 6.08, 0.64)
  return { lighting, l }
}

function architecture(scene: T.Scene, k: Kit) {
  // Build a continuous tiled concave facade, with a sheltered glass lobby below it.
  const points: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= 74; j++) {
    const t = j / 74
    const x = 17 - t * 73,
      h = 12.2 + 14 * Math.pow(Math.abs(t - 0.48) * 2, 2.25)
    points.push(x, 4.18, 23.2, x, h, 24.81)
    uv.push(x, 0, x, h - 4.18)
    if (j !== 74) {
      const a = j * 2
      idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1)
    }
  }
  const curve = new T.BufferGeometry()
  curve.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  curve.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  curve.setIndex(idx)
  const wall = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;
      void main(){
        vec2 grid=abs(fract(p*vec2(2.,3.))-.5);
        float grout=smoothstep(.443,.5,max(grid.x,grid.y));
        float glow=max(0.,1.-p.y/12.);
        float col=.5+.5*cos(.7854*p.x);
        vec3 tile=mix(vec3(.36,.213,.205),vec3(.98,.356,.137),col*glow*glow);
        tile+=vec3(.16,.117,.168)*smoothstep(1.,12.,p.y);
        tile+=.035*fract(sin(dot(floor(p*vec2(2.,3.)),vec2(13.3,8.87)))*317.2);
        gl_FragColor=vec4(tile*(1.-.21*grout),1.);
      }`,
  })
  make(scene, curve, wall)
  k.block(0x635853, -19, 2.11, 25.3, 74, 4.2, 2.2)
  for (let i = -55; i < 17; i++) {
    k.lit(i % 4 === 0 ? 0xc39865 : 0x5c5652, i + 0.5, 1.96, 24.1, 0.927, 3.92, 0.04)
    k.block(0x544336, i + 0.5, 2.826, 24, 0.96, 0.045, 0.06)
    if (i % 4 === 0) k.block(0xffdbb4, i, 2.09, 22.98, 0.48, 4.18, 0.58)
  }
  k.block(0x977562, -19, 4.17, 22.47, 74, 0.38, 4.23)
  k.lit(0xffdb86, -19, 4, 20.28, 74, 0.065, 0.11)
  const sign = label('香 港 文 化 中 心', '#533433', '#ffecac', 131)
  k.block(sign, -4, 5.78, 23.12, 10.56, 1.74, 0.135)
  for (let x = -51; x < 48; x += 7.8) {
    k.line(0x373b44, [x, 0, 20], [x, 3.6, 20], 0.068)
    k.line(0x545057, [x, 3.61, 20], [x, 3.81, 20], 0.314)
    k.bulb(x, 3.54, 20, 0.139, 0xffe6af, 0.95)
    k.glow(x, 3.33, 19.96, 0xffab4e, 1.9, 0.63)
  }
  // Shallow reflecting pools at the clock and the museum gardens.
  for (const [x, z, w, d] of [
    [16, 16, 12, 4],
    [-28, 15, 28, 5],
  ]) {
    k.block(0xaca598, x, 0.147, z, w, 0.32, d)
    k.block(0x263946, x, 0.315, z, w - 0.42, 0.041, d - 0.42)
    for (let j = 0; j < w * 5; j++) {
      const height = rng() * 0.14
      k.lit(
        j % 5 === 1 ? 0xfec261 : 0x4c6b77,
        x + (rng() - 0.5) * (w - 0.94),
        0.353,
        z + (rng() - 0.5) * (d - 0.84),
        height + 0.06,
        0.008,
        0.022,
      )
    }
    for (let j = 1; j < w; j += 2) {
      k.lit(0xffd49a, x + j - w / 2, 0.19, z - d * 0.5, 0.227, 0.07, 0.046)
      k.glow(x + j - w / 2, 0.19, z - d * 0.5 - 0.06, 0xff903c, 0.93, 0.64)
    }
  }
  // Space Museum dome and glazed exhibition hall at the eastern end.
  k.form(new T.SphereGeometry(1, 44, 22, 0, tau, 0, Math.PI / 2), 0xded4bb, [-49, 0.65, 7], [9.77, 9.7, 9.77])
  k.line(0x978779, [-49, 0, 7], [-49, 0.68, 7], 10.12)
  const arch = new T.TorusGeometry(9.83, 0.022, 4, 42, Math.PI)
  for (let j = 0; j < 30; j++) k.form(arch, 0xb6a99e, [-49, 0.65, 7], [1, 1, 1], [0, (j * Math.PI) / 30, 0])
  k.block(0x3f4245, 49, 4, 9, 7, 8, 25)
  for (let j = 0; j < 21; j++) {
    k.lit(j % 3 === 1 ? 0xbd9a66 : 0x6f634e, 45.44, 3.2, -3 + j * 1.18, 0.12, 5.1, 1.07)
    k.block(0xd4bba7, 45.21, 3.32, -3.52 + j * 1.18, 0.52, 6.64, 0.08)
  }
  for (let i = 0; i < 51; i++) {
    const x = -102 + 4.12 * i,
      z = 40 + rng() * 32,
      h = 10 + rng() * 32
    k.block([0x252b37, 0x232a38, 0x45424c, 0x243448][i % 4], x, h / 2, z, 4.42, h, 6.714)
    k.block(0x333343, x, h + 0.59, z, 2.95, 1.21, 3.5)
    for (let j = 7; j < h - 1; j += 1.28)
      for (let b = -2; b <= 2; b++) {
        if (rng() < 0.36)
          k.lit(
            [0x8698b1, 0xbea571, 0x998875, 0xffda85, 0x4d5e75][Math.floor(rng() * 5)],
            x + 0.814 * b,
            j,
            z - 3.366,
            0.57,
            0.617,
            0.05,
          )
      }
  }
}
export function plaza(scene: T.Scene, images: Surfaces) {
  const k = new Kit(scene)
  const time = clockTower(scene, k)
  const { lighting, l } = pine(scene, k, images)
  architecture(scene, k)
  k.end()
  const projections = lanterns(scene)
  function animate(seconds: number, on: boolean, reduced: boolean) {
    lighting.visible = on
    // Changing the number of lights would recompile every material on the plaza.
    l.intensity = on ? 27 : 0
    projections(seconds, on, reduced)
  }
  return { time, animate }
}
