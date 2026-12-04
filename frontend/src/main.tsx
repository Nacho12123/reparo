import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Vuelta desde 404.html en GitHub Pages: restaura la ruta original.
const ruta = new URLSearchParams(window.location.search).get('ruta')
if (ruta !== null) window.history.replaceState(null, '', import.meta.env.BASE_URL + ruta)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
