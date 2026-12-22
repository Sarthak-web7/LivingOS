// Productive time: who gets each second, stepped every 30 s as the background would. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey } from './dates.js'
import { answer, classify, emptyTrack, GRACE_MS, pause, pin, resume, step, taskPassesOf, timerStart } from './productive.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()
const min = (n) => n * 60_000
const LECTURE = 'https://www.coursera.org/learn/ml/lecture/3'
const MDN = 'https://developer.mozilla.org/x'
const SO = 'https://stackoverflow.com/questions/1'
const YT = 'https://www.youtube.com/watch?v=1'
const DOC = 'https://docs.google.com/document/d/abc/edit'
const task = (id, f) => ({ id, title: id, day: '2026-12-22', done: false, order: 0, sites: [], helpers: [], start: null, estimate: null, ...f })
const ML = task('ml', { title: 'Week 3 lecture', sites: ['coursera.org/learn/ml'], estimate: 90, order: 1 })
const ESSAY = task('essay', { title: 'Essay', sites: ['docs.google.com/document/d/abc'], order: 2 })

// Observations, as the background would build them at time t.
const typing = (url, tabId = 1) => (t) => ({ page: { tabId, url, input: t, playing: false, playingSince: 0, until: t + GRACE_MS }, active: true, idle: 'active' })
const stopped = (url, last) => (t) => (t - last < GRACE_MS ? { page: { tabId: 1, url, input: last, playing: false, playingSince: 0, until: last + GRACE_MS }, active: true, idle: 'active' } : { page: null, active: false, idle: 'idle' })
const playing = (url, since, input = 0) => () => ({ page: { tabId: 1, url, input, playing: true, playingSince: since, until: null }, active: true, idle: 'active' })
const quiet = () => ({ page: null, active: false, idle: 'idle' })
const locked = () => ({ page: null, active: false, idle: 'locked' })
const newTab = () => ({ page: null, active: true, idle: 'active' })

const ctxAt = (t, s, extra) => ({ now: t, today: dayKey(t), nowMin: (t - new Date(t).setHours(0, 0, 0, 0)) / 60000, tasks: [ML], sites: ['youtube.com'], island: true, lastWorked: s.lastWorked, ...extra })
const start = (t = T0) => ({ track: emptyTrack(t, dayKey(t)), timer: null, spans: [], sites: [], lastWorked: {} })

// step() every 30 s from `from` to `to` inclusive; the track goes through JSON between steps.
function drive(s, from, to, obs, extra = {}, json = true) {
  for (let t = from; t <= to; t += 30_000) {
    const track = json ? JSON.parse(JSON.stringify(s.track)) : s.track
    const r = step(track, s.timer, obs(t), ctxAt(t, s, extra))
    s = absorb({ ...s, track: r.track, timer: r.timer, sites: [...s.sites, ...r.sites] }, r.spans)
  }
  return s
}
// Applies an op such as pause() at time t: fn(track, timer, ctx) returns { track, timer?, spans?, helper? }.
function act(s, t, fn, extra = {}) {
  const r = fn(s.track, s.timer, ctxAt(t, s, extra))
  return absorb({ ...s, track: r.track, timer: 'timer' in r ? r.timer : s.timer, helper: r.helper }, r.spans ?? [])
}
function absorb(s, spans) {
  const lastWorked = { ...s.lastWorked }
  for (const x of spans) if (x.taskId) lastWorked[x.taskId] = Math.max(lastWorked[x.taskId] ?? 0, x.to)
  return { ...s, spans: [...s.spans, ...spans], lastWorked }
}
const sum = (spans, kind, taskId) => spans.filter((x) => x.kind === kind && (!taskId || x.taskId === taskId)).reduce((n, x) => n + (x.to - x.from) / 1000, 0)
const held = (track) => (track.hop?.held ?? []).reduce((n, [a, b]) => n + (b - a) / 1000, 0)
const siteSum = (s, host) => s.sites.filter((x) => x.host === host).reduce((n, x) => n + (x.to - x.from) / 1000, 0)
const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj?.[k]]))

// LECTURE for a minute, then developer.mozilla.org until 8.5 minutes: the helper question is open.
const askedAt8 = () => drive(drive(start(), T0, T0 + min(1), typing(LECTURE)), T0 + min(1), T0 + min(8.5), typing(MDN))
const reply = (choice) => (tr, _ti, c) => answer(tr, { id: tr.question.id, choice }, c)

