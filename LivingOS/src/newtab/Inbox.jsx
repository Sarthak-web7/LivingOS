import { Bell, CalendarDays, CircleHelp, Clock, Flag, Hourglass, Moon, PenLine } from 'lucide-react'
import { useRef, useState } from 'react'
import { hm } from '../shared/format.js'
import { KINDS, badgeCount, badgeText } from '../shared/notices.js'
import { noticeMenu } from '../shared/pageMenu.js'
import { ANSWER_TEXT, reviewTasks } from '../shared/review.js'
import { changeSettings } from '../shared/settings.js'
import { send } from '../shared/store.js'
import { nowAndNext } from '../shared/tasks.js'
import { go } from '../ui/hooks.js'
import { Popover } from '../ui/Popover.jsx'
import './inbox.css'

const ICONS = { soon: Clock, late: Clock, review: Moon, drift: CircleHelp, plan: CalendarDays, tally: PenLine, limit: Hourglass, budget: Hourglass, deadline: Flag }

// The bell in the top bar: a count of what needs you and what you haven't seen, and the list under it.
// Without `onRitual`/`onTask` (the Plan and Time pages) its actions go to the new tab. `onMenu` and `offer` are
// TopNav's.
export function InboxButton({ data, onRitual, onTask, onSettings, onMenu, offer }) {
  const btn = useRef(null)
  const [open, setOpen] = useState(false)
  const n = badgeCount(data.inbox, data.doneAsk, data.today)
  const toggle = () => {
    if (!open) send('notice:act', { action: 'seen' })
    setOpen(!open)
  }
  return (
    <>
      <button ref={btn} className="icon-btn inbox-btn" title="Notifications" aria-label={n ? `Notifications, ${n} new` : 'Notifications'} aria-expanded={open} onClick={toggle}>
        <Bell size={16} strokeWidth={1.5} />
        {n > 0 && (
          <span className="inbox-badge num" aria-hidden="true">
            {badgeText(n)}
          </span>
        )}
      </button>
      {open && <InboxPanel data={data} anchor={btn.current} onClose={() => setOpen(false)} onRitual={onRitual} onTask={onTask} onSettings={onSettings} onMenu={onMenu} offer={offer} />}
    </>
  )
}

const line = (i) => (
  <>
    {i.before}
    {i.strong && <b>{i.strong}</b>}
    {i.after}
  </>
)

