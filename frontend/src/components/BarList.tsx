interface Item {
  label: string
  value: number
  tone?: string
}

/** Barras horizontales simples, sin librerías de gráficos. */
export function BarList({ items, empty = 'Sin datos todavía' }: { items: Item[]; empty?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  if (items.every((i) => i.value === 0)) return <p className="muted">{empty}</p>
  return (
    <ul className="bars">
      {items.map((item) => (
        <li key={item.label}>
          <span className="bars-label">{item.label}</span>
          <span className="bars-track">
            <span
              className={`bars-fill ${item.tone ?? ''}`}
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </span>
          <span className="bars-value">{item.value}</span>
        </li>
      ))}
    </ul>
  )
}
