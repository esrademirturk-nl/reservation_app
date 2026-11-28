import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AppShell } from './components/AppShell'
import { Dashboard } from './pages/Dashboard'
import { Placeholder } from './pages/Placeholder'
import { TripDetail } from './pages/trip/TripDetail'
import { OrderBook } from './pages/trip/OrderBook'
import { MyTrips } from './pages/MyTrips'
import { Wallet } from './pages/Wallet'
import { Suggestions } from './pages/Suggestions'
import { PlaceDetail } from './pages/PlaceDetail'
import { AudioProvider } from './lib/audio'
import { isLive } from './lib/api'
import { AccountProvider, useAccount } from './lib/account'
import { SignIn, SignUp } from './pages/Auth'

/** Live mode: the app is only shown to a signed-in user whose data has loaded. */
function RequireAccount({ children }: { children: ReactNode }) {
  const { state, error, reload } = useAccount()
  const location = useLocation()
  if (!isLive) return children
  if (state === 'signedOut') return <Navigate to="/signin" replace state={{ from: location.pathname }} />
  if (state === 'loading') return <div className="grid min-h-screen place-items-center bg-bg text-sm font-semibold text-muted">Loading your trips…</div>
  if (state === 'error')
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-4 text-center">
        <div>
          <p className="font-bold text-ink">Your trips could not be loaded.</p>
          <p className="mt-1 text-sm text-muted">{error}</p>
          <button onClick={() => void reload()} className="mt-4 rounded-xl bg-highlight px-5 py-2.5 text-sm font-bold text-white">Try again</button>
        </div>
      </div>
    )
  return children
}

/** Signed-in users skip the sign-in pages. */
function GuestOnly({ children }: { children: ReactNode }) {
  const { state } = useAccount()
  return state === 'ready' ? <Navigate to="/" replace /> : children
}

export default function App() {
  return (
    <AudioProvider>
    <AccountProvider>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        {isLive && <Route path="signin" element={<GuestOnly><SignIn /></GuestOnly>} />}
        {isLive && <Route path="signup" element={<GuestOnly><SignUp /></GuestOnly>} />}
        <Route element={<RequireAccount><AppShell /></RequireAccount>}>
          <Route index element={<Dashboard />} />
          <Route path="trips" element={<MyTrips />} />
          <Route path="trips/:tripId" element={<TripDetail tab="overview" />} />
          <Route path="trips/:tripId/plan" element={<TripDetail tab="plan" />} />
          <Route path="trips/:tripId/bookings" element={<TripDetail tab="bookings" />} />
          <Route path="trips/:tripId/documents" element={<TripDetail tab="documents" />} />
          <Route path="trips/:tripId/book" element={<TripDetail tab="book" />} />
          <Route path="trips/:tripId/book/order" element={<OrderBook />} />
          <Route path="places/:placeId" element={<PlaceDetail />} />
          <Route path="wallet" element={<Wallet />} />
          <Route path="suggestions" element={<Suggestions />} />
          <Route path="*" element={<Placeholder title="Not found" design="—" />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </AccountProvider>
    </AudioProvider>
  )
}
