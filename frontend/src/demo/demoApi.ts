// Backend simulado para la demo pública (GitHub Pages): mismas reglas de
// permisos, historial y métricas que la API real, con datos en el navegador.
import { ApiError, type Api } from '../apiTypes'
import { STATUS_LABEL, PRIORITY_LABEL, CATEGORY_LABEL } from '../labels'
import type {
  Category, Incident, IncidentDetail, IncidentEvent, Location, Metrics, Priority, Role, Status, User,
} from '../types'
import { classify } from './classifier'

const STORE_KEY = 'reparo.demo.v1'
const TOKEN_PREFIX = 'demo-'
export const DEMO_PASSWORD = 'demo1234'

interface Stored {
  users: User[]
  locations: Location[]
  incidents: IncidentDetail[]
  nextId: number
  nextEventId: number
}

const USERS: [string, string, Role][] = [
  ['Carolina Rojas', 'admin@reparo.cl', 'admin'],
  ['Pedro Muñoz', 'tecnico@reparo.cl', 'technician'],
  ['Jorge Soto', 'tecnico2@reparo.cl', 'technician'],
  ['Andrea Fuentes', 'docente@reparo.cl', 'reporter'],
  ['Felipe Contreras', 'docente2@reparo.cl', 'reporter'],
]

const LOCATIONS: [string, string, number][] = [
  ['Pabellón A', 'Sala 101', 1], ['Pabellón A', 'Sala 102', 1], ['Pabellón A', 'Sala 201', 2],
  ['Pabellón A', 'Laboratorio de Computación', 2], ['Pabellón B', 'Sala 103', 1],
  ['Pabellón B', 'Biblioteca', 1], ['Pabellón B', 'Baños segundo piso', 2],
  ['Gimnasio', 'Camarines', 1], ['Gimnasio', 'Cancha', 1], ['Patio', 'Patio central', 1],
  ['Administración', 'Sala de profesores', 1], ['Administración', 'Comedor', 1],
]

const REPORTS: [string, string][] = [
  ['Ampolleta quemada', 'La luz del fondo de la sala no enciende desde el lunes.'],
  ['Enchufe con chispa', 'Al conectar el notebook el enchufe hace chispa y huele a quemado.'],
  ['Proyector no funciona', 'El proyector no enciende y tenemos clases con presentación.'],
  ['Silla rota', 'Una silla tiene la pata suelta y un estudiante casi se cae.'],
  ['Filtración en el techo', 'Cuando llueve cae agua sobre los escritorios, hay una gotera grande.'],
  ['Baño tapado', 'El inodoro del baño de varones está tapado.'],
  ['Vidrio roto en ventana', 'La ventana del pasillo tiene un vidrio roto en la parte baja.'],
  ['Calefactor no calienta', 'La estufa de la sala no funciona y hace mucho frío en la mañana.'],
  ['Extintor vencido', 'El extintor del pasillo tiene la carga vencida.'],
  ['Wifi muy lento', 'El internet del laboratorio se corta a cada rato.'],
  ['Pared rayada', 'La pared del pasillo está rayada, es algo estético.'],
  ['Puerta no cierra', 'La puerta de la sala no cierra con llave.'],
  ['Cables expuestos', 'Hay cables expuestos en el tablero eléctrico junto a la escalera.'],
  ['Llave del lavamanos goteando', 'La llave del lavamanos queda goteando todo el día.'],
  ['Basura acumulada', 'Se acumula basura detrás del comedor y hay mal olor.'],
  ['Mesa coja', 'Una mesa de la biblioteca está coja.'],
  ['Impresora sin tóner', 'La impresora de la sala de profesores no imprime.'],
  ['Humedad en muro', 'Apareció humedad y hongos en el muro del rincón.'],
]

const HOUR = 3600_000
const DAY = 24 * HOUR
const OPEN: Status[] = ['abierta', 'asignada', 'en_progreso']
const URGENCY: Record<Priority, number> = { critica: 0, alta: 1, media: 2, baja: 3 }

