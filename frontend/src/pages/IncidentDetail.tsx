import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api, fileUrl } from '../api'
import { CategoryTag, PriorityBadge, StatusBadge } from '../components/Badges'
import { CATEGORIES, CATEGORY_LABEL, PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, folio, timeAgo } from '../labels'
import type { IncidentDetail as Detail, Status, User } from '../types'
import { useAuth } from '../useAuth'

const fullDate = (iso: string) =>
  new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

export default function IncidentDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const justCreated = (useLocation().state as { justCreated?: boolean } | null)?.justCreated
  const [incident, setIncident] = useState<Detail | null>(null)
  const [techs, setTechs] = useState<User[]>([])
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.incident(Number(id)).then(setIncident).catch((e: Error) => setError(e.message))
  }, [id])

  useEffect(() => {
    if (user?.role === 'admin') api.users('technician').then(setTechs).catch(() => {})
  }, [user])

  async function run(action: () => Promise<Detail>) {
    setBusy(true)
    setError('')
    try {
      setIncident(await action())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const update = (changes: Record<string, unknown>) => void run(() => api.updateIncident(Number(id), changes))

  function onComment(e: FormEvent) {
    e.preventDefault()
    if (!comment.trim()) return
    void run(async () => {
      const result = await api.comment(Number(id), comment)
      setComment('')
      return result
    })
  }

  if (error && !incident) return <div className="page"><p className="error">{error}</p></div>
  if (!incident) return <div className="page"><p className="muted">Cargando…</p></div>

  const isAdmin = user?.role === 'admin'
  const isAssignedTech = user?.role === 'technician' && incident.assignee?.id === user.id
  const aiChanged =
    incident.ai_category && (incident.ai_category !== incident.category || incident.ai_priority !== incident.priority)

  return (
    <div className="page">
      <Link to="/incidencias" className="back">Volver a la lista</Link>
      {justCreated && <div className="notice">Reporte enviado. Aquí verás cada avance.</div>}

      <header className="detail-head">
        <span className="folio">{folio(incident.id)}</span>
        <h1>{incident.title}</h1>
        <div className="detail-tags">
          <StatusBadge status={incident.status} />
          <PriorityBadge priority={incident.priority} />
          <CategoryTag category={incident.category} />
        </div>
      </header>

      <div className="detail-grid">
        <div className="stack">
          <section className="panel panel-pad">
            <h2 style={{ marginBottom: '0.6rem' }}>Qué pasa</h2>
            <p className="pre">{incident.description}</p>
            {incident.photo_url && (
              <a href={fileUrl(incident.photo_url)} target="_blank" rel="noreferrer">
                <img src={fileUrl(incident.photo_url)} alt="Foto del problema" className="photo" />
              </a>
            )}
          </section>

          <section className="panel panel-pad">
            <h2 style={{ marginBottom: '1rem' }}>Historial</h2>
            <ol className="timeline">
              {incident.events.map((ev) => (
                <li key={ev.id} className={`tl-${ev.kind}`}>
                  <div className="tl-head">
                    <strong>{ev.user.name}</strong> <span className="muted small">{timeAgo(ev.created_at)}</span>
                  </div>
                  <div className="tl-msg">{ev.message}</div>
                </li>
              ))}
            </ol>
            <form onSubmit={onComment} className="row">
              <input className="grow" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Agrega un comentario para el equipo" maxLength={2000} aria-label="Comentario" />
              <button className="btn" disabled={busy || !comment.trim()}>Comentar</button>
            </form>
          </section>
        </div>

        <aside className="stack">
          <section className="panel panel-pad">
            <dl className="facts">
              <dt>Lugar</dt>
              <dd>{incident.location.building}, {incident.location.name} (piso {incident.location.floor})</dd>
              <dt>Reportó</dt>
              <dd>{incident.reporter.name}</dd>
              <dt>Fecha</dt>
              <dd>{fullDate(incident.created_at)}</dd>
              <dt>Responsable</dt>
              <dd>{incident.assignee?.name ?? <span className="muted">Sin asignar</span>}</dd>
              {incident.resolved_at && (
                <>
                  <dt>Resuelta</dt>
                  <dd>{fullDate(incident.resolved_at)}</dd>
                </>
              )}
            </dl>
          </section>

          {incident.ai_source && incident.ai_category && incident.ai_priority && (
            <section className="panel panel-pad ai-note">
              <h2>Clasificación automática</h2>
              <p>
                {CATEGORY_LABEL[incident.ai_category]}, prioridad {PRIORITY_LABEL[incident.ai_priority].toLowerCase()}
                {incident.ai_confidence !== null && <span className="muted"> ({Math.round(incident.ai_confidence * 100)} % de confianza)</span>}
              </p>
              <p className="muted small" style={{ marginTop: '0.35rem' }}>
                {incident.ai_source === 'ia' ? 'Sugerida por el modelo de IA.' : 'Sugerida por las reglas automáticas.'}{' '}
                {aiChanged ? 'Una persona la ajustó.' : 'Se mantuvo sin cambios.'}
              </p>
            </section>
          )}

          {isAdmin && (
            <section className="panel panel-pad stack">
              <h2>Gestionar</h2>
              <label>
                Responsable
                <select value={incident.assignee?.id ?? 0} disabled={busy} onChange={(e) => update({ assignee_id: Number(e.target.value) })}>
                  <option value={0}>Sin asignar</option>
                  {techs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
              <label>
                Estado
                <select value={incident.status} disabled={busy} onChange={(e) => update({ status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </label>
              <div className="form-grid">
                <label>
                  Prioridad
                  <select value={incident.priority} disabled={busy} onChange={(e) => update({ priority: e.target.value })}>
                    {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
                  </select>
                </label>
                <label>
                  Categoría
                  <select value={incident.category} disabled={busy} onChange={(e) => update({ category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                  </select>
                </label>
              </div>
            </section>
          )}

          {isAssignedTech && (
            <section className="panel panel-pad stack">
              <h2>Tu trabajo</h2>
              {(['en_progreso', 'resuelta'] as Status[]).map((s) => (
                <button key={s} className={`btn ${s === 'resuelta' ? 'btn-primary' : ''}`} disabled={busy || incident.status === s} onClick={() => update({ status: s })}>
                  {s === 'resuelta' ? 'Marcar como resuelta' : 'Empezar el trabajo'}
                </button>
              ))}
            </section>
          )}
          {error && <p className="error">{error}</p>}
        </aside>
      </div>
    </div>
  )
}
