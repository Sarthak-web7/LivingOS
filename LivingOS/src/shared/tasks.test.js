// Tasks: the fields a task carries, quick-add parsing, and the lists built from them. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fakeChrome } from '../background/fake-chrome.js'
import { addTask, canRepeat, carriesOver, crossSeries, deadlineTasks, getTasks, leavesRepeat, nowAndNext, parseQuickAdd, patchTask, removeTask, repeatChoice, repeatDays, sessionDays, todayTasks, topWithoutDeadline, toPlace, untimedTasks, withRepeats, withTaskDefaults } from './tasks.js'

const TODAY = '2026-12-20' // a Sunday
let n = 0
const task = (fields) => withTaskDefaults({ id: `t${++n}`, title: `task ${n}`, day: TODAY, order: n, createdAt: 0, ...fields })

test('tasks saved before colours and notes read as having none', () => {
  const t = withTaskDefaults({ id: 'old', title: 'old', day: TODAY })
  assert.equal(t.color, null)
  assert.equal(t.notes, null)
  assert.equal(withTaskDefaults({ id: 'c', color: 'teal', notes: 'chapter 3' }).color, 'teal')
})

test('tasks saved before task sites read as having none', () => {
  const old = withTaskDefaults({ id: 'x', title: 'old', day: TODAY })
  assert.deepEqual([old.sites, old.helpers], [[], []])
})

test('quick add reads priority, a start time and a deadline', () => {
  const { fields } = parseQuickAdd('essay p1 at 3pm due fri', TODAY)
  assert.equal(fields.title, 'essay')
  assert.equal(fields.priority, 1)
  assert.equal(fields.start, '15:00')
  assert.equal(fields.due, '2026-12-25')
})

test('quick add reads minutes and am times', () => {
  assert.equal(parseQuickAdd('call mum at 9:05am', TODAY).fields.start, '09:05')
  assert.equal(parseQuickAdd('lab at 15:30', TODAY).fields.start, '15:30')
  assert.equal(parseQuickAdd('lunch at 12pm', TODAY).fields.start, '12:00')
  assert.equal(parseQuickAdd('sleep at 12am', TODAY).fields.start, '00:00')
})

test('quick add leaves impossible times and lone words in the title', () => {
  const { fields } = parseQuickAdd('meet at 25:00', TODAY)
  assert.equal(fields.title, 'meet at 25:00')
  assert.equal(fields.start, undefined)
  assert.equal(parseQuickAdd('look at this', TODAY).fields.title, 'look at this')
  assert.equal(parseQuickAdd('p5 thing', TODAY).fields.title, 'p5 thing')
})

test('quick add reads the comma format: the task, then when, how long and the day in any order', () => {
  const want = { title: 'Essay', start: '15:00', estimate: 45, day: '2026-12-21' }
  for (const line of ['Essay, 3pm, 45m, tomorrow', 'Essay, 45m tomorrow 3pm', 'Essay,3pm,45m,tomorrow', 'Essay, tomorrow, 15:00, 45 min', 'Essay at 3pm for 45m tomorrow', 'Essay, 45m, tomorrow, 3 pm,']) {
    assert.deepEqual(parseQuickAdd(line, TODAY).fields, want, line)
  }
})

test('quick add reads a start and an end as the time and how long', () => {
  const read = (line) => {
    const { title, start, estimate } = parseQuickAdd(line, TODAY).fields
    return [title, start, estimate]
  }
  assert.deepEqual(read('Lab, 3-4:30pm'), ['Lab', '15:00', 90])
  assert.deepEqual(read('Lab from 3pm to 4pm'), ['Lab', '15:00', 60])
  assert.deepEqual(read('Lunch 11-1pm'), ['Lunch', '11:00', 120])
  assert.deepEqual(read('Lab, 15:00-16:30'), ['Lab', '15:00', 90])
  assert.deepEqual(read('Film 10pm-12am'), ['Film', '22:00', 120])
  assert.deepEqual(read('Lab, 3-5pm, 45m'), ['Lab', '15:00', 45]) // said twice: how long wins
})

