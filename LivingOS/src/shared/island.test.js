// The island's view: what the corner of a page shows, worked out in the background. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey } from './dates.js'
import { islandView } from './island.js'
import { emptyTrack } from './productive.js'
import { emptyDay } from './store.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()
const LECTURE = 'https://www.coursera.org/learn/ml/lecture/3'
const MDN = 'https://developer.mozilla.org/x'
const SO = 'https://stackoverflow.com/questions/1'
const task = (id, f) => ({ id, title: id, day: '2026-12-22', done: false, order: 0, sites: [], helpers: [], start: null, estimate: null, color: null, ...f })
const ML = task('ml', { title: 'Week 3 lecture', sites: ['coursera.org/learn/ml'], estimate: 90, order: 1, color: 'blue' })
const ESSAY = task('essay', { title: 'Essay', sites: ['docs.google.com/document/d/abc'], order: 2 })

const ctx = (extra = {}) => ({ now: T0, today: dayKey(T0), nowMin: 600, tasks: [ML], sites: ['youtube.com'], island: true, lastWorked: {}, ...extra })
const seenOn = (url, tabId = 1) => ({ page: { tabId, url, input: T0, playing: false, playingSince: 0, until: T0 + 120_000 }, active: true, idle: 'active' })
const track = (f = {}) => ({ ...emptyTrack(T0, dayKey(T0)), active: 'ml', seen: seenOn(LECTURE), ...f })
const day = (tasks = { ml: 2520 }) => ({ ...emptyDay(), tasks })
const view = (args) => islandView({ tabId: 1, url: LECTURE, track: track(), timer: null, day: day(), ctx: ctx(), ...args })

const views = []
const keep = (v) => (views.push(v), v)

test('counting on the task site', () => {
  const v = keep(view())
  assert.equal(v.mode, 'counting')
  assert.equal(v.title, 'Week 3 lecture')
  assert.equal(v.color, '#71a6f3')
  assert.equal(v.minutes, '42m')
  assert.equal(v.planned, 'of 1h 30m planned')
  assert.equal(v.progress, 0.47)
  assert.equal(v.state, 'Counting')
  assert.equal(v.label, 'Week 3 lecture, 42 minutes today, counting')
  assert.deepEqual(v.buttons, ['pause'])
  assert.equal(v.spot, 'br')
})

test("not counting in a tab that isn't the one in use", () => {
  const v = keep(view({ tabId: 2 }))
  assert.equal(v.mode, 'idle')
  assert.equal(v.state, 'Not counting')
})

test('planned length: estimate, else block, else none', () => {
  const none = keep(view({ ctx: ctx({ tasks: [{ ...ML, estimate: null }] }) }))
  assert.equal(none.planned, '')
  assert.equal(none.progress, 0)
  const block = keep(view({ ctx: ctx({ tasks: [{ ...ML, estimate: null, start: '14:00' }] }) }))
  assert.equal(block.planned, 'of 1h planned')
})

test('a stay elsewhere shows on its page with its held minutes', () => {
  const t = track({ hop: { taskId: 'ml', start: T0, held: [[T0, T0 + 180000, 'developer.mozilla.org']] }, seen: seenOn(MDN) })
  const v = keep(view({ url: MDN, track: t, day: day({ ml: 600 }) }))
  assert.equal(v.mode, 'hop')
  assert.equal(v.minutes, '13m')
  assert.equal(v.state, 'Side trip')
  assert.equal(view({ tabId: 2, url: SO, track: t, day: day({ ml: 600 }) }).mode, 'rest', 'elsewhere, the quiet island')
})

test('a helper shows only while its task is active', () => {
  const c = ctx({ tasks: [{ ...ML, helpers: ['stackoverflow.com'] }] })
  assert.equal(keep(view({ url: SO, track: track({ seen: seenOn(SO) }), ctx: c })).mode, 'helper')
  assert.equal(view({ url: SO, track: track({ seen: seenOn(SO), active: null }), ctx: c }).mode, 'rest')
})

test('paused', () => {
  const v = keep(view({ track: track({ paused: { at: T0, quiet: false } }) }))
  assert.equal(v.mode, 'paused')
  assert.deepEqual(v.buttons, ['resume'])
})

