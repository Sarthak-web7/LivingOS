// What the last week of history says about you, for setup. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { habitsOf, opensText, siteTiles, startingSites, workSites } from './habits.js'

const MIN = 60_000
const DAY = 86_400_000
const NOW = new Date(2026, 11, 23, 18, 0).getTime()
const at = (daysAgo, h, m = 0) => {
  const d = new Date(2026, 11, 23 - daysAgo, h, m)
  return d.getTime()
}

test('visits less than 10 minutes apart are one open; days are counted once', () => {
  const v = (t) => ({ domain: 'youtube.com', at: t })
  const h = habitsOf([v(at(0, 9)), v(at(0, 9, 5)), v(at(0, 9, 14)), v(at(0, 9, 30)), v(at(1, 20))], NOW)
  // 9:00, 9:05 and 9:14 each follow the last by under 10 minutes: one open. 9:30 and yesterday: two more.
  assert.deepEqual(h['youtube.com'], { opens: 3, days: 2 })
})

test('visits arrive in any order, and ones over 7 days old or in the future are left out', () => {
  const v = (t) => ({ domain: 'reddit.com', at: t })
  const h = habitsOf([v(NOW - MIN), v(NOW - 8 * DAY), v(at(2, 12)), v(NOW + DAY)], NOW)
  assert.deepEqual(h['reddit.com'], { opens: 2, days: 2 })
})

test('no visits, no habits', () => {
  assert.deepEqual(habitsOf([], NOW), {})
})

test('sites opened on 2 days or 5 times start on the list; one stray visit does not', () => {
  const habits = {
    'youtube.com': { opens: 23, days: 6 },
    'reddit.com': { opens: 5, days: 1 },
    'netflix.com': { opens: 2, days: 2 },
    'x.com': { opens: 1, days: 1 },
    'coursera.org': { opens: 40, days: 7 },
  }
  assert.deepEqual(startingSites(habits, ['a.com']), ['youtube.com', 'reddit.com', 'netflix.com'])
})

test('with nothing to go on, the defaults start on the list', () => {
  assert.deepEqual(startingSites({}, ['youtube.com', 'instagram.com']), ['youtube.com', 'instagram.com'])
  assert.deepEqual(startingSites({ 'x.com': { opens: 1, days: 1 } }, ['youtube.com']), ['youtube.com'])
})

test('tiles: most opened first, then what is on the list, then suggestions up to nine', () => {
  const tiles = siteTiles({ habits: { 'x.com': { opens: 3, days: 1 }, 'twitch.tv': { opens: 9, days: 4 } }, sites: ['mysite.com', 'x.com'] })
  assert.deepEqual(tiles.slice(0, 3), ['twitch.tv', 'x.com', 'mysite.com'])
  assert.equal(tiles.length, 9)
  assert.equal(new Set(tiles).size, tiles.length)
})

test('tiles never drop a site that is on the list, however many there are', () => {
  const sites = Array.from({ length: 12 }, (_, i) => `site${i}.com`)
  const tiles = siteTiles({ habits: {}, sites })
  for (const s of sites) assert.ok(tiles.includes(s), s)
})

test('work sites: the most opened study and work sites, never one on the limit', () => {
  const habits = { 'coursera.org': { opens: 4, days: 2 }, 'docs.google.com': { opens: 12, days: 5 }, 'github.com': { opens: 1, days: 1 }, 'youtube.com': { opens: 50, days: 7 } }
  assert.deepEqual(workSites(habits, ['github.com']), ['docs.google.com', 'coursera.org'])
})

test('how often, in words', () => {
  assert.equal(opensText({ opens: 1, days: 1 }), 'Opened once')
  assert.equal(opensText({ opens: 23, days: 6 }), 'Opened 23 times')
  assert.equal(opensText(undefined), '')
})
