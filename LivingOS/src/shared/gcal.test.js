// Google Calendar sync: how tasks and events map, and how pulled events merge in. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyLookup,
  busyItems,
  colorFromGoogle,
  diffTasks,
  eventToFields,
  googleColor,
  isTaskEvent,
  needsPush,
  planPull,
  sigOf,
  taskToEvent,
  withoutNulls,
} from './gcal.js'
import { layoutDay } from './plan.js'
import { withTaskDefaults } from './tasks.js'

const TODAY = '2026-12-21'
const TO = '2027-01-18'
let n = 0
const task = (fields) => withTaskDefaults({ id: `t${++n}`, title: `task ${n}`, day: TODAY, order: n, createdAt: 0, ...fields })
// Events as Google sends them; times are local wall-clock (Google adds an offset, which reads the same).
const event = (fields) => ({
  id: `e${++n}`,
  etag: '"1"',
  status: 'confirmed',
  summary: `event ${n}`,
  creator: { self: true },
  updated: '2026-12-21T08:00:00Z',
  start: { dateTime: `${TODAY}T15:00:00` },
  end: { dateTime: `${TODAY}T16:30:00` },
  ...fields,
})
const linked = (fields) => {
  const t = task(fields)
  return { ...t, gcal: { id: `e-${t.id}`, etag: '"1"', sig: sigOf(t) } }
}

test('colours go to the nearest Google colour and come back the same', () => {
  for (const key of ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink']) {
    assert.equal(colorFromGoogle(googleColor(key)), key)
  }
  assert.equal(googleColor(null), null)
  assert.equal(colorFromGoogle('8'), null) // Graphite: no colour here
  assert.equal(colorFromGoogle(undefined), null)
})

test('a task with a time becomes a timed event; its length is the estimate or an hour', () => {
  const ev = taskToEvent(task({ title: 'Physics', start: '09:30', estimate: 45, color: 'teal', notes: 'ch 3', priority: 1, due: '2026-12-30', tag: 'study' }), 'Asia/Kolkata')
  assert.equal(ev.summary, 'Physics')
  assert.equal(ev.description, 'ch 3')
  assert.deepEqual(ev.start, { dateTime: `${TODAY}T09:30:00`, timeZone: 'Asia/Kolkata', date: null })
  assert.deepEqual(ev.end, { dateTime: `${TODAY}T10:15:00`, timeZone: 'Asia/Kolkata', date: null })
  assert.equal(ev.colorId, '7')
  assert.deepEqual(ev.extendedProperties.private, { livingos: ev.extendedProperties.private.livingos, priority: '1', due: '2026-12-30', tag: 'study' })
  assert.equal(taskToEvent(task({ start: '23:30' }), 'UTC').end.dateTime, '2026-12-22T00:30:00')
})

test('a linked task with no time becomes an all-day event', () => {
  const ev = taskToEvent(task({ start: null }), 'UTC')
  assert.deepEqual(ev.start, { date: TODAY, dateTime: null, timeZone: null })
  assert.deepEqual(ev.end, { date: '2026-12-22', dateTime: null, timeZone: null })
  assert.deepEqual(withoutNulls(ev).start, { date: TODAY })
})

test('an event gives a task its day, time, length, notes and colour', () => {
  const f = eventToFields(event({ summary: ' Dentist ', description: 'bring card', colorId: '11' }))
  assert.deepEqual(f, { title: 'Dentist', notes: 'bring card', color: 'red', day: TODAY, start: '15:00', estimate: 90 })
  const allDay = eventToFields(event({ start: { date: '2026-12-24' }, end: { date: '2026-12-25' }, summary: '' }))
  assert.equal(allDay.title, '(No title)')
  assert.equal(allDay.day, '2026-12-24')
  assert.equal(allDay.start, null)
  assert.equal('estimate' in allDay, false)
})

test('priority, deadline and tag come back from the hidden fields', () => {
  const f = eventToFields(event({ extendedProperties: { private: { livingos: 'x', priority: '2', due: '2026-12-30', tag: '' } } }))
  assert.equal(f.priority, 2)
  assert.equal(f.due, '2026-12-30')
  assert.equal(f.tag, null)
  assert.equal('priority' in eventToFields(event({})), false)
})