test('the timer shows on every site', () => {
  const timer = { taskId: 'essay', startedAt: T0, accMs: 0, runningSince: T0, lastSeen: T0 }
  const c = ctx({ tasks: [ML, ESSAY] })
  const mail = 'https://mail.google.com/mail/u/0/'
  const on = keep(view({ url: mail, timer, ctx: c, track: track({ active: null }) }))
  assert.deepEqual([on.mode, on.state, on.buttons], ['timer', 'Timer', ['pause', 'stop']])
  const off = keep(view({ url: mail, timer: { ...timer, runningSince: null }, ctx: c, track: track({ active: null }) }))
  assert.deepEqual([off.mode, off.state, off.buttons], ['timer-paused', 'Timer paused', ['resume', 'stop']])
})

test('hidden when switched off, dismissed or not a site', () => {
  assert.equal(view({ ctx: ctx({ island: false }) }), null)
  const arrival = { taskId: 'ml', at: T0, tabId: 1 }
  assert.equal(view({ track: track({ arrival }), dismissedAt: T0 + 1 }), null)
  const question = { id: `away:${T0 + 5}`, kind: 'away', taskId: 'ml', tabId: 1, host: 'coursera.org', at: T0 + 5, from: T0 - 840_000, to: T0 + 5 }
  assert.notEqual(view({ track: track({ arrival, question }), dismissedAt: T0 + 1 }), null)
  assert.equal(view({ url: 'chrome-extension://x/newtab.html' }), null)
})

test('questions read as the mockups do', () => {
  const helperQ = { id: `helper:${T0}`, kind: 'helper', taskId: 'ml', tabId: 1, host: 'developer.mozilla.org', at: T0 }
  const t = track({ hop: { taskId: 'ml', start: T0 - 420_000, held: [] }, seen: seenOn(MDN), question: helperQ })
  const helper = keep(view({ url: MDN, track: t }))
  assert.deepEqual(helper.question, { id: helperQ.id, kind: 'helper', before: 'Helping with ', strong: 'Week 3 lecture', after: '?', yes: 'Yes', no: 'No' })
  const awayQ = { id: `away:${T0}`, kind: 'away', taskId: 'ml', tabId: 1, host: 'coursera.org', at: T0, from: T0 - 840_000, to: T0 }
  const away = keep(view({ track: track({ question: awayQ }) }))
  assert.deepEqual(away.question, { id: awayQ.id, kind: 'away', before: 'Away ', strong: '14m', after: '. Count it?', yes: 'Count it', no: 'Skip' })
  const watchQ = { id: `watch:${T0}`, kind: 'watch', taskId: 'ml', tabId: 1, host: 'coursera.org', at: T0, from: T0, held: [] }
  const watch = keep(view({ track: track({ question: watchQ }) }))
  assert.deepEqual(watch.question, { id: watchQ.id, kind: 'watch', before: 'Still watching?', strong: '', after: '', yes: 'Yes', no: null })
  assert.equal(keep(view({ tabId: 2, track: track({ question: awayQ }) })).question, null)
})

test('Switch lists the open tasks that match, today first', () => {
  const on = { sites: ML.sites }
  const tasks = [ML, task('quiz', { ...on, order: 2 }), task('w4', { ...on, day: '2026-12-24', order: 3 }), task('later', { ...on, day: '2027-01-05', order: 4 })]
  const v = keep(view({ ctx: ctx({ tasks }), day: day({ ml: 2520, quiz: 600 }) }))
  assert.deepEqual(v.choices.map((c) => [c.id, c.minutes, c.group]), [['ml', '42m', ''], ['quiz', '10m', ''], ['w4', '0m', 'Later this week'], ['later', '0m', 'Later']])
  assert.ok(v.buttons.includes('switch'))
  const one = keep(view())
  assert.deepEqual(one.choices, [])
  assert.ok(!one.buttons.includes('switch'))
})

test('arrival opens the card only in its tab', () => {
  const t = track({ arrival: { taskId: 'ml', at: T0, tabId: 1 } })
  assert.equal(keep(view({ track: t })).arriveAt, T0)
  assert.equal(keep(view({ tabId: 2, track: t })).arriveAt, 0)
})

test('a corner per site', () => {
  assert.equal(keep(view({ spots: { 'coursera.org': 'tl' } })).spot, 'tl')
})

