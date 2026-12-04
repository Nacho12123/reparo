import type { ReactNode } from 'react'
import type { BuildingStat } from '../types'

interface Block {
  building: string
  x: number
  y: number
  w: number
  h: number
  /** Divisiones interiores: salas, camarines, oficinas. */
  rooms?: 'row' | 'grid' | 'court' | 'open'
  cols?: number
}

// Plano esquemático del liceo de demostración. Las coordenadas son del viewBox 640×420.
const BLOCKS: Block[] = [
  { building: 'Pabellón A', x: 16, y: 16, w: 372, h: 120, rooms: 'row', cols: 6 },
  { building: 'Pabellón B', x: 412, y: 16, w: 212, h: 196, rooms: 'grid', cols: 2 },
  { building: 'Gimnasio', x: 16, y: 160, w: 132, h: 244, rooms: 'court' },
  { building: 'Patio', x: 172, y: 160, w: 216, h: 244, rooms: 'open' },
  { building: 'Administración', x: 412, y: 236, w: 212, h: 168, rooms: 'row', cols: 3 },
]

function Rooms({ b }: { b: Block }) {
  const lines: ReactNode[] = []
  if (b.rooms === 'row') {
    const corridor = b.y + b.h * 0.7
    lines.push(<line key="c" x1={b.x} y1={corridor} x2={b.x + b.w} y2={corridor} />)
    for (let i = 1; i < (b.cols ?? 3); i++) {
      const x = b.x + (b.w / (b.cols ?? 3)) * i
      lines.push(<line key={i} x1={x} y1={b.y} x2={x} y2={corridor} />)
    }
  } else if (b.rooms === 'grid') {
    const mid = b.x + b.w / 2
    lines.push(<line key="v" x1={mid} y1={b.y} x2={mid} y2={b.y + b.h} />)
    for (let i = 1; i < 3; i++) {
      const y = b.y + (b.h / 3) * i
      lines.push(<line key={i} x1={b.x} y1={y} x2={b.x + b.w} y2={y} />)
    }
  } else if (b.rooms === 'court') {
    const pad = 16
    lines.push(
      <rect key="r" x={b.x + pad} y={b.y + 52} width={b.w - pad * 2} height={b.h - 52 - pad} />,
      <line key="m" x1={b.x + pad} y1={b.y + 52 + (b.h - 52 - pad) / 2} x2={b.x + b.w - pad} y2={b.y + 52 + (b.h - 52 - pad) / 2} />,
      <circle key="o" cx={b.x + b.w / 2} cy={b.y + 52 + (b.h - 52 - pad) / 2} r={18} />,
    )
  } else if (b.rooms === 'open') {
    lines.push(<circle key="p" cx={b.x + b.w / 2} cy={b.y + b.h / 2 + 12} r={42} className="plan-soft" />)
  }
  return <g className="plan-rooms">{lines}</g>
}

interface Props {
  stats: BuildingStat[]
  variant?: 'paper' | 'chalk'
  onSelect?: (building: string) => void
  title?: string
}

/** Plano del establecimiento con las incidencias pendientes de cada edificio. */
export function FloorPlan({ stats, variant = 'paper', onSelect, title = 'Plano del establecimiento' }: Props) {
  const byName = new Map(stats.map((s) => [s.building, s]))
  return (
    <svg className={`plan plan-${variant}`} viewBox="0 0 640 420" role="img" aria-label={title}>
      <title>{title}</title>
      {BLOCKS.map((b) => {
        const s = byName.get(b.building) ?? { building: b.building, open: 0, critical: 0 }
        const state = s.critical > 0 ? 'critical' : s.open > 0 ? 'open' : 'clear'
        const r = s.open === 0 ? 11 : Math.min(24, 13 + s.open * 2)
        const px = b.x + b.w - 26
        const py = b.y + 28
        const label = `${b.building}: ${s.open} pendientes${s.critical ? `, ${s.critical} críticas` : ''}`
        const interactive = Boolean(onSelect)
        return (
          <g
            key={b.building}
            className={`plan-block is-${state} ${interactive ? 'is-link' : ''}`}
            onClick={interactive ? () => onSelect?.(b.building) : undefined}
            onKeyDown={interactive ? (e) => (e.key === 'Enter' || e.key === ' ') && onSelect?.(b.building) : undefined}
            tabIndex={interactive ? 0 : undefined}
            role={interactive ? 'button' : undefined}
            aria-label={label}
          >
            <rect className={`plan-shell ${b.rooms === 'open' ? 'plan-dashed' : ''}`} x={b.x} y={b.y} width={b.w} height={b.h} rx={3} />
            <Rooms b={b} />
            <text className="plan-name" x={b.x + 14} y={b.y + 26}>{b.building}</text>
            {state === 'critical' && <circle className="plan-halo" cx={px} cy={py} r={r + 7} />}
            <circle className="plan-pin" cx={px} cy={py} r={r} />
            <text className="plan-count" x={px} y={py + 4.5} textAnchor="middle">
              {s.open === 0 ? '✓' : s.open}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
