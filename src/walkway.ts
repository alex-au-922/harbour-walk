import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { timberBoard, timberCut } from './timber.ts'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Kit, joint, paint, make, metal, shade, vec, tau, plain, type V } from './model'
import type { Surfaces } from './sky'
import { benches, palms, columns, random } from './world'
const stoneColor = 0xc5b5a0
const iron = 0x554b43
const cream = 0xf0dfcf
const rng = random(3978)
function rails(k: Kit, stone: T.Material) {
  const steel = metal
  for (let i = -22; i <= 22; i++) {
    const x = i * 2.5
    for (const dx of [-0.625, 0.625]) {
      k.block(stone, x + dx, 0.211, -4.07, 1.24, 0.51, 0.351, [-0.26, 0, 0])
      k.block(0xbdb7b4, x + dx, 0.467, -4.14, 1.24, 0.044, 0.37)
    }
    k.block(iron, x, 0.186, -3.865, 0.31, 0.175, 0.052)
    k.block(0xd09856, x, 0.186, -3.826, 0.265, 0.135, 0.026)
    k.lit(0xfff4c3, x, 0.186, -3.803, 0.224, 0.106, 0.023)
    k.glow(x, 0.19, -3.762, 0xff9620, 0.91, 0.8)
    k.glow(x, 0.22, -3.784, 0xffb231, 0.46, 0.85)
    k.line(steel, [x - 1.25, 0.43, -3.981], [x - 1.25, 1.355, -4.081], 0.044)
    k.line(iron, [x - 1.25, 0.39, -3.981], [x - 1.25, 0.51, -3.995], 0.061)
    if (i % 8 === -2 || i % 8 === 6) {
      k.block(stone, x, 0.82, -4.098, 2.43, 0.673, 0.245, [-0.108, 0, 0])
      k.block(stone, x, 1.17, -4.131, 2.44, 0.039, 0.273)
    }
  }
  for (let i = 0; i < 5; i++) {
    const h = 0.556 + 0.194 * i,
      z = -4 - (h - 0.46) * 0.102
    k.line(steel, [-56, h, z], [56, h, z], i === 4 ? 0.053 : 0.016)
    k.line(0x392f32, [-56, h - 0.022, z - 0.011], [56, h - 0.022, z - 0.011], i === 4 ? 0.031 : 0.012)
    if (i === 4) k.lit(0xffe7b8, 0, h + 0.021, z + 0.048, 112, 0.007, 0.007)
  }
  const red = paint(0xf04620),
    white = paint(0xffeed7),
    rope = paint(0xa4865d)
  const hoop = new T.TorusGeometry(0.414, 0.086, 14, 48)
  const stripe = new T.TorusGeometry(0.414, 0.0915, 12, 9, 0.174)
  const coil = new T.TorusGeometry(0.46, 0.012, 5, 46)
  for (const x of [-45, -25, -5, 15, 35]) {
    k.form(hoop, red, [x, 0.685, -3.793])
    k.form(coil, rope, [x, 0.606, -3.773], [1, 1.17, 1])
    k.form(coil, rope, [x, 0.59, -3.79], [1, 1.18, 1], [0, 0, 0.115])
    for (let i = 0; i < 4; i++)
      k.form(stripe, white, [x, 0.685, -3.793], [1, 1, 1], [0, 0, 0.62 + i * Math.PI * 0.5])
    k.line(iron, [x, 1.36, -4.08], [x, 1.05, -3.71], 0.023)
    k.line(rope, [x, 0.99, -3.745], [x - 0.14, 0.38, -3.78], 0.016)
    k.line(rope, [x, 0.99, -3.745], [x + 0.073, 0.38, -3.78], 0.015)
    k.line(metal, [x, 0.95, -3.704], [x, 1.14, -3.694], 0.021)
  }
  k.block(0x373437, 0, -1, -4.035, 222, 1.96, 0.55)
  k.block(0x22232d, 0, -1.52, -4.265, 222, 0.69, 0.11)
  for (let i = -21; i <= 21; i++) {
    const x = i * 5
    k.block(0x29242a, x, -0.95, -4.34, 0.37, 1.94, 0.112)
    if (Math.abs(i) <= 15) {
      k.lit(0xffdfa7, x, -0.14, -4.415, 0.54, 0.082, 0.06)
      k.glow(x, -0.16, -4.54, 0xff9635, 1.71, 0.76)
      k.glow(x, -0.34, -4.61, 0xffc477, 0.73, 0.54)
      k.block(0x8e7768, x + 2.52, -0.05, -4.323, 4.48, 0.15, 0.08)
    }
  }
}

