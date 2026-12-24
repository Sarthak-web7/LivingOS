import { useState } from 'react'
import { UNDO_MS } from '../shared/bookmarks.js'
import { dayText, hmToMin } from '../shared/dates.js'
import { plural } from '../shared/format.js'
import { lockText } from '../shared/lock.js'
import { canMarkDone, DEFAULT_BLOCK, filledByYou, isUntimed } from '../shared/plan.js'
import {
  clearDay, copiesOf, copyByDays, copyToDays, duplicate, fieldsOf, makeUntimed, moveByDays, moveToDay, moveToFree,
  pasteCopies, pasteMoves, patchEach, patchWork, removeEach, sessionsOf, setDue, shiftDay,
} from '../shared/planEdit.js'
import { withoutSite, withSite } from '../shared/popup.js'
import { liveDay, send } from '../shared/store.js'
import { crossDay } from '../shared/tasks.js'
import { Calendar } from '../ui/DatePicker.jsx'
import { go } from '../ui/hooks.js'
import { Popover } from '../ui/Popover.jsx'
import { Toast } from '../ui/Toast.jsx'
import { usePlanEdits } from './usePlanEdits.js'

const noop = () => {}
const TIMER_WORD = { start: 'started', pause: 'paused', resume: 'resumed', stop: 'stopped' }
// 'Today' in the middle of a line.
const midText = (day, today) => dayText(day, today).replace(/^(Today|Tomorrow|Yesterday)$/, (w) => w.toLowerCase())