test('a task survives the trip to Google and back unchanged', () => {
  const t = task({ title: 'Essay', start: '10:00', estimate: 120, color: 'purple', notes: 'intro', priority: 2, due: '2027-01-02', tag: 'eng' })
  const body = taskToEvent(t, 'UTC')
  const back = { ...t, ...eventToFields(event({ ...body, start: { dateTime: body.start.dateTime }, end: { dateTime: body.end.dateTime } })) }
  assert.equal(sigOf(back), sigOf(t))
})

test('only your own ordinary events become tasks', () => {
  assert.equal(isTaskEvent(event({})), true)
  assert.equal(isTaskEvent(event({ creator: { email: 'prof@uni.edu' } })), false)
  assert.equal(isTaskEvent(event({ creator: { email: 'x' }, extendedProperties: { private: { livingos: 't1' } } })), true)
  assert.equal(isTaskEvent(event({ eventType: 'birthday' })), false)
  assert.equal(isTaskEvent(event({ eventType: 'fromGmail' })), false)
  assert.equal(isTaskEvent(event({ status: 'cancelled' })), false)
})

test('an event you made on your phone arrives as a linked task', () => {
  const ev = event({ summary: 'Gym' })
  const { tasks, changed } = planPull({ tasks: [], events: [ev], from: TODAY, to: TO, now: 5, makeId: () => 'new1' })
  assert.equal(changed, true)
  assert.equal(tasks.length, 1)
  assert.equal(tasks[0].id, 'new1')
  assert.equal(tasks[0].title, 'Gym')
  assert.equal(tasks[0].start, '15:00')
  assert.equal(tasks[0].priority, 3)
  assert.equal(tasks[0].gcal.id, ev.id)
  assert.equal(needsPush(withTaskDefaults(tasks[0]), TODAY), false)
})

test('invites and other people’s events are not tasks', () => {
  const { tasks, changed } = planPull({ tasks: [], events: [event({ creator: { email: 'a@b.c' } })], from: TODAY, to: TO })
  assert.equal(tasks.length, 0)
  assert.equal(changed, false)
})

test('an unchanged event changes nothing; a moved one moves its task', () => {
  const t = linked({ start: '09:00', estimate: 60 })
  const same = event({ id: t.gcal.id, etag: '"1"', start: { dateTime: `${TODAY}T18:00:00` }, end: { dateTime: `${TODAY}T19:30:00` } })
  assert.equal(planPull({ tasks: [t], events: [same], from: TODAY, to: TO }).changed, false)

  const moved = { ...same, etag: '"2"' }
  const { tasks, changed } = planPull({ tasks: [t], events: [moved], from: TODAY, to: TO })
  assert.equal(changed, true)
  assert.equal(tasks[0].start, '18:00')
  assert.equal(tasks[0].estimate, 90)
  assert.equal(tasks[0].gcal.etag, '"2"')
  assert.equal(needsPush(tasks[0], TODAY), false)
})

test('when both sides changed, the newer edit wins', () => {
  const t = { ...linked({ start: '09:00' }), start: '11:00' } // moved here, not sent yet
  const ev = event({ id: t.gcal.id, etag: '"2"', updated: '2026-12-21T08:00:00Z', start: { dateTime: `${TODAY}T18:00:00` } })
  const editedLater = { [t.id]: Date.parse('2026-12-21T09:00:00Z') }
  assert.equal(planPull({ tasks: [t], events: [ev], dirty: editedLater, from: TODAY, to: TO }).tasks[0].start, '11:00')
  const editedEarlier = { [t.id]: Date.parse('2026-12-21T07:00:00Z') }
  assert.equal(planPull({ tasks: [t], events: [ev], dirty: editedEarlier, from: TODAY, to: TO }).tasks[0].start, '18:00')
})

test('an event LivingOS made links back to its task instead of being copied', () => {
  const t = task({ start: '09:00' })
  const ev = event({ extendedProperties: { private: { livingos: t.id } } })
  const { tasks } = planPull({ tasks: [t], events: [ev], from: TODAY, to: TO })
  assert.equal(tasks.length, 1)
  assert.equal(tasks[0].gcal.id, ev.id)
})

