import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, signIn, signUp, type Consents } from '../lib/api'
import { useAccount } from '../lib/account'

const input = 'w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-[15px] font-semibold text-ink outline-none focus:border-link'

/** Optional choices at sign-up. All off by default: the user opts in (GDPR). */
const CHOICES: { id: keyof Consents; title: string; text: string }[] = [
  { id: 'personalisation', title: 'Personal suggestions', text: 'Use my trips and preferences to suggest places that fit me.' },
  { id: 'ai_processing', title: 'Read bookings with AI', text: 'Let an AI model read uploaded confirmations to fill in the details.' },
  { id: 'product_analytics', title: 'Help improve Waypad', text: 'Share how I use the app, without my name or email.' },
  { id: 'marketing', title: 'News and tips', text: 'Send me occasional emails about new features.' },
]

function Shell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-[440px]">
        <img src={`${import.meta.env.BASE_URL}waypad-logo-light.png`} alt="Waypad" className="mx-auto mb-8 h-8 w-auto dark:hidden" />
        <img src={`${import.meta.env.BASE_URL}waypad-logo-dark.png`} alt="Waypad" className="mx-auto mb-8 hidden h-8 w-auto dark:block" />
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">{sub}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

const message = (e: unknown) => (e instanceof ApiError ? e.detail : 'Something went wrong. Please try again.')

export function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { reload } = useAccount()
  const navigate = useNavigate()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
      await reload()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'Email or password is not correct.' : message(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell title="Welcome back" sub="Sign in to see your trips and bookings.">
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          Password
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        </label>
        {error && <p role="alert" className="rounded-xl bg-highlight-soft px-3 py-2 text-sm font-semibold text-error">{error}</p>}
        <button disabled={busy} className="rounded-xl bg-highlight py-3 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-50">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        New to Waypad? <Link to="/signup" className="font-bold text-link">Create an account</Link>
      </p>
    </Shell>
  )
}

export function SignUp() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [consents, setConsents] = useState<Consents>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { reload } = useAccount()
  const navigate = useNavigate()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signUp({ fullName: fullName.trim(), email, password, consents })
      await reload()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? 'An account with this email already exists. Try signing in.' : message(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell title="Create your account" sub="All your travel bookings in one place. Free.">
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          Full name
          <input required maxLength={120} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          Password
          <input type="password" required minLength={8} pattern=".*\d.*" title="At least 8 characters, including a number" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          <span className="font-semibold">At least 8 characters, including a number.</span>
        </label>

        <fieldset className="flex flex-col gap-2 rounded-xl border border-line p-4">
          <legend className="px-1 text-xs font-bold text-muted">Your choices (you can change them later)</legend>
          {CHOICES.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" checked={!!consents[c.id]} onChange={(e) => setConsents({ ...consents, [c.id]: e.target.checked })} className="mt-1 size-4 accent-[var(--color-primary)]" />
              <span>
                <span className="block font-bold text-ink">{c.title}</span>
                <span className="block text-xs text-muted">{c.text}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {error && <p role="alert" className="rounded-xl bg-highlight-soft px-3 py-2 text-sm font-semibold text-error">{error}</p>}
        <button disabled={busy} className="rounded-xl bg-highlight py-3 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-50">
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account? <Link to="/signin" className="font-bold text-link">Sign in</Link>
      </p>
    </Shell>
  )
}
