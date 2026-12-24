// Tasks live in chrome.storage.local under 'tasks'. Pages write them; the worker reads them and writes
// only `helpers` (a site you said helps) and `done` (a task whose planned time is in on its sites, or
// Done in answer to "Done with it?"), through its queue.
// A task is like a calendar event: a day and a start time (its block lasts `estimate` minutes; one made
// without a time gets the first free slot, and one with `start: null` is untimed: plan.js isUntimed), a
// deadline, a priority
// (1 Top, 2 High, 3 Normal), the tally of days crossed out, your own touches: a colour (a key from
// colors.js) and notes, and for online work the task's sites (tasksites.js) and the helper domains
// you said help with it.
// A repeated block is a set of copies, one per day, sharing a `series` (an id of its own): each is a
// session you mark done on its own, and they share one deadline, if there is one, and one tally.
// One given another title or deadline leaves it (leavesRepeat).
// `locked` shuts the gated sites during the block, and refuses undoing it once it runs (lock.js).
// `later` marks a block you said you'd do later without moving it (plan.js saidLater).
import { addDays, dayKey, hmToMin, parseKey } from './dates.js'
import { lockRefusal } from './lock.js'
import { blockOf, DAY_MIN, isUntimed, minLabel, saidLater, suggestStart } from './plan.js'
import { getSettings } from './settings.js'
import { matchDomain } from './sites.js'
import { normalizeSite, siteDomain } from './tasksites.js'

export const NORMAL = 3

// Tasks saved before a field existed read as if they had its default.
export function withTaskDefaults(task) {
  return {
    ...task,
    done: Boolean(task.done),
    estimate: task.estimate ?? null,
    due: task.due ?? null,
    tag: task.tag ?? null,
    priority: task.priority ?? NORMAL,
    start: task.start ?? null,
    tally: task.tally ?? [],
    tallyFrom: task.tallyFrom ?? null,
    color: task.color ?? null,
    notes: task.notes ?? null,
    sites: task.sites ?? [],
    helpers: task.helpers ?? [],
    locked: Boolean(task.locked),
    later: task.later ?? null,
  }
}

export async function getTasks() {
  const { tasks = [] } = await chrome.storage.local.get('tasks')
  return tasks.map(withTaskDefaults)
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
    priority: NORMAL,
    start: null,
    tally: [],
    tallyFrom: null,
    color: null,
    notes: null,
    sites: [],
    helpers: [],
    locked: false,
    later: null,
    done: false,
    doneAt: null,
    createdAt: Date.now(),
    order: Date.now(),
    ...fields,
  }
}

// Adds a task. One without a time goes to the first free slot of its length on its day: from now on
// today, from the start of your day on other days. `start: null` says it's to have none.
export async function addTask(fields) {
  const { dayStart } = await getSettings()
  const task = newTask(fields)
  task.day ??= dayKey()
  await updateTasks((tasks) => {
    if (!task.start && fields.start !== null) task.start = minLabel(suggestStart(tasks, task.day, task.estimate, { today: dayKey(), nowMin: minuteNow(), dayStart }))
    return [...tasks, task]
  })
  return task
}

const minutesOf = (ms) => {
  const d = new Date(ms)
  return d.getHours() * 60 + d.getMinutes()
}

// Why task `id` can't take `patch` at `now` (a locked block that's running), or null.
function refusalOf(tasks, id, patch, now) {
  const task = tasks.find((t) => t.id === id)
  return task ? lockRefusal(task, patch, dayKey(now), minutesOf(now)) : null
}

// Resolves to the new list, or to { ok: false, reason: 'locked', until } when a running locked block
// refuses the change (the list is left as it was).
export async function patchTask(id, patch, now = Date.now()) {
  let refusal = null
  const next = await updateTasks((tasks) => {
    refusal = refusalOf(tasks, id, patch, now)
    return refusal ? tasks : tasks.map((t) => (t.id === id ? { ...t, ...patch } : t))
  })
  return refusal ? { ok: false, ...refusal } : next
}

export async function removeTask(id, now = Date.now()) {
  let refusal = null
  const next = await updateTasks((tasks) => {
    refusal = refusalOf(tasks, id, { locked: false }, now)
    return refusal ? tasks : tasks.filter((t) => t.id !== id)
  })
  return refusal ? { ok: false, ...refusal } : next
}

export function setDone(id, done) {
  return patchTask(id, { done, doneAt: done ? Date.now() : null })
}

// Crosses `key` off the task's tally, and off every session of it when it's repeated.
export function crossSeries(tasks, id, key) {
  const series = tasks.find((t) => t.id === id)?.series
  const hit = (t) => t.id === id || (series && t.series === series)
  return tasks.map((t) => (hit(t) && !(t.tally ?? []).includes(key) ? { ...t, tally: [...(t.tally ?? []), key] } : t))
}

