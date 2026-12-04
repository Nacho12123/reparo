import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { BarList } from '../components/BarList'
import { FloorPlan } from '../components/FloorPlan'
import { CATEGORY_LABEL, PRIORITY_LABEL, formatHours, folio, timeAgo } from '../labels'
import type { Category, Incident, Metrics, Priority } from '../types'
import { useAuth } from '../useAuth'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [m, setM] = useState<Metrics | null>(null)
  const [urgent, setUrgent] = useState<Incident[]>([])
  const [error, setError] = useState('')
  const [today] = useState(() => new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }))

  useEffect(() => {
    api.metrics().then(setM).catch((e: Error) => setError(e.message))
    api
      .incidents({ only_open: 'true', priority: 'critica', limit: '5' })
      .then((d) => setUrgent(d.items.slice(0, 5)))
      .catch(() => {})
  }, [])

  if (error) return <div className="page"><p className="error">{error}</p></div>
  if (!m) return <div className="page"><p className="muted">Cargando…</p></div>

  const maxWeek = Math.max(1, ...m.weekly.flatMap((w) => [w.created, w.resolved]))
  const firstName = user?.name.split(' ')[0]

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Hola, {firstName}</h1>
          <p>Así está el establecimiento este {today}.</p>
        </div>
        <Link to="/incidencias?only_open=true" className="btn">Ver pendientes</Link>
      </header>

      <section className="panel kpi-strip" aria-label="Resumen">
        <Link to="/incidencias?only_open=true" className="kpi">
          <span className="kpi-value">{m.open}</span>
          <span className="kpi-label">pendientes</span>
        </Link>
        <Link to="/incidencias?only_open=true&priority=critica" className={`kpi ${m.critical_open ? 'kpi-alert' : ''}`}>
          <span className="kpi-value">{m.critical_open}</span>
          <span className="kpi-label">críticas sin resolver</span>
        </Link>
        <div className="kpi">
          <span className="kpi-value">{m.resolved_last_30d}</span>
          <span className="kpi-label">resueltas en 30 días</span>
        </div>
        <div className="kpi">
          <span className="kpi-value">{formatHours(m.avg_resolution_hours)}</span>
          <span className="kpi-label">en promedio para resolver</span>
        </div>
      </section>

      <div className="dash-grid">
        <section className="panel dash-plan">
          <div className="row-between">
            <h2>Plano del establecimiento</h2>
          </div>
          <FloorPlan stats={m.buildings} onSelect={(b) => navigate(`/incidencias?only_open=true&building=${encodeURIComponent(b)}`)} />
          <div className="plan-legend">
            <span><i style={{ background: 'var(--critica)' }} /> Con críticas</span>
            <span><i style={{ background: 'var(--senal)' }} /> Con pendientes</span>
            <span><i style={{ background: 'var(--baja)' }} /> Al día</span>
            <span>Toca un edificio para ver sus incidencias.</span>
          </div>
        </section>

        <div className="dash-side">
          <section className="panel">
            <div className="panel-head">
              <h2>Atención inmediata</h2>
              <p className="muted">Críticas sin resolver</p>
            </div>
            {urgent.length === 0 ? (
              <p className="urgent-empty">No hay incidencias críticas pendientes.</p>
            ) : (
              <ul className="urgent-list">
                {urgent.map((i) => (
                  <li key={i.id}>
                    <Link to={`/incidencias/${i.id}`}>
                      <strong>{i.title}</strong>
                      <span className="muted small">
                        {folio(i.id)}, {i.location.building}, {i.location.name}. {i.assignee ? `A cargo de ${i.assignee.name}` : 'Sin responsable'}, {timeAgo(i.created_at)}.
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Qué se reporta</h2>
            </div>
            <div className="panel-pad stack">
              <BarList items={m.by_category.filter((c) => c.count).slice(0, 6).map((c) => ({ label: CATEGORY_LABEL[c.key as Category], value: c.count }))} />
              <BarList items={[...m.by_priority].reverse().map((c) => ({ label: `Prioridad ${PRIORITY_LABEL[c.key as Priority].toLowerCase()}`, value: c.count, tone: `tone-${c.key}` }))} />
            </div>
          </section>
        </div>
      </div>

      <section className="panel">
          <div className="panel-head">
            <h2>Últimas 8 semanas</h2>
            <div className="legend">
              <span><i className="sw sw-created" />Reportadas</span>
              <span><i className="sw sw-resolved" />Resueltas</span>
            </div>
          </div>
          <div className="panel-pad">
            <div className="weeks" role="img" aria-label="Incidencias reportadas y resueltas por semana">
              {m.weekly.map((w) => (
                <div key={w.week_start} className="week" title={`Semana del ${w.week_start}: ${w.created} reportadas, ${w.resolved} resueltas`}>
                  <div className="week-bars">
                    <span className="wb wb-created" style={{ height: `${(w.created / maxWeek) * 100}%` }} />
                    <span className="wb wb-resolved" style={{ height: `${(w.resolved / maxWeek) * 100}%` }} />
                  </div>
                  <span className="week-label">
                    {new Date(`${w.week_start}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

    </div>
  )
}
