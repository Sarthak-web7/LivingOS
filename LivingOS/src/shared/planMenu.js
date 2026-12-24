// What right-clicking a task, an empty time or a day offers, as rows (menu.js), on every page of the
// dashboard. `at` is { today, nowMin, dayStart }; `page` ('home' | 'plan' | 'time') decides which keys show.
// newtab/useTaskActions.jsx does what's picked, with planEdit.js.
import { addDays, dayText, quickDays, weekOf } from './dates.js'
import { estimate } from './format.js'
import { grouped } from './menu.js'
import { lockHolds } from './lock.js'
import { canMarkDone, DEFAULT_BLOCK, isUntimed } from './plan.js'
import { clearable, copiesOf, sessionsOf, shiftable } from './planEdit.js'
import { keysOf } from './shortcuts.js'
import { matchDomain, siteName } from './sites.js'
import { crossedToday } from './tally.js'
import { repeatDays, sessionDays } from './tasks.js'
import { siteDomain } from './tasksites.js'

const LENGTHS = [15, 30, 45, 60, 90, 120, 180]
const PRIORITY = [[1, 'Top'], [2, 'High'], [3, 'Normal']]
const SHIFTS = [[-30, '30 min earlier'], [15, '15 min later'], [30, '30 min later'], [60, '1 hour later']]
const WEEKDAYS = [1, 2, 3, 4, 5]
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]

// What all of them have, or undefined when they differ.
function shared(tasks, read) {
  const first = read(tasks[0])
  return tasks.every((t) => read(t) === first) ? first : undefined
}

// The days to send something on `day` to: the seven from today on or, for a day further off, its own week.
function dayRows(day, today, taken = new Set()) {
  const from = day > addDays(today, 6) ? weekOf(day)[0] : today
  return Array.from({ length: 7 }, (_, i) => addDays(from, i))
    .filter((d) => d !== day)
    .map((d) => ({ id: 'day', arg: d, label: dayText(d, today), disabled: taken.has(d) }))
}

const NEXT_WEEK = { id: 'week', label: 'Next week, same day' }
const DATE = { id: 'date', label: 'Pick a date…' }

function copyRows(day, today, { taken = new Set(), due = null } = {}) {
  const several = (id, label, weekdays) => {
    const days = repeatDays(day, null, weekdays, today).filter((d) => !taken.has(d) && !(due && d > due))
    return { id, label, days, disabled: !days.length }
  }
  return grouped(
    [several('weekdays', 'Mon to Fri', WEEKDAYS), several('every-day', 'Every day', EVERY_DAY)],
    dayRows(day, today, taken),
    [{ ...NEXT_WEEK, disabled: taken.has(addDays(day, 7)) }, DATE],
  )
}

const priorityRows = (now) => PRIORITY.map(([level, label]) => ({ id: 'priority', arg: level, label, checked: now === level }))

// Whether the timer can be started for a task: it's open, and on today's list.
export const canTime = (task, today) => !task.done && (task.day === today || (isUntimed(task) && task.day < today))

// The timer that's on, to pause or stop.
export const timerRows = (timer, page) => [
  { ...(timer.runningSince ? { id: 'pause', label: 'Pause timer' } : { id: 'resume', label: 'Resume timer' }), keys: keysOf('timer', page) },
  { id: 'stop', label: 'Stop timer' },
]

// The sites a task is done on, less any that count as distracting now.
function siteRows(task, gated) {
  const sites = (task.sites ?? []).filter((s) => !matchDomain(siteDomain(s), gated))
  const row = (site, label) => ({ id: 'open-site', arg: site, label })
  if (sites.length > 1) return [{ id: 'open-sites', label: 'Open', items: sites.map((s) => row(s, s)) }]
  return sites.map((s) => row(s, `Open ${siteName(siteDomain(s))}`))
}