test('typing on a task site counts for its task', () => {
  const s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  assert.equal(sum(s.spans, 'f', 'ml'), 60)
  assert.equal(siteSum(s, 'coursera.org'), 60)
})

test('an open tab stops counting 2 minutes after the last input', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(6), stopped(LECTURE, T0 + min(1)))
  assert.equal(sum(s.spans, 'f', 'ml'), 180)
})

test('a muted video playing counts with no input', () => {
  const s = drive(start(), T0, T0 + min(10), playing(LECTURE, T0))
  assert.equal(sum(s.spans, 'f', 'ml'), 600)
})

test('a site on the distraction list is distracted, even when a task lists it', () => {
  const tasks = [task('yt', { sites: ['youtube.com/playlist'] })]
  const s = drive(start(), T0, T0 + min(1), typing('https://www.youtube.com/playlist?list=1'), { tasks })
  assert.equal(sum(s.spans, 'd'), 60)
  assert.equal(sum(s.spans, 'f'), 0)
})

test('a helper counts only while its task is active', () => {
  const extra = { tasks: [{ ...ML, helpers: ['stackoverflow.com'] }] }
  let s = drive(start(), T0, T0 + min(1), typing(SO), extra)
  s = drive(s, T0 + min(1), T0 + min(2), typing(LECTURE), extra)
  s = drive(s, T0 + min(2), T0 + min(3), typing(SO), extra)
  assert.equal(sum(s.spans, 'n'), 60)
  assert.equal(sum(s.spans, 'f', 'ml'), 120)
  assert.equal(s.track.hop, null)
})

test("a stay elsewhere under 7 minutes counts once you're back, at the times it happened", () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(4), typing(MDN))
  assert.equal(sum(s.spans, 'f'), 60)
  assert.equal(held(s.track), 180)
  assert.equal(s.track.hop.start, T0 + min(1))
  s = drive(s, T0 + min(4), T0 + min(5), typing(LECTURE))
  assert.equal(sum(s.spans, 'f', 'ml'), 300)
  assert.equal(sum(s.spans, 'n'), 0)
  assert.ok(s.spans.some((x) => x.from === T0 + min(1) && x.kind === 'f'))
})

const distractingStay = (json) => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE), {}, json)
  s = drive(s, T0 + min(1), T0 + min(2), typing(MDN), {}, json)
  s = drive(s, T0 + min(2), T0 + min(4), typing(YT), {}, json)
  s = drive(s, T0 + min(4), T0 + min(6), typing(MDN), {}, json)
  return drive(s, T0 + min(6), T0 + min(6.5), typing(LECTURE), {}, json)
}

test("distracting time during a stay is distracted and doesn't stop the 7 minutes", () => {
  const s = distractingStay(true)
  assert.equal(sum(s.spans, 'f', 'ml'), 270)
  assert.equal(sum(s.spans, 'd'), 120)
})

test('at 7 minutes on another site, it asks about that site', () => {
  const s = askedAt8()
  assert.deepEqual(pick(s.track.question, ['kind', 'taskId', 'host', 'tabId', 'at']), { kind: 'helper', taskId: 'ml', host: 'developer.mozilla.org', tabId: 1, at: T0 + min(8) })
  assert.equal(held(s.track), 450)
  assert.equal(sum(s.spans, 'f'), 60)
})

test('moving between unknown sites keeps the 7 minutes', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(5), typing(MDN))
  s = drive(s, T0 + min(5), T0 + min(8), typing(SO))
  assert.equal(s.track.question.host, 'stackoverflow.com')
  assert.equal(s.track.question.at, T0 + min(8))
})

const videoWaits = (json) => {
  const s = drive(start(), T0, T0 + min(1), typing(LECTURE), {}, json)
  return drive(s, T0 + min(1), T0 + min(10), playing('https://vimeo.com/1', T0 + min(1)), {}, json)
}

test('with a video playing, the question waits for a pause', () => {
  let s = videoWaits(true)
  assert.equal(s.track.question, null)
  s = drive(s, T0 + min(10), T0 + min(10), typing('https://vimeo.com/1'))
  assert.equal(s.track.question.host, 'vimeo.com')
})