/** Generador pseudoaleatorio con semilla, para que la demo sea siempre igual. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seed(): Stored {
  const rand = rng(42)
  const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)]
  const uniform = (a: number, b: number) => a + rand() * (b - a)
  const now = Date.now()

  const users: User[] = USERS.map(([name, email, role], i) => ({ id: i + 1, name, email, role }))
  const locations: Location[] = LOCATIONS.map(([building, name, floor], i) => ({ id: i + 1, building, name, floor }))
  const reporters = users.filter((u) => u.role === 'reporter')
  const techs = users.filter((u) => u.role === 'technician')
  const admin = users[0]
  let eventId = 1
  const incidents: IncidentDetail[] = []

  for (let i = 0; i < 36; i++) {
    const [title, description] = REPORTS[i % REPORTS.length]
    const s = classify(title, description)
    const created = now - uniform(0, 55) * DAY - uniform(0, 8) * HOUR
    const ageDays = (now - created) / DAY
    const roll = rand()
    const status: Status =
      (ageDays > 10 && roll < 0.75) || roll < 0.25
        ? pick<Status>(['resuelta', 'resuelta', 'cerrada'])
        : pick<Status>(['abierta', 'asignada', 'en_progreso'])
    const reporter = pick(reporters)
    const iso = (t: number) => new Date(t).toISOString()
    const events: IncidentEvent[] = [{ id: eventId++, kind: 'created', message: 'Reportó la incidencia', created_at: iso(created), user: reporter }]
    let assignee: User | null = null
    let resolvedAt: number | null = null
    let updated = created

    if (status !== 'abierta') {
      assignee = pick(techs)
      const assignedAt = created + uniform(0.5, 12) * HOUR
      events.push({ id: eventId++, kind: 'update', message: `Asignó a ${assignee.name} · Estado: Asignada`, created_at: iso(assignedAt), user: admin })
      updated = assignedAt
      if (status === 'resuelta' || status === 'cerrada') {
        const speed = { critica: 6, alta: 24, media: 60, baja: 120 }[s.priority]
        resolvedAt = Math.min(now, assignedAt + uniform(0.3, 1.6) * speed * HOUR)
        updated = resolvedAt
        events.push({ id: eventId++, kind: 'update', message: 'Estado: Resuelta', created_at: iso(resolvedAt), user: assignee })
      } else if (status === 'en_progreso') {
        events.push({ id: eventId++, kind: 'update', message: 'Estado: En progreso', created_at: iso(assignedAt + HOUR), user: assignee })
      }
    }

    incidents.push({
      id: i + 1, title, description, category: s.category, priority: s.priority, status,
      ai_category: s.category, ai_priority: s.priority, ai_confidence: s.confidence, ai_source: s.source,
      photo_url: null, location: pick(locations), reporter, assignee,
      created_at: iso(created), updated_at: iso(updated), resolved_at: resolvedAt ? iso(resolvedAt) : null, events,
    })
  }
  return { users, locations, incidents, nextId: incidents.length + 1, nextEventId: eventId }
}

let memory: Stored | null = null

function load(): Stored {
  if (memory) return memory
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) return (memory = JSON.parse(raw) as Stored)
  } catch {
    /* sin almacenamiento: se usa la memoria */
  }
  return (memory = seed())
}

function save(db: Stored) {
  memory = db
  try {
    // Las fotos de la demo solo viven en esta pestaña (son URLs temporales).
    const persisted = { ...db, incidents: db.incidents.map((i) => ({ ...i, photo_url: null })) }
    localStorage.setItem(STORE_KEY, JSON.stringify(persisted))
  } catch {
    /* ignorar */
  }
}

export function resetDemo() {
  memory = null
  try {
    localStorage.removeItem(STORE_KEY)
  } catch {
    /* ignorar */
  }
}

const delay = <T,>(value: T): Promise<T> => new Promise((r) => setTimeout(() => r(structuredClone(value)), 120))

function currentUser(db: Stored, token: string | null): User {
  const id = Number(token?.startsWith(TOKEN_PREFIX) ? token.slice(TOKEN_PREFIX.length) : NaN)
  const user = db.users.find((u) => u.id === id)
  if (!user) throw new ApiError(401, 'Sesión inválida o expirada')
  return user
}

function visible(db: Stored, user: User): IncidentDetail[] {
  if (user.role === 'reporter') return db.incidents.filter((i) => i.reporter.id === user.id)
  if (user.role === 'technician') return db.incidents.filter((i) => i.assignee?.id === user.id || i.reporter.id === user.id)
  return db.incidents
}