const soonItem = (taskId, strong) => ({ id: `soon:${taskId}:2026-12-22`, kind: 'soon', day: '2026-12-22', at: T0 - 500, shownAt: T0, before: '', strong, after: ' in 5 min', taskId, seen: true })
const driftAsk = (taskId) => ({ id: `drift:${T0}`, kind: 'drift', day: '2026-12-22', at: T0, shownAt: T0, open: true, before: '', strong: '45m', after: ' off your tasks', taskId, seen: true, data: { offMin: 45 } })
const reviewAsk = () => ({ id: 'review:2026-12-22', kind: 'review', day: '2026-12-22', at: T0, shownAt: T0, open: true, before: '', strong: "Day's ending", after: '. 2 open', seen: true })

test('a heads-up rides on the view', () => {
  const v = keep(view({ notice: { ask: null, note: soonItem('ml', 'Week 3 lecture') } }))
  assert.equal(v.note.action.key, 'open')
  assert.equal(v.note.action.label, 'Open')
  assert.equal(v.note.strong, 'Week 3 lecture')
  assert.equal(v.note.at, T0, 'when it was first shown')
  const READ = task('read', { title: 'Read chapter 3' })
  const r = keep(view({ ctx: ctx({ tasks: [ML, READ] }), notice: { ask: null, note: soonItem('read', 'Read chapter 3') } }))
  assert.deepEqual(r.note.action, { key: 'timer', label: 'Start timer' })
  const plan = keep(view({ notice: { ask: null, note: { id: 'plan:2026-12-22', kind: 'plan', at: T0, shownAt: T0, before: '', strong: 'Plan your day', after: '' } } }))
  assert.deepEqual(plan.note.action, { key: 'plan', label: 'Plan' })
  assert.equal(view().note, null)
})

test("the drift card's answers", () => {
  const v = keep(view({ notice: { ask: driftAsk('ml'), note: null } }))
  assert.equal(v.question.kind, 'drift')
  assert.deepEqual([v.question.strong, v.question.after, v.question.prompt], ['45m', ' off your tasks', 'What happened?'])
  assert.deepEqual(v.question.choices.map((c) => c.label), ['Taking a break', 'Something came up', 'Back to Week 3 lecture'])
  assert.deepEqual(v.question.choices.map((c) => c.key), ['break', 'came-up', 'back'])
  assert.deepEqual(v.question.more, { key: 'not-today', label: 'Not today' })
  const gone = keep(view({ notice: { ask: driftAsk('gone'), note: null } }))
  assert.equal(gone.question.choices[2].label, 'Back to Week 3 lecture', 'its task went: the one on now')
  const none = keep(view({ ctx: ctx({ tasks: [{ ...ML, done: true, doneAt: T0 }] }), notice: { ask: driftAsk('gone'), note: null } }))
  assert.deepEqual(none.question.choices.map((c) => c.key), ['break', 'came-up'], 'no task to go back to')
})

test("the review lists today's open tasks", () => {
  const c = ctx({ tasks: [{ ...ML, start: '09:00' }, { ...ESSAY, start: '11:00' }, task('any', { title: 'Untimed' }), task('done', { done: true, doneAt: T0 })] })
  const v = keep(view({ ctx: c, notice: { ask: reviewAsk(), note: null } }))
  assert.equal(v.question.kind, 'review')
  assert.deepEqual([v.question.before, v.question.strong, v.question.yes, v.question.no], ["Day's ending. ", '2 open', 'Review', 'Later'])
  assert.equal(v.question.tasks.length, 2)
  assert.deepEqual(v.question.tasks[0], { id: 'ml', title: 'Week 3 lecture', color: '#71a6f3', minutes: '42m', tomorrow: true })
  assert.equal(v.question.numbers, '0m productive, 0m distracted')
})

test('"Keep going?" after Start 2 minutes', () => {
  const ask = { id: `start:${T0}`, kind: 'start', day: '2026-12-22', at: T0, shownAt: T0, open: true, taskId: 'ml', before: '2 minutes in. ', strong: 'Keep going?', after: '', seen: true }
  const v = keep(view({ notice: { ask, note: null } }))
  assert.deepEqual(v.question, { id: `start:${T0}`, kind: 'start', before: '2 minutes in. ', strong: 'Keep going?', after: '', yes: 'Keep going', no: 'Take a break' })
})