test('events about to be deleted are not pulled back in', () => {
  const ev = event({})
  assert.equal(planPull({ tasks: [], events: [ev], deleting: [ev.id], from: TODAY, to: TO }).tasks.length, 0)
})

test('a linked task whose event is missing from the window gets looked up', () => {
  const inWindow = linked({ day: '2026-12-23' })
  const past = linked({ day: '2026-12-20' })
  const { missing } = planPull({ tasks: [inWindow, past], events: [], from: TODAY, to: TO })
  assert.deepEqual(missing, [inWindow.id])
})

test('deleted in Google: the task goes, unless it is done or has unsent edits', () => {
  const open = linked({})
  const done = { ...linked({}), done: true }
  assert.deepEqual(applyLookup([open, done], open.id, null), [done])
  const kept = applyLookup([done], done.id, { status: 'cancelled' })
  assert.equal(kept[0].gcal, null)
  assert.equal(needsPush(kept[0], TODAY), false) // a done task is not put back
  assert.equal(applyLookup([open], open.id, null, { [open.id]: 1 })[0].gcal, null)
})

test('moved out of the window in Google: the task follows', () => {
  const t = linked({})
  const ev = event({ id: t.gcal.id, etag: '"9"', start: { dateTime: '2027-03-01T10:00:00' }, end: { dateTime: '2027-03-01T11:00:00' } })
  const [moved] = applyLookup([t], t.id, ev)
  assert.equal(moved.day, '2027-03-01')
  assert.equal(moved.gcal.etag, '"9"')
})

test('what gets sent: open timed tasks from today on, and any linked task that changed', () => {
  assert.equal(needsPush(task({ start: '09:00' }), TODAY), true)
  assert.equal(needsPush(task({ start: null }), TODAY), false)
  assert.equal(needsPush(task({ start: '09:00', day: '2026-12-20' }), TODAY), false)
  assert.equal(needsPush(task({ start: '09:00', done: true }), TODAY), false)
  assert.equal(needsPush(task({ start: '09:00', day: null }), TODAY), false)
  const t = linked({ start: '09:00' })
  assert.equal(needsPush(t, TODAY), false)
  assert.equal(needsPush({ ...t, title: 'renamed' }, TODAY), true)
  assert.equal(needsPush({ ...t, done: true }, TODAY), false) // done stays in LivingOS
  assert.equal(needsPush({ ...t, tally: ['2026-12-21'] }, TODAY), false)
})

test('a change to the list: removed linked tasks are deleted, edited ones are marked', () => {
  const a = linked({ start: '09:00' })
  const b = linked({ start: '10:00' })
  const c = task({ start: '11:00' })
  const { deletes, edited } = diffTasks([a, b, c], [{ ...b, title: 'new name' }, c, task({ start: '12:00', id: 'fresh' })])
  assert.deepEqual(deletes, [a.gcal.id])
  assert.deepEqual(edited, [b.id, 'fresh'])
  // A pull writes tasks already in step with Google: nothing to mark.
  const pulled = { ...b, title: 'from phone' }
  pulled.gcal = { ...b.gcal, sig: sigOf(pulled) }
  assert.deepEqual(diffTasks([b], [pulled]).edited, [])
})

test('busy time: one piece per day, all-day events marked, declined ones left out', () => {
  const items = busyItems(
    [
      event({ id: 'lecture', summary: 'Lecture', htmlLink: 'https://calendar.google.com/x' }),
      event({ id: 'night', start: { dateTime: `${TODAY}T22:00:00` }, end: { dateTime: '2026-12-22T02:00:00' } }),
      event({ id: 'trip', start: { date: '2026-12-24' }, end: { date: '2026-12-26' } }),
      event({ id: 'no', attendees: [{ self: true, responseStatus: 'declined' }] }),
      event({ id: 'late', start: { dateTime: '2027-02-01T10:00:00' }, end: { dateTime: '2027-02-01T11:00:00' } }),
    ],
    { from: TODAY, to: TO },
  )
  const of = (id) => items.filter((i) => i.id === id)
  assert.deepEqual(of('lecture').map((i) => [i.day, i.start, i.end, i.allDay, i.link]), [[TODAY, 900, 990, false, 'https://calendar.google.com/x']])
  assert.deepEqual(of('night').map((i) => [i.day, i.start, i.end]), [[TODAY, 1320, 1440], ['2026-12-22', 0, 120]])
  assert.deepEqual(of('trip').map((i) => [i.day, i.allDay]), [['2026-12-24', true], ['2026-12-25', true]])
  assert.equal(of('no').length, 0)
  assert.equal(of('late').length, 0)
})

