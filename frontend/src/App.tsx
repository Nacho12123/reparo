import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { DEMO_MODE } from './api'
import { AuthProvider } from './auth'
import { resetDemo } from './demo/demoApi'
import { useAuth } from './useAuth'
import { ROLE_LABEL } from './labels'
import Dashboard from './pages/Dashboard'
import IncidentDetail from './pages/IncidentDetail'
import Incidents from './pages/Incidents'
import Login from './pages/Login'
import Report from './pages/Report'
import type { Role } from './types'

function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const canSeeMetrics = user?.role === 'admin' || user?.role === 'technician'
  return (
    <div className="shell">
      {DEMO_MODE && <DemoBanner />}
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">R</span> Reparo
        </NavLink>
        <nav>
          {canSeeMetrics && <NavLink to="/panel">Panel</NavLink>}
          <NavLink to="/incidencias">{user?.role === 'reporter' ? 'Mis reportes' : 'Incidencias'}</NavLink>
          <NavLink to="/reportar">Reportar</NavLink>
        </nav>
        <div className="user">
          <span>
            {user?.name} <span className="muted small">· {user && ROLE_LABEL[user.role]}</span>
          </span>
          <button className="btn btn-ghost" onClick={logout}>Salir</button>
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}

function DemoBanner() {
  function reset() {
    resetDemo()
    window.location.reload()
  }
  return (
    <div className="demo-banner">
      Demo: los datos son ficticios y tus cambios se guardan solo en este navegador.
      <button className="link" onClick={reset}>Reiniciar datos</button>
    </div>
  )
}

function Private({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="page muted">Cargando…</p>
  if (!user) return <Navigate to="/ingresar" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return <Layout>{children}</Layout>
}

function Home() {
  const { user } = useAuth()
  return <Navigate to={user?.role === 'reporter' ? '/incidencias' : '/panel'} replace />
}

function LoginRoute() {
  const { user } = useAuth()
  return user ? <Navigate to="/" replace /> : <Login />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/ingresar" element={<LoginRoute />} />
          <Route path="/" element={<Private><Home /></Private>} />
          <Route path="/panel" element={<Private roles={['admin', 'technician']}><Dashboard /></Private>} />
          <Route path="/incidencias" element={<Private><Incidents /></Private>} />
          <Route path="/incidencias/:id" element={<Private><IncidentDetail /></Private>} />
          <Route path="/reportar" element={<Private><Report /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