test('quick add reads hours in words, and short weekdays after a comma', () => {
  assert.equal(parseQuickAdd('Essay, 2 hours', TODAY).fields.estimate, 120)
  assert.equal(parseQuickAdd('Essay, 1h30', TODAY).fields.estimate, 90)
  assert.equal(parseQuickAdd('Essay, 1 hr 15 mins', TODAY).fields.estimate, 75)
  assert.deepEqual(parseQuickAdd('Essay, 3pm fri', TODAY).fields, { title: 'Essay', start: '15:00', day: '2026-12-25' })
})

test('quick add leaves numbers and commas that belong to the title', () => {
  for (const line of ['Read John 3:16', 'Read pages 3-4', 'Swim 1,500 m', 'Buy milk, eggs, bread', 'Solve 1,2,3', 'Sat nav update']) {
    assert.deepEqual(parseQuickAdd(line, TODAY), { fields: { title: line }, tokens: [] })
  }
  assert.equal(parseQuickAdd('Buy milk, eggs, 3pm', TODAY).fields.title, 'Buy milk, eggs')
  assert.equal(parseQuickAdd('Essay, 45m, draft two', TODAY).fields.title, 'Essay, draft two')
})

test('quick add reads a site only when asked to, and never a distracting one', () => {
  const read = (line) => parseQuickAdd(line, TODAY, { gated: ['youtube.com'] }).fields
  assert.deepEqual(read('Week 3, coursera.org, 45m'), { title: 'Week 3', sites: ['coursera.org'], estimate: 45 })
  assert.deepEqual(read('Week 3 https://www.coursera.org/learn/ml/').sites, ['coursera.org/learn/ml'])
  assert.deepEqual(read('Week 3, youtube.com'), { title: 'Week 3, youtube.com' })
  assert.deepEqual(read('Fix index.js'), { title: 'Fix index.js' })
  assert.deepEqual(parseQuickAdd('Week 3, coursera.org', TODAY).fields, { title: 'Week 3, coursera.org' })
})

test('a task saved before priorities existed reads as Normal, unscheduled, with no tally', () => {
  const old = withTaskDefaults({ id: 'x', title: 'old', day: TODAY, done: false, order: 1 })
  assert.equal(old.priority, 3)
  assert.equal(old.start, null)
  assert.deepEqual(old.tally, [])
  assert.equal(old.tallyFrom, null)
})

test("today's list: timed tasks by time, then by priority, done last", () => {
  const list = todayTasks(
    [
      task({ title: 'normal' }),
      task({ title: 'done', done: true, doneAt: new Date(2026, 11, 20, 9).getTime() }),
      task({ title: 'late block', start: '16:00' }),
      task({ title: 'top', priority: 1 }),
      task({ title: 'early block', start: '09:30' }),
    ],
    TODAY,
  )
  assert.deepEqual(
    list.map((t) => t.title),
    ['early block', 'late block', 'top', 'normal', 'done'],
  )
})

test('deadline tasks: open ones with a deadline, top priority first, then nearest', () => {
  const list = deadlineTasks(
    [
      task({ title: 'no deadline' }),
      task({ title: 'done', due: '2026-12-22', done: true }),
      task({ title: 'far normal', due: '2027-01-10' }),
      task({ title: 'near normal', due: '2026-12-22' }),
      task({ title: 'top', due: '2027-02-01', priority: 1 }),
    ],
    TODAY,
  )
  assert.deepEqual(
    list.map((t) => t.title),
    ['top', 'near normal', 'far normal'],
  )
})

test('now is the block running at this minute when no timer runs', () => {
  const tasks = [task({ title: 'first' }), task({ title: 'block', start: '14:00', estimate: 90 })]
  assert.equal(nowAndNext(tasks, null, TODAY, 14 * 60 + 45).now.title, 'block')
  assert.equal(nowAndNext(tasks, null, TODAY, 16 * 60).now.title, 'block')
  const timer = { taskId: tasks[0].id }
  assert.equal(nowAndNext(tasks, timer, TODAY, 14 * 60 + 45).now.title, 'first')
})

test('now skips a running block that is already done', () => {
  const tasks = [task({ title: 'free' }), task({ title: 'block', start: '14:00', done: true, doneAt: 1 })]
  assert.equal(nowAndNext(tasks, null, TODAY, 14 * 60 + 10).now.title, 'free')
})

