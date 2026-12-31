import { Vector3 } from 'three'

// Sea-level observer at the Hong Kong Observatory in Tsim Sha Tsui.
// https://www.weather.gov.hk/en/gts/astronomy/astro_portal.html
const rad = Math.PI / 180
const latitude = 22.30203 * rad, longitude = 114.17433
const { sin, cos } = Math
const epoch = Date.UTC(2000,0,1,12)

// Sun and Moon use the same observer, clock and orientation. Rotate the
// ecliptic through the equator into the game's west/up/north axes.
// https://aa.usno.navy.mil/faq/GAST and https://aa.usno.navy.mil/faq/sun_approx
export function skyCoordinates(ms:number) {
  const utc = (ms-epoch)/86_400_000
  const days = utc + 69.184/86400 // approximate terrestrial time since J2000
  const tilt = (23.43929 - .000000356*days)*rad
  const sidereal = (280.46062 + 360.98564737*utc + longitude)*rad
  function local(lambda:number, beta:number) {
    const x = cos(beta)*cos(lambda), orbitalY = cos(beta)*sin(lambda)
    const y = orbitalY*cos(tilt) - sin(beta)*sin(tilt)
    const z = orbitalY*sin(tilt) + sin(beta)*cos(tilt)
    const meridian = x*cos(sidereal) + y*sin(sidereal)
    return new Vector3(x*sin(sidereal)-y*cos(sidereal),
      meridian*cos(latitude)+z*sin(latitude), z*cos(latitude)-meridian*sin(latitude))
  }
  const anomaly = (357.52911 + .98560028*days)*rad
  const lon = (280.459 + .98564736*days + 1.915*sin(anomaly) + .020*sin(2*anomaly))*rad
  const au = 1.00014 - .01671*cos(anomaly) - .00014*cos(2*anomaly)
  const sun = local(lon,0).multiplyScalar(149_597_871*au)
  return { days, anomaly, local, sun }
}

// Convert a geocentric vector in km to an apparent disc at the harbour.
// Rotate the lunar lighting vector with the disc to preserve its phase.
export function apparentDisc(body:Vector3, radiusKm:number, sunlight?:Vector3) {
  body.y -= 6375 // observer offset, essential for lunar parallax
  const radius = Math.asin(radiusKm/body.length())
  const direction = body.normalize()
  const geometricAltitude = Math.atan2(direction.y,Math.hypot(direction.x,direction.z))
  // Bennett refraction at the upper limb. Near the horizon it is about
  // 34 arcminutes. Avoid extrapolating it deep into twilight.
  // https://aa.usno.navy.mil/faq/RST_defs
  const h = Math.max(0,(geometricAltitude+radius)/rad+34/60)
  const nearSky = Math.min(1,Math.max(0,2+geometricAltitude/rad))
  const bend = nearSky*Math.max(0,rad/60/Math.tan(rad*(h+7.31/(h+4.4))))
  const right = new Vector3(-direction.z,0,direction.x).normalize()
  direction.applyAxisAngle(right,bend)
  sunlight?.applyAxisAngle(right,bend)
  return { direction, radius, geometricAltitude, altitude:geometricAltitude+bend }
}

/** Radians. Sunrise/set occurs at altitude + radius = 0. Twilight uses geometricAltitude. */
export function hongKongSun(ms:number) {
  return apparentDisc(skyCoordinates(ms).sun,695_700)
}