test('Yes counts the whole stay and adds the site', () => {
  const s = act(askedAt8(), T0 + min(8.5), reply('yes'))
  assert.equal(sum(s.spans, 'f', 'ml'), 510)
  assert.deepEqual(s.helper, { taskId: 'ml', domain: 'developer.mozilla.org' })
  assert.equal(s.track.question, null)
  assert.equal(s.track.hop, null)
  assert.equal(s.track.active, 'ml')
})

test("No leaves the stay out, ends the task and doesn't ask again today", () => {
  let s = act(askedAt8(), T0 + min(8.5), reply('no'))
  assert.equal(sum(s.spans, 'n'), 450)
  assert.equal(s.track.active, null)
  assert.deepEqual(s.track.noAsk, { ml: ['developer.mozilla.org'] })
  s = drive(s, T0 + min(8.5), T0 + min(9.5), typing(LECTURE))
  s = drive(s, T0 + min(9.5), T0 + min(17), typing(MDN))
  assert.equal(s.track.question, null)
  assert.equal(s.track.active, null)
  assert.equal(s.track.hop, null)
})

test('leaving without answering counts as No, with nothing remembered', () => {
  const s = drive(askedAt8(), T0 + min(8.5), T0 + min(9), typing(SO))
  assert.equal(sum(s.spans, 'n'), 480)
  assert.equal(s.track.active, null)
  assert.deepEqual(s.track.noAsk, {})
})

test("landing on another task's site counts the stay and switches task", () => {
  const extra = { tasks: [ML, ESSAY] }
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE), extra)
  s = drive(s, T0 + min(1), T0 + min(4), typing(MDN), extra)
  s = drive(s, T0 + min(4), T0 + min(5), typing(DOC), extra)
  assert.equal(sum(s.spans, 'f', 'ml'), 240)
  assert.equal(sum(s.spans, 'f', 'essay'), 60)
  assert.equal(s.track.active, 'essay')
})

test('Switch pins a task to the site for the day', () => {
  const extra = { tasks: [ML, task('quiz', { sites: ML.sites, order: 2 })] }
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE), extra)
  s = act(s, T0 + min(1), (tr, _ti, c) => pin(tr, 'coursera.org', 'quiz', c), extra)
  s = drive(s, T0 + min(1), T0 + min(2), typing(LECTURE), extra)
  assert.equal(sum(s.spans, 'f', 'ml'), 60)
  assert.equal(sum(s.spans, 'f', 'quiz'), 60)
})

test('a new day settles the stay and clears pins and No marks', () => {
  const late = new Date(2026, 11, 22, 23, 55).getTime()
  let s = drive(start(late), late, late + min(2), typing(LECTURE))
  s.track.pins = { 'coursera.org': 'ml' }
  s.track.noAsk = { ml: ['x.com'] }
  s = drive(s, late + min(2), late + min(6), typing(MDN))
  assert.equal(sum(s.spans, 'f', 'ml'), 300)
  assert.equal(sum(s.spans, 'n'), 60)
  assert.equal(s.track.day, '2026-12-23')
  assert.deepEqual([s.track.pins, s.track.noAsk], [{}, {}])
  assert.equal(s.track.active, null)
})

test('after Done, its sites still count for it the rest of the day', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1.5), T0 + min(3), typing(LECTURE), { tasks: [{ ...ML, done: true, doneAt: T0 + min(1) }] })
  assert.equal(sum(s.spans, 'f', 'ml'), 180)
  assert.equal(s.track.active, 'ml')
})

test('after Done, a side trip and Still watching? work as before', () => {
  const doneML = { tasks: [{ ...ML, done: true, doneAt: T0 - min(1) }] }
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE), doneML)
  s = drive(s, T0 + min(1), T0 + min(3), typing(MDN), doneML)
  assert.equal(held(s.track), 120, 'the side trip is held, as for an open task')
  const w = drive(start(), T0, T0 + min(25), playing(LECTURE, T0), doneML)
  assert.equal(w.track.question?.kind, 'watch')
  assert.equal(sum(w.spans, 'n'), 0, 'its held time stays held')
})

test('a task done on an earlier day stops counting for it', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(2), typing(LECTURE), { tasks: [{ ...ML, done: true, doneAt: T0 - min(1440) }] })
  assert.equal(sum(s.spans, 'f'), 60)
  assert.equal(sum(s.spans, 'n'), 60)
  assert.equal(s.track.active, null)
})