function InboxPanel({ data, anchor, onClose, onRitual, onTask, onSettings, onMenu, offer }) {
  const { inbox, doneAsk, tasks, timer, today, settings } = data
  // What was new when it opened keeps its dot while the panel is open (opening marks it all seen).
  const [fresh] = useState(() => new Set(inbox.items.filter((i) => !i.seen).map((i) => i.id)))
  const byId = new Map(tasks.map((t) => [t.id, t]))

  const done = (fn) => () => {
    onClose()
    fn()
  }
  const ritual = (kind) => (onRitual ? onRitual(kind) : go(`/?${kind}=1`))
  const openTask = (id) => (onTask ? onTask(id) : go(`/?task=${id}`))

  const asks = inbox.items.filter((i) => i.day === today && i.open && KINDS[i.kind]?.level === 'ask').sort((a, b) => (a.kind === 'review' ? -1 : b.kind === 'review' ? 1 : b.at - a.at))
  const doneTask = doneAsk?.open && tasks.find((t) => t.id === doneAsk.open.taskId && !t.done)
  const past = inbox.items.filter((i) => !(i.open && KINDS[i.kind]?.level === 'ask')).sort((a, b) => b.at - a.at)
  const todays = past.filter((i) => i.day === today)
  const earlier = past.filter((i) => i.day < today)

  // A row's one action, for today's items whose subject is still there.
  const action = (i) => {
    if (i.day !== today && i.kind !== 'deadline') return null
    const task = i.taskId ? byId.get(i.taskId) : null
    if (i.kind === 'soon' || i.kind === 'late') {
      if (!task || task.done) return null
      const op = task.sites.length ? 'open' : 'timer'
      return [op === 'open' ? 'Open' : 'Start timer', () => send('notice:act', { action: 'note', id: i.id, op })]
    }
    if (i.kind === 'plan') return ['Plan', () => go('/plan')]
    if (i.kind === 'tally') return ['Open', () => ritual('tally')]
    if (i.kind === 'review') return ['Review', () => ritual('review')]
    if (i.kind === 'budget' || i.kind === 'limit') return ['Time', () => go('/time')]
    if (i.kind === 'deadline' && task && !task.done) return ['Open', () => openTask(task.id)]
    return null
  }

  async function turnOff({ patch, said }) {
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, settings[k]]))
    await changeSettings(() => patch)
    offer(said, () => changeSettings(() => before))
  }

  const menu = (i) => (e) => {
    const act = action(i)
    const does = { act: act && done(act[1]), edit: done(() => openTask(i.taskId)), off: turnOff, settings: done(onSettings) }
    onMenu(e, 'Notification actions', noticeMenu({ kind: i.kind, act: act?.[0], task: byId.has(i.taskId) }), (row) => does[row.id](row))
  }

  const row = (i) => {
    const Icon = ICONS[i.kind] ?? Clock
    const act = action(i)
    const answer = i.kind === 'drift' && i.answer ? ANSWER_TEXT[i.answer] : ''
    return (
      <li key={i.id} className="inbox-row" onContextMenu={menu(i)}>
        <Icon className="inbox-ic" size={14} strokeWidth={1.6} aria-hidden="true" />
        <div className="inbox-main">
          <p className="inbox-line">
            {line(i)}
            {answer && `, ${answer}`}
          </p>
          <p className="inbox-meta num">
            {fresh.has(i.id) && <span className="inbox-dot" aria-label="New" />}
            {hm(i.at)}
          </p>
        </div>
        {act && (
          <button className="inbox-act" onClick={done(act[1])}>
            {act[0]}
          </button>
        )}
      </li>
    )
  }

  const driftAsk = (i) => {
    const own = i.taskId && tasks.find((t) => t.id === i.taskId && !t.done)
    const back = own || nowAndNext(tasks, timer, today).now
    const answer = (key) => () => send('notice:act', { action: 'drift', id: i.id, answer: key })
    return (
      <div key={i.id} className="inbox-ask" onContextMenu={menu(i)}>
        <p className="inbox-line">
          <CircleHelp className="inbox-ic" size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>
            {line(i)}. What happened?
          </span>
        </p>
        <div className="inbox-answers">
          <button className="inbox-act" onClick={answer('break')}>
            Taking a break
          </button>
          <button className="inbox-act" onClick={answer('came-up')}>
            Something came up
          </button>
          {back && (
            <button className="inbox-act" onClick={answer('back')}>
              Back to {back.title}
            </button>
          )}
          <button className="inbox-act quiet" onClick={answer('not-today')}>
            Not today
          </button>
        </div>
      </div>
    )
  }

  // "2 minutes in. Keep going?" after Start 2 minutes on the gate.
  const startAsk = (i) => {
    const answer = (key) => () => send('notice:act', { action: 'start', id: i.id, answer: key })
    return (
      <div key={i.id} className="inbox-ask" onContextMenu={menu(i)}>
        <p className="inbox-line">
          <CircleHelp className="inbox-ic" size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>{line(i)}</span>
        </p>
        <div className="inbox-answers">
          <button className="inbox-act solid" onClick={answer('yes')}>
            Keep going
          </button>
          <button className="inbox-act" onClick={answer('no')}>
            Take a break
          </button>
        </div>
      </div>
    )
  }

  const reviewAsk = (i) => {
    const n = reviewTasks(tasks, today).length
    return (
      <div key={i.id} className="inbox-ask" onContextMenu={menu(i)}>
        <p className="inbox-line">
          <Moon className="inbox-ic" size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>
            Day's ending. <b>{n} open</b>
          </span>
        </p>
        <div className="inbox-answers">
          <button className="inbox-act solid" onClick={done(() => ritual('review'))}>
            Review
          </button>
        </div>
      </div>
    )
  }

  const nothing = !asks.length && !doneTask && !past.length
  return (
    <Popover anchor={anchor} onClose={onClose} className="inbox-pop" label="Notifications" side="bottom">
      {nothing ? (
        <p className="inbox-empty">Nothing yet today.</p>
      ) : (
        <>
          {(asks.length > 0 || doneTask) && (
            <section>
              <h3 className="inbox-h">Needs you</h3>
              {asks.map((i) => (i.kind === 'review' ? reviewAsk(i) : i.kind === 'start' ? startAsk(i) : driftAsk(i)))}
              {doneTask && (
                <div className="inbox-ask">
                  <p className="inbox-line">
                    <CircleHelp className="inbox-ic" size={14} strokeWidth={1.6} aria-hidden="true" />
                    <span>
                      Done with <b>{doneTask.title}</b>?
                    </span>
                  </p>
                  <div className="inbox-answers">
                    <button className="inbox-act solid" onClick={() => send('island:act', { action: 'answer', id: `done:${doneTask.id}`, choice: 'yes' })}>
                      Done
                    </button>
                    <button className="inbox-act" onClick={() => send('island:act', { action: 'answer', id: `done:${doneTask.id}`, choice: 'no' })}>
                      Not yet
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
          <section>
            <h3 className="inbox-h">Today</h3>
            {todays.length ? <ul className="inbox-list">{todays.map(row)}</ul> : <p className="inbox-empty small">Nothing yet today.</p>}
          </section>
          {earlier.length > 0 && (
            <section>
              <h3 className="inbox-h">Earlier</h3>
              <ul className="inbox-list">{earlier.map(row)}</ul>
            </section>
          )}
        </>
      )}
    </Popover>
  )
}
