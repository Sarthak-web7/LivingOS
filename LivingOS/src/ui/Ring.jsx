// A ring of ticks, after the moon gate behind the boss. `value` (0 to 1) lights them clockwise from the top.
export function Ring({ size = 300, ticks = 120, value = 0, color = 'var(--daylight)', label, children, className = '' }) {
  const c = size / 2
  const outer = c - 4
  const inner = c - 20
  const lit = Math.round(Math.min(Math.max(value, 0), 1) * ticks)

  const lines = []
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2 - Math.PI / 2
    const long = i % 10 === 0
    const r0 = long ? inner - 6 : inner
    const on = i < lit
    lines.push(
      <line
        key={i}
        x1={c + Math.cos(a) * r0}
        y1={c + Math.sin(a) * r0}
        x2={c + Math.cos(a) * outer}
        y2={c + Math.sin(a) * outer}
        className={on ? (i === lit - 1 ? 'ring-tick on lead' : 'ring-tick on') : 'ring-tick'}
        strokeWidth={long ? 2.4 : 1.6}
        strokeLinecap="round"
      />,
    )
  }

  return (
    <div className={`ring ${className}`} style={{ width: size, height: size, color }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        {lines}
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  )
}
