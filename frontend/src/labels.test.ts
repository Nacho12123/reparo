import { describe, expect, it } from 'vitest'
import { formatHours, isOpen, timeAgo } from './labels'

describe('timeAgo', () => {
  const now = new Date('2026-12-04T12:00:00Z')

  it('muestra minutos, horas y días', () => {
    expect(timeAgo('2026-12-04T11:59:40Z', now)).toBe('recién')
    expect(timeAgo('2026-12-04T11:45:00Z', now)).toBe('hace 15 min')
    expect(timeAgo('2026-12-04T09:00:00Z', now)).toBe('hace 3 h')
    expect(timeAgo('2026-12-03T12:00:00Z', now)).toBe('hace 1 día')
    expect(timeAgo('2026-11-30T12:00:00Z', now)).toBe('hace 4 días')
  })

  it('trata las fechas sin zona horaria como UTC', () => {
    expect(timeAgo('2026-12-04T11:00:00', now)).toBe('hace 1 h')
  })
})

describe('formatHours', () => {
  it('elige la unidad adecuada', () => {
    expect(formatHours(null)).toBe('—')
    expect(formatHours(0.5)).toBe('30 min')
    expect(formatHours(6.4)).toBe('6 h')
    expect(formatHours(60)).toBe('2,5 días')
  })
})

it('isOpen distingue pendientes de terminadas', () => {
  expect(isOpen('en_progreso')).toBe(true)
  expect(isOpen('resuelta')).toBe(false)
})