test("a block left over from an earlier day isn't today's: it waits to be placed again", () => {
  const missed = task({ title: 'missed', day: '2026-12-19', start: '09:00' })
  const untimed = task({ title: 'untimed', start: null })
  const tasks = [missed, untimed, task({ title: 'block', start: '10:00' }), task({ title: 'tomorrow', day: '2026-12-21', start: '10:00' }), task({ title: 'done', day: '2026-12-19', done: true, doneAt: 1 })]
  assert.deepEqual(todayTasks(tasks, TODAY).map((t) => [t.title, t.start]), [['block', '10:00'], ['untimed', null]])
  assert.deepEqual(toPlace(tasks, TODAY).map((t) => t.title), ['missed'])
})

test('an untimed task is on the list from its day on, each day until it is done', () => {
  const any = task({ title: 'any', day: '2026-12-18', start: null })
  const ahead = task({ title: 'ahead', day: '2026-12-21', start: null })
  const session = task({ title: 'session', day: '2026-12-18', start: null, series: 's' })
  const titles = (list) => list.map((t) => t.title)
  assert.deepEqual(titles(todayTasks([any, ahead, session], TODAY)), ['any'], "a repeated task's session is only its own day's")
  assert.deepEqual(titles(untimedTasks([any, ahead, session, task({ title: 'block', start: '10:00' })], '2026-12-21')), ['any', 'ahead'])
  assert.deepEqual(todayTasks([{ ...any, done: true, doneAt: new Date(2026, 11, 19, 9).getTime() }], TODAY), [], 'done yesterday, gone today')
  assert.equal(nowAndNext([any, task({ title: 'block', start: '10:00' })], null, TODAY, 8 * 60).now.title, 'block', 'a block still to come goes first')
})

test('a task added without a time goes to the first free slot of its day; one with a time keeps it', async () => {
  globalThis.chrome = fakeChrome()
  const day = '2030-01-02'
  await chrome.storage.local.set({ tasks: [task({ day, start: '08:00', estimate: 60 })] })
  const placed = await addTask({ title: 'Read chapter 3', day, estimate: 30 })
  assert.equal(placed.start, '09:00', 'after the 8:00 block, from the start of the day (08:00 by default)')
  const kept = await addTask({ title: 'Call', day, start: '08:30' })
  assert.equal(kept.start, '08:30')
  assert.equal((await addTask({ title: 'Whenever', day, start: null })).start, null, 'start: null asks for none')
  const { tasks } = await chrome.storage.local.get('tasks')
  assert.deepEqual(tasks.map((t) => t.start), ['08:00', '09:00', '08:30', null])
  delete globalThis.chrome
})

const EVERY = [0, 1, 2, 3, 4, 5, 6]
const MON_FRI = [1, 2, 3, 4, 5]

