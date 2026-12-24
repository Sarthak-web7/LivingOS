import { useReducer, useRef, useState } from 'react'
import { dayKey } from '../shared/dates.js'
import { applyStep, applyToCopies, copiesOf, diffStep, shareable } from '../shared/planEdit.js'
import { send } from '../shared/store.js'
import { getTasks, updateTasks } from '../shared/tasks.js'

const STEPS = 50

// The steps to undo and redo, and what was copied. Kept outside the page, so a look at the new tab and back
// doesn't lose them; they go when the tab closes.
const kept = { past: [], future: [], clip: null }

// One change after another, so holding Ctrl+Z can't write over itself.
let tail = Promise.resolve()
function queue(fn) {
  const result = tail.then(fn)
  tail = result.catch((error) => console.error('[LivingOS] plan change failed:', error))
  return result
}

const moment = (dayStart) => {
  const d = new Date()
  return { today: dayKey(d), nowMin: d.getHours() * 60 + d.getMinutes(), dayStart }
}

// Every change the Plan page makes goes through here, so it can be undone: `edit` for the rules in
// planEdit.js, `record` around anything else that writes tasks. Both take a label ('move', for "Undo move")
// and may take `note`, which turns the result into a line to show with Undo. A change to one task that has
// other copies offers to give it to all of them instead. `toast` is what to show now, or null.
export function usePlanEdits({ timerId, dayStart, onRefused }) {
  const [, redraw] = useReducer((n) => n + 1, 0)
  const [toast, setToast] = useState(null) // { key, message, action, onAction }
  const now = useRef()
  now.current = { timerId, dayStart, onRefused }

  const say = (message, action, onAction) => setToast({ key: Date.now(), message, action, onAction })
  const stopTimerFor = (ids) => (ids.includes(now.current.timerId) ? send('timer:stop') : null)

  async function settle(step, before, message) {
    if (!step) return
    kept.past = [...kept.past, step].slice(-STEPS)
    kept.future = []
    redraw()
    const one = shareable(step)
    const copies = one ? copiesOf(before, one.id, dayKey()).map((t) => t.id) : []
    if (message) say(message, 'Undo', undo)
    else if (copies.length) say(`Changed ‘${before.find((t) => t.id === one.id).title}’`, `Apply to all ${copies.length + 1}`, () => applyToAll(one, copies))
    else setToast(null)
    await stopTimerFor(step.changes.filter((c) => !c.after).map((c) => c.id))
  }

  const edit = (label, change, note) =>
    queue(async () => {
      let before
      let r
      const after = await updateTasks((tasks) => {
        before = tasks
        r = change(tasks, moment(now.current.dayStart))
        return r.tasks
      })
      if (r.refusal) now.current.onRefused(r.refusal)
      await settle(diffStep(before, after, label), before, note?.(r))
      return r
    })

  const record = (label, fn, note) =>
    queue(async () => {
      const before = await getTasks()
      const r = await fn()
      await settle(diffStep(before, await getTasks(), label), before, note?.(r))
      return r
    })

  const applyToAll = ({ id, fields, series }, copies) =>
    edit(
      'apply to all',
      (tasks, at) => applyToCopies(tasks, id, copies, fields, { ...at, series }),
      (r) => `Applied to ${r.changed.length} other ${r.changed.length === 1 ? 'copy' : 'copies'}`,
    )

  // A step whose tasks have all gone since is passed over for the one before it.
  const take = (way) =>
    queue(async () => {
      const [from, to] = way === 'undo' ? ['past', 'future'] : ['future', 'past']
      while (kept[from].length) {
        const step = kept[from].at(-1)
        let r
        await updateTasks((tasks) => {
          r = applyStep(tasks, step, way, moment(now.current.dayStart))
          return r.tasks
        })
        if (r.refusal) return now.current.onRefused(r.refusal)
        kept[from] = kept[from].slice(0, -1)
        redraw()
        if (!r.changed.length) continue
        kept[to] = [...kept[to], step]
        if (way === 'undo') say(`Undid ${step.label}`, 'Redo', redo)
        else say(`Redid ${step.label}`, 'Undo', undo)
        return stopTimerFor(r.removed)
      }
    })
  const undo = () => take('undo')
  const redo = () => take('redo')

  return {
    edit,
    record,
    applyToAll,
    undo,
    redo,
    undoLabel: kept.past.at(-1)?.label ?? null,
    redoLabel: kept.future.at(-1)?.label ?? null,
    clip: kept.clip, // { mode: 'copy' | 'cut', items: tasks as they were }
    setClip: (clip) => {
      kept.clip = clip
      redraw()
    },
    toast,
    say,
    dismiss: () => setToast(null),
  }
}
