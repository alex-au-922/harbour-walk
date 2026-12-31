// A visit spans at most 24 hours. Modern Hong Kong uses UTC+8 year-round,
// regardless of the player's device time zone or daylight saving changes.
export const dayMs = 86_400_000
const offset = 8 * 3_600_000

export function hkDay(at:number) {
  return Math.floor((at + offset) / dayMs) * dayMs - offset
}

export function hkTime(at:number) {
  return new Date(at + offset).toISOString().slice(11,16)
}

export function closingTime(day:number, time:string, now:number) {
  if (!day || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return '請揀關房日期同時間。'
  const [hour, minute] = time.split(':').map(Number)
  const at = day + (hour * 60 + minute) * 60_000
  if (at <= now) return '呢個時間已經過咗，請再揀。'
  // Leave time for the server to accept a change near the minute boundary.
  if (at - now < 5000) return '就快到呢個時間，請揀遲一分鐘。'
  if (at - now > dayMs) return '請揀未來 24 小時內嘅時間。'
  return at
}
