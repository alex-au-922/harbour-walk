import type { Hair, HairColor } from './avatar.ts'
import type {WheelRide} from './city/wheelTrip.ts'

// Shared units are metres, radians and milliseconds since the Unix epoch.
// From the starting point x runs west, -z faces the Island and +z faces Kowloon.
export const palette = [0xd41a31, 0x3ca4ca, 0xe1921d, 0x57a577, 0x9851b0, 0xff6883, 0x475bd3, 0x8c5738]
export const bounds = { left: -44, right: 44, sea: -3.5, land: 19 }
export const benches = [
  [4.61, -1.36, 1.04],
  [-10.1, -1.6, 0.35],
  [17.8, -1.55, -0.12],
  [-23, -1.2, 0.16],
  [-36, -1.6, 0.02],
  [32, -1.5, 0.08],
  [-12, 10, 0],
  [6, 10.8, 0],
  [20, 8, 0.4],
]
export const palms = [
  [-4.66, -0.66],
  [-17, 0],
  [-29, -0.6],
  [11.7, 0.6],
  [25, -0.6],
  [39, -0.5],
  [-40, 0],
]
export const columns = [6.91, 15.51, 24.33, 33.15, 41.97]
export const tree = [-2, 12]
export const tower = [27, 16]
export const seats = benches.flatMap(([x, z, a]) =>
  [-1, 0, 1].map((i) => ({
    x: x + Math.cos(a) * i * 0.81 - Math.sin(a) * 0.21,
    z: z - Math.sin(a) * i * 0.81 - Math.cos(a) * 0.21,
    a,
  })),
)
export type Pose = {
  y?: number
  wheel?: WheelRide
  sail?: number
  cabin?: number // seat in the ferry, independent of a promenade bench or room id
  deck?: 'upper' | 'lower'
  walkIn?: true
  onDeck?: [number,0|1,number,number,number] // sailing, upper/lower, hull metres and facing
  x: number
  z: number
  a: number
  seat: number
  aboard: boolean
  jump: number
  wave: number
  hair?: Hair
  hairColor?: HairColor
  style?: string
  avatar?: 'jacket' | 'parka' | 'coat' | 'penguin'
  gesture?: 'peace' | 'point' | 'clap' | 'heart' | 'bow' | 'cheer' | 'dance'
}
export type Person = Pose & { id: number; nickname?: string }
export const start = (id = 0): Person => ({
  id,
  x: [0, -1.25, 1.25, -2.5, 2.5, -1.875, 0.625, 1.875][id],
  z: id >= 5 ? 1.65 : 0,
  a: 0,
  seat: -1,
  aboard: false,
  jump: 0,
  wave: 0,
})
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export const angular = (n: number) => Math.atan2(Math.sin(n), Math.cos(n))
export const dist = (p: Pick<Pose, 'x' | 'z'>, x: number, z: number) => Math.hypot(p.x - x, p.z - z)
export const slug = /^[a-z0-9][a-z0-9-]{0,39}$/
export const midnight = Date.parse('2026-12-31T16:00:00Z')
export const liveLength = 900000
// New visits only. Existing deadlines and owner changes remain authoritative.
export function defaultClosingTime(now:number){
  const usual=now+2*3600_000
  return now>=midnight-6*3600_000&&now<midnight ? Math.max(usual,midnight+30*60000) : usual
}
export const shortLength = 60000
export const videoId = (v:unknown): v is string => typeof v === 'string' && /^[\w-]{11}$/.test(v)
export const canSetNewYearTrack = (now:number,v:unknown) => now < midnight-10000 && (v===null || videoId(v))
export const showLead = (video?:string) => video ? 10000 : 5000
export function validDuration(n:unknown): n is number {
  return typeof n==='number' && Number.isInteger(n) && n>=shortLength && n<=1800000 && n%1000===0
}
export function canPreview(now:number,duration:number,video?:string){
  return validDuration(duration) && (now>=midnight+liveLength || now+showLead(video)+duration<=midnight-10000)
}
export function activeShow(now: number, preview: number, previewLength = shortLength, newYearVideo?: string) {
  if (now >= midnight - (newYearVideo ? 10000 : 0) && now < midnight + liveLength) return { start: midnight, length: liveLength }
  if (preview > 0 && now < preview + previewLength) return { start: preview, length: previewLength }
  return null
}
export function readPose(o: any, now: number): Pose | null {
  if (
    !o ||
    typeof o.aboard !== 'boolean' ||
    (o.aboard && o.seat !== -1) ||
    ![o.x, o.z, o.a, o.seat, o.jump, o.wave].every(Number.isFinite)
  )
    return null
  const { x, z, a, seat, jump, wave } = o
  if (
    x < bounds.left ||
    x > bounds.right ||
    z < bounds.sea ||
    z > bounds.land ||
    !Number.isInteger(seat) ||
    seat < -1 ||
    seat >= seats.length ||
    (seat >= 0 && dist(o, seats[seat].x, seats[seat].z) > 0.1)
  )
    return null
  return {
    x,
    z,
    a: angular(a),
    seat,
    aboard: o.aboard,
    jump: clamp(jump, 0, now + 160),
    wave: clamp(wave, 0, now + 160),
  }
}
type Obstacle = [number, number, number, number, number, number?] // x,z,width,depth,height,yaw
export const obstacles: Obstacle[] = [
  ...palms.map(([x, z]) => [x, z, 2, 1.9, 0.58] as Obstacle),
  ...palms.map(([x, z]) => [x, z, 0.54, 0.54, 5] as Obstacle),
  ...columns.map((x) => [x, -2.49, 0.54, 0.54, 4.5] as Obstacle),
  ...benches.map(([x, z, a]) => [x, z, 2.94, 1.02, 1.14, a] as Obstacle),
  [tree[0], tree[1], 4.1, 4.1, 6.4],
  [tower[0], tower[1], 6.4, 6.4, 28],
  [-49, 7, 19.8, 19.8, 10],
  [16, 16, 12, 4, 0.4],
  [-28, 15, 28, 5, 0.6],
  ...[-42, -34, -26, -18, -10, 1, 9, 35, 42].map((x) => [x, 17, 0.75, 0.75, 7] as Obstacle),
]
export function constrain(x: number, z: number, pad = 0.29, y = 0) {
  x = clamp(x, bounds.left, bounds.right)
  z = clamp(z, bounds.sea, bounds.land)
  for (const [bx, bz, w, d, h, yaw = 0] of obstacles) {
    if (y > h) continue
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const a = (x - bx) * c - (z - bz) * s,
      b = (x - bx) * s + (z - bz) * c
    const dx = w * 0.5 + pad - Math.abs(a),
      dz = d * 0.5 + pad - Math.abs(b)
    if (dx > 0 && dz > 0) {
      const u = dx < dz ? (a < 0 ? -dx : dx) : 0
      const v = dx < dz ? 0 : b < 0 ? -dz : dz
      x += u * c + v * s
      z += -u * s + v * c
    }
  }
  return { x: clamp(x, bounds.left, bounds.right), z: clamp(z, bounds.sea, bounds.land) }
}
export function random(seed: number) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 4294967296
  }
}