function find(db: Stored, user: User, id: number): IncidentDetail {
  const incident = visible(db, user).find((i) => i.id === id)
  if (!incident) throw new ApiError(404, 'Incidencia no encontrada')
  return incident
}

function summary(i: IncidentDetail): Incident {
  const { events, ...rest } = i
  void events
  return rest
}

function addEvent(db: Stored, incident: IncidentDetail, user: User, kind: IncidentEvent['kind'], message: string) {
  const now = new Date().toISOString()
  incident.events.push({ id: db.nextEventId++, kind, message, created_at: now, user })
  incident.updated_at = now
}

export function createDemoApi(getToken: () => string | null): Api {
  const me = () => currentUser(load(), getToken())
  const requireRole = (...roles: Role[]) => {
    const user = me()
    if (!roles.includes(user.role)) throw new ApiError(403, 'No tienes permiso para esta acción')
    return user
  }

  return {
    async login(email, password) {
      const user = load().users.find((u) => u.email === email.trim().toLowerCase())
      if (!user || password !== DEMO_PASSWORD) throw new ApiError(401, 'Correo o contraseña incorrectos')
      return delay({ access_token: `${TOKEN_PREFIX}${user.id}` })
    },
    async me() {
      return delay(me())
    },
    async users(role) {
      requireRole('admin')
      return delay(load().users.filter((u) => !role || u.role === role))
    },
    async locations() {
      me()
      return delay(load().locations)
    },
    async classify(title, description) {
      me()
      return delay(classify(title, description))
    },
    async incidents(params) {
      const db = load()
      const user = me()
      const q = normalize(params.q ?? '')
      const items = visible(db, user)
        .filter((i) => !params.status || i.status === params.status)
        .filter((i) => params.only_open !== 'true' || OPEN.includes(i.status))
        .filter((i) => !params.category || i.category === params.category)
        .filter((i) => !params.priority || i.priority === params.priority)
        .filter((i) => !params.building || i.location.building === params.building)
        .filter((i) => !q || normalize(`${i.title} ${i.description}`).includes(q))
        .sort((a, b) => URGENCY[a.priority] - URGENCY[b.priority] || b.created_at.localeCompare(a.created_at))
      return delay({ items: items.map(summary), total: items.length })
    },
    async incident(id) {
      return delay(find(load(), me(), id))
    },
    async createIncident(form) {
      const db = load()
      const user = me()
      const title = String(form.get('title') ?? '').trim()
      const description = String(form.get('description') ?? '').trim()
      const location = db.locations.find((l) => l.id === Number(form.get('location_id')))
      if (title.length < 3 || description.length < 5) throw new ApiError(422, 'Revisa los datos del formulario')
      if (!location) throw new ApiError(422, 'La ubicación no existe')
      const photo = form.get('photo')
      if (photo instanceof File && photo.size > 5 * 1024 * 1024) throw new ApiError(413, 'La foto supera 5 MB')

      const s = classify(title, description)
      const now = new Date().toISOString()
      const incident: IncidentDetail = {
        id: db.nextId++, title, description,
        category: (form.get('category') as Category | null) || s.category,
        priority: (form.get('priority') as Priority | null) || s.priority,
        status: 'abierta', ai_category: s.category, ai_priority: s.priority, ai_confidence: s.confidence, ai_source: s.source,
        photo_url: photo instanceof File && photo.size ? URL.createObjectURL(photo) : null,
        location, reporter: user, assignee: null, created_at: now, updated_at: now, resolved_at: null, events: [],
      }
      addEvent(db, incident, user, 'created', 'Reportó la incidencia')
      db.incidents.push(incident)
      save(db)
      return delay(summary(incident))
    },
    async updateIncident(id, changes) {
      const db = load()
      const user = me()
      const incident = find(db, user, id)
      const keys = Object.keys(changes)
      if (user.role === 'reporter') throw new ApiError(403, 'Solo mantención o administración pueden modificar')
      if (user.role === 'technician') {
        if (incident.assignee?.id !== user.id || keys.some((k) => k !== 'status'))
          throw new ApiError(403, 'Solo puedes cambiar el estado de tus incidencias')
        if (!['en_progreso', 'resuelta'].includes(String(changes.status)))
          throw new ApiError(403, 'Puedes marcarla en progreso o resuelta')
      }

      const notes: string[] = []
      if ('assignee_id' in changes) {
        const newId = Number(changes.assignee_id) || null
        if (newId) {
          const tech = db.users.find((u) => u.id === newId && (u.role === 'technician' || u.role === 'admin'))
          if (!tech) throw new ApiError(422, 'El responsable debe ser de mantención')
          notes.push(`Asignó a ${tech.name}`)
          incident.assignee = tech
          if (incident.status === 'abierta' && !('status' in changes)) {
            incident.status = 'asignada'
            notes.push('Estado: Asignada')
          }
        } else {
          incident.assignee = null
          notes.push('Quitó la asignación')
        }
      }
      const priority = changes.priority as Priority | undefined
      if (priority && priority !== incident.priority) {
        incident.priority = priority
        notes.push(`Prioridad: ${PRIORITY_LABEL[priority]}`)
      }
      const category = changes.category as Category | undefined
      if (category && category !== incident.category) {
        incident.category = category
        notes.push(`Categoría: ${CATEGORY_LABEL[category]}`)
      }
      const status = changes.status as Status | undefined
      if (status && status !== incident.status) {
        incident.status = status
        notes.push(`Estado: ${STATUS_LABEL[status]}`)
        incident.resolved_at =
          status === 'resuelta' || status === 'cerrada' ? (incident.resolved_at ?? new Date().toISOString()) : null
      }
      if (notes.length) {
        addEvent(db, incident, user, 'update', notes.join(' · '))
        save(db)
      }
      return delay(incident)
    },
    async comment(id, message) {
      const db = load()
      const user = me()
      const incident = find(db, user, id)
      if (!message.trim()) throw new ApiError(422, 'Escribe un comentario')
      addEvent(db, incident, user, 'comment', message.trim())
      save(db)
      return delay(incident)
    },
    async metrics() {
      requireRole('admin', 'technician')
      return delay(computeMetrics(load().incidents))
    },
  }
}

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '')
}

