import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PriorityBadge, StatusBadge } from './Badges'
import { BarList } from './BarList'

describe('Badges', () => {
  it('muestran el texto en español con su estilo', () => {
    render(<><PriorityBadge priority="critica" /><StatusBadge status="en_progreso" /></>)
    expect(screen.getByText('Crítica')).toHaveClass('prio-critica')
    expect(screen.getByText('En progreso')).toHaveClass('status-en_progreso')
  })
})

describe('BarList', () => {
  it('escala las barras respecto del valor máximo', () => {
    const { container } = render(<BarList items={[{ label: 'A', value: 10 }, { label: 'B', value: 5 }]} />)
    const fills = container.querySelectorAll<HTMLElement>('.bars-fill')
    expect(fills[0].style.width).toBe('100%')
    expect(fills[1].style.width).toBe('50%')
  })

  it('avisa cuando no hay datos', () => {
    render(<BarList items={[{ label: 'A', value: 0 }]} empty="Nada aún" />)
    expect(screen.getByText('Nada aún')).toBeInTheDocument()
  })
})