test("a tab's own question comes first", () => {
  const helperQ = { id: `helper:${T0}`, kind: 'helper', taskId: 'ml', tabId: 1, host: 'developer.mozilla.org', at: T0 }
  const t = track({ hop: { taskId: 'ml', start: T0 - 420_000, held: [] }, seen: seenOn(MDN), question: helperQ })
  assert.equal(keep(view({ url: MDN, track: t, notice: { ask: driftAsk('ml'), note: null } })).question.kind, 'helper')
})

test('a new heads-up brings back a hidden island', () => {
  const note = { ...soonItem('ml', 'Week 3 lecture'), shownAt: undefined, at: T0 + 1 }
  assert.notEqual(view({ dismissedAt: T0, notice: { ask: null, note } }), null)
  assert.equal(view({ dismissedAt: T0 + 2, notice: { ask: null, note } }), null)
})

test('the quiet island carries notices too', () => {
  const quiet = { url: MDN, track: track({ active: null, seen: seenOn(MDN) }) }
  const v = keep(view({ ...quiet, notice: { ask: driftAsk('ml'), note: soonItem('ml', 'Week 3 lecture') } }))
  assert.equal(v.mode, 'rest')
  assert.equal(v.question.kind, 'drift')
  assert.equal(v.note.action.key, 'open')
})

test('no middle dot anywhere', () => {
  assert.ok(views.length > 10)
  for (const v of views) assert.ok(!JSON.stringify(v).includes('·'), JSON.stringify(v))
})

test('progress moves in whole percents, so a page is sent a new island only when it looks different', () => {
  const v = view({ day: day({ ml: 1234 }) })
  assert.equal(v.progress, 0.23)
})

test("no Done or Not done on the island: that's the schedule's tick, once the block is over", () => {
  const timer = { taskId: 'ml', startedAt: T0, accMs: 0, runningSince: T0, lastSeen: T0 }
  const all = [
    view(),
    view({ day: day({ ml: 5400 }) }),
    view({ ctx: ctx({ tasks: [{ ...ML, start: '09:30' }] }) }),
    view({ ctx: ctx({ tasks: [{ ...ML, estimate: null }] }) }),
    view({ url: MDN, timer, track: track({ active: null }) }),
  ]
  for (const v of all) assert.ok(!v.buttons.includes('done') && !v.buttons.includes('undone'), v.buttons.join())
  assert.deepEqual(all[4].buttons, ['pause', 'stop'])
})

test('a done task keeps its island on its sites with a tick, still counting', () => {
  const doneML = { ...ML, done: true, doneAt: T0 - 60_000 }
  const v = keep(view({ ctx: ctx({ tasks: [doneML] }) }))
  assert.deepEqual([v.mode, v.done, v.state, v.buttons], ['counting', true, 'Done', ['pause']])
  assert.equal(v.label, 'Week 3 lecture, 42 minutes today, done')
  assert.equal(view().done, false)
})

const segs = (list) => ({ ...day({}), segs: list })

test("everywhere else, a quiet island: today's productive time, and today's open tasks to start the timer for, none picked", () => {
  const read = task('read', { title: 'Read chapter 3', start: '13:00', estimate: 60, color: 'yellow' })
  const old = task('old', { title: 'Old', day: '2026-12-21', start: '09:00', order: 3 }) // missed yesterday: waits to be placed again
  const later = task('later', { title: 'Later', day: '2026-12-23' })
  const shut = task('shut', { title: 'Shut', done: true, doneAt: T0 - 1000 })
  const c = ctx({ tasks: [ML, ESSAY, read, old, later, shut] })
  const v = keep(view({ url: SO, track: track({ active: null, seen: seenOn(SO) }), ctx: c, day: segs([[36000, 38520, 'f'], [39000, 39600, 'm']]) }))
  assert.deepEqual([v.mode, v.minutes, v.planned, v.state, v.taskId, v.title, v.buttons], ['rest', '52m', 'productive today', 'Not counting', null, '', ['start']])
  assert.equal(v.label, 'Not counting here, 52 minutes productive today')
  assert.deepEqual(
    v.starts.map((t) => [t.id, t.title, t.at]),
    [['read', 'Read chapter 3', '13:00'], ['ml', 'Week 3 lecture', 'Untimed'], ['essay', 'Essay', 'Untimed']],
  )
  assert.equal(v.starts[0].color, '#e3c65e')
  const none = keep(view({ url: SO, track: track({ active: null }), ctx: ctx({ tasks: [later] }), day: segs([]) }))
  assert.deepEqual([none.mode, none.minutes, none.buttons, none.starts], ['rest', '0m', [], []])
})