test('arriving after 7 minutes off its sites opens the card', () => {
  let s = drive(start(), T0, T0, typing(LECTURE))
  assert.deepEqual(s.track.arrival, { taskId: 'ml', at: T0, tabId: 1 })
  s = drive(s, T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(4), typing(MDN))
  s = drive(s, T0 + min(4), T0 + min(4), typing(LECTURE))
  assert.equal(s.track.arrival.at, T0)
  s = drive(s, T0 + min(4), T0 + min(12), typing(YT))
  s = drive(s, T0 + min(12), T0 + min(12), typing(LECTURE))
  assert.equal(s.track.arrival.at, T0 + min(12))
})

test("with the island off, a stay past 7 minutes isn't counted and nothing is asked", () => {
  const extra = { island: false }
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE), extra)
  s = drive(s, T0 + min(1), T0 + min(9), typing(MDN), extra)
  assert.equal(s.track.question, null)
  assert.equal(s.track.active, null)
  assert.equal(s.track.hop, null)
  assert.equal(sum(s.spans, 'f'), 60)
  assert.equal(sum(s.spans, 'n'), 480)
})

test('the worker can stop between any two steps', () => {
  assert.deepEqual(distractingStay(true).spans, distractingStay(false).spans)
  assert.deepEqual(videoWaits(true).spans, videoWaits(false).spans)
})

// Away time, still watching, pause and the timer.
const away = (backAt, between = stopped(LECTURE, T0 + min(1))) => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(backAt), between)
  return drive(s, T0 + min(backAt), T0 + min(backAt), typing(LECTURE))
}
const TWO = { tasks: [ML, ESSAY] }
const startTimer = (taskId = 'essay') => (tr, ti, c) => timerStart(tr, ti, taskId, c)

test('coming back after 14 minutes away asks to count it', () => {
  const s = away(17)
  assert.deepEqual(pick(s.track.question, ['kind', 'taskId', 'from', 'to']), { kind: 'away', taskId: 'ml', from: T0 + min(3), to: T0 + min(17) })
})

test('Count it writes the gap as added by you', () => {
  const before = away(17)
  const s = act(before, T0 + min(17), reply('count'))
  assert.deepEqual(s.spans.slice(before.spans.length), [{ from: T0 + min(3), to: T0 + min(17), kind: 'm', taskId: 'ml' }])
})

test('Skip writes nothing', () => {
  const before = away(17)
  const s = act(before, T0 + min(17), reply('skip'))
  assert.equal(s.spans.length, before.spans.length)
  assert.equal(s.track.question, null)
})

test("a gap under 5 minutes isn't asked about", () => {
  assert.equal(away(7).track.question, null)
})

test('over 2 hours the task stops being active', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(124), stopped(LECTURE, T0 + min(1)))
  s = drive(s, T0 + min(124), T0 + min(125), typing(MDN))
  assert.deepEqual([s.track.question, s.track.hop, s.track.active], [null, null, null])
})

test("coming back somewhere else isn't asked about", () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(17), stopped(LECTURE, T0 + min(1)))
  s = drive(s, T0 + min(17), T0 + min(17), typing(MDN))
  assert.equal(s.track.question, null)
})

test('a locked screen counts as away', () => {
  const s = away(12, locked)
  assert.equal(s.track.question.from, T0 + min(1))
  assert.equal(s.track.question.to, T0 + min(12))
})

test('unlocking on the task page, before any input there, still asks', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(11), locked)
  s = drive(s, T0 + min(11), T0 + min(11), () => ({ page: null, active: false, idle: 'active' }))
  s = drive(s, T0 + min(11.5), T0 + min(11.5), typing(LECTURE))
  assert.deepEqual(pick(s.track.question, ['kind', 'from']), { kind: 'away', from: T0 + min(1) })
})

test("other activity in Chrome in between isn't away time", () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(3), stopped(LECTURE, T0 + min(1)))
  s = drive(s, T0 + min(3), T0 + min(17), newTab)
  s = drive(s, T0 + min(17), T0 + min(17), typing(LECTURE))
  assert.equal(s.track.question, null)
})

const watched25 = (extra) => drive(start(), T0, T0 + min(25), playing(LECTURE, T0), extra)
const heldWatch = (track) => (track.question?.held ?? []).reduce((n, [a, b]) => n + (b - a) / 1000, 0)

