import './fonts.css'
import './style.css'
import { report, type Report } from './astronomy'
import { renderMoon } from './render'
import {
  capitalize,
  formatAltitude,
  formatArc,
  formatCoords,
  formatDateline,
  formatTime,
  groupedInt,
  litDirectionWord,
  ordinal,
} from './format'
import { loadFix, parseCoords, requestGeo, saveFix, type Fix } from './locate'

const ROWS = 31
const REF_FONT_PX = 100
const GREENWICH = { lat: 51.4779, lon: -0.0015 }

const $ = (id: string) => document.getElementById(id) as HTMLElement

const pre = $('moon') as HTMLPreElement
const plate = $('plate')
const caption = $('caption-text')
const srDesc = $('sr-desc')
const notice = $('notice')
const form = $('fix') as HTMLFormElement
const coordsInput = $('coords') as HTMLInputElement
const whereBtn = $('dateline-where') as HTMLButtonElement
const whenEl = $('dateline-when')
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')

let fix: Fix | null = loadFix()
let provisional = fix === null
let place = fix ?? { ...GREENWICH }
let cell = { w: 60, h: 95 } // px per glyph at REF_FONT_PX; remeasured below
let lastReport: Report | null = null
let lastCols = 0

function measureCell(): void {
  const probe = document.createElement('pre')
  probe.className = 'moon-art'
  probe.style.cssText = `position:absolute;left:-9999px;top:0;visibility:hidden;font-size:${REF_FONT_PX}px;`
  probe.textContent = Array.from({ length: 10 }, () => 'M'.repeat(10)).join('\n')
  document.body.appendChild(probe)
  const r = probe.getBoundingClientRect()
  probe.remove()
  if (r.width > 0 && r.height > 0) {
    cell = { w: r.width / 10, h: r.height / 10 }
  }
}

function fitMoon(): void {
  if (!lastCols) return
  const availW = plate.clientWidth
  const availH = Math.max(220, window.innerHeight * 0.64)
  const scale = Math.min(availW / (lastCols * cell.w), availH / (ROWS * cell.h))
  pre.style.fontSize = `${(REF_FONT_PX * scale).toFixed(2)}px`
}

function drawMoon(r: Report): void {
  const frame = renderMoon({
    rows: ROWS,
    cellAspect: cell.w / cell.h,
    phaseAngle: r.phaseAngle,
    limbAngle: r.limbAngle,
  })
  pre.textContent = frame.text
  lastCols = frame.cols
  fitMoon()
}

function riseSetText(r: Report): { rise: string; set: string } {
  const t = r.times
  if (t.alwaysUp) return { rise: '—', set: 'does not set' }
  if (t.alwaysDown) return { rise: 'does not rise', set: '—' }
  return {
    rise: t.rise ? formatTime(t.rise) : '—',
    set: t.set ? formatTime(t.set) : '—',
  }
}

function describe(r: Report): { short: string; long: string } {
  const pct = Math.round(r.fraction * 100)
  const dir = litDirectionWord(r.limbAngle)
  const alt = Math.round(Math.abs(r.altitudeRad) * (180 / Math.PI))
  const horizon =
    r.altitudeRad >= 0
      ? `${alt} degrees above the horizon`
      : `${alt} degrees below the horizon`
  return {
    short: `The Moon: ${r.phaseName}, ${pct} per cent illuminated, lit toward ${dir}.`,
    long:
      `${capitalize(r.phaseName)}. ${pct} per cent of the disc is illuminated, ` +
      `${r.ageDays.toFixed(1)} days since new moon, ` +
      `${groupedInt(r.distanceKm)} kilometres distant, currently ${horizon}. ` +
      `The sunlit limb faces ${dir}.`,
  }
}

function update(): void {
  const now = new Date()
  const r = report(now, place.lat, place.lon)
  lastReport = r

  // Palette tracks the visitor's real sky; stay on paper while position is assumed.
  const night = !provisional && r.sunAltitudeRad < 0
  document.documentElement.classList.toggle('night', night)
  requestAnimationFrame(() => {
    if (themeMeta) themeMeta.content = getComputedStyle(document.body).backgroundColor
  })

  drawMoon(r)

  const rs = riseSetText(r)
  $('d-fraction').textContent = r.fraction >= 0.9995 ? '1.000' : r.fraction.toFixed(3)
  $('d-age').textContent = `${r.ageDays.toFixed(1)} d`
  $('d-distance').textContent = `${groupedInt(r.distanceKm)} km`
  $('d-semidiam').textContent = formatArc(r.semiDiameterRad)
  $('d-rise').textContent = rs.rise
  $('d-set').textContent = rs.set
  $('d-altitude').textContent = `${formatAltitude(r.altitudeRad)} · ${
    r.altitudeRad >= 0 ? 'risen' : 'set'
  }`

  const day = Math.min(30, Math.floor(r.ageDays) + 1)
  caption.textContent = `${capitalize(r.phaseName)}, the ${ordinal(day)} day of the lunation.`

  whenEl.textContent = formatDateline(now)
  whereBtn.textContent = provisional
    ? 'Greenwich, assumed'
    : formatCoords(place.lat, place.lon)

  const d = describe(r)
  pre.setAttribute('aria-label', d.short)
  srDesc.textContent = d.long

  plate.classList.toggle('is-provisional', provisional)
}

function setNotice(text: string | null): void {
  notice.textContent = text ?? ''
  notice.hidden = text === null
}

function showForm(): void {
  form.hidden = false
  if (!provisional) coordsInput.value = `${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}`
}

function adopt(newFix: Fix): void {
  fix = newFix
  place = newFix
  provisional = false
  saveFix(newFix)
  form.hidden = true
  setNotice(null)
  update()
}

async function locateByDevice(interactive: boolean): Promise<void> {
  try {
    const p = await requestGeo()
    adopt({ ...p, source: 'geo' })
  } catch {
    if (provisional) {
      setNotice('No position given. Enter one —')
      showForm()
    } else if (interactive) {
      setNotice('The device would not say. Enter a position —')
      showForm()
    }
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault()
  const parsed = parseCoords(coordsInput.value)
  if (!parsed) {
    setNotice('Unreadable. Decimal degrees: 51.48, −0.00 — or 51.48 N, 0.00 W.')
    return
  }
  adopt({ ...parsed, source: 'manual' })
})

whereBtn.addEventListener('click', () => {
  form.hidden = !form.hidden
  if (!form.hidden) {
    showForm()
    coordsInput.focus()
  }
})

$('use-geo').addEventListener('click', () => {
  void locateByDevice(true)
})

window.addEventListener('resize', () => requestAnimationFrame(fitMoon))

document.fonts?.ready.then(() => {
  // Real metrics arrive with the webfont; re-measure and re-rasterize.
  measureCell()
  if (lastReport) drawMoon(lastReport)
})

setInterval(() => {
  if (!document.hidden) update()
}, 60_000)

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) update()
})

// First paint: draw at once with whatever we know.
measureCell()
update()

if (provisional) {
  setNotice('Awaiting a position — the browser will ask. Reckoned meanwhile for the meridian of Greenwich.')
  void locateByDevice(false)
} else {
  setNotice(null)
  // Refresh a stored device fix quietly; permission was granted before.
  if (fix?.source === 'geo') void locateByDevice(false)
}

// Let the dusk crossfade run only after first paint has settled.
requestAnimationFrame(() =>
  requestAnimationFrame(() => document.documentElement.classList.add('theme-anim')),
)
