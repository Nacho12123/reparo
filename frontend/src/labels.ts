import type { Category, Priority, Role, Status } from './types'

export const CATEGORY_LABEL: Record<Category, string> = {
  electrico: 'Eléctrico',
  sanitario: 'Sanitario',
  mobiliario: 'Mobiliario',
  tecnologia: 'Tecnología',
  estructura: 'Estructura',
  climatizacion: 'Climatización',
  seguridad: 'Seguridad',
  aseo: 'Aseo',
  otro: 'Otro',
}

export const PRIORITY_LABEL: Record<Priority, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
  critica: 'Crítica',
}

export const STATUS_LABEL: Record<Status, string> = {
  abierta: 'Abierta',
  asignada: 'Asignada',
  en_progreso: 'En progreso',
  resuelta: 'Resuelta',
  cerrada: 'Cerrada',
}

export const ROLE_LABEL: Record<Role, string> = {
  reporter: 'Docente',
  technician: 'Mantención',
  admin: 'Administración',
}

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[]
export const PRIORITIES = Object.keys(PRIORITY_LABEL) as Priority[]
export const STATUSES = Object.keys(STATUS_LABEL) as Status[]

export const isOpen = (s: Status) => s === 'abierta' || s === 'asignada' || s === 'en_progreso'

/** "hace 5 min", "hace 3 h", "hace 2 días" o la fecha si es antigua. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const date = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`)
  const minutes = Math.round((now.getTime() - date.getTime()) / 60000)
  if (minutes < 1) return 'recién'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.round(hours / 24)
  if (days < 14) return `hace ${days} ${days === 1 ? 'día' : 'días'}`
  return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })
}

/** Convierte horas en un texto corto: "45 min", "6 h" o "2,5 días". */
export function formatHours(hours: number | null): string {
  if (hours === null) return '—'
  if (hours < 1) return `${Math.round(hours * 60)} min`
  if (hours < 48) return `${Math.round(hours)} h`
  return `${(hours / 24).toLocaleString('es-CL', { maximumFractionDigits: 1 })} días`
}

/** Número de incidencia con formato de folio: 7 → #007. */
export const folio = (id: number) => `#${String(id).padStart(3, '0')}`
