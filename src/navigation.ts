import { bounds, constrain, seats, dist, tree, type Person } from './world.ts'

export type Target = { x: number; z: number }
export function open(p: Target) {
  const t = constrain(p.x, p.z, 0.32)
  return Math.abs(t.x - p.x) + Math.abs(t.z - p.z) < 0.037
}
export function clearLine(p: Target, q: Target) {
  const n = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 0.18)
  for (let i = 1; i <= n; i++) {
    if (!open({ x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n })) return false
  }
  return true
}
// Only needed when someone taps a bench or the tree. Walking and camera motion
// use the continuous geometry directly, without rebuilding a grid per frame.
export function routeTo(from: Target, destination: Target, radius: number) {
  if (dist(from, destination.x, destination.z) <= radius) return []
  const step = 0.46,
    width = 1 + Math.floor((bounds.right - bounds.left) / step)
  const maxY = Math.floor((bounds.land - bounds.sea) / step)
  const point = (i: number) => ({
    x: bounds.left + (i % width) * step,
    z: bounds.sea + Math.floor(i / width) * step,
  })
  const prev = new Map<number, number>()
  const queue: number[] = []
  const u = Math.round((from.x - bounds.left) / step),
    v = Math.round((from.z - bounds.sea) / step)
  for (let j = v - 1; j <= v + 1; j++)
    for (let i = u - 1; i <= u + 1; i++) {
      const id = i + width * j
      if (i >= 0 && j >= 0 && i < width && j <= maxY && open(point(id)) && clearLine(from, point(id))) {
        queue.push(id)
        prev.set(id, -1)
      }
    }
  for (let head = 0; head < queue.length; head++) {
    let id = queue[head]
    const p = point(id)
    if (dist(p, destination.x, destination.z) <= radius) {
      const answer: Target[] = []
      while (id !== -1) {
        answer.unshift(point(id))
        id = prev.get(id)!
      }
      const result: Target[] = []
      let start = from
      for (let i = 0; i < answer.length; i++) {
        if (i === answer.length - 1 || !clearLine(start, answer[i + 1])) {
          result.push(answer[i])
          start = answer[i]
        }
      }
      return result
    }
    const col = id % width,
      row = Math.floor(id / width)
    for (let x = col - 1; x <= col + 1; x++)
      for (let z = row - 1; z <= row + 1; z++) {
        const next = z * width + x
        if (x < 0 || z < 0 || x >= width || z > maxY || prev.has(next)) continue
        if (open(point(next)) && clearLine(p, point(next))) {
          prev.set(next, id)
          queue.push(next)
        }
      }
  }
  return null
}
export function nearby(p: Person, others: Iterable<Person>) {
  if (p.seat !== -1) return -3
  if (dist(p, tree[0], tree[1]) < 3.89) return -2
  const occupied = new Set([...others].map((v) => v.seat))
  let result = -1,
    min = 2.26
  for (let i = 0; i < seats.length; i++) {
    const s = seats[i],
      d = dist(p, s.x, s.z)
    if (d < min && !occupied.has(i)) {
      min = d
      result = i
    }
  }
  return result
}
export function exitSeat(p: Person) {
  if (p.seat < 0) return
  const s = seats[p.seat]
  const x = s.x - Math.sin(s.a) * 1.48,
    z = s.z - Math.cos(s.a) * 1.48
  Object.assign(p, constrain(x, z), { seat: -1 })
}
