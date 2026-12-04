export type Role = 'reporter' | 'technician' | 'admin'
export type Category =
  | 'electrico'
  | 'sanitario'
  | 'mobiliario'
  | 'tecnologia'
  | 'estructura'
  | 'climatizacion'
  | 'seguridad'
  | 'aseo'
  | 'otro'
export type Priority = 'baja' | 'media' | 'alta' | 'critica'
export type Status = 'abierta' | 'asignada' | 'en_progreso' | 'resuelta' | 'cerrada'

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

export interface Location {
  id: number
  building: string
  name: string
  floor: number
}

export interface Suggestion {
  category: Category
  priority: Priority
  confidence: number
  source: 'ia' | 'reglas'
  reason: string
}

export interface IncidentEvent {
  id: number
  kind: 'created' | 'update' | 'comment'
  message: string
  created_at: string
  user: User
}

export interface Incident {
  id: number
  title: string
  description: string
  category: Category
  priority: Priority
  status: Status
  ai_category: Category | null
  ai_priority: Priority | null
  ai_confidence: number | null
  ai_source: string | null
  photo_url: string | null
  location: Location
  reporter: User
  assignee: User | null
  created_at: string
  updated_at: string
  resolved_at: string | null
}

export interface IncidentDetail extends Incident {
  events: IncidentEvent[]
}

export interface CountItem {
  key: string
  count: number
}

export interface BuildingStat {
  building: string
  open: number
  critical: number
}

export interface Metrics {
  total: number
  open: number
  critical_open: number
  resolved_last_30d: number
  avg_resolution_hours: number | null
  by_status: CountItem[]
  by_category: CountItem[]
  by_priority: CountItem[]
  top_locations: CountItem[]
  buildings: BuildingStat[]
  weekly: { week_start: string; created: number; resolved: number }[]
}
