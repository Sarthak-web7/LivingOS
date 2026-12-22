// What the last week of Chrome history says about you, so setup starts from your own habits: which
// distracting sites you open and how often, and where you work. Pure: src/ui/readHabits.js does the reading.
//
// Only sites on these two lists are ever counted or shown. Anything else you visit stays unread here,
// so nothing private turns up on the setup screen.
import { dayKey } from './dates.js'
import { matchDomain, SUGGESTED_SITES } from './sites.js'

export const DISTRACTING = [
  ...SUGGESTED_SITES,
  'primevideo.com',
  'hotstar.com',
  'disneyplus.com',
  'crunchyroll.com',
  'pinterest.com',
  'snapchat.com',
  'threads.com',
  'discord.com',
  '9gag.com',
  'tumblr.com',
  'quora.com',
]

export const WORK = [
  'coursera.org',
  'edx.org',
  'cs50.harvard.edu',
  'khanacademy.org',
  'udemy.com',
  'brilliant.org',
  'freecodecamp.org',
  'codecademy.com',
  'leetcode.com',
  'hackerrank.com',
  'codeforces.com',
  'kaggle.com',
  'github.com',
  'replit.com',
  'classroom.google.com',
  'docs.google.com',
  'colab.research.google.com',
  'scholar.google.com',
  'notion.so',
  'notion.com',
  'overleaf.com',
  'instructure.com',
  'quizlet.com',
  'desmos.com',
  'figma.com',
  'canva.com',
  'duolingo.com',
  'developer.mozilla.org',
]

export const WEEK_MS = 7 * 86_400_000
const SAME_OPEN_MS = 10 * 60_000 // a visit this soon after the last is the same sitting, not a new open
const TILES = 9

export const knownSite = (host) => matchDomain(host, DISTRACTING) ?? matchDomain(host, WORK)

// { domain: { opens, days } } from the visits ({ domain, at }) of the 7 days up to `now`.
export function habitsOf(visits, now) {
  const times = {}
  for (const { domain, at } of visits) if (at > now - WEEK_MS && at <= now) (times[domain] ??= []).push(at)
  const habits = {}
  for (const [domain, list] of Object.entries(times)) {
    list.sort((a, b) => a - b)
    const opens = list.filter((t, i) => i === 0 || t - list[i - 1] >= SAME_OPEN_MS).length
    habits[domain] = { opens, days: new Set(list.map((t) => dayKey(t))).size }
  }
  return habits
}

const byOpens = (habits) => (a, b) => habits[b].opens - habits[a].opens || habits[b].days - habits[a].days

// The distracting sites to start with on the list: the ones you keep going back to, else `fallback`.
export function startingSites(habits, fallback) {
  const often = DISTRACTING.filter((d) => habits[d] && (habits[d].days >= 2 || habits[d].opens >= 5)).sort(byOpens(habits))
  return often.length ? often : fallback
}

// The sites on offer: the ones you open, most first, then the rest of your list, then suggestions to
// fill nine. A site on the list is always there.
export function siteTiles({ habits, sites }) {
  const opened = DISTRACTING.filter((d) => habits[d]).sort(byOpens(habits))
  const mine = [...new Set([...opened, ...sites])]
  for (const d of SUGGESTED_SITES) if (mine.length < TILES && !mine.includes(d)) mine.push(d)
  for (const d of DISTRACTING) if (mine.length < TILES && !mine.includes(d)) mine.push(d)
  return mine
}

// Where you work, most opened first: offered as a task's site. Never a site on the limit.
export function workSites(habits, gated, max = 4) {
  return WORK.filter((d) => habits[d] && !matchDomain(d, gated)).sort(byOpens(habits)).slice(0, max)
}

export function opensText(habit) {
  if (!habit) return ''
  return habit.opens === 1 ? 'Opened once' : `Opened ${habit.opens} times`
}
