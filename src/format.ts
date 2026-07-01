const THIN_SPACE = ' '
const MINUS = '−'

const pad2 = (n: number) => String(n).padStart(2, '0')

const DEG = 180 / Math.PI

/** 384402 → "384 402" (thin-space groups, ephemeris style). */
export function groupedInt(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, THIN_SPACE)
}

/** Degrees–minutes with hemisphere letter: "51°28′ N". */
function dmPart(value: number, posLetter: string, negLetter: string): string {
  const letter = value >= 0 ? posLetter : negLetter
  const abs = Math.abs(value)
  let deg = Math.floor(abs)
  let min = Math.round((abs - deg) * 60)
  if (min === 60) {
    deg += 1
    min = 0
  }
  return `${deg}°${pad2(min)}′ ${letter}`
}

export function formatCoords(lat: number, lon: number): string {
  return `${dmPart(lat, 'N', 'S')} · ${dmPart(lon, 'E', 'W')}`
}

/** Altitude in the old ephemeris notation, decimal after the degree sign: "+34°.2". */
export function formatAltitude(rad: number): string {
  const deg = rad * DEG
  const sign = deg < 0 ? MINUS : '+'
  const abs = Math.abs(deg)
  let whole = Math.floor(abs)
  let tenth = Math.round((abs - whole) * 10)
  if (tenth === 10) {
    whole += 1
    tenth = 0
  }
  return `${sign}${whole}°.${tenth}`
}

/** Semi-diameter as arcminutes and seconds: "15′41″". */
export function formatArc(rad: number): string {
  const totalSec = rad * DEG * 3600
  let min = Math.floor(totalSec / 60)
  let sec = Math.round(totalSec % 60)
  if (sec === 60) {
    min += 1
    sec = 0
  }
  return `${min}′${pad2(sec)}″`
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
}

function tzName(d: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZoneName: 'shortOffset',
    }).formatToParts(d)
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? ''
  } catch {
    return ''
  }
}

/** "Tuesday 1 July 2026 · 21:42 GMT+2" — set in uppercase by the CSS. */
export function formatDateline(d: Date): string {
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'long' })
  const month = d.toLocaleDateString('en-GB', { month: 'long' })
  const tz = tzName(d)
  return `${weekday} ${d.getDate()} ${month} ${d.getFullYear()} · ${formatTime(d)}${tz ? ' ' + tz : ''}`
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!)
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const OCTANTS = [
  'above',
  'the upper right',
  'the right',
  'the lower right',
  'below',
  'the lower left',
  'the left',
  'the upper left',
] as const

/** Which way the sunlit limb faces on screen, in words, from the limb angle. */
export function litDirectionWord(limbAngle: number): string {
  const bx = -Math.sin(limbAngle)
  const by = Math.cos(limbAngle)
  const deg = ((Math.atan2(bx, by) * DEG) % 360 + 360) % 360
  return OCTANTS[Math.round(deg / 45) % 8]!
}
