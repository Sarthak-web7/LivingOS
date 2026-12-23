// The content script's pure rules: when to send a heartbeat, and where the island sits. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answerChoice, bottomGap, countsAsInput, INPUT_EVENTS, chatKey, islandShape, mediaPlaying, nearestCorner, nextPlayingSince, NOTE_MS, noteShowing, shouldSend } from './rules.js'

const NOW = 1_000_000_000
const snap = (f) => ({ visible: true, input: 0, playing: false, url: 'https://a.org/', ...f })
const sent = (f, at) => ({ ...snap(f), at })

test('sends at once on a change of visibility, play or page', () => {
  assert.equal(shouldSend(null, snap(), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 1000), snap({ visible: false }), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 1000), snap({ playing: true }), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 1000), snap({ url: 'https://a.org/2' }), NOW), true)
})

test('sends at once when the page goes into or out of fullscreen', () => {
  assert.equal(shouldSend(sent({ full: false }, NOW - 1000), snap({ full: true }), NOW), true)
  assert.equal(shouldSend(sent({ full: true }, NOW - 1000), snap({ full: false }), NOW), true)
})

test('repeats every 15 s while visible, never while hidden', () => {
  assert.equal(shouldSend(sent({}, NOW - 15_000), snap(), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 14_000), snap(), NOW), false)
  assert.equal(shouldSend(sent({ visible: false }, NOW - 60_000), snap({ visible: false }), NOW), false)
})

test('input alone sends at most every 10 s, but at once after a quiet minute', () => {
  assert.equal(shouldSend(sent({ input: NOW - 12_000 }, NOW - 10_000), snap({ input: NOW }), NOW), true)
  assert.equal(shouldSend(sent({ input: NOW - 6_000 }, NOW - 5_000), snap({ input: NOW }), NOW), false)
  assert.equal(shouldSend(sent({ input: NOW - 75_000 }, NOW - 5_000), snap({ input: NOW }), NOW), true)
})

test('the island snaps to the nearest corner and sits above the pass pill', () => {
  assert.equal(nearestCorner(100, 100, 1000, 800), 'tl')
  assert.equal(nearestCorner(900, 700, 1000, 800), 'br')
  assert.equal(nearestCorner(900, 100, 1000, 800), 'tr')
  assert.equal(nearestCorner(100, 700, 1000, 800), 'bl')
  assert.equal(bottomGap('br', 0), 16)
  assert.equal(bottomGap('br', 36), 66)
  assert.equal(bottomGap('bl', 36), 16)
})

test('the light button counts and the dark one skips, in the words answer() takes', () => {
  assert.equal(answerChoice('away', true), 'count')
  assert.equal(answerChoice('away', false), 'skip')
  assert.equal(answerChoice('helper', true), 'yes')
  assert.equal(answerChoice('helper', false), 'no')
  assert.equal(answerChoice('watch', true), 'yes')
})

test("only your own input counts: not a page scrolling itself, not events a page makes up", () => {
  assert.equal(countsAsInput({ type: 'keydown', isTrusted: true }), true)
  assert.equal(countsAsInput({ type: 'wheel', isTrusted: true }), true)
  assert.equal(countsAsInput({ type: 'scroll', isTrusted: true }), false)
  assert.equal(countsAsInput({ type: 'pointermove', isTrusted: false }), false)
  assert.ok(!INPUT_EVENTS.includes('scroll'))
})

test("the first play on a page is kept: the next video, an ad break or a stall doesn't restart the 20 minutes", () => {
  let since = nextPlayingSince(0, true, 1000)
  assert.equal(since, 1000)
  since = nextPlayingSince(since, false, 2000)
  since = nextPlayingSince(since, true, 3000)
  assert.equal(since, 1000)
  assert.equal(nextPlayingSince(0, false, 5000), 0)
})

test('a video waiting for data still plays; paused, ended or empty does not', () => {
  assert.equal(mediaPlaying({ paused: false, ended: false, readyState: 2 }), true)
  assert.equal(mediaPlaying({ paused: false, ended: false, readyState: 1 }), true)
  assert.equal(mediaPlaying({ paused: true, ended: false, readyState: 4 }), false)
  assert.equal(mediaPlaying({ paused: false, ended: true, readyState: 4 }), false)
  assert.equal(mediaPlaying({ paused: false, ended: false, readyState: 0 }), false)
})

test('a heads-up shows for 8 s, unless × folded it', () => {
  const note = { id: 'soon:a:2026-12-22', at: 1000 }
  assert.equal(NOTE_MS, 8000)
  assert.equal(noteShowing(note, 1000 + 7999, null), true)
  assert.equal(noteShowing(note, 1000 + 8000, null), false)
  assert.equal(noteShowing(note, 1000, note.id), false)
  assert.equal(noteShowing(null, 1000, null), false)
})

test('a heads-up shows over an open question for its 8 s; the question comes back after', () => {
  assert.equal(islandShape({ ask: true, note: true }), 'note', 'a block about to start is not lost behind the drift check')
  assert.equal(islandShape({ ask: true, note: false }), 'ask')
  assert.equal(islandShape({ undo: true, ask: true, note: true }), 'undo')
  assert.equal(islandShape({ note: true, open: true }), 'note')
  assert.equal(islandShape({ open: true, picking: true }), 'pick')
  assert.equal(islandShape({}), 'capsule')
})

test('nothing takes the chat away while you type', () => {
  assert.equal(islandShape({ chat: true, ask: true, note: true, open: true }), 'chat')
})

test('in the chat, Enter sends, Shift+Enter is a new line, Escape closes, and an input method keeps its keys', () => {
  assert.equal(chatKey({ key: 'Enter' }), 'send')
  assert.equal(chatKey({ key: 'Enter', shiftKey: true }), null)
  assert.equal(chatKey({ key: 'Enter', isComposing: true }), null)
  assert.equal(chatKey({ key: 'Escape' }), 'close')
  assert.equal(chatKey({ key: 'k' }), null)
})