// What the menus of shared/planMenu.js do, and the keys that go with them, for every page of the dashboard. All of
// it can be undone (usePlanEdits.js). `onEdit(task)` opens the dialog, `onPicked(ids)` hears which blocks a
// paste or a move made or put somewhere, and `onRefused` why a running locked block wouldn't change (a note
// says so without it). Render `layer` for the notes and Pick a date….
export function useTaskActions({ data, now, onEdit, onPicked = noop, onRefused }) {
  const { tasks, timer, today, settings } = data
  const [dateFor, setDateFor] = useState(null) // Pick a date…: { to: 'copy-to' | 'move-to' | 'due', ids, rect }
  const plan = usePlanEdits({ timerId: timer?.taskId, dayStart: settings.dayStart, onRefused: onRefused ?? ((r) => plan.say(lockText(r))) })
  const nowMin = (now - new Date(now).setHours(0, 0, 0, 0)) / 60000
  const at = { today, nowMin: Math.floor(nowMin), dayStart: settings.dayStart }
  // Time's in with the timer: an open one asks "Done?" in amber, and its tick works both ways at once.
  const sofar = liveDay(data.day, timer, now)
  const filled = new Set(tasks.filter((t) => filledByYou(t, sofar)).map((t) => t.id))

  const cut = new Set(plan.clip?.mode === 'cut' ? plan.clip.items.map((t) => t.id) : []) // faint until they're pasted

  const mineOf = (ids) => tasks.filter((t) => ids.includes(t.id))
  const blocksOf = (day) => tasks.filter((t) => t.day === day && t.start).map((t) => t.id)
  const titleOf = (id) => `‘${tasks.find((t) => t.id === id)?.title}’`
  // '‘Essay’' or '3 blocks'.
  const named = (ids) => (ids.length === 1 ? titleOf(ids[0]) : plural(ids.length, 'block'))
  const pickMade = (r) => r?.made.length && onPicked(r.made)

  // A note with a way back, for what isn't a change to a task.
  const offer = (message, back) =>
    plan.say(message, 'Undo', () => {
      plan.dismiss()
      back()
    })

  const setFields = (label, ids, fields) => plan.edit(label, (list, m) => patchEach(list, Object.fromEntries(ids.map((id) => [id, fields])), m))
  const setWork = (label, id, fields) => plan.edit(label, (list, m) => patchWork(list, id, fields, m))
  const remove = (ids) => plan.edit('delete', (list, m) => removeEach(list, ids, m), (r) => `Deleted ${named(r.changed)}`)
  const cross = (id) => plan.record('crossing out', () => crossDay(id, today))

  // Says what it did: only the new tab shows the timer.
  async function runTimer(op, id = timer?.taskId) {
    await send(`timer:${op}`, { taskId: id })
    plan.say(`Timer ${TIMER_WORD[op]}${tasks.some((t) => t.id === id) ? ` for ${titleOf(id)}` : ''}`)
  }

  async function mark(ids, done) {
    if (done && ids.includes(timer?.taskId)) await send('timer:stop')
    await setFields(done ? 'mark done' : 'mark not done', ids, { done, doneAt: done ? Date.now() : null })
  }
  const markable = (ids, done) => mineOf(ids).filter((t) => t.done !== done && (canMarkDone(t, today, nowMin) || filled.has(t.id))).map((t) => t.id)
  // Ctrl+Enter: done, or not done again when they all are.
  function toggleDone(ids) {
    const open = markable(ids, true)
    const done = markable(ids, false)
    if (open.length) mark(open, true)
    else if (done.length) mark(done, false)
    else plan.say('It can be marked done once its time is over')
  }

  function take(ids, mode) {
    const items = mineOf(ids)
    if (!items.length) return
    plan.setClip({ mode, items })
    plan.say(`${mode === 'cut' ? 'Cut' : 'Copied'} ${named(ids)}`)
  }

  const again = (ids, label = 'duplicate') => plan.edit(label, (list, m) => duplicate(list, ids, m)).then(pickMade)

  // Puts what was copied on `day`, at `start` or at its own times. On top of itself (Ctrl+C, Ctrl+V without
  // moving) it goes in the next free time instead.
  async function paste(target) {
    const { clip } = plan
    if (!clip) return
    const ids = clip.items.map((t) => t.id)
    const note = () => `Pasted ${ids.length === 1 ? `‘${clip.items[0].title}’` : plural(ids.length, 'block')}`
    if (clip.mode === 'cut') {
      const r = await plan.edit('move', (list, m) => pasteMoves(list, clip.items, target, m), note)
      if (!r.refusal) plan.setClip(null)
      return onPicked(r.changed)
    }
    const under = (t) => t.day === target.day && (target.start === undefined || (hmToMin(t.start) <= target.start && target.start < hmToMin(t.start) + (t.estimate || DEFAULT_BLOCK)))
    if (tasks.some((t) => ids.includes(t.id) && t.start && under(t))) return again(ids, 'paste')
    pickMade(await plan.edit('paste', (list, m) => pasteCopies(list, clip.items, target, m), note))
  }

  // Copy to and Move to: `row` is a day, next week or, for a copy, several days.
  async function sendTo(to, ids, row) {
    const list = row.days ?? (row.arg ? [row.arg] : [])
    const where = row.id === 'week' ? 'next week' : list.length === 1 ? midText(list[0], today) : plural(list.length, 'day')
    if (to === 'move-to') {
      const change = row.id === 'week' ? (all, m) => moveByDays(all, ids, 7, m) : (all, m) => moveToDay(all, ids, row.arg, m)
      return plan.edit('move', change, (r) => `Moved ${named(r.changed)} to ${where}`)
    }
    const change = row.id === 'week' ? (all, m) => copyByDays(all, ids, 7, m) : (all, m) => copyToDays(all, ids, list, m)
    const r = await plan.edit('copy', change, () => `Copied ${named(ids)} to ${where}`)
    if (!r.made.length) plan.say(`Already there`)
  }

  const due = (id, key) => plan.edit('deadline change', (list, m) => setDue(list, id, key, m))

  // On the Plan page, on its day, picked.
  function show(task) {
    const day = !task.day || (isUntimed(task) && task.day < today) ? today : task.day
    go(`/plan?day=${day}&task=${task.id}`)
  }

  // Counts a site for a task, or stops counting it.
  const countSite = (id, host, on) =>
    plan.edit(
      'site change',
      (list) => ({ tasks: (on ? withSite : withoutSite)(list, id, host), changed: [id], made: [], refusal: null }),
      () => (on ? `Time on ${host} counts for ${titleOf(id)}` : `Time on ${host} doesn't count for ${titleOf(id)} now`),
    )

  // ----- What was picked in a menu: `row` from it, `inside` the id of the row it was in, `rect` where it was -----

  function doTasks(row, inside, ids, rect) {
    const mine = mineOf(ids)
    if (!mine.length) return // gone while the menu was open
    if (row.id === 'date') return setDateFor({ to: inside, ids, rect })
    if (inside === 'copy-to' || (inside === 'move-to' && ['day', 'week'].includes(row.id))) return sendTo(inside, ids, row)
    const does = {
      edit: () => onEdit(mine[0]),
      show: () => show(mine[0]),
      timer: () => runTimer('start', row.arg),
      pause: () => runTimer('pause'),
      resume: () => runTimer('resume'),
      stop: () => runTimer('stop'),
      'open-site': () => chrome.tabs.create({ url: `https://${row.arg}` }),
      done: () => mark(markable(ids, true), true),
      undone: () => mark(markable(ids, false), false),
      cut: () => take(ids, 'cut'),
      copy: () => take(ids, 'copy'),
      duplicate: () => again(ids),
      free: () => plan.edit('move', (list, m) => moveToFree(list, mine.filter((t) => !t.done).map((t) => t.id), m)),
      untimed: () => plan.edit('move', (list, m) => makeUntimed(list, ids, m), (r) => `${named(r.changed)} ${r.changed.length === 1 ? 'is' : 'are'} untimed now`),
      apply: () => plan.applyToAll({ id: ids[0], fields: fieldsOf(mine[0], row.arg) }, copiesOf(tasks, ids[0], today).map((t) => t.id)),
      length: () => setFields('length change', ids, { estimate: row.arg }),
      priority: () => setFields('priority change', ids, { priority: row.arg }),
      lock: () => setFields('lock change', ids, { locked: !row.checked }),
      color: () => setFields('colour change', ids, { color: row.arg }),
      delete: () => remove(ids),
      'delete-all': () => remove([...ids, ...copiesOf(tasks, ids[0], today).map((t) => t.id)]),
    }
    does[row.id]?.()
  }

  // For a deadline or a row of the Time page: what a repeat shares goes to all its open sessions.
  function doWork(row, inside, id, rect) {
    const does = {
      cross: () => cross(id),
      due: () => due(id, row.arg),
      'due-date': () => setDateFor({ to: 'due', ids: [id], rect }),
      priority: () => setWork('priority change', id, { priority: row.arg }),
      color: () => setWork('colour change', id, { color: row.arg }),
      'delete-work': () => remove(sessionsOf(tasks, id).map((t) => t.id)),
    }
    if (does[row.id]) does[row.id]()
    else doTasks(row, inside, [id], rect)
  }

  // For a day, or an empty time in it (`start`, in minutes). The page does the rest: New, Select all, Open.
  function doDay(row, inside, { day, start }, rect) {
    if (inside === 'copy-day-to') return row.id === 'date' ? setDateFor({ to: 'copy-to', ids: blocksOf(day), rect }) : sendTo('copy-to', blocksOf(day), row)
    const does = {
      paste: () => paste({ day, start }),
      'paste-day': () => paste({ day }),
      'copy-day': () => take(blocksOf(day), 'copy'),
      shift: async () => {
        const r = await plan.edit('shift', (list, m) => shiftDay(list, day, row.arg, m), (x) => `Shifted ${plural(x.changed.length, 'block')}`)
        if (!r.changed.length && !r.refusal) plan.say('No room to shift')
      },
      undo: plan.undo,
      redo: plan.redo,
      clear: () => plan.edit('clear', (list, m) => clearDay(list, day, m), (r) => `Deleted ${plural(r.changed.length, 'unfinished block')}`),
    }
    does[row.id]?.()
  }

  // What the task dialog writes for `task` (none for a new one), so it can be undone.
  const inDialog = (task) => (label, fn) => plan.record(label, fn, label === 'delete' ? () => `Deleted ‘${task.title}’` : undefined)

  const layer = (
    <>
      {dateFor && (
        <Popover anchor={dateFor.rect} gap={0} onClose={() => setDateFor(null)} className="date-pop" label={{ 'move-to': 'Move to', 'copy-to': 'Copy to', due: 'Deadline' }[dateFor.to]}>
          <Calendar
            value={dateFor.to === 'due' ? (tasks.find((t) => t.id === dateFor.ids[0])?.due ?? null) : null}
            today={today}
            min={today}
            marks={dateFor.to === 'due' ? undefined : new Set(tasks.filter((t) => t.start && t.day).map((t) => t.day))}
            onChange={(key) => {
              setDateFor(null)
              if (dateFor.to === 'due') due(dateFor.ids[0], key)
              else sendTo(dateFor.to, dateFor.ids, { id: 'day', arg: key })
            }}
          />
        </Popover>
      )}
      {plan.toast && <Toast key={plan.toast.key} message={plan.toast.message} action={plan.toast.action} onAction={plan.toast.onAction} ms={UNDO_MS} onDone={plan.dismiss} />}
    </>
  )

  return { plan, at, nowMin, filled, cut, offer, remove, cross, mark, toggleDone, runTimer, take, again, paste, pickMade, countSite, show, doTasks, doWork, doDay, inDialog, layer }
}
