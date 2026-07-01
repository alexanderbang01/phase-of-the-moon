import SunCalc from 'suncalc'

export const SYNODIC_MONTH = 29.530588853
const MOON_RADIUS_KM = 1737.4

export interface MoonTimesInfo {
  rise: Date | null
  set: Date | null
  alwaysUp: boolean
  alwaysDown: boolean
}

export interface Report {
  date: Date
  lat: number
  lon: number
  /** Illuminated fraction of the disc, 0–1. */
  fraction: number
  /** Lunation phase, 0 = new, 0.5 = full, 0–1. */
  phase: number
  phaseName: string
  waxing: boolean
  /** Days since new moon. */
  ageDays: number
  distanceKm: number
  /** Apparent semi-diameter of the disc, radians. */
  semiDiameterRad: number
  /** Topocentric altitude of the Moon, radians. */
  altitudeRad: number
  /** Altitude of the Sun, radians — drives the day/night palette. */
  sunAltitudeRad: number
  /** Selenocentric phase angle: 0 = full, π = new. */
  phaseAngle: number
  /**
   * Position angle of the midpoint of the bright limb, measured from the
   * observer's zenith, positive eastward: χ − q (Meeus), where χ is
   * SunCalc's illumination angle and q the parallactic angle.
   */
  limbAngle: number
  times: MoonTimesInfo
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const asDate = (d: unknown): Date | null =>
  d instanceof Date && !Number.isNaN(d.getTime()) ? d : null

export function phaseName(phase: number): string {
  // Principal phases claim a window of ±half a day of lunation.
  const w = 0.5 / SYNODIC_MONTH
  if (phase < w || phase >= 1 - w) return 'new moon'
  if (phase < 0.25 - w) return 'waxing crescent'
  if (phase < 0.25 + w) return 'first quarter'
  if (phase < 0.5 - w) return 'waxing gibbous'
  if (phase < 0.5 + w) return 'full moon'
  if (phase < 0.75 - w) return 'waning gibbous'
  if (phase < 0.75 + w) return 'last quarter'
  return 'waning crescent'
}

export function report(date: Date, lat: number, lon: number): Report {
  const ill = SunCalc.getMoonIllumination(date)
  const moon = SunCalc.getMoonPosition(date, lat, lon)
  const sun = SunCalc.getPosition(date, lat, lon)
  const raw = SunCalc.getMoonTimes(date, lat, lon) as {
    rise?: Date
    set?: Date
    alwaysUp?: boolean
    alwaysDown?: boolean
  }

  return {
    date,
    lat,
    lon,
    fraction: ill.fraction,
    phase: ill.phase,
    phaseName: phaseName(ill.phase),
    waxing: ill.phase < 0.5,
    ageDays: ill.phase * SYNODIC_MONTH,
    distanceKm: moon.distance,
    semiDiameterRad: Math.asin(MOON_RADIUS_KM / moon.distance),
    altitudeRad: moon.altitude,
    sunAltitudeRad: sun.altitude,
    phaseAngle: Math.acos(clamp(2 * ill.fraction - 1, -1, 1)),
    limbAngle: ill.angle - moon.parallacticAngle,
    times: {
      rise: asDate(raw.rise),
      set: asDate(raw.set),
      alwaysUp: raw.alwaysUp === true,
      alwaysDown: raw.alwaysDown === true,
    },
  }
}
