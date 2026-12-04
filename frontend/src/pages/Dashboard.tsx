import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { BarList } from '../components/BarList'
import { CATEGORY_LABEL, PRIORITY_LABEL, STATUS_LABEL, formatHours } from '../labels'
import type { Category, Metrics, Priority, Status } from '../types'

export default function Dashboard() {
  const [m, setM] = useState<Metrics | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.metrics().then(setM).catch((e: Error) => setError(e.message))
  }, [])

  if (error) return <div className="page"><p className="error">{error}</p></div>
  if (!m) return <div className="page"><p className="muted">Cargando…</p></div>

  const maxWeek = Math.max(1, ...m.weekly.flatMap((w) => [w.created, w.resolved]))

  return (
    <div className="page">
      <header className="page-head">
        <h1>Panel</h1>
        <p className="muted">Estado de la infraestructura del establecimiento.</p>
      </header>

      <div className="kpis">
        <Link to="/incidencias?only_open=true" className="kpi card">
          <span className="kpi-value">{m.open}</span>
          <span className="kpi-label">Pendientes</span>
        </Link>
        <Link to="/incidencias?only_open=true&priority=critica" className={`kpi card ${m.critical_open ? 'kpi-alert' : ''}`}>
          <span className="kpi-value">{m.critical_open}</span>
          <span className="kpi-label">Críticas sin resolver</span>
        </Link>
        <div className="kpi card">
          <span className="kpi-value">{m.resolved_last_30d}</span>
          <span className="kpi-label">Resueltas en 30 días</span>
        </div>
        <div className="kpi card">
          <span className="kpi-value">{formatHours(m.avg_resolution_hours)}</span>
          <span className="kpi-label">Tiempo medio de resolución</span>
        </div>
      </div>

      <section className="card">
        <div className="row-between">
          <h2>Últimas semanas</h2>
          <div className="legend small">
            <span><i className="sw sw-created" /> Reportadas</span>
            <span><i className="sw sw-resolved" /> Resueltas</span>
          </div>
        </div>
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
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>Por categoría</h2>
          <BarList items={m.by_category.filter((c) => c.count).map((c) => ({ label: CATEGORY_LABEL[c.key as Category], value: c.count }))} />
        </section>
        <section className="card">
          <h2>Lugares con más reportes</h2>
          <BarList items={m.top_locations.map((c) => ({ label: c.key, value: c.count, tone: 'tone-warm' }))} />
        </section>
        <section className="card">
          <h2>Por prioridad</h2>
          <BarList items={m.by_priority.map((c) => ({ label: PRIORITY_LABEL[c.key as Priority], value: c.count, tone: `tone-${c.key}` }))} />
        </section>
        <section className="card">
          <h2>Por estado</h2>
          <BarList items={m.by_status.map((c) => ({ label: STATUS_LABEL[c.key as Status], value: c.count, tone: 'tone-muted' }))} />
        </section>
      </div>
    </div>
  )
}
