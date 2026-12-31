// The open upper deck has a dedicated place for every room colour.
// Its position follows the room clock, so everyone shares the same boat.
export const scale = 1.57,
  seaZ = -77
export const seatOffset = (id: number) => [4.33, 4.91, 3.75, 5.49, -4.33, -4.91, -3.75, -5.49][id]
export function frameAt(ms: number) {
  const theta = ((ms % 204000) * Math.PI) / 102000
  return {
    x: 43 * Math.sin(theta),
    y: -1.431 + 0.05 * Math.sin(theta * 53),
    z: seaZ + 0.82 * Math.cos(theta),
    yaw: 0.087 * Math.cos(theta),
    bank: 0.008 * Math.sin(theta * 34),
  }
}
export function onDeck(ms: number, id: number) {
  const b = frameAt(ms),
    offset = seatOffset(id) * scale
  const px = offset * Math.cos(b.bank) - scale * 1.78 * Math.sin(b.bank)
  const pz = 0.019 * scale
  return {
    x: b.x + px * Math.cos(b.yaw) + pz * Math.sin(b.yaw),
    y: b.y + 1.78 * scale * Math.cos(b.bank) + offset * Math.sin(b.bank),
    z: b.z - px * Math.sin(b.yaw) + pz * Math.cos(b.yaw),
    a: b.yaw,
  }
}