export function crossDay(id, key = dayKey()) {
  return updateTasks((tasks) => crossSeries(tasks, id, key))
}

// The days a block on `from` repeats on, for the weekdays (0 Sunday to 6 Saturday) in `weekdays`: all of
// them up to the deadline, or without one the next of each. Never a day that's already gone.
export function repeatDays(from, due, weekdays, today = dayKey()) {
  const days = []
  if (!from) return days
  const gone = from < today
  const last = due ?? addDays(gone ? today : from, 6)
  for (let d = gone ? today : addDays(from, 1); d <= last; d = addDays(d, 1)) if (weekdays.includes(parseKey(d).getDay())) days.push(d)
  return days
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]

// Whether there's a day to copy a task to: it's open, and its deadline, if it has one, isn't its last day.
export function canRepeat(task, today = dayKey()) {
  return !task.done && repeatDays(task.day, task.due, EVERY_DAY, today).length > 0
}

// What the Repeat row shows for a block on `from` with the weekdays in `picked` ticked: `days`, the ones
// it would be copied to, and `week`, for each weekday whether it's ticked (`on`) and whether it can be
// (`free`). The block's own day and those that have a copy (`taken`, day keys) are ticked and stay so.
export function repeatChoice({ from, due, picked, taken = new Set(), today = dayKey() }) {
  const open = (weekdays) => repeatDays(from, due, weekdays, today).filter((d) => !taken.has(d))
  const week = EVERY_DAY.map((d) => {
    const free = open([d]).length > 0
    const has = parseKey(from).getDay() === d || repeatDays(from, due, [d], today).length > 0
    return { on: free ? picked.includes(d) : has, free }
  })
  return { days: open(picked), week }
}

// The days the other sessions of task `id` are on.
export function sessionDays(tasks, id) {
  const series = tasks.find((t) => t.id === id)?.series
  return new Set(tasks.filter((t) => series && t.series === series && t.id !== id).map((t) => t.day))
}

// Copies task `id`'s block to each of `days` as a session of its series, skipping days that already
// have one. Each copy gets its own event in Google Calendar, not this one's. Returns the new list.
export function withRepeats(tasks, id, days) {
  const source = tasks.find((t) => t.id === id)
  if (!source) return tasks
  const series = source.series ?? crypto.randomUUID()
  const taken = sessionDays(tasks, id).add(source.day)
  const copies = days
    .filter((day) => !taken.has(day))
    .map((day) => ({ ...source, id: crypto.randomUUID(), day, series, done: false, doneAt: null, gcal: null }))
  if (!copies.length) return tasks
  return [...tasks.map((t) => (t.id === id && !t.series ? { ...t, series } : t)), ...copies]
}

// Whether `fields` make a session other work than its repeat: it has another title or deadline now. It
// leaves then, or its own deadline would stay hidden behind the repeat's.
export function leavesRepeat(task, fields) {
  const differs = (k) => k in fields && (fields[k] ?? null) !== (task[k] ?? null)
  return Boolean(task.series) && (differs('title') || differs('due'))
}

export function repeatTask(id, days) {
  return updateTasks((tasks) => withRepeats(tasks, id, days))
}

// Whether an open task from an earlier day still shows on `today`: a one-off left over does; a missed
// session of a repeated task doesn't, its next session is already planned.
export function carriesOver(task, today) {
  return !task.series || !task.day || task.day >= today
}

// Open tasks first: those with a time, by time; then the rest, by priority and your order.
function byPlan(a, b) {
  if (Boolean(a.done) !== Boolean(b.done)) return Number(Boolean(a.done)) - Number(Boolean(b.done))
  if (a.done) return a.order - b.order
  const ta = a.start ? hmToMin(a.start) : Infinity
  const tb = b.start ? hmToMin(b.start) : Infinity
  if (ta !== tb) return ta - tb
  return (a.priority ?? NORMAL) - (b.priority ?? NORMAL) || a.order - b.order
}

// Today's list: open tasks planned for today, untimed ones from today or earlier, and what was finished
// today. A block missed on an earlier day isn't carried in: it waits to be placed again (toPlace).
export function todayTasks(tasks, today = dayKey()) {
  return tasks
    .map(withTaskDefaults)
    .filter((t) => (t.done ? t.doneAt && dayKey(t.doneAt) === today : t.day === today || untimedOn(t, today)))
    .sort(byPlan)
}

const untimedOn = (t, day) => isUntimed(t) && t.day <= day && carriesOver(t, day)

// The open untimed tasks on `day`'s list. The Plan page has them beside the day, to tick or to drag onto it.
export function untimedTasks(tasks, day = dayKey()) {
  return tasks.map(withTaskDefaults).filter((t) => !t.done && untimedOn(t, day))
}

