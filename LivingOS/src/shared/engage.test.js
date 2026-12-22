// Engagement: combining a tab's frames, and picking the one page a second belongs to. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activeElsewhere, beatMatters, pickPage, tabEngagement } from './engage.js'

const NOW = new Date(2026, 11, 22, 10, 0).getTime()
const URL1 = 'https://www.coursera.org/learn/ml/lecture/3'
const beat = (f) => ({ visible: true, input: 0, playing: false, playingSince: 0, url: URL1, at: NOW - 5_000, ...f })

test('a tab that has never reported, or whose page changed, falls back to Chrome signals', () => {
  assert.equal(tabEngagement({}, NOW, URL1), 'fallback')
  assert.equal(tabEngagement({ 0: beat({ url: 'https://other.org/' }) }, NOW, URL1), 'fallback')
  assert.equal(tabEngagement({ 0: beat({ at: NOW - 40_000 }) }, NOW, URL1), 'fallback')
  assert.equal(tabEngagement({ 0: beat({ at: NOW - 40_000, visible: false }) }, NOW, URL1).visible, false)
})

test("a tab's frames combine: latest input, any playing, ignoring frames silent for 30 s", () => {
  const frames = { 0: beat({ input: NOW - 10_000 }), 7: beat({ playing: true, playingSince: NOW - 60_000, url: 'https://player.vimeo.com/1' }), 9: beat({ playing: true, playingSince: NOW - 9e5, at: NOW - 31_000 }) }
  assert.deepEqual(tabEngagement(frames, NOW, URL1, true), { visible: true, input: NOW - 10_000, playing: true, playingSince: NOW - 60_000, full: false })
})

test("a video in a frame counts only while the tab makes sound: a muted ad in a frame doesn't", () => {
  const frames = { 0: beat({}), 7: beat({ playing: true, playingSince: NOW - 60_000, url: 'https://ads.example/slot' }) }
  assert.equal(tabEngagement(frames, NOW, URL1).playing, false)
  assert.equal(tabEngagement(frames, NOW, URL1, true).playing, true)
  assert.equal(tabEngagement({ 0: beat({ playing: true, playingSince: NOW - 1000 }) }, NOW, URL1).playing, true, "the page's own muted video still counts")
})

test("coming back to a page that hasn't had input yet isn't activity elsewhere in Chrome", () => {
  const win = (url, f = {}) => ({ focused: true, state: 'normal', tabs: [{ active: true, url }], ...f })
  assert.equal(activeElsewhere([win('chrome-extension://abc/newtab.html')], 'active'), true)
  assert.equal(activeElsewhere([win('chrome://settings/')], 'active'), true)
  assert.equal(activeElsewhere([win(URL1)], 'active'), false, 'the page reports for itself')
  assert.equal(activeElsewhere([win('chrome://settings/')], 'idle'), false)
  assert.equal(activeElsewhere([win('chrome://settings/', { focused: false })], 'active'), false)
  assert.equal(activeElsewhere([win('chrome://settings/', { state: 'minimized' })], 'active'), false)
})

test("a frame's repeat heartbeat with nothing new doesn't need a step", () => {
  const b = { visible: true, input: 5, playing: false, playingSince: 0, url: URL1 }
  assert.equal(beatMatters(undefined, b), true)
  assert.equal(beatMatters(b, { ...b }), false)
  assert.equal(beatMatters(b, { ...b, input: 9 }), true)
  assert.equal(beatMatters(b, { ...b, playing: true }), true)
  assert.equal(beatMatters(b, { ...b, visible: false }), true)
  assert.equal(beatMatters(b, { ...b, url: 'https://other.org/' }), true)
})

const cand = (tabId, f = {}, c = {}) => ({ tabId, url: URL1, focused: true, audible: false, frames: { 0: beat(f) }, ...c })

test('input in the last 2 minutes or something playing makes a page engaged; a locked screen never is', () => {
  assert.equal(pickPage([cand(1, { input: NOW - 60_000 })], 'active', NOW).until, NOW + 60_000)
  assert.equal(pickPage([cand(1, { input: NOW - 180_000 })], 'active', NOW), null)
  assert.equal(pickPage([cand(1, { playing: true, playingSince: NOW - 1000 })], 'idle', NOW).until, null)
  assert.equal(pickPage([cand(1, { input: NOW })], 'locked', NOW), null)
})

test('one second, one place: the focused window with input wins, else the one playing', () => {
  const typing = cand(1, { input: NOW - 1000 })
  const video = cand(2, { playing: true, playingSince: NOW - 1000 }, { focused: false })
  assert.equal(pickPage([video, typing], 'active', NOW).tabId, 1)
  assert.equal(pickPage([video, cand(1, { input: NOW - 300_000 })], 'active', NOW).tabId, 2)
})

test('where the script cannot run: focused and active, or audible', () => {
  const pdf = (c) => ({ tabId: 3, url: 'https://x.org/a.pdf', focused: true, audible: false, frames: {}, ...c })
  assert.equal(pickPage([pdf()], 'active', NOW).input, NOW)
  assert.equal(pickPage([pdf({ focused: false, audible: true })], 'idle', NOW).input, 0)
  assert.equal(pickPage([pdf({ focused: false })], 'active', NOW), null)
})
