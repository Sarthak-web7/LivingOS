// The content script's pure rules: when a heartbeat goes out, and where the island sits.
// Content scripts can't share code with the rest of the extension, so these live here.

const REPEAT_MS = 15_000 // a visible page says it's still there this often
const INPUT_MS = 10_000 // input alone sends at most this often
const QUIET_MS = 60_000 // input after a quiet minute sends at once

// Whether to send a heartbeat now. `last` is what was sent and when (`at`), or null.
export function shouldSend(last, next, now) {
  if (!last) return true
  if (next.visible !== last.visible || next.playing !== last.playing || next.url !== last.url || next.full !== last.full) return true
  if (next.visible && now - last.at >= REPEAT_MS) return true
  if (next.input > last.input && (now - last.at >= INPUT_MS || now - last.input >= QUIET_MS)) return true
  return false
}

// The corner a drag ended nearest to.
export function nearestCorner(x, y, vw, vh) {
  return `${y < vh / 2 ? 't' : 'b'}${x < vw / 2 ? 'l' : 'r'}`
}

// How far the island sits from the bottom edge. The pass pill takes the bottom-right corner
// (20 px from the edge), so there the island sits 10 px above it.
export function bottomGap(spot, pillHeight) {
  return spot === 'br' && pillHeight > 0 ? 20 + pillHeight + 10 : 16
}

export const NOTE_MS = 8000 // a heads-up shows this long, then folds back into the capsule

// Whether a heads-up is still on: within its 8 s, and not folded with ×.
export function noteShowing(note, now, foldedId) {
  return Boolean(note) && note.id !== foldedId && now - note.at < NOTE_MS
}

// Which shape the island draws: Undo after ×, the chat (nothing takes it away while you type; what came
// shows once it's closed), a heads-up (its 8 s go over a question, which waits and
// comes back as it was), a question, the open card (or its task list), else the capsule.
export function islandShape({ undo, chat, ask, note, open, picking }) {
  if (undo) return 'undo'
  if (chat) return 'chat'
  if (note) return 'note'
  if (ask) return 'ask'
  if (open) return picking ? 'pick' : 'card'
  return 'capsule'
}

// What a question's buttons send: the away question counts or skips, the others say yes or no.
export function answerChoice(kind, yes) {
  if (kind === 'away') return yes ? 'count' : 'skip'
  return yes ? 'yes' : 'no'
}

// The events that are you: not 'scroll', which a page fires when it scrolls itself (a log that
// follows its output, a carousel), and only trusted ones, not events a page's script made up.
export const INPUT_EVENTS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart']

export function countsAsInput(event) {
  return event.isTrusted === true && INPUT_EVENTS.includes(event.type)
}

// The keys and pastes that belong to the overlay's chat while you type in it. Pages listen for keys on the
// window (YouTube's K, F and M), so these stop there before a page hears them.
export const TYPING_EVENTS = ['keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'paste', 'copy', 'cut']

// What a key does in the chat's box: 'send', 'close', or null for typing. Enter that picks a word in an
// input method (Hindi, Japanese) only picks the word.
export function chatKey({ key, shiftKey, isComposing }) {
  if (isComposing) return null
  if (key === 'Escape') return 'close'
  return key === 'Enter' && !shiftKey ? 'send' : null
}

// When playing began on this page: the first play is kept for the page's life, so the next video,
// an ad break or a stall doesn't restart the 20 minutes before "Still watching?".
export function nextPlayingSince(since, playing, now) {
  return since || (playing ? now : 0)
}

// A video or audio is playing unless it's paused, ended or has nothing loaded: one waiting for data
// mid-play still is.
export function mediaPlaying(m) {
  return !m.paused && !m.ended && m.readyState >= 1
}
