// The new tab's search box, minus the UI: what the input means, Google's suggestions,
// your history, and the one ranked list of rows under the box.
import { hostOf, matchDomain } from './sites.js'

const MAX_ROWS = 8
const MAX_SITES = 3
const MAX_TASKS = 2
const MAX_RECENT = 8

// Endings common enough that 'name.ending' is an address and not a search.
const TLDS = new Set(
  (
    'com org net edu gov mil int io dev app ai co me tv gg so sh to ly fm cc xyz info biz page site online tech cloud ' +
    'live news blog shop store design school academy study wiki pro art one link space world today ' +
    'in uk us ca au de fr jp cn ru br es it nl se no fi dk pl ch at be ie nz sg hk kr tw za mx ar id my ph vn th tr ' +
    'pk bd lk np ae sa il eg ng ke eu asia'
  ).split(' '),
)

export const PAGES = [
  { text: 'Plan your day', route: '/plan' },
  { text: 'Time', route: '/time' },
  { text: 'Settings', route: '/settings' },
  { text: 'Customize new tab', route: 'customize' },
]

// What the text in the box means: a search, an address, or nothing yet.
export function classify(input) {
  const text = String(input ?? '').trim()
  if (!text) return { kind: 'empty', text: '' }

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text) || /^(about|chrome|edge):\S+$/i.test(text)) {
    if (!/\s/.test(text)) return { kind: 'url', text, url: text }
  }
  if (/\s/.test(text)) return { kind: 'query', text }

  if (/^localhost(:\d+)?(\/\S*)?$/i.test(text) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/\S*)?$/.test(text)) {
    return { kind: 'url', text, url: normalize(`http://${text}`) }
  }
  const host = /^((?:[a-z0-9-]+\.)+([a-z]{2,}))(:\d+)?([/?#]\S*)?$/i.exec(text)
  if (host && TLDS.has(host[2].toLowerCase())) return { kind: 'url', text, url: normalize(`https://${text}`) }

  return { kind: 'query', text }
}

function normalize(url) {
  try {
    return new URL(url).toString()
  } catch {
    return url
  }
}

export function googleSearchUrl(query) {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`
}

// The same service Chrome's address bar asks. client=chrome answers in JSON and includes sites.
export function suggestUrl(query) {
  return `https://suggestqueries.google.com/complete/search?client=chrome&ie=utf-8&oe=utf-8&q=${encodeURIComponent(query)}`
}

// [typed, [suggestions], [descriptions], [], { 'google:suggesttype': [...] }] -> rows.
export function parseGoogleSuggest(raw) {
  if (!Array.isArray(raw) || !Array.isArray(raw[1])) return []
  const descriptions = Array.isArray(raw[2]) ? raw[2] : []
  const types = (raw[4] && raw[4]['google:suggesttype']) || []
  const rows = []
  raw[1].forEach((s, i) => {
    if (typeof s !== 'string' || !s) return
    const type = types[i]
    if (type === 'CALCULATOR') return
    if (type === 'NAVIGATION') rows.push({ kind: 'url', text: descriptions[i] || prettyUrl(s), url: s })
    else rows.push({ kind: 'query', text: s })
  })
  return rows
}

// 'https://www.youtube.com/activate/' -> 'youtube.com/activate', the way an address bar shows it.
export function prettyUrl(url) {
  return String(url)
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '')
}

// 'ramen recipes' typed 'ramen' -> plain 'ramen' + bold ' recipes'.
export function splitMatch(text, typed) {
  const t = String(typed ?? '').trim()
  if (t && text.length > t.length && text.toLowerCase().startsWith(t.toLowerCase())) {
    return [
      { text: text.slice(0, t.length), bold: false },
      { text: text.slice(t.length), bold: true },
    ]
  }
  return [{ text, bold: false }]
}

