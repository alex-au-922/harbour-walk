import type * as T from 'three'

// One uninterrupted length of grain covers a four-person seat. Cut a
// different strip per board, reversing some cuts along the same grain.
export function timberCut(g: T.BufferGeometry, id: number, drift = 0) {
  const uv = g.attributes.uv, u = (id * 0.754878) % 1, v = (id * 0.56984) % 1
  const scale = (id % 2 ? -1 : 1) / (3.46 + 0.19 * Math.sin(id * 3.79))
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i), y = uv.getY(i)
    uv.setXY(i, u + x * scale, v + (y + x * drift) / 1.52)
  }
  return g
}

// Three's box and rounded box store six separate faces, in ±X, ±Y, ±Z
// order. Unroll the four long faces in metres, hiding the join underneath.
export function timberBoard(g: T.BoxGeometry, length: number, height: number, depth: number) {
  const uv = g.attributes.uv, count = uv.count / 6
  function face(n: number, project: (u: number, v: number) => [number, number]) {
    for (let i = n * count; i < (n + 1) * count; i++) uv.setXY(i, ...project(uv.getX(i), uv.getY(i)))
  }
  face(0, (u, v) => [length + height * (1 - v), depth * (1 - u)])
  face(1, (u, v) => [-height * (1 - v), depth * u])
  face(2, (u, v) => [length * u, depth * (1 - v)])
  face(3, (u, v) => [length * u, depth * (2 - v) + height])
  face(4, (u, v) => [length * u, depth + height * (1 - v)])
  face(5, (u, v) => [length * (1 - u), height * (v - 1)])
  return g
}