test('after 20 minutes of play with no input it asks and holds the time', () => {
  const s = watched25()
  assert.equal(sum(s.spans, 'f'), 1200)
  assert.deepEqual(pick(s.track.question, ['kind', 'from']), { kind: 'watch', from: T0 + min(20) })
  assert.equal(heldWatch(s.track), 300)
})

test('any input counts the held time and restarts the 20 minutes', () => {
  const s = drive(watched25(), T0 + min(25), T0 + min(44), playing(LECTURE, T0, T0 + min(25)))
  assert.equal(sum(s.spans, 'f'), 2640)
  assert.equal(s.track.question, null)
})

test('input long after Still watching asks before counting the held time', () => {
  let s = drive(start(), T0, T0 + min(120), playing(LECTURE, T0))
  s = drive(s, T0 + min(120), T0 + min(120), playing(LECTURE, T0, T0 + min(120)))
  assert.equal(sum(s.spans, 'f'), 1200, 'one mouse move on return counts nothing held by itself')
  assert.deepEqual(pick(s.track.question, ['kind', 'from', 'to']), { kind: 'away', from: T0 + min(20), to: T0 + min(120) })
  assert.equal(sum(act(s, T0 + min(120), reply('count')).spans, 'm'), 6000)
  assert.equal(sum(act(s, T0 + min(120), reply('skip')).spans, 'n'), 6000, 'skipped, it stays in the day as other time')
})

test('Yes to Still watching counts it', () => {
  const s = act(watched25(), T0 + min(25), reply('yes'))
  assert.equal(sum(s.spans, 'f'), 1500)
  assert.equal(s.track.heard, T0 + min(25))
})

test('a video stopping with no answer drops the held time', () => {
  const s = drive(watched25(), T0 + min(25), T0 + min(26), quiet)
  assert.equal(sum(s.spans, 'n'), 300)
  assert.equal(s.track.question, null)
})

test('with the island off, play past 20 minutes stops counting', () => {
  const s = watched25({ island: false })
  assert.equal(sum(s.spans, 'f'), 1200)
  assert.equal(sum(s.spans, 'n'), 300)
  assert.equal(s.track.question, null)
})

test('Pause stops counting at once and settles a stay', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = drive(s, T0 + min(1), T0 + min(3), typing(MDN))
  s = act(s, T0 + min(3), pause)
  s = drive(s, T0 + min(3), T0 + min(4), typing(LECTURE))
  assert.equal(sum(s.spans, 'f'), 180)
  assert.equal(sum(s.spans, 'n'), 60)
  assert.equal(s.track.hop, null)
  s = drive(s, T0 + min(4), T0 + min(6), quiet)
  s = drive(s, T0 + min(6), T0 + min(7), typing(LECTURE))
  assert.equal(s.track.paused, null, 'counting comes back by itself after 2 quiet minutes')
  assert.equal(sum(s.spans, 'f'), 240)
})

test('activity without a quiet stretch keeps it paused', () => {
  let s = act(start(), T0, pause)
  s = drive(s, T0, T0 + min(5), typing(LECTURE))
  assert.equal(sum(s.spans, 'f'), 0)
  assert.notEqual(s.track.paused, null)
})

test('a pause holds while a lecture plays on with no input', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = act(s, T0 + min(1), pause)
  const watching = (t) => ({ ...playing(LECTURE, T0, T0 + min(1))(t), idle: t >= T0 + min(3) ? 'idle' : 'active' })
  s = drive(s, T0 + min(1), T0 + min(6), watching)
  assert.notEqual(s.track.paused, null)
  assert.equal(sum(s.spans, 'f'), 60)
  s = drive(s, T0 + min(6.5), T0 + min(7), typing(LECTURE))
  assert.equal(s.track.paused, null, 'your next input there brings counting back')
})

test('no away question after a pause', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE))
  s = act(s, T0 + min(1), pause)
  s = drive(s, T0 + min(1), T0 + min(15), quiet)
  s = drive(s, T0 + min(15), T0 + min(15), typing(LECTURE))
  assert.equal(s.track.paused, null)
  assert.equal(s.track.question, null)
})

test('resume restarts counting at once', () => {
  let s = act(start(), T0, pause)
  s = act(s, T0 + min(1), resume)
  s = drive(s, T0 + min(1), T0 + min(2), typing(LECTURE))
  assert.equal(sum(s.spans, 'f'), 60)
})

