import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../useAuth'
import { CategoryTag, PriorityBadge, StatusBadge } from '../components/Badges'
import { CATEGORIES, CATEGORY_LABEL, PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, timeAgo } from '../labels'
import type { Incident } from '../types'

const FILTERS = ['status', 'category', 'priority', 'q', 'only_open'] as const

export default function Incidents() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState<{ items: Incident[]; total: number } | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState(params.get('q') ?? '')

  const query = Object.fromEntries(FILTERS.map((k) => [k, params.get(k) ?? '']))
  const key = JSON.stringify(query)

  useEffect(() => {
    let alive = true
    api
      .incidents(JSON.parse(key))
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [key])

  const setFilter = useCallback(
    (name: string, value: string) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      }, { replace: true })
    },
    [setParams],
  )

  // Búsqueda con pequeña espera para no consultar en cada tecla.
  useEffect(() => {
    const t = setTimeout(() => setFilter('q', search.trim()), 350)
    return () => clearTimeout(t)
  }, [search, setFilter])

  const title =
    user?.role === 'reporter' ? 'Mis reportes' : user?.role === 'technician' ? 'Mis trabajos' : 'Incidencias'

  return (
    <div className="page">
      <header className="page-head row-between">
        <div>
          <h1>{title}</h1>
          <p className="muted">Ordenadas por urgencia y luego por fecha.</p>
        </div>
        <Link to="/reportar" className="btn btn-primary">+ Reportar</Link>
      </header>

      <div className="filters card">
        <input type="search" placeholder="Buscar…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar" />
        <select value={query.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Estado">
          <option value="">Todos los estados</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select value={query.category} onChange={(e) => setFilter('category', e.target.value)} aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
        </select>
        <select value={query.priority} onChange={(e) => setFilter('priority', e.target.value)} aria-label="Prioridad">
          <option value="">Todas las prioridades</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={query.only_open === 'true'} onChange={(e) => setFilter('only_open', e.target.checked ? 'true' : '')} />
          Solo pendientes
        </label>
      </div>

      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">Cargando…</p>}
      {data && (
        <>
          <p className="muted small">{data.total} {data.total === 1 ? 'resultado' : 'resultados'}</p>
          {data.items.length === 0 ? (
            <div className="card empty">No hay incidencias con estos filtros.</div>
          ) : (
            <ul className="incident-list">
              {data.items.map((i) => (
                <li key={i.id}>
                  <Link to={`/incidencias/${i.id}`} className={`incident-row card prio-edge-${i.priority}`}>
                    <div className="incident-main">
                      <div className="incident-title">
                        <span className="muted">#{i.id}</span> {i.title}
                      </div>
                      <div className="muted small">
                        {i.location.building} · {i.location.name} · {timeAgo(i.created_at)}
                        {i.assignee && <> · {i.assignee.name}</>}
                      </div>
                    </div>
                    <div className="incident-badges">
                      <CategoryTag category={i.category} />
                      <PriorityBadge priority={i.priority} />
                      <StatusBadge status={i.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