const ask = (taskId, at = T0) => ({ day: '2026-12-22', open: { taskId, at }, asked: [taskId] })
const READ = task('read', { title: 'Read chapter 3', estimate: 60 })

test('"Done with it?" once its time is in with the timer: on every site, after a tab\'s own question', () => {
  const timer = { taskId: 'read', startedAt: T0 - 3_600_000, accMs: 0, runningSince: T0 - 3_600_000, lastSeen: T0 }
  const c = ctx({ tasks: [ML, READ] })
  const quietTrack = track({ active: null, seen: seenOn(SO) })
  const v = keep(view({ url: SO, track: quietTrack, timer, ctx: c, ask: ask('read') }))
  assert.deepEqual(v.question, { id: 'done:read', kind: 'done', before: 'Done with ', strong: 'Read chapter 3', after: '?', yes: 'Done', no: 'Not yet' })
  assert.equal(keep(view({ tabId: 2, url: SO, track: quietTrack, timer, ctx: c, ask: ask('read') })).question?.id, 'done:read', 'any tab')
  assert.equal(view({ url: SO, track: quietTrack, ctx: c, ask: ask('read') }).question?.id, 'done:read', 'the quiet island too')
  const awayQ = { id: `away:${T0}`, kind: 'away', taskId: 'ml', tabId: 1, host: 'coursera.org', at: T0, from: T0 - 840_000, to: T0 }
  assert.equal(view({ track: track({ question: awayQ }), ctx: c, ask: ask('read') }).question.id, awayQ.id, "the tab's own first")
  assert.equal(view({ url: SO, track: quietTrack, ctx: ctx({ tasks: [ML, { ...READ, done: true, doneAt: T0 }] }), ask: ask('read') }).question, null, 'not once done')
  assert.equal(view({ url: SO, track: quietTrack, ctx: c, ask: { ...ask('read'), open: null } }).question, null)
  assert.notEqual(view({ url: SO, track: quietTrack, ctx: c, ask: ask('read', T0 + 5), dismissedAt: T0 + 1 }), null, 'newer than ×')
  assert.equal(view({ url: SO, track: quietTrack, ctx: c, ask: ask('read', T0), dismissedAt: T0 + 1 }), null)
})

test("on a distracting site, the quiet island shows today's distracted time", () => {
  const v = keep(view({ url: 'https://www.youtube.com/watch?v=1', track: track({ active: null }), day: segs([[36000, 36600, 'd']]) }))
  assert.deepEqual([v.mode, v.minutes, v.planned, v.state], ['distract', '10m', 'distracted today', 'Distracted'])
  assert.equal(v.label, 'Distracted, 10 minutes today')
})

test("a listed site's island counts down the day's limit; past it, the distracted time", () => {
  const limited = ctx({ sites: ['youtube.com', 'reddit.com'], limitSec: 3600 })
  const at = (seconds, url) => keep(view({ url, track: track({ active: null }), ctx: limited, day: segs([[36000, 36000 + seconds, 'd']]) }))
  const reddit = at(2520, 'https://www.reddit.com/r/all')
  assert.deepEqual([reddit.mode, reddit.minutes, reddit.planned, reddit.visit], ['distract', '18m', 'left of 1h', false])
  assert.equal(reddit.label, "18m left of today's 1h limit")
  const youtube = at(2520, 'https://m.youtube.com/')
  assert.equal(youtube.visit, true, 'YouTube offers a visit for a task')
  const past = at(3900, 'https://www.reddit.com/')
  assert.deepEqual([past.minutes, past.planned], ['1h 05m', 'distracted today'])
})

test('"Tell LivingOS" is offered only with a Gemini key saved', () => {
  for (const url of [LECTURE, 'https://example.com/']) {
    assert.equal(view({ url, ctx: ctx({ ai: true }) }).ai, true)
    assert.equal(view({ url }).ai, false)
  }
})
