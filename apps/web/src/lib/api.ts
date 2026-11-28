/**
 * Client for the Waypad API.
 *
 * The app runs in one of two modes:
 * - live: VITE_API_URL is set at build time (e.g. https://api.example.com/api/v1).
 *   Users sign in and every screen shows their own trips and bookings.
 * - demo: no VITE_API_URL. The built-in Rome/Prague story from src/data/demo.ts.
 */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/+$/, '') || ''
export const isLive = API_URL !== ''

export class ApiError extends Error {
  status: number
  code: string
  details: unknown
  constructor(status: number, code: string, message: string, details: unknown = null) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
  /** first validation message, if the API sent a list */
  get detail() {
    return Array.isArray(this.details) && typeof this.details[0] === 'string' ? (this.details[0] as string) : this.message
  }
}

/* ---------- session (tokens) ---------- */
interface Tokens {
  accessToken: string
  refreshToken: string
  /** epoch ms when the access token expires */
  expiresAt: number
}

const KEY = 'waypad-session'
let tokens: Tokens | null = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null') as Tokens | null
  } catch {
    return null
  }
})()

const listeners = new Set<() => void>()
export const onSessionChange = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const isSignedIn = () => tokens !== null

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: ApiProfile
}

export interface ApiProfile {
  id: string
  email: string
  fullName: string
  language: 'en' | 'tr' | 'nl'
  homeCity: string | null
  forwardAddress: string
}

function saveTokens(t: Tokens | null) {
  tokens = t
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage unavailable: the session lasts until the tab closes */
  }
  listeners.forEach((l) => l())
}

const fromAuth = (r: AuthResponse): Tokens => ({
  accessToken: r.accessToken,
  refreshToken: r.refreshToken,
  expiresAt: Date.now() + r.expiresIn * 1000,
})

/* ---------- requests ---------- */
interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  form?: FormData
  auth?: boolean
}

async function send(path: string, { method = 'GET', body, form, auth = true }: Options): Promise<Response> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (auth && tokens) headers.authorization = `Bearer ${tokens.accessToken}`
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Waypad could not be reached. Check your connection and try again.')
  }
}

// Only one refresh at a time: parallel requests that all get a 401 share it.
let refreshing: Promise<boolean> | null = null
async function refresh(): Promise<boolean> {
  if (!tokens) return false
  refreshing ??= (async () => {
    try {
      const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken: tokens!.refreshToken }, auth: false })
      if (!res.ok) {
        saveTokens(null)
        return false
      }
      saveTokens(fromAuth((await res.json()) as AuthResponse))
      return true
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  // refresh a little before the access token runs out
  if (opts.auth !== false && tokens && tokens.expiresAt - Date.now() < 30_000) await refresh()
  let res = await send(path, opts)
  if (res.status === 401 && opts.auth !== false && tokens && (await refresh())) res = await send(path, opts)
  if (res.status === 401 && opts.auth !== false) saveTokens(null)
  if (!res.ok) {
    let err: { code?: string; message?: string; details?: unknown } = {}
    try {
      err = await res.json()
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, err.code ?? 'ERROR', err.message ?? `Request failed (${res.status})`, err.details ?? null)
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

/* ---------- auth ---------- */
export interface Consents {
  product_analytics?: boolean
  personalisation?: boolean
  marketing?: boolean
  ai_processing?: boolean
}

export async function signIn(email: string, password: string) {
  const r = await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false })
  saveTokens(fromAuth(r))
  return r.user
}

export async function signUp(input: { email: string; password: string; fullName: string; consents: Consents }) {
  const r = await api<AuthResponse>('/auth/register', { method: 'POST', body: { ...input, language: 'en' }, auth: false })
  saveTokens(fromAuth(r))
  return r.user
}

export async function signOut() {
  const t = tokens
  saveTokens(null)
  if (t) await send('/auth/logout', { method: 'POST', body: { refreshToken: t.refreshToken }, auth: false }).catch(() => undefined)
}
