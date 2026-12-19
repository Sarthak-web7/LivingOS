// Tasks live in chrome.storage.local under 'tasks'. Pages write them; the worker only reads.
import { dayKey } from './dates.js'

export async function getTasks() {
  const { tasks = [] } = await chrome.storage.local.get('tasks')
  return tasks
}

export async function updateTasks(change) {
  const tasks = await getTasks()
  const next = change(tasks.map((t) => ({ ...t }))) ?? tasks
  await chrome.storage.local.set({ tasks: next })
  return next
}

export function newTask(fields) {
  return {
    id: crypto.randomUUID(),
    title: '',
    estimate: null,
    day: dayKey(),
    due: null,
    tag: null,
    done: false,
    doneAt: null,
    createdAt: Date.now(),
    order: Date.now(),
    ...fields,
  }
}

export async function addTask(fields) {
  const task = newTask(fields)
  await updateTasks((tasks) => [...tasks, task])
  return task
}

export function patchTask(id, patch) {
  return updateTasks((tasks) => tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)))
}

export function removeTask(id) {
  return updateTasks((tasks) => tasks.filter((t) => t.id !== id))
}

export function setDone(id, done) {
  return patchTask(id, { done, doneAt: done ? Date.now() : null })
}

// Today's list: open tasks planned for today or earlier, plus what was finished today.
export function todayTasks(tasks, today = dayKey()) {
  return tasks
    .filter((t) => (t.done ? t.doneAt && dayKey(t.doneAt) === today : t.day && t.day <= today))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order)
}

// Open tasks planned after today or not planned at all.
export function laterTasks(tasks, today = dayKey()) {
  return tasks
    .filter((t) => !t.done && (!t.day || t.day > today))
    .sort((a, b) => (a.day ?? '9999').localeCompare(b.day ?? '9999') || a.order - b.order)
}

// The nearest open deadline, today or later.
export function nextDeadline(tasks, today = dayKey()) {
  return tasks
    .filter((t) => !t.done && t.due && t.due >= today)
    .sort((a, b) => a.due.localeCompare(b.due))[0] ?? null
}

// What to work on now: the task in focus, else the first open task today.
export function nowAndNext(tasks, focus, today = dayKey()) {
  const open = todayTasks(tasks, today).filter((t) => !t.done)
  const focused = focus && tasks.find((t) => t.id === focus.taskId)
  const now = focused ?? open[0] ?? null
  const next = open.find((t) => t.id !== now?.id) ?? null
  return { now, next, open }
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

// Turns a word like 'today', 'tomorrow' or 'fri' into a day key.
function wordToDay(word, today = dayKey()) {
  const base = new Date(`${today}T00:00:00`)
  if (word === 'today' || word === 'tod') return today
  if (word === 'tomorrow' || word === 'tmr' || word === 'tom') {
    return dayKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1))
  }
  const i = WEEKDAYS.indexOf(word.slice(0, 3))
  if (i >= 0 && WEEKDAYS.some((w) => word.startsWith(w))) {
    const ahead = (i - base.getDay() + 7) % 7 || 7
    return dayKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + ahead))
  }
  return null
}

// Quick-add parsing: '45m', '1h30m', 'tomorrow', 'due fri', '#physics'.
// Returns the task fields plus the recognised tokens, for showing as chips.
export function parseQuickAdd(text, today = dayKey()) {
  const tokens = []
  let rest = ` ${text} `

  rest = rest.replace(/\sdue\s+(today|tomorrow|tmr|mon\w*|tue\w*|wed\w*|thu\w*|fri\w*|sat\w*|sun\w*)(?=\s)/i, (m, w) => {
    const due = wordToDay(w.toLowerCase(), today)
    if (!due) return m
    tokens.push({ kind: 'due', value: due, label: `due ${w.toLowerCase()}` })
    return ' '
  })

  rest = rest.replace(/\s(\d+(?:\.\d+)?)\s?h(?:\s?(\d+)\s?m)?(?=\s)|\s(\d+)\s?m(?:in)?(?=\s)/i, (m, h, hm, mm) => {
    const minutes = h ? Math.round(Number(h) * 60 + Number(hm || 0)) : Number(mm)
    if (!minutes || minutes > 24 * 60) return m
    tokens.push({ kind: 'estimate', value: minutes, label: m.trim() })
    return ' '
  })

  rest = rest.replace(/\s(today|tomorrow|tmr|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?=\s)/i, (m, w) => {
    const day = wordToDay(w.toLowerCase(), today)
    if (!day) return m
    tokens.push({ kind: 'day', value: day, label: w.toLowerCase() })
    return ' '
  })

  rest = rest.replace(/\s#([\w-]+)(?=\s)/, (m, tag) => {
    tokens.push({ kind: 'tag', value: tag.toLowerCase(), label: `#${tag.toLowerCase()}` })
    return ' '
  })

  const fields = { title: rest.replace(/\s+/g, ' ').trim() }
  for (const t of tokens) {
    if (t.kind === 'due') fields.due = t.value
    if (t.kind === 'estimate') fields.estimate = t.value
    if (t.kind === 'day') fields.day = t.value
    if (t.kind === 'tag') fields.tag = t.value
  }
  return { fields, tokens }
}
