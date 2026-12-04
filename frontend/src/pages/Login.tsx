import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { DEMO_MODE } from '../api'
import { FloorPlan } from '../components/FloorPlan'
import { Mark } from '../components/Icons'
import { useAuth } from '../useAuth'

const DEMO = [
  { label: 'Docente', email: 'docente@reparo.cl', hint: 'Reporta un problema y sigue su avance' },
  { label: 'Mantención', email: 'tecnico@reparo.cl', hint: 'Recibe trabajos y los marca resueltos' },
  { label: 'Administración', email: 'admin@reparo.cl', hint: 'Asigna, prioriza y revisa el panel' },
]

// Estado ilustrativo del plano en la portada.
const PREVIEW = [
  { building: 'Pabellón A', open: 4, critical: 1 },
  { building: 'Pabellón B', open: 2, critical: 0 },
  { building: 'Gimnasio', open: 1, critical: 0 },
  { building: 'Patio', open: 0, critical: 0 },
  { building: 'Administración', open: 3, critical: 0 },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function enter(mail: string, pass: string) {
    setBusy(true)
    setError('')
    try {
      await login(mail, pass)
      navigate('/')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void enter(email, password)
  }

  return (
    <div className="login">
      <section className="login-board">
        <div className="brand">
          <Mark /> Reparo
        </div>
        <h1>Cada enchufe suelto, gotera y vidrio roto del colegio, en un solo lugar.</h1>
        <p>
          Los docentes reportan en segundos. Reparo clasifica la urgencia, mantención recibe el trabajo y
          dirección ve dónde se concentran los problemas.
        </p>
        <figure className="login-plan">
          <FloorPlan stats={PREVIEW} variant="chalk" title="Ejemplo del plano con incidencias pendientes" />
          <figcaption>Liceo de demostración: incidencias pendientes por pabellón.</figcaption>
        </figure>
      </section>

      <section className="login-side">
        <div className="login-form">
          <div>
            <h2>Ingresar</h2>
            <p className="muted">Usa tu cuenta del establecimiento.</p>
          </div>
          <form onSubmit={onSubmit} className="stack">
            <label>
              Correo
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
            </label>
            <label>
              Contraseña
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Ingresando…' : 'Ingresar'}
            </button>
          </form>

          <div>
            <div className="divider">{DEMO_MODE ? 'o explora la demo como' : 'o entra con un perfil de prueba'}</div>
            <ul className="demo-list">
              {DEMO.map((d) => (
                <li key={d.email}>
                  <button className="demo-row" disabled={busy} onClick={() => void enter(d.email, 'demo1234')}>
                    <strong>{d.label}</strong>
                    <span>{d.hint}</span>
                    <em>Entrar</em>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}
