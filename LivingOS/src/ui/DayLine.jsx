import { hmToMin, minToHm, secOfDay } from '../shared/dates.js'
import { liveDay } from '../shared/store.js'

// The Day Line: your day from start hour to wrap-up hour.
// Solid Daylight = productive time, Rose ticks = distraction, the dot = now, dashes = time still ahead.
export function DayLine({ day, settings, timer, now, labels = true, className = '' }) {
  const from = hmToMin(settings.dayStart) * 60
  const to = Math.max(hmToMin(settings.dayEnd) * 60, from + 3600)
  const span = to - from
  const pct = (sec) => `${(Math.min(Math.max(sec - from, 0), span) / span) * 100}%`
  const nowSec = secOfDay(now)

  // The timer's stretch in progress hasn't been written to the day yet.
  const segs = day ? liveDay(day, timer, now).segs : []

  const visible = segs.filter(([a, b, k]) => k !== 'n' && b > from && a < to)

  return (
    <div className={`dayline ${className}`} role="img" aria-label={describe(segs, settings)}>
      {labels && <span>{minToHm(from / 60)}</span>}
      <div className="dayline-track">
        <div className="dayline-past" style={{ width: pct(nowSec) }} />
        <div className="dayline-future" style={{ left: pct(nowSec) }} />
        {visible.map(([a, b, k], i) => (
          <div
            key={i}
            className={k === 'f' || k === 'm' ? 'dayline-seg' : 'dayline-tick'}
            style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` }}
            title={`${k === 'f' || k === 'm' ? 'Productive' : 'Distracted'} ${minToHm(a / 60)}–${minToHm(b / 60)}`}
          />
        ))}
        <div className="dayline-now" style={{ left: pct(nowSec) }} title={`Now ${minToHm(nowSec / 60)}`} />
      </div>
      {labels && <span>{minToHm(to / 60)}</span>}
    </div>
  )
}

function describe(segs, settings) {
  const sum = (...kinds) => Math.round(segs.reduce((s, [a, b, k]) => (kinds.includes(k) ? s + b - a : s), 0) / 60)
  return `Day from ${settings.dayStart} to ${settings.dayEnd}: ${sum('f', 'm')} minutes productive, ${sum('d')} minutes distracted`
}
