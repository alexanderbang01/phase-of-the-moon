export interface Fix {
  lat: number
  lon: number
  source: 'geo' | 'manual'
}

const KEY = 'phase-of-the-moon:fix'

export function loadFix(): Fix | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<Fix>
    if (
      typeof v.lat === 'number' &&
      typeof v.lon === 'number' &&
      Math.abs(v.lat) <= 90 &&
      Math.abs(v.lon) <= 180 &&
      (v.source === 'geo' || v.source === 'manual')
    ) {
      return { lat: v.lat, lon: v.lon, source: v.source }
    }
  } catch {
    /* storage unavailable — carry on without */
  }
  return null
}

export function saveFix(fix: Fix): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(fix))
  } catch {
    /* storage unavailable — carry on without */
  }
}

/**
 * Accepts decimal degrees, optionally with °, hemisphere letters, or a
 * Unicode minus: "51.48, -0.0" · "51.48 N, 0.00 W" · "−33.9 151.2".
 */
export function parseCoords(input: string): { lat: number; lon: number } | null {
  const s = input.replace(/−/g, '-').trim()
  const m = s.match(
    /^([+-]?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?[\s,;/]+([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?$/i,
  )
  if (!m) return null
  let lat = parseFloat(m[1]!)
  let lon = parseFloat(m[3]!)
  if (m[2]?.toUpperCase() === 'S') lat = -Math.abs(lat)
  if (m[2]?.toUpperCase() === 'N') lat = Math.abs(lat)
  if (m[4]?.toUpperCase() === 'W') lon = -Math.abs(lon)
  if (m[4]?.toUpperCase() === 'E') lon = Math.abs(lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  return { lat, lon }
}

export function requestGeo(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('geolocation unavailable'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    )
  })
}
