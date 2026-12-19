import { hmToMin, minToHm, secOfDay } from '../shared/dates.js'

// The Day Line: your day from start hour to wrap-up hour.
// Solid Daylight = focused time, Rose ticks = distraction, the dot = now, dashes = time still ahead.
export function DayLine({ day, settings, focus, now, labels = true, className = '' }) {
  const from = hmToMin(settings.dayStart) * 60
  const to = Math.max(hmToMin(settings.dayEnd) * 60, from + 3600)
  const span = to - from
  const pct = (sec) => `${(Math.min(Math.max(sec - from, 0), span) / span) * 100}%`
  const nowSec = secOfDay(now)

  const segs = [...(day?.segs ?? [])]
  // The focus stretch in progress hasn't been written to the day yet.
  if (focus?.runningSince) segs.push([secOfDay(focus.runningSince), nowSec, 'f'])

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
            className={k === 'f' ? 'dayline-seg' : 'dayline-tick'}
            style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` }}
            title={`${k === 'f' ? 'Focus' : 'Distracted'} ${minToHm(a / 60)}–${minToHm(b / 60)}`}
          />
        ))}
        <div className="dayline-now" style={{ left: pct(nowSec) }} title={`Now ${minToHm(nowSec / 60)}`} />
      </div>
      {labels && <span>{minToHm(to / 60)}</span>}
    </div>
  )
}

function describe(segs, settings) {
  const sum = (kind) => Math.round(segs.reduce((s, [a, b, k]) => (k === kind ? s + b - a : s), 0) / 60)
  return `Day from ${settings.dayStart} to ${settings.dayEnd}: ${sum('f')} minutes focused, ${sum('d')} minutes distracted`
}
