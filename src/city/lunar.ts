import { apparentDisc, skyCoordinates } from './solar.ts'

const rad = Math.PI / 180
const { sin, cos } = Math

/** Low-precision apparent Moon for the harbour sky. Angles are in radians. */
export function hongKongMoon(ms:number) {
  const {days:d, anomaly:M, local, sun} = skyCoordinates(ms)
  // Leading periodic terms of the ELP lunar series (Meeus, chapter 47).
  // Mean longitude, elongation, solar/lunar anomalies and latitude argument.
  const L = (218.31645 + 13.17639648*d)*rad
  const D = (297.85019 + 12.19074912*d)*rad
  const m = (134.96340 + 13.06499295*d)*rad
  const F = (93.27210 + 13.22935024*d)*rad
  const lon = L + rad*(
    6.289*sin(m) + 1.274*sin(2*D-m) + .658*sin(2*D) + .214*sin(2*m)
    - .185*sin(M) - .114*sin(2*F) + .059*sin(2*D-2*m) + .057*sin(2*D-M-m)
    + .053*sin(2*D+m) + .046*sin(2*D-M) - .041*sin(M-m) - .035*sin(D)
    - .030*sin(M+m) + .015*sin(2*D-2*F) - .013*sin(m+2*F) + .011*sin(m-2*F))
  const lat = rad*(
    5.128*sin(F) + .281*sin(m+F) + .278*sin(m-F) + .173*sin(2*D-F)
    + .055*sin(2*D-m+F) + .046*sin(2*D-m-F) + .033*sin(2*D+F) + .017*sin(2*m+F))
  const km = 385001 - 20905*cos(m) - 3699*cos(2*D-m) - 2956*cos(2*D) - 570*cos(2*m)

  const moon = local(lon,lat).multiplyScalar(km)
  const sunlight = sun.sub(moon).normalize()
  const { direction, radius } = apparentDisc(moon,1737.4,sunlight)
  const fraction = (1-direction.dot(sunlight))*.5
  return { direction, sunlight, radius, fraction }
}
