import { useEffect, useRef, useState } from 'react'

// Tally marks, as scratched on a cell wall: four strokes and a fifth across them.
// Each slot is a day: 'crossed' scratched out, 'missed' gone by unmarked, 'today' yours to mark,
// 'left' still to come. Strokes wobble a little, the same way every time (seeded by `seed`).
const SIZES = {
  sm: { h: 14, gap: 4.5, pad: 3, w: 1.7 },
  lg: { h: 24, gap: 7, pad: 4, w: 2.3 },
}

function wobble(seed, i, k) {
  let h = 2166136261
  for (const c of `${seed}:${i}:${k}`) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) / 4294967295) * 2 - 1
}

export function Tally({ slots, size = 'sm', seed = '', urgent = false, onCross, label }) {
  const s = SIZES[size]
  const before = useRef(slots)
  const [fresh, setFresh] = useState(-1)

  // A mark that just went from 'today' to 'crossed' draws itself in. Keyed on the marks
  // themselves, not the array, so the page's clock tick doesn't re-run it.
  const sig = slots.join()
  useEffect(() => {
    const i = slots.findIndex((v, j) => v === 'crossed' && before.current[j] === 'today')
    before.current = slots
    if (i >= 0) setFresh(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])
  useEffect(() => {
    if (fresh < 0) return
    const id = setTimeout(() => setFresh(-1), 700)
    return () => clearTimeout(id)
  }, [fresh])

  const groups = []
  for (let g = 0; g * 5 < slots.length; g++) groups.push(slots.slice(g * 5, g * 5 + 5))

  const width = s.pad * 2 + s.gap * 3 + 2
  const height = s.h + s.pad * 2

  function stroke(state, i, d) {
    const cls = `tally-stroke ${state} ${i === fresh ? 'fresh' : ''}`
    if (state === 'today' && onCross) {
      return (
        <g
          key={i}
          className="tally-target"
          role="button"
          tabIndex={0}
          aria-label="Cross out today"
          onClick={onCross}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onCross())}
        >
          <rect x={0} y={0} width={width} height={height} fill="transparent" />
          <path d={d} className={cls} strokeWidth={s.w} pathLength="1" />
        </g>
      )
    }
    return <path key={i} d={d} className={cls} strokeWidth={s.w} pathLength="1" />
  }

  return (
    <div
      className={`tally tally-${size} ${urgent ? 'urgent' : ''}`}
      role="img"
      aria-label={label ?? `${slots.filter((v) => v === 'crossed').length} of ${slots.length} days crossed out`}
    >
      {groups.map((group, g) => (
        <svg key={g} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="tally-group">
          {group.map((state, k) => {
            const i = g * 5 + k
            const j = (n) => wobble(seed, i, n)
            if (k < 4) {
              const x = s.pad + 1 + k * s.gap + j(1) * 0.6
              const top = s.pad + j(2) * 1.2
              const bottom = s.pad + s.h + j(3) * 1.2
              const bend = j(4) * 1.4
              const d = `M ${x + j(5) * 0.7} ${top} Q ${x + bend} ${(top + bottom) / 2} ${x - j(5) * 0.7} ${bottom}`
              return stroke(state, i, d)
            }
            // The fifth runs across the four, low left to high right.
            const x0 = s.pad - 1 + j(1)
            const x1 = width - s.pad + 1 + j(2)
            const y0 = s.pad + s.h * 0.78 + j(3) * 1.5
            const y1 = s.pad + s.h * 0.22 + j(4) * 1.5
            const d = `M ${x0} ${y0} Q ${(x0 + x1) / 2 + j(5)} ${(y0 + y1) / 2 + j(6) * 2} ${x1} ${y1}`
            return stroke(state, i, d)
          })}
        </svg>
      ))}
    </div>
  )
}
