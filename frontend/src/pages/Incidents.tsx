import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { CategoryTag, PriorityBadge, StatusBadge } from '../components/Badges'
import { CATEGORIES, CATEGORY_LABEL, PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, folio, timeAgo } from '../labels'
import type { Incident } from '../types'
import { useAuth } from '../useAuth'

const FILTERS = ['status', 'category', 'priority', 'q', 'only_open', 'building'] as const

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

  const title = user?.role === 'reporter' ? 'Mis reportes' : user?.role === 'technician' ? 'Mis trabajos' : 'Incidencias'
  const subtitle =
    user?.role === 'reporter'
      ? 'Lo que has reportado y en qué estado está.'
      : user?.role === 'technician'
        ? 'Los trabajos asignados a ti, primero los más urgentes.'
        : 'Todo lo reportado en el establecimiento, primero lo más urgente.'

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <Link to="/reportar" className="btn btn-signal">Reportar un problema</Link>
      </header>

      <section className="panel">
        <div className="toolbar">
          <input type="search" placeholder="Buscar por título o descripción" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar" />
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

        {data && (
          <div className="list-meta">
            <span>{data.total} {data.total === 1 ? 'incidencia' : 'incidencias'}</span>
            {query.building && (
              <span className="chip">
                {query.building}
                <button onClick={() => setFilter('building', '')} aria-label={`Quitar filtro ${query.building}`}>×</button>
              </span>
            )}
          </div>
        )}

        {error && <p className="error panel-pad">{error}</p>}
        {!data && !error && <p className="muted panel-pad">Cargando…</p>}
        {data && data.items.length === 0 && (
          <div className="empty">
            <p>No hay incidencias con estos filtros.</p>
            <Link to="/reportar" className="btn">Reportar un problema</Link>
          </div>
        )}
        {data && data.items.length > 0 && (
          <ul className="orders">
            {data.items.map((i) => (
              <li key={i.id}>
                <Link to={`/incidencias/${i.id}`} className={`order p-${i.priority}`}>
                  <span className="folio">{folio(i.id)}</span>
                  <span className="order-text">
                    <span className="order-title" style={{ display: 'block' }}>{i.title}</span>
                    <span className="order-where" style={{ display: 'block' }}>
                      {i.location.building}, {i.location.name}
                      {i.assignee && user?.role !== 'technician' ? `. A cargo de ${i.assignee.name}` : ''}
                    </span>
                  </span>
                  <CategoryTag category={i.category} />
                  <PriorityBadge priority={i.priority} />
                  <StatusBadge status={i.status} />
                  <span className="order-age">{timeAgo(i.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
