// Task sites: saving a link on a task, and which task a page's time goes to. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addSite, matchingTasks, normalizeSite, pickTask, siteMatch } from './tasksites.js'

const TODAY = '2026-12-22' // a Tuesday; its week runs to Sunday 27
const LECTURE = 'https://www.coursera.org/learn/ml/lecture/3'
const t = (id, fields) => ({ id, title: id, day: TODAY, done: false, order: 0, sites: [], helpers: [], start: null, estimate: null, ...fields })
const ctx = (extra = {}) => ({ sites: ['youtube.com'], pins: {}, lastWorked: {}, today: TODAY, nowMin: 600, ...extra })

test('a link is saved as domain/path, lowercase, without scheme, www, query, hash or trailing slash', () => {
  assert.equal(normalizeSite('https://www.Coursera.org/learn/ML/?x=1#y'), 'coursera.org/learn/ml')
  assert.equal(normalizeSite('coursera.org/'), 'coursera.org')
  assert.equal(normalizeSite('http://m.youtube.com'), 'm.youtube.com')
  assert.equal(normalizeSite('docs.google.com/document/d/abc/edit'), 'docs.google.com/document/d/abc/edit')
  assert.equal(normalizeSite('hello'), '')
  assert.equal(normalizeSite(''), '')
})

test('a page matches its domain or a subdomain, and a path prefix at a slash', () => {
  assert.equal(siteMatch(LECTURE, 'coursera.org/learn/ml'), 9)
  assert.equal(siteMatch(LECTURE, 'coursera.org'), 0)
  assert.equal(siteMatch('https://coursera.org/Learn/ML', 'coursera.org/learn/ml'), 9)
  assert.equal(siteMatch('https://learn.coursera.org/x', 'coursera.org'), 0)
  assert.equal(siteMatch('https://www.coursera.org/learn/mlops', 'coursera.org/learn/ml'), -1)
  assert.equal(siteMatch('https://notcoursera.org/', 'coursera.org'), -1)
  assert.equal(siteMatch('chrome://newtab/', 'coursera.org'), -1)
})

test('the most specific site wins', () => {
  const tasks = [t('a', { sites: ['coursera.org'] }), t('b', { sites: ['coursera.org/learn/ml'] })]
  assert.equal(pickTask(LECTURE, tasks, ctx()).id, 'b')
})

test('ties go to the block on now, then the task worked on last, then today before other days', () => {
  const same = { sites: ['coursera.org'] }
  assert.equal(pickTask(LECTURE, [t('a', same), t('b', { ...same, start: '09:30', estimate: 60 })], ctx()).id, 'b')
  assert.equal(pickTask(LECTURE, [t('a', same), t('b', same)], ctx({ lastWorked: { b: 5 } })).id, 'b')
  assert.equal(pickTask(LECTURE, [t('a', { ...same, day: '2026-12-24' }), t('b', same)], ctx()).id, 'b')
})

test('tasks done before today and sites now on the distraction list never match', () => {
  assert.equal(pickTask(LECTURE, [t('a', { sites: ['coursera.org'], done: true, doneAt: new Date(2026, 11, 21, 9).getTime() })], ctx()), null)
  assert.equal(pickTask('https://www.youtube.com/playlist?list=1', [t('a', { sites: ['youtube.com/playlist'] })], ctx()), null)
})

test('a pin wins on its site, but only for a task that matches the page', () => {
  const tasks = [t('a', { sites: ['coursera.org'] }), t('b', { sites: ['coursera.org/learn/ml'] }), t('c', { sites: ['x.com'] })]
  assert.equal(pickTask(LECTURE, tasks, ctx({ pins: { 'coursera.org': 'a' } })).id, 'a')
  assert.equal(pickTask(LECTURE, tasks, ctx({ pins: { 'coursera.org': 'c' } })).id, 'b')
})

test('matching tasks: today first, then later this week, then later', () => {
  const s = { sites: ['coursera.org/learn/ml'] }
  const list = matchingTasks(LECTURE, [t('later', { ...s, day: '2027-01-05' }), t('w4', { ...s, day: '2026-12-24' }), t('ml', s), t('old', { ...s, day: '2026-12-20' })], { sites: [], today: TODAY })
  assert.deepEqual(list.map((x) => [x.task.id, x.group]), [['old', ''], ['ml', ''], ['w4', 'Later this week'], ['later', 'Later']])
})

test('adding a site refuses distracting domains, repeats and things that are not sites', () => {
  assert.deepEqual(addSite([], 'https://www.coursera.org/learn/ml/', ['youtube.com']), { list: ['coursera.org/learn/ml'] })
  assert.deepEqual(addSite([], 'm.youtube.com/x', ['youtube.com']), { error: 'youtube.com is behind the gate' })
  assert.deepEqual(addSite(['coursera.org'], 'coursera.org', []), { error: 'Already added' })
  assert.deepEqual(addSite([], 'hello', []), { error: 'Paste a link or type a site, like coursera.org' })
})

const doneToday = (id, fields) => t(id, { done: true, doneAt: new Date(2026, 11, 22, 9).getTime(), ...fields })

test('a task done today still takes its sites, after any open task that matches', () => {
  assert.equal(pickTask(LECTURE, [doneToday('a', { sites: ['coursera.org/learn/ml'] })], ctx()).id, 'a')
  assert.equal(pickTask(LECTURE, [doneToday('a', { sites: ['coursera.org/learn/ml'] }), t('b', { sites: ['coursera.org'] })], ctx()).id, 'b')
  assert.deepEqual(matchingTasks(LECTURE, [doneToday('a', { sites: ['coursera.org'] })], { sites: [], today: TODAY }), [], 'Switch lists open tasks only')
})

test("a repeated task's sessions: today's takes the time, even done; else a missed one; else the next", () => {
  const s = { sites: ['coursera.org'], series: 'ml' }
  const mon = t('mon', { ...s, day: '2026-12-21' })
  const tue = t('tue', { ...s, day: TODAY })
  const wed = t('wed', { ...s, day: '2026-12-23' })
  assert.equal(pickTask(LECTURE, [mon, tue, wed], ctx({ lastWorked: { mon: 9 } })).id, 'tue')
  assert.equal(pickTask(LECTURE, [mon, doneToday('tue', { ...s }), wed], ctx()).id, 'tue')
  assert.equal(pickTask(LECTURE, [mon, wed], ctx()).id, 'mon')
  assert.equal(pickTask(LECTURE, [wed, t('thu', { ...s, day: '2026-12-24' })], ctx()).id, 'wed')
  assert.deepEqual(matchingTasks(LECTURE, [mon, tue, wed, t('other', { sites: ['coursera.org'] })], { sites: [], today: TODAY }).map((x) => x.task.id), ['tue', 'other'])
})