test('busy time and your blocks share the width where they overlap', () => {
  const t = task({ start: '15:00', estimate: 60 })
  const busy = busyItems([event({ id: 'b' })], { from: TODAY, to: TO })
  const laid = layoutDay([t], busy, TODAY)
  assert.equal(laid.blocks[0].cols, 2)
  assert.equal(laid.busy[0].cols, 2)
  assert.notEqual(laid.blocks[0].col, laid.busy[0].col)
})

test("all-day events stay calendar entries, unless it's an untimed task's own", () => {
  assert.equal(isTaskEvent(event({ start: { date: '2026-12-24' }, end: { date: '2026-12-25' } })), false)
  const open = linked({})
  const allDay = (id) => event({ id, start: { date: TODAY }, end: { date: '2026-12-21' } })
  assert.deepEqual(applyLookup([open], open.id, allDay(open.gcal.id)), [], 'a task made from one goes, as if deleted: the event shows as all day')
  const done = { ...linked({}), done: true }
  assert.equal(applyLookup([done], done.id, allDay(done.gcal.id))[0].gcal, null, 'a done one stays, unlinked')
})

test('a move made in Google to a block that is locked right now waits until the block ends', () => {
  const t = { ...linked({ start: '09:00', estimate: 60 }), locked: true }
  const moved = event({ id: t.gcal.id, etag: '"2"', start: { dateTime: `${TODAY}T18:00:00` }, end: { dateTime: `${TODAY}T19:00:00` } })
  const mid = new Date(2026, 11, 21, 9, 30).getTime()
  assert.equal(planPull({ tasks: [t], events: [moved], from: TODAY, to: TO, now: mid }).tasks[0].start, '09:00')
  const after = new Date(2026, 11, 21, 10, 30).getTime()
  assert.equal(planPull({ tasks: [t], events: [moved], from: TODAY, to: TO, now: after }).tasks[0].start, '18:00')
})

test('a locked block deleted in Google stays while it runs', () => {
  const t = { ...linked({ start: '09:00', estimate: 60 }), locked: true }
  const mid = new Date(2026, 11, 21, 9, 30).getTime()
  assert.deepEqual(applyLookup([t], t.id, null, {}, mid), [t])
  assert.deepEqual(applyLookup([t], t.id, null, {}, new Date(2026, 11, 21, 10, 30).getTime()), [])
})

test('a linked task made untimed survives the next sync, and gets its time back from Google', () => {
  const t = linked({ start: '15:00', estimate: 90 })
  const untimed = { ...t, start: null }
  assert.equal(needsPush(untimed, TODAY), true)
  const body = taskToEvent(untimed, 'UTC')
  const up = event({ id: t.gcal.id, etag: '"2"', start: { date: body.start.date }, end: { date: body.end.date }, extendedProperties: body.extendedProperties, creator: { email: 'x' } })
  assert.equal(isTaskEvent(up), true, 'so it is not drawn again as an all-day entry')
  const sent = { ...untimed, gcal: { id: up.id, etag: '"1"', sig: sigOf(untimed) } }
  const pulled = planPull({ tasks: [sent], events: [up], from: TODAY, to: TO })
  assert.deepEqual([pulled.tasks.length, pulled.tasks[0].start, pulled.tasks[0].estimate, pulled.missing], [1, null, 90, []])
  assert.equal(applyLookup([sent], sent.id, up)[0].start, null)
  const timed = { ...up, etag: '"3"', start: { dateTime: `${TODAY}T18:00:00` }, end: { dateTime: `${TODAY}T19:00:00` } }
  assert.equal(planPull({ tasks: pulled.tasks, events: [timed], from: TODAY, to: TO }).tasks[0].start, '18:00')
})