// For one block or several, and for the tasks beside the days. `all` is every task; `filled` holds the ids
// whose time is in with the timer (they can be marked done before their block is over); `gated` the
// distraction list.
export function blockMenu({ tasks, all, filled, at, timer = null, gated = [], page = 'plan' }) {
  const { today, nowMin } = at
  const key = (id) => keysOf(id, page)
  const one = tasks.length === 1 ? tasks[0] : null
  const open = tasks.some((t) => !t.done)
  const timed = tasks.every((t) => t.start)
  const markable = tasks.filter((t) => canMarkDone(t, today, nowMin) || filled.has(t.id))
  // Locking one that's running would hold at once, with no undo: that's for the dialog, not a stray click.
  const running = tasks.some((t) => lockHolds({ ...t, locked: true }, today, nowMin))
  const day = shared(tasks, (t) => t.day) ?? tasks.map((t) => t.day ?? today).sort()[0]
  const copies = one ? copiesOf(all, one.id, today) : []
  const length = shared(tasks, (t) => t.estimate || DEFAULT_BLOCK)
  const priority = shared(tasks, (t) => t.priority)
  const onTimer = one && timer?.taskId === one.id

  return grouped(
    [
      one && { id: 'edit', label: 'Edit…', keys: key('edit') },
      ...(onTimer ? timerRows(timer, page) : [one && canTime(one, today) && { id: 'timer', arg: one.id, label: 'Start timer' }]),
      ...(one && open ? siteRows(one, gated) : []),
      markable.some((t) => !t.done) ? { id: 'done', label: 'Mark done', keys: key('done') } : markable.length > 0 && { id: 'undone', label: 'Mark not done', keys: key('done') },
      one && page !== 'plan' && { id: 'show', label: 'Show in Plan' },
    ],
    [
      { id: 'cut', label: 'Cut', keys: key('cut') },
      { id: 'copy', label: 'Copy', keys: key('copy') },
      { id: 'duplicate', label: 'Duplicate', keys: key('duplicate') },
    ],
    [
      { id: 'copy-to', label: 'Copy to', items: copyRows(day, today, one ? { taken: sessionDays(all, one.id), due: one.due } : {}) },
      { id: 'move-to', label: 'Move to', items: grouped([open && { id: 'free', label: 'Next free time' }], dayRows(day, today), [NEXT_WEEK, DATE], [timed && open && { id: 'untimed', label: 'Untimed' }]) },
      copies.length > 0 && {
        id: 'apply',
        label: 'Apply to all copies',
        items: [
          { id: 'apply', arg: 'time', label: 'Time and length' },
          { id: 'apply', arg: 'look', label: 'Colour and priority' },
          { id: 'apply', arg: 'all', label: 'Everything' },
        ],
      },
    ],
    [
      timed && open && { id: 'length', label: 'Length', items: LENGTHS.map((m) => ({ id: 'length', arg: m, label: estimate(m), checked: length === m })) },
      open && { id: 'priority', label: 'Priority', items: priorityRows(priority) },
      timed && open && !running && { id: 'lock', label: 'Lock my sites', checked: tasks.every((t) => t.locked) },
    ],
    [{ id: 'color', swatches: true, value: shared(tasks, (t) => t.color ?? null) }],
    [
      { id: 'delete', label: one ? 'Delete' : `Delete ${tasks.length} blocks`, keys: key('delete') },
      copies.length > 0 && { id: 'delete-all', label: `Delete all ${copies.length + 1} copies` },
    ],
  )
}

// Whether task is the only session of its work: not repeated, or the last copy left.
export const isOnce = (task, all) => !task.series || !all.some((t) => t.series === task.series && t.id !== task.id)