// The open tasks waiting for a new time on `day`: blocks missed on an earlier day (not a repeated task's
// missed session: its next one is planned). The Plan page lists them to drag onto the day.
export function toPlace(tasks, day = dayKey()) {
  return tasks.map(withTaskDefaults).filter((t) => !t.done && t.start && t.day && t.day < day && carriesOver(t, day))
}

// Open tasks with a deadline: top priority first, then the nearest deadline. A repeated task is one
// deadline, shown by its earliest open session.
export function deadlineTasks(tasks) {
  const open = tasks.map(withTaskDefaults).filter((t) => !t.done && t.due)
  const first = new Map()
  for (const t of open) if (t.series && (!first.has(t.series) || (t.day ?? '') < (first.get(t.series).day ?? ''))) first.set(t.series, t)
  return open
    .filter((t) => !t.series || first.get(t.series) === t)
    .sort((a, b) => a.priority - b.priority || a.due.localeCompare(b.due) || a.order - b.order)
}

// Open top-priority tasks with no deadline. A repeated one is listed once, by its next session.
export function topWithoutDeadline(tasks, today = dayKey()) {
  const open = tasks.map(withTaskDefaults).filter((t) => !t.done && t.priority === 1 && !t.due && carriesOver(t, today))
  return open.filter((t) => !t.series || !open.some((o) => o.series === t.series && o.day < t.day))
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

const minuteNow = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

// What to work on now: the task on the timer, else the block running at this minute, else the first open task
// today. One you said you'd do later comes only when nothing else is left.
export function nowAndNext(tasks, timer, today = dayKey(), nowMin = minuteNow()) {
  const open = todayTasks(tasks, today).filter((t) => !t.done)
  const timed = timer && tasks.find((t) => t.id === timer.taskId)
  const running = open.find((t) => {
    const b = t.day === today && !saidLater(t) && blockOf(t)
    return b && b.start <= nowMin && nowMin < b.end
  })
  const now = (timed && withTaskDefaults(timed)) ?? running ?? open.find((t) => !saidLater(t)) ?? open[0] ?? null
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

// A piece of the quick-add line stands between spaces or commas ('1,500 m' is one number, not two).
const START = String.raw`(?<=[\s,])(?<!\d,(?=\d{3}(?!\d)))`
const END = String.raw`(?=[\s,])`
const anywhere = (body) => new RegExp(`${START}${body}${END}`, 'gi')
// Read only right after a comma, because in a title they could mean something else: 'John 3:16', 'Sat nav'.
const afterComma = (body) => new RegExp(String.raw`(?<=,\s*)${body}${END}`, 'gi')

const CLOCK = String.raw`(\d{1,2})(?::(\d{2}))?\s?(am|pm)?`
const RANGE = String.raw`(?:(?:at|from)\s+)?${CLOCK}\s?(?:-|–|to)\s?${CLOCK}`
const HOURS = String.raw`(\d+(?:\.\d+)?)\s?h(?:(?:ou)?rs?)?(?:\s?(\d+)\s?m(?:in(?:ute)?s?)?|(\d{2}))?`
const MINUTES = String.raw`(\d+)\s?m(?:in(?:ute)?s?)?`
const DUE_DAY = String.raw`(today|tomorrow|tmr|mon\w*|tue\w*|wed\w*|thu\w*|fri\w*|sat\w*|sun\w*)`
const PATTERNS = {
  url: anywhere(String.raw`(https?:\/\/[^\s,]+)`),
  due: anywhere(String.raw`due\s+${DUE_DAY}`),
  range: anywhere(RANGE),
  at: anywhere(String.raw`(?:at|from)\s+${CLOCK}`),
  clock: anywhere(CLOCK),
  priority: anywhere('p([123])'),
  estimate: anywhere(`(?:for\\s+)?(?:${HOURS}|${MINUTES})`),
  day: anywhere(String.raw`(?:on\s+)?(today|tomorrow|tmr|monday|tuesday|wednesday|thursday|friday|saturday|sunday)`),
  tag: anywhere(String.raw`#([\w-]+)`),
  looseDue: afterComma(String.raw`by\s+${DUE_DAY}`), // 'Drop by Friday' is a title
  looseRange: afterComma(RANGE),
  looseClock: afterComma(CLOCK),
  looseDay: afterComma(String.raw`(mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)`),
  looseSite: afterComma(String.raw`((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s,]*)?)`),
}

// Quick-add parsing: the task, then a comma, then what you know in any order ('Essay, 3pm, 45m,
// tomorrow'); commas between them are optional. Reads '3pm', '3-4pm', '15:00' (after 'at' or a
// comma), '45m', '1h30m', 'tomorrow', 'fri' (after a comma), 'due fri', 'by fri' (after a comma), 'p1' and '#physics', and with
// `gated` (the distraction list) also a site for the task: a link, or 'coursera.org' after a comma.
// Returns the task fields plus the recognised tokens, for showing as chips.
export function parseQuickAdd(text, today = dayKey(), { gated = null } = {}) {
  const tokens = []
  let rest = ` ${text} `

  // Takes one piece off the line. `read` gives its value, or null when it isn't one: the words stay.
  const take = (kind, pattern, read) => {
    rest = rest.replace(pattern, (m, ...groups) => {
      if (tokens.some((t) => t.kind === kind)) return m
      const value = read(...groups)
      if (value == null) return m
      tokens.push({ kind, label: m.trim().toLowerCase(), ...(typeof value === 'object' ? value : { value }) })
      return ''
    })
  }
  const day = (w) => wordToDay(w.toLowerCase(), today)
  const site = (typed) => {
    const entry = normalizeSite(typed)
    return entry && !matchDomain(siteDomain(entry), gated) ? entry : null
  }
  const single = (h, mm, ap) => clockTime(Number(h), Number(mm ?? 0), ap?.toLowerCase(), mm !== undefined)

  if (gated) take('site', PATTERNS.url, site)
  take('due', PATTERNS.due, day)
  take('due', PATTERNS.looseDue, day)
  take('start', PATTERNS.range, (h1, m1, ap1, h2, m2, ap2) => (ap1 || ap2 ? clockRange([h1, m1, ap1], [h2, m2, ap2]) : null))
  take('start', PATTERNS.at, single)
  take('start', PATTERNS.clock, (h, mm, ap) => (ap ? single(h, mm, ap) : null))
  take('priority', PATTERNS.priority, Number)
  take('estimate', PATTERNS.estimate, (h, hm, hm2, mm) => {
    const minutes = h ? Math.round(Number(h) * 60 + Number(hm ?? hm2 ?? 0)) : Number(mm)
    return minutes && minutes <= DAY_MIN ? minutes : null
  })
  take('day', PATTERNS.day, day)
  take('tag', PATTERNS.tag, (tag) => tag.toLowerCase())
  // Twice: taking one can bring the next up to the comma ('Essay, fri 15:00').
  for (let i = 0; i < 2; i++) {
    take('start', PATTERNS.looseRange, (h1, m1, ap1, h2, m2, ap2) => (m1 && m2 ? clockRange([h1, m1, ap1], [h2, m2, ap2]) : null))
    take('start', PATTERNS.looseClock, single)
    take('day', PATTERNS.looseDay, day)
    if (gated) take('site', PATTERNS.looseSite, site)
  }

  const title = rest
    .replace(/\s+/g, ' ')
    .replace(/(?:\s*,)+/g, ',')
    .replace(/^[\s,]+|[\s,]+$/g, '')
  const fields = { title }
  for (const t of tokens) {
    if (t.kind === 'due') fields.due = t.value
    if (t.kind === 'estimate') fields.estimate = t.value
    if (t.kind === 'day') fields.day = t.value
    if (t.kind === 'tag') fields.tag = t.value
    if (t.kind === 'start') fields.start = t.value
    if (t.kind === 'priority') fields.priority = t.value
    if (t.kind === 'site') fields.sites = [t.value]
  }
  const range = tokens.find((t) => t.minutes)
  if (range && !fields.estimate) fields.estimate = range.minutes // '3-4pm' says how long too
  return { fields, tokens }
}

// 3, 0, 'pm' -> '15:00'. A bare hour needs minutes ('at 15:30') or am/pm ('at 3pm'); anything else is null.
function clockTime(h, m, ap, hasMinutes) {
  if (!ap && !hasMinutes) return null
  if (m > 59) return null
  if (ap) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (ap === 'pm' ? 12 : 0)
  } else if (h > 23) return null
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// '3-4pm' -> { value: '15:00', minutes: 60 }, or null. Each side is [hour, minutes, am/pm] as typed. A
// side without am or pm takes the one that makes the shortest stretch ('11-1pm' starts at 11 in the morning).
function clockRange(from, to) {
  const halves = (own, other) => (own ? [own.toLowerCase()] : other ? ['am', 'pm'] : [undefined])
  const read = ([h, m], ap) => clockTime(Number(h), Number(m ?? 0), ap, m !== undefined)
  let best = null
  for (const a of halves(from[2], to[2])) {
    for (const b of halves(to[2], from[2])) {
      const start = read(from, a)
      const end = read(to, b)
      if (!start || !end) continue
      const minutes = (hmToMin(end) || DAY_MIN) - hmToMin(start) // 12am as an end is midnight
      if (minutes > 0 && (!best || minutes < best.minutes)) best = { value: start, minutes }
    }
  }
  return best
}
