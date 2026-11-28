/**
 * A photo and coordinates for any city, from Wikipedia's page summary
 * (https://en.wikipedia.org/api/rest_v1/ — free, no key, allows browser requests).
 * The picture is the main image of the city's Wikipedia article, hosted on Wikimedia Commons.
 */
export interface CityInfo {
  photo?: string
  lat?: number
  lon?: number
}

interface Img {
  source: string
  width: number
}
interface Summary {
  type?: string
  thumbnail?: Img
  originalimage?: Img
  coordinates?: { lat: number; lon: number }
}

export const PHOTO_CREDIT = 'Wikimedia Commons'

/** Wide enough for the hero, small enough to load quickly. */
const WIDTH = 1600

const pick = (s: Summary): string | undefined => {
  const o = s.originalimage
  const t = s.thumbnail
  if (o && o.width <= WIDTH) return o.source
  // Wikimedia thumbnails can be asked for in any width: …/320px-Name.jpg → …/1600px-Name.jpg
  if (t && /\/\d+px-[^/]+$/.test(t.source)) return t.source.replace(/\/\d+px-([^/]+)$/, `/${WIDTH}px-$1`)
  return o?.source ?? t?.source
}

const cache = new Map<string, Promise<CityInfo>>()

async function load(city: string): Promise<CityInfo> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 5000)
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(city.replace(/ /g, '_'))}?redirect=true`, { signal: ctrl.signal })
    if (!res.ok) return {}
    const s = (await res.json()) as Summary
    if (s.type === 'disambiguation') return {}
    const photo = pick(s)
    return {
      photo: photo?.startsWith('https://') ? photo : undefined,
      lat: s.coordinates?.lat,
      lon: s.coordinates?.lon,
    }
  } catch {
    return {} // offline, blocked or slow: the trip simply keeps the gradient
  } finally {
    window.clearTimeout(timer)
  }
}

/** Never throws; an unknown city gives {}. */
export function cityInfo(city: string): Promise<CityInfo> {
  const key = city.trim().toLowerCase()
  if (!key) return Promise.resolve({})
  if (!cache.has(key)) cache.set(key, load(city.trim()))
  return cache.get(key)!
}
