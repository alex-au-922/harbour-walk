import * as T from 'three'
import { harbourFerry } from './city/ferryCabin.ts'
import { Kit, joint, metal, paint } from './model.ts'
import { frameAt, scale } from './voyage.ts'
import type { Surfaces } from './sky'
import { random } from './world.ts'
export function ferry(root: T.Scene, images: Surfaces) {
  const boat = makeFerry(root,images)
  return (ms: number) => {
    const b = frameAt(ms)
    boat.position.set(b.x, b.y, b.z)
    boat.rotation.z = b.bank
    boat.rotation.y = b.yaw
    return b
  }
}
export function makeFerry(root: T.Object3D, images: Pick<Surfaces,'oak'>, detail: 'room' | 'near' | 'far' = 'room', sun?: {value:number}) {
  if (detail !== 'room') return harbourFerry(root, images.oak, detail === 'far', sun)
  const boat = joint(root, 0, -1.36, -77)
  boat.scale.setScalar(scale)
  boat.rotation.order = 'YXZ'
  const k = new Kit(boat),
    ivory = 0xffedcc,
    green = 0x14564b,
    black = 0x18242b
  const rng = random(491)
  // Build the hull from tapered waterline sections, with the upper deck overhanging the bow.
  const shape = new T.Shape()
  shape.moveTo(-6.25, 0.59)
  shape.lineTo(-5.6, -0.27)
  shape.lineTo(5.6, -0.27)
  shape.lineTo(6.25, 0.59)
  shape.lineTo(6.08, 0.81)
  shape.lineTo(-6.08, 0.81)
  shape.closePath()
  const hull = new T.ExtrudeGeometry(shape, {
    depth: 2.3,
    bevelThickness: 0.09,
    bevelSize: 0.04,
    bevelSegments: 2,
  })
  k.form(hull, green, [0, 0, -1.15])
  k.block(black, 0, 0.047, 0, 11.53, 0.27, 2.42)
  k.block(green, 0, 0.944, 0, 11.93, 0.38, 2.39)
  k.block(ivory, 0, 1.63, 0, 11.83, 0.23, 2.48)
  k.block(ivory, 0, 2.48, 0, 6.68, 0.15, 2.56)
  k.block(green, 0, 2.561, 0, 6.74, 0.056, 2.59)
  k.block(black, 0, 2.67, 0, 0.96, 0.153, 0.94)
  for (const j of [0, 1]) {
    const h = 0.906 + j * 0.915
    for (let i = -14; i <= 14; i++) {
      if (j === 1 && Math.abs(i) > 8) continue
      const x = i * 0.4
      k.block(j === 0 ? green : ivory, x, h + 0.31, 1.188, 0.043, 0.7, 0.055)
      if (i < (j === 1 ? 8 : 14)) {
        const c = rng() > 0.23 ? [0xffb453, 0xffefb1, 0xffda6e, 0xffb95e][(rng() * 4) | 0] : 0x6d4932
        k.lit(c, x + 0.2, h + 0.283, 1.12, 0.372, 0.556, 0.055)
        if (rng() > 0.26) {
          const offset = 0.14 + rng() * 0.12
          k.block(0x392d2c, x + offset, h + 0.106, 1.19, 0.115, 0.187, 0.07)
          k.orb(0x342b2b, x + offset, h + 0.242, 1.18, 0.068, 0.079, 0.066)
        }
      }
    }
    k.block(j === 0 ? green : ivory, 0, h + 0.036, 1.24, j === 1 ? 6.4 : 11.68, 0.16, 0.05)
    k.block(j === 0 ? green : ivory, 0, h + 0.537, 1.237, j === 1 ? 6.4 : 11.67, 0.042, 0.031)
    for (const s of [-1, 1]) {
      if (j === 1) continue
      k.block(ivory, s * 5.811, h + 0.322, 0, 0.065, 0.75, 2.367)
      k.block(black, s * 5.72, h + 0.31, 1.177, 0.16, 0.37, 0.07)
      k.block(black, s * 5.84, h + 0.367, 0, 0.043, 0.33, 1.99)
      k.block(ivory, s * 5.85, h + 0.52, 0, 0.044, 0.023, 2.2)
    }
  }
  for (const s of [-1, 1]) {
    k.line(black, [s * 2.91, 2.49, 1.013], [s * 2.91, 3.19, 1.013], 0.034)
    k.lit(0xfff6cb, s * 2.91, 3.19, 1.013, 0.12, 0.09, 0.094)
    k.glow(s * 2.91, 3.19, 1.013, 0xffe7b6, 0.75, 1)
    k.lit(s < 0 ? 0xed5942 : 0xbaffb3, s * 6, 1.75, 1.24, 0.096, 0.096, 0.075)
  }
  k.block(green, 0, 2.796, 0, 2.56, 0.339, 1.22)
  k.line(black, [0, 2.55, 0], [0, 3.356, 0], 0.186)
  k.line(0xf9fbf1, [0, 3.12, 0], [0, 3.22, 0], 0.19)
  for (let i = 0; i < 190; i++) {
    const x = rng() * 6 - 3.3
    const edge = Math.pow(Math.abs(x) * 0.38, 2)
    k.orb(
      i % 4 === 0 ? 0x657d8c : 0xb3d2de,
      x * 2,
      0.024 + rng() * 0.031,
      1.12 + rng() * (0.23 + edge),
      0.06 + rng() * 0.27,
      0.018 + edge * 0.035,
      0.09,
    )
  }
  for (let i = 0; i < 15; i++)
    k.glow(rng() * 10 - 5, -0.2, 1.61 + rng() * 4, 0xff9e36, 0.5 + rng() * 1.69, 0.42)
  const slat = paint(0xf1c498, { map: images.oak, roughness: 0.55 })
  const depth = 0.051
  for (const s of [-1, 1]) {
    // Timber, brass lamps and white rails on both open ends.
    for (let j = 0; j < 20; j++) k.block(slat, s * 4.55, 1.764, (j - 9.5) * 0.122, 2.72, 0.031, 0.119)
    for (let j = 0; j < 8; j++) {
      k.block(slat, s * 4.572, 2.031, (j - 3.5) * depth, 2.42, 0.034, depth-.004)
      k.block(slat, s * 4.572, 2.093 + j * 0.053, 0.215 + j * 0.013, 2.42, 0.044, 0.035)
    }
    for (const dir of [-1, 1]) {
      const z = dir * 1.185
      for (let i = 0; i < 5; i++) {
        const x = s * (3.2 + i * 0.681)
        k.line(ivory, [x, 1.746, z], [x, 2.238, z], 0.019)
        if (i % 2 === 0) {
          k.bulb(x, 2.263, z, 0.027, 0xffdc89, 0.31, 0.5)
        }
      }
      for (const h of [1.925, 2.075, 2.232]) {
        k.line(h > 2.2 ? slat : metal, [s * 3.2, h, z], [s * 5.925, h, z], h > 2.2 ? 0.031 : 0.013)
        k.line(h > 2.2 ? slat : metal, [s * 5.925, h, 0], [s * 5.925, h, z], h > 2.2 ? 0.031 : 0.013)
      }
    }
    for (let j = 0; j < 4; j++) {
      k.block(green, s * (3.493 + j * 0.698), 1.914, 0.038, 0.076, 0.229, 0.341)
      k.block(green, s * (3.493 + j * 0.698), 2.177, 0.294, 0.046, 0.492, 0.036, [0.26, 0, 0])
    }
    k.block(ivory, s * 3.196, 2.126, 0, 0.035, 0.7, 2.42)
    for (let j = 0; j < 6; j++)
      k.lit(j === 2 ? 0x604028 : 0xfeba5d, s * 3.221, 2.151, (j - 2.5) * 0.397, 0.026, 0.42, 0.337)
    k.block(green, s * 3.245, 1.912, 0, 0.071, 0.235, 2.392)
    k.block(green, s * 3.26, 2.445, 0, 0.087, 0.082, 2.491)
    k.line(ivory, [s * 5.925, 1.742, 0], [s * 5.925, 2.245, 0], 0.02)
  }
  const dark = 0x1b2b2c
  for (const s of [-1, 1]) {
    k.block(ivory, 0, 1.603, s * 1.214, 11.56, 0.244, 0.058)
    k.block(green, 0, 1.145, s * 1.16, 11.51, 0.62, 0.08)
    for (let j = -13; j < 14; j++) {
      k.lit(j % 3 === 1 ? 0xc06f31 : 0xffcf82, j * 0.415, 1.251, s * 1.204, 0.354, 0.368, 0.024)
      const x = j * 0.415 - 0.038
      k.block(dark, x, 1.097, s * 1.223, 0.126, 0.103, 0.017)
    }
    k.block(ivory, 0, 2.096, s * 1.164, 6.39, 0.741, 0.06)
    for (let j = -7; j < 8; j++)
      k.lit(j % 3 ? 0xffbf50 : 0xe6c599, j * 0.413, 2.132, s * 1.202, 0.34, 0.367, 0.021)
  }
  k.end()
  return boat
}
