import { beforeEach, describe, expect, it } from 'vitest'
import { classify } from './classifier'
import { createDemoApi, resetDemo } from './demoApi'

let token: string | null = null
const api = createDemoApi(() => token)

async function loginAs(email: string) {
  token = (await api.login(email, 'demo1234')).access_token
}

beforeEach(() => {
  resetDemo()
  token = null
})

describe('clasificador del navegador', () => {
  it('coincide con las reglas del backend', () => {
    expect(classify('Cables expuestos', 'Junto a la escalera hay cables pelados')).toMatchObject({ category: 'electrico', priority: 'critica' })
    expect(classify('Baño tapado', 'El inodoro no funciona')).toMatchObject({ category: 'sanitario', priority: 'alta' })
    expect(classify('Pared sucia', '').category).not.toBe('tecnologia')
    expect(classify('Consulta', 'Necesito ayuda').category).toBe('otro')
  })
})

describe('API de la demo', () => {
  it('rechaza credenciales incorrectas y sesiones sin token', async () => {
    await expect(api.login('admin@reparo.cl', 'mala')).rejects.toMatchObject({ status: 401 })
    await expect(api.me()).rejects.toMatchObject({ status: 401 })
  })

  it('carga datos de ejemplo y respeta lo que ve cada rol', async () => {
    await loginAs('admin@reparo.cl')
    const all = await api.incidents({})
    expect(all.total).toBe(36)
    await loginAs('docente@reparo.cl')
    const mine = await api.incidents({})
    expect(mine.total).toBeLessThan(36)
    await expect(api.metrics()).rejects.toMatchObject({ status: 403 })
  })

  it('recorre el flujo completo: reportar, asignar y resolver', async () => {
    await loginAs('docente@reparo.cl')
    const form = new FormData()
    form.set('title', 'Enchufe con chispa')
    form.set('description', 'Sale humo del enchufe')
    form.set('location_id', '1')
    const created = await api.createIncident(form)
    expect(created).toMatchObject({ category: 'electrico', priority: 'critica', status: 'abierta' })
    await expect(api.updateIncident(created.id, { status: 'cerrada' })).rejects.toMatchObject({ status: 403 })

    await loginAs('admin@reparo.cl')
    const assigned = await api.updateIncident(created.id, { assignee_id: 2 })
    expect(assigned.status).toBe('asignada')

    await loginAs('tecnico@reparo.cl')
    await expect(api.updateIncident(created.id, { priority: 'baja' })).rejects.toMatchObject({ status: 403 })
    const done = await api.updateIncident(created.id, { status: 'resuelta' })
    expect(done.resolved_at).not.toBeNull()
    expect(done.events.map((e) => e.kind)).toEqual(['created', 'update', 'update'])

    const metrics = await api.metrics()
    expect(metrics.total).toBe(37)
  })
})
