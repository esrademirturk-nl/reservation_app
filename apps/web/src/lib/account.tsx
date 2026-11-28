import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { isLive, isSignedIn, onSessionChange } from './api'
import { clearAccount, loadAccount } from './live'
import { notifyChanged } from './store'

type State = 'loading' | 'signedOut' | 'ready' | 'error'

interface Account {
  state: State
  error: string | null
  /** load the user's data again after a change (new trip, new booking…) */
  reload: () => Promise<void>
}

const Ctx = createContext<Account>({ state: 'ready', error: null, reload: async () => {} })
export const useAccount = () => useContext(Ctx)

/** Live mode only: keeps the signed-in user's data loaded. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(isLive && isSignedIn() ? 'loading' : 'signedOut')
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!isLive || !isSignedIn()) return
    try {
      await loadAccount()
      setError(null)
      setState('ready')
      notifyChanged()
    } catch (e) {
      if (!isSignedIn()) return // the session ended; the listener below handles it
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setState('error')
    }
  }, [])

  useEffect(() => {
    if (!isLive) return
    // first load after a page refresh
    // oxlint-disable-next-line react/set-state-in-effect
    if (isSignedIn()) void reload()
    return onSessionChange(() => {
      if (isSignedIn()) return
      clearAccount()
      notifyChanged()
      setState('signedOut')
    })
  }, [reload])

  return <Ctx.Provider value={{ state, error, reload }}>{children}</Ctx.Provider>
}
