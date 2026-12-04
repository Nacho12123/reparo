import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { DEMO_MODE } from '../api'
import { useAuth } from '../useAuth'

const DEMO = [
  { label: 'Docente', email: 'docente@reparo.cl', hint: 'Reporta problemas' },
  { label: 'Mantención', email: 'tecnico@reparo.cl', hint: 'Resuelve lo asignado' },
  { label: 'Administración', email: 'admin@reparo.cl', hint: 'Asigna y ve métricas' },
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
      <section className="login-hero">
        <div className="brand brand-lg">
          <span className="brand-mark">R</span> Reparo
        </div>
        <h1>Infraestructura escolar al día, sin papeles ni correos perdidos.</h1>
        <p>
          Docentes reportan en segundos, la IA clasifica y prioriza, y el equipo de mantención
          resuelve con trazabilidad completa.
        </p>
      </section>

      <section className="login-card card">
        <h2>Ingresar</h2>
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

        <div className="demo">
          <p className="muted">
            {DEMO_MODE ? 'Demo en vivo: entra con un perfil (contraseña demo1234).' : 'Prueba la demo con un perfil:'}
          </p>
          <div className="demo-grid">
            {DEMO.map((d) => (
              <button key={d.email} className="demo-btn" disabled={busy} onClick={() => void enter(d.email, 'demo1234')}>
                <strong>{d.label}</strong>
                <span>{d.hint}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
