import { bookings, extraDeadlines, otherBookings, pastTrips, trips, user } from '../data/demo'
import type { Booking, BookingType, Trip } from '../data/types'
import { api, type ApiProfile } from './api'
import { cityInfo, PHOTO_CREDIT } from './cityPhoto'
import { notifyChanged } from './store'

/**
 * Live mode: the signed-in user's trips and bookings are loaded from the API into the same
 * arrays the demo uses, so every screen and every computed value (readiness, gaps, deadlines)
 * works unchanged. After any change we simply load again.
 */

export interface ApiTrip {
  id: string
  city: { id: string; name: string; country: string; countryCode: string; lat: number | null; lon: number | null }
  startDate: string
  endDate: string
  travelers: number
  coverPhotoUrl: string | null
  coverPhotoCredit: string | null
}

export interface ApiReservation {
  id: string
  tripId: string | null
  type: BookingType
  title: string
  provider: string
  source: 'booking_com' | 'email' | 'pdf' | 'manual'
  startAt: string
  endAt: string | null
  location: string | null
  ref: string
  priceCents: number
  currency: string
  paid: boolean
  status: 'pending' | 'confirmed' | 'cancelled'
  freeCancellationUntil: string | null
  checkInOpens: string | null
  guests: number | null
  hasPass: boolean
  needsCheck: string[]
  addedAt: string
}

const SOURCE: Record<ApiReservation['source'], Booking['source']> = {
  booking_com: 'Booking.com',
  email: 'Email',
  pdf: 'PDF',
  manual: 'Manual',
}

export const toTrip = (t: ApiTrip): Trip => ({
  id: t.id,
  city: t.city.name,
  country: t.city.country,
  countryCode: t.city.countryCode,
  start: t.startDate,
  end: t.endDate,
  photo: t.coverPhotoUrl ?? '',
  photoCredit: t.coverPhotoCredit ?? '',
  lat: t.city.lat ?? 0,
  lon: t.city.lon ?? 0,
  travelers: t.travelers,
})

export const toBooking = (r: ApiReservation): Booking => ({
  id: r.id,
  tripId: r.tripId ?? 'unsorted',
  type: r.type,
  title: r.title,
  provider: r.provider,
  source: SOURCE[r.source] ?? 'Manual',
  start: r.startAt,
  end: r.endAt ?? undefined,
  location: r.location ?? '',
  ref: r.ref,
  price: r.priceCents / 100,
  paid: r.paid,
  status: r.status,
  freeCancellationUntil: r.freeCancellationUntil ?? undefined,
  checkInOpens: r.checkInOpens ?? undefined,
  guests: r.guests ?? undefined,
  hasPass: r.hasPass,
  needsCheck: r.needsCheck,
  addedAt: localDateTime(r.addedAt),
})

/** "2026-11-28T18:05:00.000Z" → local "2026-11-28T19:05", like the other date-times in the app */
const localDateTime = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

const replace = <T>(target: T[], items: T[]) => {
  target.length = 0
  target.push(...items)
}

export function setProfile(p: ApiProfile) {
  const parts = p.fullName.trim().split(/\s+/)
  Object.assign(user, {
    firstName: parts[0] ?? '',
    fullName: p.fullName,
    email: p.email,
    initials: ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)![0] : '')).toUpperCase(),
    plan: 'Free plan',
    home: p.homeCity ?? '',
    forwardAddress: p.forwardAddress,
  })
}

/** Load (or reload) everything the screens need for the signed-in user. */
export async function loadAccount() {
  const [me, ts, rs] = await Promise.all([
    api<ApiProfile>('/me'),
    api<ApiTrip[]>('/trips?when=all'),
    api<ApiReservation[]>('/reservations'),
  ])
  setProfile(me)
  replace(trips, ts.map(toTrip))
  replace(bookings, rs.map(toBooking))
  // demo-only extras
  replace(pastTrips, [])
  replace(otherBookings, [])
  replace(extraDeadlines, [])
  void addMissingPhotos(ts)
}

/**
 * Trips created before photos existed (or whose city had no photo at the time) get one now:
 * shown right away and saved to the trip so it is there next time.
 */
async function addMissingPhotos(ts: ApiTrip[]) {
  const missing = ts.filter((t) => !t.coverPhotoUrl || t.city.lat === null)
  await Promise.all(
    missing.map(async (t) => {
      const info = await cityInfo(t.city.name)
      const trip = trips.find((x) => x.id === t.id)
      if (!trip) return
      if (!trip.lat && !trip.lon && info.lat !== undefined && info.lon !== undefined) Object.assign(trip, { lat: info.lat, lon: info.lon })
      if (!t.coverPhotoUrl && info.photo) {
        Object.assign(trip, { photo: info.photo, photoCredit: PHOTO_CREDIT })
        await api(`/trips/${t.id}`, { method: 'PATCH', body: { coverPhotoUrl: info.photo, coverPhotoCredit: PHOTO_CREDIT } }).catch(() => undefined)
      }
    }),
  )
  if (missing.length) notifyChanged()
}

/** Forget the previous user's data (sign-out). */
export function clearAccount() {
  replace(trips, [])
  replace(bookings, [])
  replace(pastTrips, [])
  replace(otherBookings, [])
  replace(extraDeadlines, [])
}