test("repeat days: each chosen weekday after the block's day, up to the deadline", () => {
  assert.deepEqual(repeatDays('2026-12-20', '2026-12-24', EVERY, TODAY), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'])
  assert.deepEqual(repeatDays('2026-12-20', '2027-01-02', [1, 3], TODAY), ['2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30'])
  assert.deepEqual(repeatDays('2026-12-20', '2026-12-20', EVERY, TODAY), [])
})

test('repeat days without a deadline: the next one of each chosen weekday, once', () => {
  assert.deepEqual(repeatDays('2026-12-23', null, MON_FRI, '2026-12-23'), ['2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'], "the Wednesday is the block's own")
  assert.deepEqual(repeatDays('2026-12-26', null, MON_FRI, '2026-12-23'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'])
  assert.deepEqual(repeatDays('2026-12-23', null, [], '2026-12-23'), [])
  assert.deepEqual(repeatDays(null, null, EVERY, '2026-12-23'), [])
})

test('a block from an earlier day is never copied into the past', () => {
  assert.deepEqual(repeatDays('2026-12-21', null, MON_FRI, '2026-12-23'), ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'])
  assert.deepEqual(repeatDays('2026-12-21', '2026-12-24', EVERY, '2026-12-23'), ['2026-12-23', '2026-12-24'])
})

test("the Repeat row ticks the task's own day and the days already copied to, and those stay ticked", () => {
  const ticked = (c) => c.week.flatMap((d, i) => (d.on ? [i] : []))
  const free = (c) => c.week.flatMap((d, i) => (d.free ? [i] : []))
  const fresh = repeatChoice({ from: '2026-12-23', due: null, picked: [], today: '2026-12-23' })
  assert.deepEqual([ticked(fresh), free(fresh), fresh.days], [[3], [0, 1, 2, 4, 5, 6], []])

  const some = repeatChoice({ from: '2026-12-23', due: null, picked: MON_FRI, taken: new Set(['2026-12-24']), today: '2026-12-23' })
  assert.deepEqual(some.days, ['2026-12-25', '2026-12-28', '2026-12-29'], 'the day that has a copy gets no second one')
  assert.deepEqual([ticked(some), free(some)], [MON_FRI, [0, 1, 2, 5, 6]])
})

test("with a deadline, a weekday that doesn't come before it can't be ticked, and the task's own can", () => {
  const soon = repeatChoice({ from: '2026-12-23', due: '2026-12-25', picked: MON_FRI, today: '2026-12-23' })
  assert.deepEqual(soon.days, ['2026-12-24', '2026-12-25'])
  assert.deepEqual(soon.week.map((d) => [d.on, d.free]), [[false, false], [false, false], [false, false], [true, false], [true, true], [true, true], [false, false]])
  const long = repeatChoice({ from: '2026-12-23', due: '2027-01-10', picked: [], today: '2026-12-23' })
  assert.deepEqual(long.week[3], { on: false, free: true }, 'later Wednesdays')
})

test('a task can repeat while a day is left before its deadline, always without one, and not once done', () => {
  const can = (fields) => canRepeat(task({ day: '2026-12-23', ...fields }), '2026-12-23')
  assert.equal(can({}), true)
  assert.equal(can({ start: null }), true)
  assert.equal(can({ due: '2026-12-24' }), true)
  assert.equal(can({ due: '2026-12-23' }), false)
  assert.equal(can({ done: true }), false)
  assert.equal(can({ day: null }), false)
})

test("a task's session days are the days its other copies are on", () => {
  const a = task({ day: '2026-12-21', start: '11:00' })
  const all = withRepeats([a, task({ day: '2026-12-25' })], a.id, ['2026-12-22', '2026-12-23'])
  assert.deepEqual([...sessionDays(all, a.id)], ['2026-12-22', '2026-12-23'])
  assert.deepEqual([...sessionDays(all, all[2].id)], ['2026-12-21', '2026-12-23'])
  assert.equal(sessionDays([task({ id: 'one' })], 'one').size, 0)
})

test("copies of a task that's in Google Calendar don't share its event", () => {
  const synced = task({ start: '11:00', gcal: { id: 'ev1', etag: 'x', sig: 's' } })
  const all = withRepeats([synced], synced.id, ['2026-12-21'])
  assert.equal(all[0].gcal.id, 'ev1')
  assert.equal(all[1].gcal, null)
})

test('a repeated top-priority task without a deadline is listed once, by its next session', () => {
  const gym = task({ title: 'Gym', day: '2026-12-19', start: '07:00', priority: 1 })
  const all = withRepeats([gym], gym.id, ['2026-12-21', '2026-12-22'])
  const list = [...all, task({ title: 'Call', priority: 1 }), task({ priority: 1, due: '2026-12-24' }), task({ priority: 2 }), task({ priority: 1, done: true })]
  assert.deepEqual(topWithoutDeadline(list, TODAY).map((t) => [t.title, t.day]), [['Gym', '2026-12-21'], ['Call', TODAY]])
  assert.deepEqual(topWithoutDeadline(all, '2026-12-23'), [], 'over once its last day has passed')
})

test('repeating copies the block to each day as its own session, once per day', () => {
  const ml = task({ title: 'ML course', start: '11:00', estimate: 60, due: '2026-12-23', priority: 1, color: 'blue', sites: ['coursera.org'], tally: ['2026-12-20'], createdAt: 5 })
  const next = withRepeats([ml], ml.id, ['2026-12-21', '2026-12-22'])
  const { series } = next[0]
  assert.ok(series)
  const copies = next.slice(1)
  assert.deepEqual(
    copies.map((c) => [c.day, c.start, c.estimate, c.title, c.series, c.done, c.due, c.priority, c.color]),
    [
      ['2026-12-21', '11:00', 60, 'ML course', series, false, '2026-12-23', 1, 'blue'],
      ['2026-12-22', '11:00', 60, 'ML course', series, false, '2026-12-23', 1, 'blue'],
    ],
  )
  assert.ok(copies.every((c) => c.id !== ml.id && c.createdAt === 5))
  assert.deepEqual(copies[0].sites, ['coursera.org'])
  assert.deepEqual(copies[0].tally, ['2026-12-20'], 'one tally for the whole deadline')
  assert.equal(withRepeats(next, copies[1].id, ['2026-12-21', '2026-12-23']).length, 4, 'a day that already has a session is skipped')
})

test('a session given another title or deadline leaves its repeat, and stays out of it', () => {
  const gym = task({ title: 'Gym', day: '2026-12-21', start: '07:00' })
  const all = withRepeats([gym], gym.id, ['2026-12-22'])
  assert.equal(leavesRepeat(all[0], { title: 'Gym', start: '08:00', due: null }), false)
  assert.equal(leavesRepeat(all[0], { title: 'Run' }), true)
  assert.equal(leavesRepeat(all[0], { title: 'Gym', due: '2026-12-30' }), true)
  assert.equal(leavesRepeat(gym, { title: 'Run' }), false)
  const left = all.map((t) => (t.id === gym.id ? { ...t, title: 'Run', series: null } : t))
  const more = withRepeats(left, left[1].id, ['2026-12-23'])
  assert.equal(more[0].series, null, 'repeating the others leaves it out')
  assert.notEqual(withRepeats(more, gym.id, ['2026-12-24'])[0].series, more[1].series, 'repeated itself, it starts a repeat of its own')
})

test("a repeated task is one deadline, crossed out as one, and a missed session isn't carried to today", () => {
  const first = task({ title: 'ML', day: '2026-12-19', start: '11:00', due: '2026-12-24' })
  const all = withRepeats([first], first.id, ['2026-12-20', '2026-12-21'])
  assert.deepEqual(deadlineTasks(all).map((t) => t.day), ['2026-12-19'], 'its earliest open session stands for it')
  assert.deepEqual(todayTasks(all, TODAY).map((t) => t.day), ['2026-12-20'])
  assert.equal(carriesOver(all[0], TODAY), false)
  assert.equal(carriesOver(task({ day: '2026-12-19' }), TODAY), true, 'a one-off task left over still does')
  assert.ok(crossSeries(all, all[2].id, TODAY).every((t) => t.tally.includes(TODAY)))
  const other = task({ title: 'other' })
  assert.deepEqual(crossSeries([other, ...all], other.id, TODAY).map((t) => t.tally.includes(TODAY)), [true, false, false, false])
})

test('tasks saved before locks read as unlocked', () => {
  assert.equal(withTaskDefaults({ id: 'x', title: 'old', day: TODAY }).locked, false)
})

test('a locked block mid-block refuses a move and a delete, and takes a tick', async () => {
  globalThis.chrome = fakeChrome()
  const lab = { id: 'lab', title: 'Lab 3', day: '2026-12-22', start: '10:00', estimate: 60, locked: true, done: false }
  await chrome.storage.local.set({ tasks: [lab] })
  const mid = new Date(2026, 11, 22, 10, 30).getTime()

  assert.deepEqual(await patchTask('lab', { start: '12:00' }, mid), { ok: false, reason: 'locked', until: 660 })
  assert.deepEqual(await removeTask('lab', mid), { ok: false, reason: 'locked', until: 660 })
  assert.equal((await getTasks())[0].start, '10:00')
  assert.equal((await getTasks()).length, 1)

  await patchTask('lab', { done: true, doneAt: mid }, mid)
  assert.equal((await getTasks())[0].done, true)

  const after = new Date(2026, 11, 22, 11, 0).getTime()
  await patchTask('lab', { start: '12:00' }, after)
  assert.equal((await getTasks())[0].start, '12:00')
})

test('a repeated locked block is locked on every day', () => {
  const lab = task({ start: '10:00', estimate: 60, locked: true, due: '2026-12-23' })
  const all = withRepeats([lab], lab.id, ['2026-12-21', '2026-12-22'])
  assert.equal(all.length, 3)
  assert.ok(all.every((t) => t.locked === true))
})

test('"by friday" is a deadline after a comma, and part of the title anywhere else', () => {
  const by = parseQuickAdd('Essay, 45m, by friday', '2026-12-23').fields
  assert.deepEqual(by, { title: 'Essay', due: '2026-12-25', estimate: 45 })
  const drop = parseQuickAdd('Drop by friday', '2026-12-23').fields
  assert.equal(drop.title, 'Drop by')
  assert.equal(drop.due, undefined)
})