export function computeMetrics(incidents: IncidentDetail[], now = Date.now(), weeks = 8): Metrics {
  const t = (iso: string) => new Date(iso).getTime()
  const resolved = incidents.filter((i) => i.resolved_at)
  const hours = resolved.map((i) => (t(i.resolved_at!) - t(i.created_at)) / HOUR)
  const countBy = <K extends string>(keys: K[], get: (i: IncidentDetail) => K) =>
    keys.map((key) => ({ key, count: incidents.filter((i) => get(i) === key).length }))

  const today = new Date(now)
  const monday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - ((today.getUTCDay() + 6) % 7)))
  const starts = Array.from({ length: weeks }, (_, k) => monday.getTime() - (weeks - 1 - k) * 7 * DAY)

  const places = new Map<string, number>()
  for (const i of incidents) {
    const key = `${i.location.building} · ${i.location.name}`
    places.set(key, (places.get(key) ?? 0) + 1)
  }

  return {
    total: incidents.length,
    open: incidents.filter((i) => OPEN.includes(i.status)).length,
    critical_open: incidents.filter((i) => OPEN.includes(i.status) && i.priority === 'critica').length,
    resolved_last_30d: resolved.filter((i) => t(i.resolved_at!) >= now - 30 * DAY).length,
    avg_resolution_hours: hours.length ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10 : null,
    by_status: countBy(['abierta', 'asignada', 'en_progreso', 'resuelta', 'cerrada'], (i) => i.status),
    by_category: countBy(Object.keys(CATEGORY_LABEL) as Category[], (i) => i.category).sort((a, b) => b.count - a.count),
    by_priority: countBy(['baja', 'media', 'alta', 'critica'], (i) => i.priority),
    buildings: [...new Set(incidents.map((i) => i.location.building))].sort().map((building) => {
      const open = incidents.filter((i) => i.location.building === building && OPEN.includes(i.status))
      return { building, open: open.length, critical: open.filter((i) => i.priority === 'critica').length }
    }),
    top_locations: [...places].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([key, count]) => ({ key, count })),
    weekly: starts.map((start) => {
      const end = start + 7 * DAY
      const inWeek = (iso: string | null) => iso !== null && t(iso) >= start && t(iso) < end
      return {
        week_start: new Date(start).toISOString().slice(0, 10),
        created: incidents.filter((i) => inWeek(i.created_at)).length,
        resolved: incidents.filter((i) => inWeek(i.resolved_at)).length,
      }
    }),
  }
}