test('the timer counts wall-clock time as added by you', () => {
  let s = act(start(), T0, startTimer(), TWO)
  s = drive(s, T0, T0 + min(10), quiet, TWO)
  assert.equal(sum(s.spans, 'm', 'essay'), 600)
  assert.equal(s.timer.accMs, 600_000)
  assert.equal(s.timer.runningSince, T0 + min(10))
})

test('seconds on a distracting site go to distracted, not the timer', () => {
  let s = act(start(), T0, startTimer(), TWO)
  s = drive(s, T0, T0 + min(2), typing(YT), TWO)
  s = drive(s, T0 + min(2), T0 + min(10), quiet, TWO)
  assert.equal(sum(s.spans, 'd'), 120)
  assert.equal(sum(s.spans, 'm'), 480)
})

test('automatic counting is off while a timer exists', () => {
  let s = act(start(), T0, startTimer(), TWO)
  s = drive(s, T0, T0 + min(1), typing(LECTURE), TWO)
  s = { ...s, timer: { ...s.timer, runningSince: null } }
  s = drive(s, T0 + min(1), T0 + min(2), typing(LECTURE), TWO)
  assert.equal(sum(s.spans, 'm', 'essay'), 60)
  assert.equal(sum(s.spans, 'f'), 0)
  assert.equal(sum(s.spans, 'n'), 60)
})

test('starting the timer settles a stay and ends the active task', () => {
  let s = drive(start(), T0, T0 + min(1), typing(LECTURE), TWO)
  s = drive(s, T0 + min(1), T0 + min(3), typing(MDN), TWO)
  s = act(s, T0 + min(3), startTimer(), TWO)
  assert.equal(sum(s.spans, 'f', 'ml'), 180)
  assert.equal(s.track.active, null)
  assert.equal(s.track.hop, null)
})

test('after the computer slept, the timer stops at the last sighting plus 30 s', () => {
  let s = act(start(), T0, startTimer(), TWO)
  s = drive(s, T0 + min(10), T0 + min(10), quiet, TWO)
  assert.equal(sum(s.spans, 'm'), 30)
  assert.equal(s.timer.runningSince, null)
  assert.equal(s.timer.accMs, 30_000)
})

test('a timer whose task is gone stops', () => {
  let s = act(start(), T0, startTimer(), TWO)
  s = drive(s, T0, T0 + min(0.5), quiet, TWO)
  s = drive(s, T0 + min(0.5), T0 + min(1), quiet)
  assert.equal(s.timer, null)
  assert.equal(sum(s.spans, 'm', 'essay'), 30)
})

test("an answer to a question that's no longer open does nothing", () => {
  const s = start()
  const r = answer(s.track, { id: 'helper:0', choice: 'yes' }, ctxAt(T0, s))
  assert.equal(r.track, s.track)
  assert.deepEqual(r.spans, [])
})

test("a listed site under a task pass is that task's page", () => {
  const ctx = { tasks: [ML], sites: ['youtube.com'], today: '2026-12-22', nowMin: 600, lastWorked: {} }
  const track = emptyTrack(T0, '2026-12-22')
  assert.deepEqual(classify(YT, track, { ...ctx, taskPasses: { 'youtube.com': 'a' } }), { kind: 'task', host: 'youtube.com', taskId: 'a', pass: true })
  assert.equal(classify(YT, track, ctx).kind, 'distract')
  assert.equal(classify(YT, track, { ...ctx, taskPasses: { 'instagram.com': 'a' } }).kind, 'distract')
})

test('a video on a task pass counts for its task with no "Still watching?"', () => {
  const s = drive(start(), T0, T0 + min(25), playing(YT, T0), { taskPasses: { 'youtube.com': 'ml' } })
  assert.equal(s.track.question, null)
  assert.equal(sum(s.spans, 'f', 'ml'), 25 * 60)
  assert.equal(sum(s.spans, 'd'), 0)
})

test('only live task passes make a site count for a task', () => {
  const passes = {
    'youtube.com': { start: 0, end: 2000, method: 'task', taskId: 'ml' },
    'instagram.com': { start: 0, end: 2000, method: 'boss' },
    'reddit.com': { start: 0, end: 500, method: 'task', taskId: 'essay' },
  }
  assert.deepEqual(taskPassesOf(passes, 1000), { 'youtube.com': 'ml' })
  assert.deepEqual(taskPassesOf(undefined, 1000), {})
})
