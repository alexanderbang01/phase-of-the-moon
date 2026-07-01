# The Phase of the Moon

A single-purpose site: the current phase of the Moon as seen from the
visitor's coordinates, rasterized in ASCII, set like a page from a printed
ephemeris. Nothing else.

## Run

```
npm install
npm run dev      # local development
npm run build    # static site in dist/, deployable anywhere (base is relative)
```

Vanilla TypeScript + Vite. One runtime dependency: [SunCalc](https://github.com/mourner/suncalc).

## Fonts

Self-hosted woff2 (latin subsets, via Fontsource builds) in `src/fonts/`,
all under the SIL Open Font License:

- **Spectral** 400 (+ italic) — body serif
- **Spectral SC** 500 — true small caps for the masthead and table labels
- **IBM Plex Mono** 400 — the ASCII art and all numeric columns
  (monospaced digits are tabular by construction)

No CDN is touched at runtime; everything ships from `dist/`.

## Orientation math

The tilt of the terminator is computed, not faked with a hemisphere flip.

1. `SunCalc.getMoonIllumination(date).angle` gives χ, the position angle of
   the midpoint of the bright limb, measured eastward from celestial north.
2. `SunCalc.getMoonPosition(date, lat, lon).parallacticAngle` gives q, the
   position angle of the observer's zenith.
3. The bright limb relative to "up" as the observer stands is **χ − q**
   (Meeus, *Astronomical Algorithms*, ch. 48). On the observer's view of the
   sky, position angles run counterclockwise from up (east is to the left
   when facing the meridian), so the limb direction on screen is
   `(−sin(χ−q), cos(χ−q))` with x right and y up.
4. The disc is shaded as a lit sphere: for each character cell inside the
   disc, `nz = √(1 − nx² − ny²)`; the light vector starts at the viewer and
   is tipped away by the phase angle `i = acos(2·fraction − 1)` toward the
   bright-limb direction; a cell is lit where `n·L > 0`, with a two-glyph
   band at the terminator (`%` and `:`) and a stippled dark side (`·`).
5. Character cells are ~0.6 as wide as they are tall; the rasterizer
   measures the rendered cell and scales the x-step by the true aspect so
   the disc stays circular. It re-measures when the webfont finishes
   loading, and the block is refit to the viewport on resize.

Sign checks (verified against SunCalc directly): a northern-hemisphere
waxing crescent renders lit on the right; the same night from Sydney is
mirrored; from Quito in the evening the crescent is lit from below — the
"wet moon".

## Behaviour

- Renders immediately for the meridian of Greenwich (dimmed, marked
  *assumed*) while the browser asks for a position; falls back to manual
  latitude/longitude entry if refused. A granted or entered fix is kept in
  `localStorage`.
- The palette follows the visitor's real sky: ink on ivory while the Sun is
  up, bone on ink-blue after sunset (Sun altitude < 0 at the fix).
- Everything recomputes quietly once a minute.
- The art carries an `aria-label` and a fuller `sr-only` description;
  `prefers-reduced-motion` disables the dusk crossfade.