// For a task as a whole: a deadline or a top priority beside the schedule, and a row of the Time page. A
// repeat is one thing here, so what's picked goes to all its open sessions. `crossable` is whether today's
// tally mark can be made.
export function workMenu({ task, all, filled, at, timer = null, gated = [], page = 'home', crossable = false }) {
  const { today, nowMin } = at
  const key = (id) => keysOf(id, page)
  const open = sessionsOf(all, task.id)
  const once = isOnce(task, all)
  const now = open.find((t) => canTime(t, today))
  const markable = once && (canMarkDone(task, today, nowMin) || filled.has(task.id))
  const dates = quickDays(today, 'deadline').filter(([, d], i, list) => list.findIndex(([, x]) => x === d) === i)

  return grouped(
    [
      { id: 'edit', label: 'Edit…' },
      ...(open.some((t) => t.id === timer?.taskId) ? timerRows(timer, page) : [now && { id: 'timer', arg: now.id, label: 'Start timer' }]),
      ...(open.length ? siteRows(task, gated) : []),
      markable && { ...(task.done ? { id: 'undone', label: 'Mark not done' } : { id: 'done', label: 'Mark done' }), keys: key('done') },
      { id: 'show', label: 'Show in Plan' },
    ],
    [crossable && !crossedToday(task, today) && { id: 'cross', label: 'Cross out today' }],
    open.length > 0 && [
      {
        id: 'deadline',
        label: task.due ? 'Deadline' : 'Set deadline',
        items: grouped(
          dates.map(([label, d]) => ({ id: 'due', arg: d, label, checked: task.due === d })),
          [{ id: 'due-date', label: 'Pick a date…' }, task.due && { id: 'due', arg: null, label: 'No deadline' }],
        ),
      },
      { id: 'priority', label: 'Priority', items: priorityRows(task.priority) },
    ],
    open.length > 0 && [{ id: 'color', swatches: true, value: task.color ?? null }],
    [once ? { id: 'delete', label: 'Delete', keys: key('delete') } : open.length > 0 && { id: 'delete-work', label: open.length > 1 ? `Delete all ${open.length} copies` : 'Delete' }],
  )
}

const blocksOn = (all, day) => all.filter((t) => t.day === day && t.start)

const copyDay = (day, all, today) => {
  const disabled = !blocksOn(all, day).length
  return [
    { id: 'copy-day', label: 'Copy day', disabled },
    { id: 'copy-day-to', label: 'Copy day to', disabled, items: copyRows(day, today) },
  ]
}

const shift = (day, all, at) => ({
  id: 'shift',
  label: 'Shift blocks',
  disabled: day < at.today || !shiftable(all, day, at).length,
  items: SHIFTS.map(([arg, label]) => ({ id: 'shift', arg, label })),
})

const clear = (day, all) => ({ id: 'clear', label: 'Clear unfinished', disabled: !clearable(all, day).length })

// For an empty time. `undo` and `redo` name the step each would take (or null); `count` is how many blocks
// show, for the Plan page's Select all.
export function slotMenu({ day, all, clip, at, undo, redo, count = 0, page = 'plan' }) {
  const plan = page === 'plan'
  return grouped(
    [
      { id: 'new', label: 'New block here' },
      { id: 'paste', label: 'Paste here', keys: keysOf('paste', page), disabled: !clip },
    ],
    [...copyDay(day, all, at.today), shift(day, all, at)],
    [
      plan && { id: 'select-all', label: 'Select all', keys: keysOf('select-all', page), disabled: !count },
      { id: 'undo', label: undo ? `Undo ${undo}` : 'Undo', keys: keysOf('undo', page), disabled: !undo },
      { id: 'redo', label: redo ? `Redo ${redo}` : 'Redo', keys: keysOf('redo', page), disabled: !redo },
    ],
    [clear(day, all)],
    [!plan && { id: 'plan', label: 'Open in Plan', keys: keysOf('plan', page) }],
  )
}

// For a day's name, and for a day in the small calendar. `shown` is whether its blocks are on the grid now.
// Paste keeps the times things were copied at.
export function dayMenu({ day, all, clip, at, shown = true }) {
  return grouped(
    [
      { id: 'open-day', label: 'Open day' },
      { id: 'new-task', label: 'New task…' },
      { id: 'paste-day', label: 'Paste, same times', disabled: !clip },
    ],
    [...copyDay(day, all, at.today), shift(day, all, at)],
    [shown && { id: 'select-day', label: 'Select all', disabled: !blocksOn(all, day).length }],
    [clear(day, all)],
  )
}
