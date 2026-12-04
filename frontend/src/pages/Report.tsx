import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { CATEGORIES, CATEGORY_LABEL, PRIORITIES, PRIORITY_LABEL } from '../labels'
import type { Category, Location, Priority, Suggestion } from '../types'

export default function Report() {
  const navigate = useNavigate()
  const [locations, setLocations] = useState<Location[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [locationId, setLocationId] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)
  const [category, setCategory] = useState<Category | ''>('')
  const [priority, setPriority] = useState<Priority | ''>('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.locations().then(setLocations).catch((e: Error) => setError(e.message))
  }, [])

  const enoughText = title.trim().length + description.trim().length >= 8
  const shown = enoughText ? suggestion : null

  // Pide una sugerencia a la IA cuando la persona deja de escribir.
  useEffect(() => {
    if (!enoughText) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      api.classify(title, description, controller.signal).then(setSuggestion).catch(() => {})
    }, 600)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [title, description, enoughText])

  const buildings = useMemo(() => {
    const groups = new Map<string, Location[]>()
    for (const loc of locations) groups.set(loc.building, [...(groups.get(loc.building) ?? []), loc])
    return [...groups.entries()]
  }, [locations])

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData()
    form.set('title', title)
    form.set('description', description)
    form.set('location_id', locationId)
    if (category) form.set('category', category)
    if (priority) form.set('priority', priority)
    if (photo) form.set('photo', photo)
    try {
      const created = await api.createIncident(form)
      navigate(`/incidencias/${created.id}`, { state: { justCreated: true } })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="page narrow">
      <header className="page-head">
        <div>
          <h1>Reportar un problema</h1>
          <p>Cuenta qué pasa y dónde. Reparo sugiere la categoría y la urgencia mientras escribes.</p>
        </div>
      </header>

      <form className="panel panel-pad stack" onSubmit={onSubmit}>
        <label>
          ¿Qué pasa?
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Enchufe con chispa" required minLength={3} maxLength={140} />
        </label>
        <label>
          Detalle
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} required minLength={5} maxLength={4000}
            placeholder="¿Dónde exactamente, desde cuándo, hay algún riesgo?" />
        </label>
        <label>
          Ubicación
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} required>
            <option value="">Elige el lugar…</option>
            {buildings.map(([building, locs]) => (
              <optgroup key={building} label={building}>
                {locs.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label>
          Foto (opcional)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        {preview && <img src={preview} alt="Vista previa de la foto" className="photo-preview" />}

        <div className={`verdict ${shown ? 'ready' : ''}`} aria-live="polite">
          <span className="verdict-title">
            {shown ? `Sugerencia ${shown.source === 'ia' ? 'de la IA' : 'automática'}` : 'Sugerencia automática'}
          </span>
          {shown ? (
            <>
              <span className="verdict-main">
                {CATEGORY_LABEL[shown.category]}, prioridad{' '}
                <span className={`prio-${shown.priority}`}>{PRIORITY_LABEL[shown.priority].toLowerCase()}</span>
              </span>
              <p className="muted small">
                {shown.reason} Confianza: {Math.round(shown.confidence * 100)} %.
              </p>
            </>
          ) : (
            <p className="muted small">Cuando describas el problema, aquí aparecerán la categoría y la urgencia sugeridas.</p>
          )}
          <div className="form-grid">
            <label>
              Categoría
              <select value={category} onChange={(e) => setCategory(e.target.value as Category | '')}>
                <option value="">Usar la sugerencia</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
              </select>
            </label>
            <label>
              Prioridad
              <select value={priority} onChange={(e) => setPriority(e.target.value as Priority | '')}>
                <option value="">Usar la sugerencia</option>
                {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
              </select>
            </label>
          </div>
        </div>

        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Enviando…' : 'Enviar reporte'}</button>
        </div>
      </form>
    </div>
  )
}
