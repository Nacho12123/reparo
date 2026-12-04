// Versión en el navegador del clasificador por reglas del backend (backend/app/classifier.py).
import type { Category, Priority, Suggestion } from '../types'

const CATEGORY_KEYWORDS: Record<Exclude<Category, 'otro'>, string[]> = {
  electrico: ['luz', 'luces', 'ampolleta', 'foco', 'enchufe', 'electric', 'cable', 'corto circuito', 'cortocircuito', 'tablero', 'interruptor', 'fluorescente', 'chispa'],
  sanitario: ['baño', 'bano', 'wc', 'inodoro', 'lavamanos', 'llave', 'agua', 'filtracion', 'gotera', 'cañeria', 'caneria', 'desague', 'tapado', 'fuga', 'urinario', 'estanque'],
  mobiliario: ['silla', 'mesa', 'banco', 'pupitre', 'escritorio', 'estante', 'casillero', 'locker', 'pizarra', 'puerta del mueble', 'cajon'],
  tecnologia: ['proyector', 'computador', 'notebook', 'pc', 'internet', 'wifi', 'red', 'impresora', 'parlante', 'telon', 'data', 'pantalla', 'televisor', 'router'],
  estructura: ['muro', 'pared', 'techo', 'piso', 'grieta', 'vidrio', 'ventana', 'puerta', 'baldosa', 'escalera', 'cielo', 'reja', 'humedad', 'pintura', 'techumbre'],
  climatizacion: ['calefaccion', 'calefactor', 'estufa', 'aire acondicionado', 'ventilador', 'frio', 'calor', 'climatizacion'],
  seguridad: ['extintor', 'alarma', 'camara', 'cerradura', 'candado', 'salida de emergencia', 'red humeda', 'señaletica', 'senaletica', 'detector de humo'],
  aseo: ['basura', 'sucio', 'aseo', 'plaga', 'ratones', 'olor', 'derrame', 'palomas'],
}

const RISK_CATEGORY: Record<string, Category> = {
  chispa: 'electrico', 'cable expuesto': 'electrico', 'cables expuestos': 'electrico', electrocut: 'electrico',
  'olor a gas': 'seguridad', 'fuga de gas': 'seguridad', fuego: 'seguridad', incendio: 'seguridad', humo: 'seguridad',
  inundacion: 'sanitario', inundado: 'sanitario', derrumbe: 'estructura',
}

const CRITICAL = ['fuego', 'incendio', 'humo', 'chispa', 'olor a gas', 'fuga de gas', 'cable expuesto', 'cables expuestos', 'electrocut', 'inundacion', 'inundado', 'derrumbe', 'se cayo el techo', 'herido', 'riesgo de caida', 'vidrio roto en']
const HIGH = ['roto', 'rota', 'quebrado', 'quebrada', 'no funciona', 'sin agua', 'sin luz', 'corte', 'fuga', 'filtracion', 'peligro', 'riesgo', 'suelto', 'suelta', 'tapado', 'urgente', 'no cierra']
const LOW = ['rayado', 'pintura', 'estetico', 'sugerencia', 'cuando se pueda', 'leve', 'pequeño', 'pequeno']

export function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '')
}

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function count(text: string, word: string): number {
  const w = normalize(word)
  if (w.includes(' ') || w.length > 6) return text.split(w).length - 1
  return (text.match(new RegExp(`(?<![\\p{L}\\p{N}_])${escape(w)}`, 'gu')) ?? []).length
}

const has = (text: string, word: string) => count(text, word) > 0

export function classify(title: string, description: string): Suggestion {
  const text = normalize(`${title} ${title} ${description}`)

  const scores = Object.fromEntries(
    Object.entries(CATEGORY_KEYWORDS).map(([cat, words]) => [cat, words.reduce((n, w) => n + count(text, w), 0)]),
  ) as Record<Category, number>
  for (const [risk, cat] of Object.entries(RISK_CATEGORY)) if (has(text, risk)) scores[cat] += 3

  let category: Category = 'otro'
  let best = 0
  for (const [cat, score] of Object.entries(scores) as [Category, number][]) {
    if (score > best) {
      best = score
      category = cat
    }
  }
  const total = Object.values(scores).reduce((a, b) => a + b, 0)
  const confidence =
    best === 0 ? 0.3 : Math.round(Math.min(0.95, (0.45 + 0.15 * Math.min(best, 3)) * (0.6 + 0.4 * (best / total))) * 100) / 100

  let priority: Priority
  let reason: string
  const critical = CRITICAL.find((w) => has(text, w))
  if (critical) {
    priority = 'critica'
    reason = `Se detectó un posible riesgo: «${critical}».`
  } else if (HIGH.some((w) => has(text, w))) {
    priority = 'alta'
    reason = 'Describe algo dañado o que no funciona.'
  } else if (LOW.some((w) => has(text, w))) {
    priority = 'baja'
    reason = 'Parece un problema menor o estético.'
  } else {
    priority = 'media'
    reason = 'Sin señales de urgencia en la descripción.'
  }
  if (category === 'seguridad' && (priority === 'baja' || priority === 'media')) {
    priority = 'alta'
    reason = 'Los equipos de seguridad se priorizan siempre.'
  }
  return { category, priority, confidence, source: 'reglas', reason }
}
