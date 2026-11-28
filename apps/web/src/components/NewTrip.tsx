import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useAccount } from '../lib/account'
import type { ApiTrip } from '../lib/live'
import { cityInfo, PHOTO_CREDIT } from '../lib/cityPhoto'

/* any "New trip" button opens the same form (live mode) */
const Ctx = createContext<() => void>(() => {})
export const useNewTrip = () => useContext(Ctx)

export function NewTripProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Ctx.Provider value={() => setOpen(true)}>
      {children}
      {open && <NewTripModal onClose={() => setOpen(false)} />}
    </Ctx.Provider>
  )
}

const COUNTRIES: [string, string][] = [
  ['AT', 'Austria'], ['BE', 'Belgium'], ['HR', 'Croatia'], ['CZ', 'Czechia'], ['DK', 'Denmark'], ['FI', 'Finland'],
  ['FR', 'France'], ['DE', 'Germany'], ['GR', 'Greece'], ['HU', 'Hungary'], ['IS', 'Iceland'], ['IE', 'Ireland'],
  ['IT', 'Italy'], ['LU', 'Luxembourg'], ['MT', 'Malta'], ['NL', 'Netherlands'], ['NO', 'Norway'], ['PL', 'Poland'],
  ['PT', 'Portugal'], ['ES', 'Spain'], ['SE', 'Sweden'], ['CH', 'Switzerland'], ['TR', 'Türkiye'], ['GB', 'United Kingdom'],
  ['US', 'United States'],
]

/** Popular cities: picking one fills in the country and puts the trip on the map. */
const CITIES: Record<string, { cc: string; lat: number; lon: number }> = {
  amsterdam: { cc: 'NL', lat: 52.37, lon: 4.9 }, athens: { cc: 'GR', lat: 37.98, lon: 23.73 },
  barcelona: { cc: 'ES', lat: 41.39, lon: 2.17 }, berlin: { cc: 'DE', lat: 52.52, lon: 13.4 },
  brussels: { cc: 'BE', lat: 50.85, lon: 4.35 }, budapest: { cc: 'HU', lat: 47.5, lon: 19.04 },
  copenhagen: { cc: 'DK', lat: 55.68, lon: 12.57 }, dublin: { cc: 'IE', lat: 53.35, lon: -6.26 },
  florence: { cc: 'IT', lat: 43.77, lon: 11.26 }, gothenburg: { cc: 'SE', lat: 57.71, lon: 11.97 },
  istanbul: { cc: 'TR', lat: 41.01, lon: 28.98 }, lisbon: { cc: 'PT', lat: 38.72, lon: -9.14 },
  london: { cc: 'GB', lat: 51.51, lon: -0.13 }, madrid: { cc: 'ES', lat: 40.42, lon: -3.7 },
  milan: { cc: 'IT', lat: 45.46, lon: 9.19 }, munich: { cc: 'DE', lat: 48.14, lon: 11.58 },
  oslo: { cc: 'NO', lat: 59.91, lon: 10.75 }, paris: { cc: 'FR', lat: 48.86, lon: 2.35 },
  prague: { cc: 'CZ', lat: 50.08, lon: 14.44 }, rome: { cc: 'IT', lat: 41.9, lon: 12.5 },
  stockholm: { cc: 'SE', lat: 59.33, lon: 18.07 }, venice: { cc: 'IT', lat: 45.44, lon: 12.32 },
  vienna: { cc: 'AT', lat: 48.21, lon: 16.37 }, zurich: { cc: 'CH', lat: 47.37, lon: 8.54 },
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const input = 'w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-link'

export function NewTripModal({ onClose }: { onClose: () => void }) {
  const [city, setCity] = useState('')
  const [cc, setCc] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [travelers, setTravelers] = useState('1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { reload } = useAccount()
  const navigate = useNavigate()

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const pickCity = (v: string) => {
    setCity(v)
    const known = CITIES[v.trim().toLowerCase()]
    if (known) setCc(known.cc)
    if (known) void cityInfo(v) // start loading the photo while the rest of the form is filled in
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (end < start) return setError('The trip has to end on or after the day it starts.')
    setBusy(true)
    setError(null)
    const known = CITIES[city.trim().toLowerCase()]
    // a photo of the city for the trip's hero image (and coordinates for cities not in the list)
    const info = await cityInfo(city)
    const coords = known ?? (info.lat !== undefined && info.lon !== undefined ? { lat: info.lat, lon: info.lon } : undefined)
    try {
      const t = await api<ApiTrip>('/trips', {
        method: 'POST',
        body: {
          city: city.trim(),
          countryCode: cc,
          country: COUNTRIES.find(([c]) => c === cc)?.[1],
          ...(coords ? { lat: coords.lat, lon: coords.lon } : {}),
          ...(info.photo ? { coverPhotoUrl: info.photo, coverPhotoCredit: PHOTO_CREDIT } : {}),
          startDate: start,
          endDate: end,
          travelers: Number(travelers) || 1,
        },
      })
      await reload()
      onClose()
      navigate(`/trips/${t.id}`)
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'CITY_UNKNOWN' ? `We couldn't find “${city.trim()}”. Check the spelling (in English, e.g. Munich) and try again.` : err instanceof ApiError ? err.detail : 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6" onMouseDown={onClose}>
      <form onSubmit={submit} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="New trip" className="w-full max-w-[480px] rounded-t-2xl bg-surface shadow-card sm:rounded-2xl">
        <header className="flex items-center border-b border-line px-5 py-4">
          <h2 className="text-lg font-extrabold text-ink">New trip</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="ml-auto grid size-9 place-items-center rounded-lg text-muted hover:bg-tint hover:text-ink"><X size={18} /></button>
        </header>
        <div className="grid grid-cols-2 gap-3 p-5">
          <label className="col-span-2 flex flex-col gap-1.5 text-xs font-bold text-muted sm:col-span-1">
            City
            <input required list="waypad-cities" maxLength={80} value={city} onChange={(e) => pickCity(e.target.value)} placeholder="e.g. Rome" className={input} />
            <datalist id="waypad-cities">{Object.keys(CITIES).map((c) => <option key={c} value={cap(c)} />)}</datalist>
          </label>
          <label className="col-span-2 flex flex-col gap-1.5 text-xs font-bold text-muted sm:col-span-1">
            Country
            <select required value={cc} onChange={(e) => setCc(e.target.value)} className={input}>
              <option value="" disabled>Choose…</option>
              {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
            From
            <input type="date" required value={start} onChange={(e) => setStart(e.target.value)} className={input} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
            To
            <input type="date" required min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} className={input} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
            Travellers
            <input type="number" min={1} max={20} value={travelers} onChange={(e) => setTravelers(e.target.value)} className={input} />
          </label>
          {error && <p role="alert" className="col-span-2 rounded-xl bg-highlight-soft px-3 py-2 text-sm font-semibold text-error">{error}</p>}
        </div>
        <footer className="flex justify-end gap-3 border-t border-line px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-bold text-muted hover:text-ink">Cancel</button>
          <button disabled={busy} className="rounded-xl bg-highlight px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50">{busy ? 'Creating…' : 'Create trip'}</button>
        </footer>
      </form>
    </div>
  )
}