// One key per page, ignoring 'www.' and the scheme, so the same site isn't listed twice.
export function pageKey(url) {
  try {
    const u = new URL(url)
    return `${u.hostname.replace(/^www\./, '')}${u.pathname}${u.search}`.toLowerCase()
  } catch {
    return String(url).toLowerCase()
  }
}

// Your history, best match first: a site whose name starts with what you typed beats one
// that only mentions it, and sites you type in yourself beat ones you only click through to.
export function matchHistory(items, typed, limit = MAX_SITES) {
  const t = String(typed ?? '').trim().toLowerCase()
  if (!t || !Array.isArray(items)) return []
  const seen = new Set()
  const scored = []
  for (const item of items) {
    const host = hostOf(item.url)
    if (!host) continue
    const key = pageKey(item.url)
    if (seen.has(key)) continue
    seen.add(key)

    const title = String(item.title ?? '').toLowerCase()
    let score = 0
    if (host.startsWith(t)) score += 100
    else if (host.split('.').some((label) => label.startsWith(t))) score += 30
    if (title.split(/[^a-z0-9]+/).some((w) => w && w.startsWith(t))) score += 20
    if (item.url.toLowerCase().includes(t)) score += 5
    if (!score) continue
    score += Math.min(item.typedCount ?? 0, 25) * 4 + Math.min(item.visitCount ?? 0, 50) / 2
    scored.push({ score, row: { kind: 'url', text: item.title || host, url: item.url, source: 'history' } })
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.row)
}

function isGated(url, gated) {
  return Boolean(matchDomain(hostOf(url), gated ?? []))
}

// The rows under the box: what you typed, your own sites, LivingOS pages, Google, then your tasks.
export function buildRows({ input, history = [], bookmarks = [], google = [], tasks = [], gated = [], recent = [] }) {
  const c = classify(input)
  if (c.kind === 'empty') return recent.slice(0, MAX_ROWS).map((text) => ({ kind: 'recent', text }))

  const lower = c.text.toLowerCase()
  const seenUrls = new Set()
  const first =
    c.kind === 'url'
      ? { kind: 'url', text: c.text, url: c.url, gated: isGated(c.url, gated), typed: true }
      : { kind: 'query', text: c.text, typed: true }
  if (first.url) seenUrls.add(pageKey(first.url))

  const sites = []
  for (const row of [...history, ...bookmarks]) {
    if (sites.length >= MAX_SITES) break
    const key = pageKey(row.url)
    if (seenUrls.has(key)) continue
    seenUrls.add(key)
    sites.push({ ...row, gated: isGated(row.url, gated) })
  }

  const pages =
    lower.length >= 2
      ? PAGES.filter((p) => p.text.toLowerCase().startsWith(lower)).map((p) => ({ kind: 'page', ...p }))
      : []

  const taskRows = tasks
    .filter((t) => !t.done && t.title.toLowerCase().includes(lower))
    .slice(0, MAX_TASKS)
    .map((t) => ({ kind: 'task', text: t.title, id: t.id }))

  const room = MAX_ROWS - 1 - sites.length - pages.length - taskRows.length
  const fromGoogle = []
  const seenQueries = new Set([lower])
  for (const row of google) {
    if (fromGoogle.length >= room) break
    if (row.kind === 'url') {
      const key = pageKey(row.url)
      if (seenUrls.has(key)) continue
      seenUrls.add(key)
      fromGoogle.push({ ...row, gated: isGated(row.url, gated) })
    } else {
      const q = row.text.toLowerCase()
      if (seenQueries.has(q)) continue
      seenQueries.add(q)
      fromGoogle.push(row)
    }
  }

  return [first, ...sites, ...pages, ...fromGoogle, ...taskRows].slice(0, MAX_ROWS)
}

// Recent searches, newest first, without repeats.
export function pushRecent(list, query) {
  const q = String(query ?? '').trim()
  if (!q) return list
  return [q, ...list.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MAX_RECENT)
}