export function seats(scene: T.Object3D, tex: T.Texture, positions: readonly (readonly number[])[] = benches) {
  const wood = paint(0xecd3b8, { map: tex, roughness: 0.47, bumpMap: tex, bumpScale: 0.003 })
  const blank = new RoundedBoxGeometry(2.95, 0.054, 0.078, 2, 0.012)
  const { width, height, depth } = blank.parameters
  const slat = new T.BufferGeometry().copy(mergeVertices(timberBoard(blank, width, height, depth)))
  const bench = new T.Group(),
    k = new Kit(bench)
  // Slat angles follow the curved seat, then turn up the backrest.
  const points: [number, number, number][] = []
  for (let i = 0; i < 8; i++) points.push([-0.49 + i * 0.087, 0.427 + 0.021 * Math.cos(i * 0.64), 0.025])
  for (let i = 0; i < 4; i++)
    points.push([
      0.124 + Math.sin((i + 1) * 0.32) * 0.263,
      0.443 + (1 - Math.cos((i + 1) * 0.32)) * 0.263,
      -(i + 1) * 0.32,
    ])
  for (let i = 0; i < 5; i++) points.push([0.397 + i * 0.016, 0.727 + i * 0.087, -1.39])
  // Bake the cuts into one shared seat mesh, including the rounded edges.
  const boards = points.map(([z, h, a], i) => timberCut(slat.clone(), i).rotateX(a).translate(0, h, z))
  make(bench, mergeGeometries(boards), wood)
  for (const x of [-1.075, 1.075]) {
    k.block(0xc1b5a7, x, 0.186, -0.006, 0.217, 0.372, 0.476)
    k.block(0x585453, x, 0.031, -0.006, 0.302, 0.062, 0.565)
    k.block(0xa69888, x, 0.339, -0.063, 0.24, 0.072, 0.84)
    k.line(metal, [x, 0.31, 0.245], [x, 1.071, 0.519], 0.047)
    for (const [z, h, a] of points) k.orb(0xd0b494, x, h + 0.026 * Math.cos(a), z + 0.026 * Math.sin(a), 0.011)
  }
  k.end()
  shade(bench, 0.06, 0.045, 4.7, 1.88, 0.57)
  for (const [x, z, a, ground = 0] of positions) {
    const seat = bench.clone()
    seat.position.set(x, ground, z)
    seat.rotation.y = a
    scene.add(seat)
  }
}
function canopy(k: Kit) {
  // The roof's leading edge rolls down towards the harbour.
  const profile = (z: number) => 5.45 - 0.019 * (z - 0.46) ** 2
  const w = 45.1,
    cx = 26.32
  for (let i = 0; i < 30; i++) {
    const z = -3.21 + i * 0.245,
      h = profile(z)
    const a = Math.atan(0.056 * (z - 0.46))
    k.block(0xa28f7b, cx, h, z, w, 0.124, 0.083, [a, 0, 0])
    k.block(0x48454c, cx, h + 0.101, z, w, 0.048, 0.25, [a, 0, 0])
    if (i % 4 === 0) {
      for (let j = 0; j < 9; j++) {
        const x = 3.89 + j * 5.1
        k.line(0x5f5344, [x, h - 0.071, z], [x, h - 0.121, z], 0.109)
        k.line(plain(0xffecae), [x, h - 0.121, z], [x, h - 0.132, z], 0.081)
        k.glow(x, h - 0.163, z, 0xff912e, 0.82, 0.59)
      }
    }
    k.block(cream, cx - w * 0.5, h + 0.064, z, 0.125, 0.296, 0.26, [a, 0, 0])
  }
  for (const x of columns) {
    k.line(cream, [x, 0, -2.49], [x - 0.33, 2.77, -2.49], 0.181)
    k.line(0xa99482, [x, 0, -2.49], [x - 0.028, 0.246, -2.49], 0.205)
    for (const s of [-1, 1]) {
      k.line(cream, [x - 0.306, 2.48, -2.49], [x - 0.33 + s * 1.13, 5.22, -2.49], 0.158)
      k.line(cream, [x - 0.33, 2.51, -2.49], [x - 0.59, 5.34, -2.34 + s * 0.85], 0.114)
    }
  }
  k.block(cream, cx, profile(-3.29), -3.29, w, 0.21, 0.123)
}
function leafGeometry(length: number, drop: number, lift: number) {
  const geom = new T.PlaneGeometry(1, 1, 4, 12)
  const a = geom.attributes.position
  for (let i = 0; i < a.count; i++) {
    const t = a.getY(i) + 0.5,
      w = a.getX(i)
    a.setXYZ(
      i,
      w * length * 0.49,
      t * lift - drop * t * t - 0.19 * Math.abs(w) - 0.04 * Math.cos(3 * t),
      -length * t,
    )
  }
  geom.computeVertexNormals()
  return geom
}
export function palmKit(k: Kit, images: Pick<Surfaces, 'palm' | 'oak' | 'granite' | 'leaf'>) {
  const branches = [
    leafGeometry(2.53, 2.25, 1.5),
    leafGeometry(2.86, 2.28, 2.57),
    leafGeometry(2.12, 2.06, 3.21),
  ]
  const foliage = paint(0xd5c582, { map: images.palm, alphaTest: 0.36, side: T.DoubleSide })
  const bark = new T.CylinderGeometry(0.91, 1.06, 1, 18, 1)
  const barkSkin = paint(0x704520, { bumpMap: images.oak, bumpScale: 0.087, map: images.oak })
  const planter = paint(0xb4a59a, { map: images.granite, bumpMap: images.granite, bumpScale: 0.052 })
  const shrub = paint(0xcccf89, { map: images.leaf, alphaTest: 0.48, side: T.DoubleSide })
  const leaf = leafGeometry(0.41, 0.26, 0.48)
  return (x: number, z: number, h: number, front: boolean, natural=false) => {
    const lean = front ? 0.3 : -0.15
    for (let i = 0; i < h / 0.19; i++) {
      const t = (i * 0.19) / h
      k.line(
        barkSkin,
        [x + lean * t, t * h, z],
        [x + lean * (t + 0.03), t * h + 0.205, z],
        (natural?.80:1)*(0.246 - 0.047 * t),
        bark,
      )
    }
    for (let i = 0; i < 21; i++) {
      const a = i * 2.4,
        t = i % 3
      const scale = 0.87 + rng() * 0.36
      k.form(
        branches[t],
        foliage,
        [x + lean, h, z],
        [scale, scale, scale],
        [(rng() - 0.5) * 0.42, a, (rng() - 0.5) * 0.45],
        t === 2 ? 0x87956c : 0xcacc81,
      )
    }
    if (front) {
      const count = x === -4.66 ? 644 : 162
      for (let i = 0; i < count; i++) {
        const t = i / count,
          a = t * 27 * tau + rng() * 0.88
        const r = 0.27 - 0.04 * t + rng() * 0.023
        k.bulb(
          x + t * lean + r * Math.sin(a),
          0.57 + t * (h - 0.45) + 0.105 * rng(),
          z + r * Math.cos(a),
          0.01 + 0.008 * rng(),
          i % 4 === 0 ? 0xffce69 : 0xfff0bd,
          0.133 + rng() * 0.127,
          0.87,
        )
      }
      k.block(planter, x, 0.242, z, 2.01, 0.484, 1.9)
      k.block(0x4e4131, x, 0.488, z, 1.81, 0.023, 1.72)
      for (let j = 0; j < 85; j++) {
        const dx = (rng() - 0.5) * 1.45,
          dz = (rng() - 0.5) * 1.42
        k.orb(j % 2 ? 0x293d1a : 0x3a4e20, x + dx, 0.533, z + dz, 0.163, 0.09, 0.168)
        for (let i = 0; i < 5; i++)
          k.form(
            leaf,
            shrub,
            [x + dx, 0.534, z + dz],
            [1.14, 1.38, 1.13],
            [(rng() - 0.5) * 1.33, j * 7.9 + i * 2.4, 0],
          )
      }
      k.lit(0xffecaa, x, 0.275, z + 0.954, 0.302, 0.1, 0.023)
      k.lit(0xffecaa, x + 1.008, 0.275, z, 0.025, 0.1, 0.32)
      k.glow(x + 0.966, 0.31, z + 0.02, 0xffa825, 0.89, 0.8)
      k.glow(x, 0.28, z + 0.966, 0xffa825, 0.96, 0.8)
      shade(k.root, x, z, 3.72, 3.62, 0.6)
    } else if(!natural) {
      k.line(0xc06655, [x, 0.3, z], [x + lean * 0.36, h * 0.35, z], 0.254)
      k.glow(x, 0.91, z - 0.28, 0xf23421, 2.5, 0.78)
    }
  }
}

export function promenade(scene: T.Scene, images: Surfaces) {
  const k = new Kit(scene)
  const granite = images.granite.clone()
  granite.repeat.set(0.11, 0.115)
  const stone = paint(stoneColor, { map: granite, bumpMap: granite, bumpScale: 0.025, roughness: 0.75 })
  rails(k, stone)
  seats(scene, images.oak)
  canopy(k)
  const palm = palmKit(k, images)
  for (const [x, z] of palms) palm(x, z, x < 0 ? 4.72 : 5.55, true)
  for (const x of [-42, -34, -26, -18, -10, 1, 9, 35, 42]) palm(x, 17, 6 + rng() * 1.7, false)
  k.end()
}
