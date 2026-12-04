import { ApiError, type Api } from './apiTypes'
import { createDemoApi } from './demo/demoApi'
import type { Incident, IncidentDetail, Location, Metrics, Suggestion, User } from './types'

export { ApiError }

/** En la demo pública (GitHub Pages) no hay backend: se usa una API simulada. */
export const DEMO_MODE = import.meta.env.VITE_DEMO === 'true'

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
const TOKEN_KEY = 'reparo.token'

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token: string | null) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* sin almacenamiento: la sesión dura lo que la pestaña */
    }
  },
}

function errorMessage(body: unknown, status: number): string {
  const detail = (body as { detail?: unknown })?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail[0]?.msg) return 'Revisa los datos del formulario'
  return status >= 500 ? 'El servidor no respondió, intenta de nuevo' : 'No se pudo completar la acción'
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor')
  }
  const body = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401) tokenStore.set(null)
    throw new ApiError(res.status, errorMessage(body, res.status))
  }
  return body as T
}

export const fileUrl = (path: string) => (path.startsWith('blob:') ? path : `${BASE}${path}`)

const httpApi: Api = {
  login: (email: string, password: string) =>
    request<{ access_token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>('/api/auth/me'),
  users: (role?: string) => request<User[]>(`/api/users${role ? `?role=${role}` : ''}`),
  locations: () => request<Location[]>('/api/locations'),
  classify: (title: string, description: string, signal?: AbortSignal) =>
    request<Suggestion>('/api/classify', {
      method: 'POST',
      body: JSON.stringify({ title, description }),
      signal,
    }),
  incidents: (params: Record<string, string>) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '')).toString()
    return request<{ items: Incident[]; total: number }>(`/api/incidents${qs ? `?${qs}` : ''}`)
  },
  incident: (id: number) => request<IncidentDetail>(`/api/incidents/${id}`),
  createIncident: (form: FormData) =>
    request<Incident>('/api/incidents', { method: 'POST', body: form }),
  updateIncident: (id: number, changes: Record<string, unknown>) =>
    request<IncidentDetail>(`/api/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }),
  comment: (id: number, message: string) =>
    request<IncidentDetail>(`/api/incidents/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  metrics: () => request<Metrics>('/api/metrics'),
}

export const api: Api = DEMO_MODE ? createDemoApi(() => tokenStore.get()) : httpApi
