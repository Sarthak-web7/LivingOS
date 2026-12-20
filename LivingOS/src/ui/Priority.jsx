// Priority as signal bars, the way Linear draws it: no colour of its own, just how many bars are lit.
export const PRIORITIES = [
  { level: 1, name: 'Top', short: 'P1' },
  { level: 2, name: 'High', short: 'P2' },
  { level: 3, name: 'Normal', short: 'P3' },
]

export const priorityName = (level) => PRIORITIES.find((p) => p.level === level)?.name ?? 'Normal'

export function PriorityIcon({ level = 3, size = 14, className = '' }) {
  const lit = 4 - level
  const bars = [
    { x: 1, h: 5 },
    { x: 5.5, h: 9 },
    { x: 10, h: 13 },
  ]
  return (
    <svg
      className={`prio-icon prio-${level} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 14 14"
      role="img"
      aria-label={`${priorityName(level)} priority`}
    >
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={13.5 - b.h} width="3" height={b.h} rx="1" fill="currentColor" opacity={i < lit ? 1 : 0.22} />
      ))}
    </svg>
  )
}
