/**
 * Rasterizes the Moon as a lit sphere into a block of monospace glyphs.
 *
 * Screen frame: x to the right, y toward the zenith (up). The bright limb
 * points along (−sin χz, cos χz) where χz is the zenith angle of the bright
 * limb — position angles run from the zenith positive toward the east, and
 * on the observer's view of the sky east is counterclockwise from up.
 * The light vector starts at the viewer (full moon) and is tipped away by
 * the phase angle toward the bright limb.
 */

export interface MoonFrame {
  text: string
  cols: number
  rows: number
}

export interface RenderOptions {
  rows: number
  /** Rendered cell width / cell height (≈0.6 for IBM Plex Mono at lh 0.95). */
  cellAspect: number
  /** Phase angle, radians: 0 = full, π = new. */
  phaseAngle: number
  /** Zenith angle of the bright limb, radians (χ − q). */
  limbAngle: number
}

const LIT = '@'
const LIT_EDGE = '%'
const DUSK = ':'
const DARK = '·'

/** Deterministic per-cell hash so the stipple doesn't shimmer between redraws. */
function mottled(i: number, j: number): boolean {
  const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
  return h - Math.floor(h) < 0.11
}

export function renderMoon(o: RenderOptions): MoonFrame {
  const { rows, cellAspect, phaseAngle, limbAngle } = o
  let cols = Math.round(rows / cellAspect)
  if (cols % 2 === 0) cols += 1

  // Disc radius = 1; one row of cells spans 2/rows in y, and each cell is
  // cellAspect times as wide as it is tall — the aspect correction that
  // keeps the disc circular.
  const step = 2 / rows
  const bx = -Math.sin(limbAngle)
  const by = Math.cos(limbAngle)
  const sp = Math.sin(phaseAngle)
  const cp = Math.cos(phaseAngle)
  const Lx = sp * bx
  const Ly = sp * by
  const Lz = cp

  // Terminator half-width in n·L units — roughly one cell, tuned by eye.
  const band = 1.15 * step

  const lines: string[] = []
  for (let j = 0; j < rows; j++) {
    const y = ((rows - 1) / 2 - j) * step
    let line = ''
    for (let i = 0; i < cols; i++) {
      const x = (i - (cols - 1) / 2) * step * cellAspect
      const r2 = x * x + y * y
      if (r2 > 1) {
        line += ' '
        continue
      }
      const nz = Math.sqrt(1 - r2)
      const d = x * Lx + y * Ly + nz * Lz
      if (d >= band) line += mottled(i, j) ? LIT_EDGE : LIT
      else if (d >= 0) line += LIT_EDGE
      else if (d >= -band) line += DUSK
      else line += DARK
    }
    lines.push(line.replace(/\s+$/, ''))
  }
  return { text: lines.join('\n'), cols, rows }
}
