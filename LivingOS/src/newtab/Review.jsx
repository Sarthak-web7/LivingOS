import { useEffect } from 'react'
import { colorHex } from '../shared/colors.js'
import { longDate } from '../shared/dates.js'
import { duration } from '../shared/format.js'
import { ANSWER_TEXT, canTomorrow, daySummary, reviewTasks } from '../shared/review.js'
import { saveRitual } from '../shared/ritual.js'
import { liveDay, send } from '../shared/store.js'
import { Dialog } from '../ui/Dialog.jsx'
import { useNow } from '../ui/hooks.js'
import './inbox.css'
import './tasks.css'

// Evening: the tasks planned today that are still open, each settled with Done or Tomorrow, and what
// the day held. Opens by itself once a day, 30 minutes before the day ends, and from the list.
export function ReviewDialog({ data, onClose }) {
  const { tasks, today, settings, inbox, timer } = data
  const now = useNow(30_000)
  useEffect(() => {
    saveRitual({ reviewSeen: today })
  }, [today])

  const day = liveDay(data.day, timer, now)
  const open = reviewTasks(tasks, today)
  const s = daySummary({ day, tasks, settings, today, items: inbox.items })
  const press = (op, taskId) => () => send('notice:act', { action: 'review', op, taskId })
  const allToTomorrow = async () => {
    await send('notice:act', { action: 'review', op: 'all' })
    onClose()
  }

  const footer = open.length ? (
    <>
      <span className="grow" />
      <button className="pill quiet" onClick={onClose}>
        Later
      </button>
      <button className="pill" onClick={allToTomorrow} disabled={!open.some(canTomorrow)}>
        All to tomorrow
      </button>
    </>
  ) : (
    <>
      <span className="grow" />
      <button className="pill" onClick={onClose} autoFocus>
        Done
      </button>
    </>
  )

  return (
    <Dialog title={longDate()} label="Day's ending" onClose={onClose} className="ritual-dialog review-dialog" footer={footer}>
      <h3 className="ritual-h">Day's ending</h3>
      <p className="review-nums num">
        <span>
          <b>{duration(s.productiveSec)}</b> productive
        </span>
        <span>
          <b>{duration(s.distractedSec)}</b> of {s.budgetMin}m limit distracted
        </span>
        <span>
          <b>{s.done}</b> of {s.planned} done
        </span>
      </p>

      {open.length > 0 ? (
        <>
          <h4 className="review-h">Still open</h4>
          <ul className="ritual-list review-list-open">
            {open.map((t) => (
              <li key={t.id}>
                <span className="color-dot" style={{ '--c': colorHex(t.color) ?? 'var(--line)' }} />
                <span className="ritual-item">{t.title}</span>
                <span className="num small muted">{duration(day.tasks?.[t.id] ?? 0)}</span>
                <button className="inbox-act" onClick={press('done', t.id)}>
                  Done
                </button>
                {canTomorrow(t) && (
                  <button className="inbox-act" onClick={press('tomorrow', t.id)}>
                    Tomorrow
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="review-done">Everything's settled.</p>
      )}

      {(s.top.length > 0 || s.off.length > 0) && (
        <>
          <h4 className="review-h">What you did</h4>
          <ul className="review-list">
            {s.top.map((t) => (
              <li key={t.id}>
                <span className="color-dot" style={{ '--c': colorHex(t.color) ?? 'var(--line)' }} />
                <span className="review-title">{t.title}</span>
                <span className="num small muted">{duration(t.seconds)}</span>
              </li>
            ))}
            {s.off.map((o, i) => (
              <li key={`off-${i}`}>
                <span className="color-dot" style={{ '--c': 'var(--line)' }} />
                <span className="review-title">Off your tasks</span>
                <span className="num small muted">
                  {o.minutes}m{ANSWER_TEXT[o.answer] ? `, ${ANSWER_TEXT[o.answer]}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  )
}
