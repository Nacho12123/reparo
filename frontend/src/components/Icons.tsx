// Íconos de trazo simple, dibujados para Reparo.
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const IconPlan = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="1.5" />
    <path d="M3 11h9V4M12 15v5M16 11h5" />
  </svg>
)

export const IconList = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11" />
    <rect x="3.5" y="4.5" width="3" height="3" rx="0.5" />
    <rect x="3.5" y="10.5" width="3" height="3" rx="0.5" />
    <rect x="3.5" y="16.5" width="3" height="3" rx="0.5" />
  </svg>
)

export const IconReport = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden="true">
    <path d="M12 3.5 21.5 20h-19z" />
    <path d="M12 10v4.5M12 17.2v.1" />
  </svg>
)

/** Logo: un bloque de plano con una marca de reparación. */
export const Mark = () => (
  <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="6" fill="#f5b700" />
    <path d="M8 23V9h9a4.5 4.5 0 0 1 0 9h-9M16 18l6 5" fill="none" stroke="#17332b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
