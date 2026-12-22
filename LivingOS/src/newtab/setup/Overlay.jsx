// The overlay from the corner of web pages, drawn for setup: its numbers and words come from the same
// view the background sends the real one (shared/island.js).
import { islandView } from '../../shared/island.js'
import { emptyTrack } from '../../shared/productive.js'
import { minuteOf } from '../../shared/ritual.js'
import { emptyDay } from '../../shared/store.js'
import { newTask, withTaskDefaults } from '../../shared/tasks.js'

// Your first task with a site, or one to show it with.
export function sampleTask(planned) {
  const online = planned.find((t) => t.sites?.length)
  return online ?? withTaskDefaults(newTask({ id: 'sample', title: planned[0]?.title ?? 'Essay', start: '15:00', estimate: 60, sites: ['docs.google.com'] }))
}

// The overlay's three states as the background would send them (island.js), 25 minutes into the day.
export function sampleOverlays({ data, s, planned, now }) {
  const task = sampleTask(planned)
  const ctx = { tasks: [task], sites: s.sites, island: true, now, today: data.today, nowMin: minuteOf(now), limitSec: s.budgetMin * 60 }
  const day = { ...emptyDay(), tasks: { [task.id]: 1500 }, segs: [[0, 1500, 'f']] }
  const idle = emptyTrack(now, data.today)
  const view = (url, track = idle, record = day) => islandView({ tabId: 1, url, track, timer: null, day: record, ctx })
  return {
    counting: view(`https://${task.sites[0]}`, { ...idle, seen: { page: { tabId: 1 } } }),
    limit: view(`https://${s.sites[0] ?? 'youtube.com'}/`),
    rest: view('https://example.com/'),
  }
}

const tone = (v) => (v.mode === 'distract' ? 'var(--rose)' : v.mode === 'rest' ? 'rgba(255, 255, 255, 0.4)' : (v.color ?? 'var(--daylight)'))

function OverlayRing({ v }) {
  return <span className={`su-ov-ring ${v.mode === 'rest' ? 'off' : ''}`} style={{ '--p': `${Math.min(v.progress, 1) * 100}%` }} />
}

// The capsule in the corner of a page (content/island.js), drawn here with the same numbers and colours.
export function Overlay({ v }) {
  if (!v) return null
  return (
    <span className="su-ov" style={{ '--c': tone(v) }}>
      <OverlayRing v={v} />
      <span className="num">{v.minutes}</span>
    </span>
  )
}

// The same, opened.
export function OverlayCard({ v }) {
  if (!v) return null
  return (
    <span className="su-ov card" style={{ '--c': tone(v) }}>
      <span className="su-ov-lab">
        <OverlayRing v={v} /> {v.state}
      </span>
      <span className="su-ov-big">
        <span className="num">{v.minutes}</span> <span className="su-ov-of">{v.planned}</span>
      </span>
    </span>
  )
}
