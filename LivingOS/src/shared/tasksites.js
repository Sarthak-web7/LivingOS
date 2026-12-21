// Task sites: the links saved on a task ('coursera.org/learn/ml'), and which task a page's time goes to.
// An entry is a domain plus an optional path. A page matches when its host is the domain or a subdomain
// of it and its path starts with the entry's path at a '/'. Longer paths are more specific.
import { dayKey, weekOf } from './dates.js'
import { blockOf } from './plan.js'
import { hostMatches, hostOf, matchDomain } from './sites.js'

// 'https://www.Coursera.org/learn/ML/?x=1#y' -> 'coursera.org/learn/ml'. Returns '' when it isn't a site.
export function normalizeSite(input) {
  let text = String(input || '').trim().toLowerCase()
  if (!text) return ''
  if (!/^[a-z]+:\/\//.test(text)) text = `https://${text}`
  let url
  try {
    url = new URL(text)
  } catch {
    return ''
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
  const host = url.hostname.replace(/^www\./, '')
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return ''
  return host + url.pathname.replace(/\/+$/, '')
}

// The domain of an entry: the part before the first '/'.
export function siteDomain(entry) {
  return String(entry).split('/')[0]
}

const entryPath = (entry) => {
  const i = entry.indexOf('/')
  return i < 0 ? '' : entry.slice(i)
}

// -1 when `url` isn't on `entry`, otherwise the entry's path length (how specific it is).
export function siteMatch(url, entry) {
  const host = hostOf(url)
  if (!host || !hostMatches(host, siteDomain(entry))) return -1
  const path = entryPath(entry)
  if (!path) return 0
  const pagePath = new URL(url).pathname.toLowerCase()
  return pagePath === path || pagePath.startsWith(`${path}/`) ? path.length : -1
}

const doneToday = (task, today) => Boolean(task.done && task.doneAt && dayKey(task.doneAt) === today)

// The best match among a task's sites, skipping sites now on the distraction list; -1 for none.
// Open tasks match, and so do tasks done today: time you keep putting in after Done still counts.
function taskScore(url, task, sites, today) {
  if (task.done && !doneToday(task, today)) return -1
  let best = -1
  for (const entry of task.sites ?? []) {
    if (matchDomain(siteDomain(entry), sites)) continue
    best = Math.max(best, siteMatch(url, entry))
  }
  return best
}

const onNow = (task, today, nowMin) => {
  const block = task.day === today && blockOf(task)
  return Boolean(block && block.start <= nowMin && nowMin < block.end)
}

// Which session of a repeated task (the copies sharing a `series`) stands for it: today's, even done;
// else the latest one missed and still open; else the next one; a session done today on another day
// last.
function sessionOrder(a, b, today) {
  const group = (t) => (t.day === today ? 0 : t.done ? 3 : (t.day ?? '') < today ? 1 : 2)
  const ga = group(a)
  const gb = group(b)
  if (ga !== gb) return ga - gb
  return ga === 1 ? (b.day ?? '').localeCompare(a.day ?? '') : (a.day ?? '').localeCompare(b.day ?? '')
}

function oneSessionEach(matches, today) {
  const best = new Map()
  for (const m of matches) {
    const series = m.task.series
    if (series && (!best.has(series) || sessionOrder(m.task, best.get(series).task, today) < 0)) best.set(series, m)
  }
  return matches.filter((m) => !m.task.series || best.get(m.task.series) === m)
}

// The task this page's time goes to, or null. Open tasks come before tasks done today; then the most
// specific site wins; ties go to the block on now, then the task worked on last, then today's (or
// earlier) before later days, then your order. A repeated task takes part as one session. A pin made
// with Switch wins on its site, as long as the pinned task matches the page.
export function pickTask(url, tasks, { sites = [], pins = {}, lastWorked = {}, today, nowMin }) {
  const all = []
  for (const task of tasks) {
    const score = taskScore(url, task, sites, today)
    if (score >= 0) all.push({ task, score })
  }
  if (!all.length) return null
  const pinned = pins?.[hostOf(url)]
  const pin = pinned && all.find((m) => m.task.id === pinned)
  if (pin) return pin.task
  const matches = oneSessionEach(all, today)
  const rank = (m) => [
    m.task.done ? 1 : 0,
    -m.score,
    onNow(m.task, today, nowMin) ? 0 : 1,
    -(lastWorked[m.task.id] ?? 0),
    m.task.day && m.task.day <= today ? 0 : 1,
    m.task.order ?? 0,
  ]
  matches.sort((a, b) => {
    const ra = rank(a)
    const rb = rank(b)
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i]
    return 0
  })
  return matches[0].task
}

const GROUPS = ['', 'Later this week', 'Later']

// Every open task that matches the page, for Switch: today's (and earlier) first, then the rest of
// this week, then later.
export function matchingTasks(url, tasks, { sites = [], today }) {
  const week = weekOf(today)
  const groupOf = (task) => {
    if (task.day && task.day <= today) return ''
    return task.day && week.includes(task.day) ? 'Later this week' : 'Later'
  }
  const open = tasks.filter((task) => !task.done && taskScore(url, task, sites, today) >= 0).map((task) => ({ task }))
  return oneSessionEach(open, today)
    .map(({ task }) => ({ task, group: groupOf(task) }))
    .sort(
      (a, b) =>
        GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) ||
        (a.task.day ?? '9999').localeCompare(b.task.day ?? '9999') ||
        (a.task.order ?? 0) - (b.task.order ?? 0),
    )
}

// Adds what you typed or pasted to a task's sites. Distracting domains stay behind the gate.
export function addSite(list, input, gated = []) {
  const entry = normalizeSite(input)
  if (!entry) return { error: 'Paste a link or type a site, like coursera.org' }
  const gate = matchDomain(siteDomain(entry), gated)
  if (gate) return { error: `${gate} is behind the gate` }
  if (list.includes(entry)) return { error: 'Already added' }
  return { list: [...list, entry] }
}
