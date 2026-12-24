// The island: a small capsule in the corner of every web page, counting on a task's sites and quiet
// everywhere else. It only draws the view the background sends, and sends back presses. It lives in a closed shadow root, with its styles in a
// constructed stylesheet, and builds its DOM without innerHTML or style attributes, so neither the
// page's styles nor its CSP can reach it.
// It moves like a Dynamic Island: one glass shape springs between capsule, card and question, growing
// out of its corner, while what it shows blurs out and in; new minutes roll over in place. Motion goes
// through the Web Animations API, which a page's CSP can't block either.
import { ISLAND_CSS } from './island-css.js'
import { glideFrom, islandForm, rollPlan, spring } from './motion.js'
import { pillHeight } from './pass.js'
import { answerChoice, bottomGap, chatKey, islandShape, nearestCorner, NOTE_MS, noteShowing, TYPING_EVENTS } from './rules.js'

const NS = 'http://www.w3.org/2000/svg'
const AMBER = '#e9b44c'
const DAYLIGHT = '#9dbdff'
const GREY = '#9a9aa2'
const OFF = '#7c7c85'
const ROSE = '#ff6b8a'
const ARRIVE_OPEN_MS = 4000 // the card opens this long when you arrive
const ARRIVE_FRESH_MS = 10_000 // an arrival older than this is from an earlier page in the tab
const LEAVE_MS = 2000 // the arrival card folds this long after the pointer leaves it
const DRAG_PX = 4 // a press that moves less than this is a click
const UNDO_MS = 5000 // after ×, the Hidden capsule offers Undo this long

// The motion. The shape springs out with a clear bounce and folds back with a softer one (a bounce
// sized to a tall card would squash a small capsule); a size change that's only new numbers settles
// without one; a move to another corner glides with a little. Text eases in without overshoot.
const LINEAR_OK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)')
const curve = (spec) => {
  const s = spring(spec)
  return LINEAR_OK ? s : { ms: s.ms, easing: spec.bounce ? 'cubic-bezier(.34, 1.45, .64, 1)' : 'cubic-bezier(.2, .8, .2, 1)' }
}
const SHAPE = curve({ bounce: 0.32, duration: 500 })
const FOLD = curve({ bounce: 0.2, duration: 460 })
const SOFT = curve({ bounce: 0, duration: 380 })
const GLIDE = curve({ bounce: 0.28, duration: 520 })
const TEXT_EASE = 'cubic-bezier(.2, .8, .2, 1)'
const DOT = { w: 18, h: 18, r: 9 } // the island arrives out of this, in its corner, and leaves into it
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const px = (n) => `${n}px`

const stroke = (width) => ({ fill: 'none', stroke: 'currentColor', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
const ICONS = {
  pause: [{ fill: 'currentColor' }, ['rect', { x: 5, y: 4, width: 5, height: 16, rx: 1.5 }], ['rect', { x: 14, y: 4, width: 5, height: 16, rx: 1.5 }]],
  play: [{ fill: 'currentColor' }, ['path', { d: 'M7 5.2v13.6a1 1 0 0 0 1.5.86l11.4-6.8a1 1 0 0 0 0-1.72L8.5 4.34A1 1 0 0 0 7 5.2z' }]],
  stop: [{ fill: 'currentColor' }, ['rect', { x: 5, y: 5, width: 14, height: 14, rx: 2.5 }]],
  check: [stroke(3), ['path', { d: 'M5 12.5l4.5 4.5L19 7.5' }]],
  x: [stroke(2.6), ['path', { d: 'M6 6l12 12M18 6L6 18' }]],
  link: [stroke(2.8), ['path', { d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1' }], ['path', { d: 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1' }]],
  up: [stroke(2.6), ['path', { d: 'M12 19V5M6 11l6-6 6 6' }]],
  watch: [stroke(2.8), ['circle', { cx: 12, cy: 13, r: 8 }], ['path', { d: 'M12 9v4l2 2M10 2h4' }]],
}
// No Done here: a task marks itself done once its planned time is in, and the schedule's tick does the rest.
const LABELS = { pause: 'Pause', resume: 'Resume', stop: 'Stop', switch: 'Switch' }
const GLYPHS = { pause: 'pause', resume: 'play', stop: 'stop' }

let hostEl = null
let shadow = null
let spotEl = null
let view = null // the view to draw, or null
let gone = false // the script is orphaned: never draw again
let open = false // the card is open
let auto = false // the card opened by itself on arrival
let picking = false // the card shows Switch's list
let arriveSeen = 0
let askSeen = null // the question that already glowed
let answeredId = null // the question just answered, kept hidden until the background drops it
let lastProgress = null // the timer's progress last time, to glow once when it fills
let full = false
let spotOverride = null // the corner a drag just chose, until the background confirms it
let drawn = '' // what's on screen, to skip rebuilding the same thing
let drag = null
let dragged = false
let pressing = 0 // when a press inside the island began: no redraw under it until its click lands
let closeTimer = 0
let listening = false
let hiddenView = null // the view × just hid, while Undo is on offer
let undoTimer = 0
let noteNow = null // the heads-up on screen
let noteGlowed = null // the heads-up that already glowed
let foldedId = null // the heads-up folded with × or its action
let noteHover = false // the pointer is on the heads-up: it stays
let noteTimer = 0
let noteTimerId = null
let reviewing = false // the review's card is open
let chatting = false // the chat is open, over the card
let talk = { turns: [], busy: false } // what was said, and whether an answer is on its way
let draft = '' // what was typed and not sent, kept while the chat is closed
let chatEl = null // the open chat's { list, input }: it isn't rebuilt under your typing
let settled = new Set() // review rows just answered, hidden until the background's list drops them
let shellEl = null // the glass, which stays while the island is on the page
let faceEl = null // what the glass shows now
let form = null // what kind of thing that is (motion.js islandForm): a new form morphs, the same updates
let goal = null // the size the glass is headed for: { w, h, r }
let sizeAnim = null
let glideAnim = null
let glideNext = null // where a drag let go, to glide into the corner from
let leaving = null // the animation the island leaves on, while it runs
let pulse = null // 'glow' or 'full': the glass lights once after this draw
let resizer = null // follows the face's size when it changes on its own (fonts, leaving fullscreen)

function attrs(node, values) {
  for (const [k, v] of Object.entries(values)) node.setAttribute(k, String(v))
  return node
}

function icon(name, size) {
  const [base, ...parts] = ICONS[name]
  const svg = attrs(document.createElementNS(NS, 'svg'), { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true', ...base })
  for (const [tag, a] of parts) svg.append(attrs(document.createElementNS(NS, tag), a))
  return svg
}

// Appends the kids that are there: DOM append would write a missing one as the text "null".
function add(node, ...kids) {
  for (const kid of kids) if (kid != null && kid !== '') node.append(kid)
  return node
}

function h(tag, cls, ...kids) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  return add(node, ...kids)
}

function vars(node, values) {
  for (const [k, v] of Object.entries(values)) node.style.setProperty(k, String(v))
  return node
}

function button(cls, key, onPress, ...kids) {
  const b = h('button', cls, ...kids)
  b.type = 'button'
  if (key) b.dataset.k = key
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    onPress()
  })
  return b
}

function act(msg) {
  try {
    chrome.runtime.sendMessage({ type: 'island:act', ...msg }).catch(() => {})
  } catch {
    hideIsland() // the extension was reloaded
  }
}

const pct = (v) => Math.round(Math.min(Math.max(v.progress || 0, 0), 1) * 100)
const timed = (v) => v.mode === 'timer' || v.mode === 'timer-paused'
const quiet = (v) => v.mode === 'rest' || v.mode === 'distract' // nothing counts on this page
const dimmed = (v) => v.mode === 'idle' || v.mode === 'paused' || v.mode === 'timer-paused' || quiet(v)

function colorOf(v) {
  if (timed(v)) return AMBER
  if (v.mode === 'paused') return GREY
  if (v.mode === 'distract') return ROSE
  if (v.mode === 'idle' || v.mode === 'rest') return OFF
  return v.color ?? DAYLIGHT
}

function glyphOf(v) {
  if (v.mode === 'timer') return 'watch'
  if (v.mode === 'timer-paused' || v.mode === 'paused') return 'pause'
  if (v.done) return 'check'
  if (v.mode === 'helper' || v.mode === 'hop') return 'link'
  return null
}

// The ring: progress in the task's colour, with a dot or a small icon in the middle.
function ring(v, size, glyph = glyphOf(v)) {
  const r = h('span', 'ring', h('span', 'core', glyph ? icon(glyph, size) : null))
  if ((v.mode === 'idle' || v.mode === 'rest') && !glyph) r.classList.add('off')
  if (glyph) r.classList.add('icon')
  return vars(r, { '--c': colorOf(v), '--p': pct(v) })
}

// The minutes, marked so the next update can roll the characters that changed.
function minutes(cls, text) {
  const n = h('span', cls, text)
  n.dataset.roll = 'm'
  n.dataset.text = text
  return n
}

function capsule(v) {
  const b = h('button', `isl${quiet(v) ? ' quiet' : ''}`, ring(v, 9), minutes(`num${dimmed(v) ? ' dim' : ''}`, v.minutes))
  b.type = 'button'
  b.dataset.k = 'isl'
  b.setAttribute('aria-label', v.label)
  if (full) {
    pulse = 'full'
    full = false
  }
  b.addEventListener('pointerdown', startDrag)
  b.addEventListener('click', () => {
    if (dragged) return void (dragged = false)
    if (v.mode === 'paused') return act({ action: 'resume' })
    auto = false
    setOpen(true)
  })
  return b
}

function actionButton(v, name) {
  if (name === 'switch') {
    return button('btn quiet', name, () => {
      auto = false
      picking = true
      draw()
    }, LABELS.switch)
  }
  return button('btn', name, () => {
    auto = false
    act({ action: name })
  }, icon(GLYPHS[name], 10), LABELS[name])
}

function card(v) {
  const box = vars(h('div', 'isx'), { '--c': colorOf(v), '--p': pct(v) })
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', quiet(v) ? v.state : v.title)
  box.addEventListener('click', () => setOpen(false)) // a click on the card itself folds it back
  box.addEventListener('pointerenter', () => clearTimeout(closeTimer))
  box.addEventListener('pointerleave', () => auto && closeSoon(LEAVE_MS))
  if (picking) return pickList(v, box)
  const hide = button('xbtn', 'x', hideHere, icon('x', 10))
  hide.setAttribute('aria-label', 'Hide')
  const acts = v.buttons.filter((name) => name !== 'start')
  add(
    box,
    h('div', 'top', h('span', 'lab', ring(v, 7), v.state), hide),
    quiet(v) ? null : h('div', 'ttl', v.title),
    h('div', 'big', minutes('n num', v.minutes), v.planned ? h('span', 'of', v.planned) : null),
    v.planned && !quiet(v) ? h('div', 'prog', h('span')) : null,
    v.buttons.includes('start') ? startList(v) : null,
    acts.length ? h('div', 'acts', ...acts.map((name) => actionButton(v, name))) : null,
    v.ai ? button('tell', 'tell', openChat, 'Tell LivingOS') : null, // needs your Gemini key (shared/aiKey.js)
  )
  return box
}

// The chat: say what changed ("too sleepy, I'll do this later") and the background changes the plan
// (background/chat.js), says what it did and offers Undo.
function askApp(msg) {
  try {
    return chrome.runtime.sendMessage(msg).catch(() => null)
  } catch {
    return Promise.resolve(null)
  }
}

function openChat() {
  auto = false
  picking = false
  clearTimeout(closeTimer)
  chatting = true
  draw()
  chatEl?.input.focus()
  askApp({ type: 'chat:turns' }).then((r) => {
    if (r?.turns && !talk.busy) showTalk({ turns: r.turns, busy: false })
  })
}

async function sendChat() {
  const text = chatEl?.input.value.trim()
  if (!text || talk.busy) return
  chatEl.input.value = ''
  showTalk({ turns: [...talk.turns.map((t) => ({ ...t, undo: false })), { who: 'me', text }], busy: true })
  const r = await askApp({ type: 'chat:say', text })
  showTalk({ turns: r?.turns ?? [...talk.turns, { who: 'it', text: "That didn't go through. Try again." }], busy: false })
}

async function undoChat(id) {
  const r = await askApp({ type: 'chat:undo', id })
  if (r?.turns) showTalk({ turns: r.turns, busy: false })
  chatEl?.input.focus()
}

// Puts the turns in the open chat. Only what's new fades in; the glass follows the new height (fit).
function showTalk(next) {
  const had = talk.turns.length
  talk = next
  if (!chatEl) return
  const rows = talk.turns.map((t) =>
    t.who === 'me'
      ? h('div', 'me', t.text)
      : h('div', 'it', t.text, t.undo ? button('btn sm', 'chat-undo', () => undoChat(t.id), 'Undo') : null, t.undone ? h('span', 'undone', 'Undone') : null),
  )
  if (talk.busy) {
    const dots = h('div', 'it dots', h('i'), h('i'), h('i'))
    dots.setAttribute('aria-label', 'Thinking')
    rows.push(dots)
  }
  chatEl.list.replaceChildren(...rows)
  chatEl.list.scrollTop = chatEl.list.scrollHeight
  if (!reduced()) {
    for (const row of rows.slice(had)) row.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: TEXT_EASE })
  }
}

function chatCard() {
  const box = h('div', 'isx chat')
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', 'Tell LivingOS')
  const x = button('xbtn', 'chat-x', () => setOpen(false), icon('x', 10))
  x.setAttribute('aria-label', 'Close')
  const list = h('div', 'talk')
  list.setAttribute('role', 'log')
  const input = attrs(h('textarea', 'say'), { rows: 1, maxlength: 500, placeholder: "Too tired, I'll do this later", 'aria-label': 'Message' })
  input.dataset.k = 'say'
  input.value = draft
  const send = button('send', 'send', sendChat, icon('up', 14))
  send.setAttribute('aria-label', 'Send')
  chatEl = { list, input }
  showTalk(talk)
  return add(box, h('div', 'top', h('span', 'lab', 'Tell LivingOS'), x), list, h('div', 'field', input, send))
}

function closeChat() {
  if (!chatting) return
  chatting = false
  draft = chatEl?.input.value ?? ''
  chatEl = null
}

// While the focus is in the chat (its box or its buttons) keys go no further than the window: the page
// never hears them, and can't swallow the ones a button needs.
function onTyping(e) {
  if (!chatEl || e.target !== hostEl || !shadow.activeElement) return
  e.stopImmediatePropagation()
  const does = e.type === 'keydown' ? chatKey(e) : null
  if (!does || (does === 'send' && shadow.activeElement !== chatEl.input)) return // Enter on a button presses it
  e.preventDefault()
  if (does === 'send') return void sendChat()
  setOpen(false)
  faceEl?.querySelector('[data-k="isl"]')?.focus()
}

// Called as the page starts, so it's ahead of the page's own listeners.
export function guardTyping() {
  for (const type of TYPING_EVENTS) window.addEventListener(type, onTyping, true)
}

// The quiet card's way into the timer (on YouTube, into a visit for a task): today's open tasks, and you pick. None is picked for you.
function startList(v) {
  const list = h('div', 'list starts')
  for (const t of v.starts ?? []) {
    const row = button('opt', `start:${t.id}`, () => {
      setOpen(false)
      act({ action: v.visit ? 'visit' : 'start', taskId: t.id })
    }, h('span', 'sw'), h('span', 't', t.title), t.at ? h('span', 'm num', t.at) : null)
    row.setAttribute('aria-label', v.visit ? `Watch for ${t.title}` : `Start the timer for ${t.title}`)
    list.append(vars(row, { '--c': t.color ?? GREY }))
  }
  return add(h('div', 'pick'), h('div', 'sub', v.visit ? 'Watching for a task?' : 'Start the timer for'), list)
}

// ×: hidden on this tab until something new happens, with Undo on offer for a few seconds.
function hideHere() {
  act({ action: 'dismiss' })
  hiddenView = view
  view = null
  open = false
  picking = false
  auto = false
  clearTimeout(closeTimer)
  clearTimeout(undoTimer)
  undoTimer = setTimeout(() => {
    hiddenView = null
    draw()
  }, UNDO_MS)
  draw()
}

function undoHide() {
  clearTimeout(undoTimer)
  if (!view) view = hiddenView // back at once; the background's view follows
  hiddenView = null
  act({ action: 'undismiss' })
  draw()
}

function undoCapsule() {
  const box = h('div', 'undo', h('span', 't', 'Hidden'), button('btn light', 'undo', undoHide, 'Undo'))
  box.setAttribute('role', 'status')
  return box
}

// Switch: the open tasks that have this site, today's first, then the later groups.
function pickList(v, box) {
  const back = button('xbtn', 'back', () => {
    picking = false
    draw()
  }, icon('x', 10))
  back.setAttribute('aria-label', 'Back')
  box.append(h('div', 'top', h('span', 'lab', 'Count this site toward'), back))
  const list = h('div', 'list')
  let group = ''
  for (const c of v.choices) {
    if (c.group !== group) {
      group = c.group
      if (group) list.append(h('div', 'sub', group))
    }
    const on = c.id === v.taskId
    const row = button(`opt${on ? ' on' : ''}`, `pick:${c.id}`, () => {
      picking = false
      act({ action: 'pin', taskId: c.id })
      draw()
    }, h('span', 'sw'), h('span', 't', c.title), h('span', 'm num', c.minutes), on ? h('span', 'tick', icon('check', 12)) : null)
    list.append(vars(row, { '--c': c.color ?? DAYLIGHT }))
  }
  box.append(list)
  return box
}

// A question: the wide capsule. It never takes focus from the page. `onYes`/`onNo` replace the usual
// answer (the review's Review and Later).
function question(v, q, onYes, onNo) {
  const box = h('div', 'ask')
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', `${q.before}${q.strong}${q.after}`)
  if (q.id !== askSeen) {
    askSeen = q.id
    pulse = 'glow'
  }
  const answer = (yes) => {
    answeredId = q.id
    act({ action: 'answer', id: q.id, choice: answerChoice(q.kind, yes) })
    draw()
  }
  add(
    box,
    ring(v, 9),
    h('span', 'q', q.before, q.strong ? h('b', 'num', q.strong) : null, q.after),
    button('btn light', null, onYes ?? (() => answer(true)), q.yes),
    q.no ? button('btn', null, onNo ?? (() => answer(false)), q.no) : null,
  )
  return box
}

// A heads-up: the capsule widens with the line and one action for 8 s, glows once, then folds back.
// The pointer on it holds it open; × folds it at once.
function noteCapsule(v, n) {
  const box = h('div', 'ask note')
  box.setAttribute('role', 'status')
  box.setAttribute('aria-label', `${n.before}${n.strong}${n.after}`)
  if (n.id !== noteGlowed) {
    noteGlowed = n.id
    pulse = 'glow'
  }
  box.addEventListener('pointerenter', () => {
    noteHover = true
    clearTimeout(closeTimer)
  })
  box.addEventListener('pointerleave', () => {
    clearTimeout(closeTimer)
    closeTimer = setTimeout(() => {
      noteHover = false
      draw()
    }, LEAVE_MS)
  })
  const fold = (op) => {
    act({ action: 'note', id: n.id, op })
    foldedId = n.id
    noteNow = null
    noteHover = false
    draw()
  }
  const x = button('xbtn', 'note-x', () => fold('x'), icon('x', 10))
  x.setAttribute('aria-label', 'Dismiss')
  add(
    box,
    ring(v, 9),
    h('span', 'q', n.before, n.strong ? h('b', null, n.strong) : null, n.after),
    n.action ? button('btn light', null, () => fold(n.action.key), n.action.label) : null,
    x,
  )
  return box
}

// The drift check: "45m off your tasks. What happened?" with its answers. × closes it without one.
function driftCard(v, q) {
  const box = h('div', 'isx drift')
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', `${q.strong}${q.after}. ${q.prompt}`)
  if (q.id !== askSeen) {
    askSeen = q.id
    pulse = 'glow'
  }
  const answer = (key) => {
    answeredId = q.id
    act({ action: 'drift', id: q.id, answer: key })
    draw()
  }
  const x = button('xbtn', 'drift-x', () => answer('dismiss'), icon('x', 10))
  x.setAttribute('aria-label', 'Close')
  const list = h('div', 'list')
  for (const c of q.choices) list.append(button('opt plain', `drift:${c.key}`, () => answer(c.key), h('span', 't', c.label)))
  add(
    box,
    h('div', 'top', h('span', 'lab', ring(v, 7), h('span', null, h('b', 'num', q.strong), q.after)), x),
    h('div', 'prompt', q.prompt),
    list,
    q.more ? h('div', 'more', button('btn quiet', `drift:${q.more.key}`, () => answer(q.more.key), q.more.label)) : null,
  )
  return box
}

// The evening review's card: the day's numbers, then each open task with Done and Tomorrow.
function reviewCard(v, q) {
  const box = h('div', 'isx review')
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', "Day's ending")
  const fold = () => {
    reviewing = false
    draw()
  }
  const close = (op) => {
    act({ action: 'review', op })
    answeredId = q.id
    reviewing = false
    draw()
  }
  const x = button('xbtn', 'review-x', fold, icon('x', 10))
  x.setAttribute('aria-label', 'Close')
  const list = h('div', 'list rows')
  for (const t of q.tasks.filter((t) => !settled.has(t.id))) {
    const press = (op) => {
      settled.add(t.id)
      act({ action: 'review', op, taskId: t.id })
      draw()
    }
    const row = h(
      'div', 'row',
      h('span', 'sw'), h('span', 't', t.title), h('span', 'm num', t.minutes),
      h(
        'div', 'btns',
        button('btn sm', `done:${t.id}`, () => press('done'), 'Done'),
        t.tomorrow ? button('btn sm', `tmr:${t.id}`, () => press('tomorrow'), 'Tomorrow') : null,
      ),
    )
    list.append(vars(row, { '--c': t.color ?? GREY }))
  }
  add(
    box,
    h('div', 'top', h('span', 'lab', ring(v, 7), "Day's ending"), x),
    h('div', 'nums', q.numbers),
    list,
    h('div', 'acts', button('btn light', 'review-all', () => close('all'), 'All to tomorrow'), button('btn', 'review-later', () => close('later'), 'Later')),
  )
  return box
}

// Draws again when the heads-up's 8 s are up.
function foldLater(n) {
  if (noteTimerId === n.id) return
  clearTimeout(noteTimer)
  noteTimerId = n.id
  noteTimer = setTimeout(() => {
    noteTimerId = null
    draw()
  }, Math.max(0, n.at + NOTE_MS - Date.now()) + 50)
}

function setOpen(next) {
  open = next
  if (!next) {
    picking = false
    auto = false
    closeChat()
    clearTimeout(closeTimer)
  }
  draw()
}

function closeSoon(ms) {
  clearTimeout(closeTimer)
  closeTimer = setTimeout(() => auto && setOpen(false), ms)
}

function onKey(e) {
  if (e.key === 'Escape' && reviewing) {
    reviewing = false
    return draw()
  }
  if (e.key !== 'Escape' || !open) return
  setOpen(false)
  faceEl?.querySelector('[data-k="isl"]')?.focus()
}

function onOutside(e) {
  if (e.composedPath().includes(hostEl)) return
  if (reviewing) {
    reviewing = false
    draw()
  }
  if (open && !talk.busy) setOpen(false) // an answer on its way is worth seeing
}

function startDrag(e) {
  if (e.button !== 0) return
  const target = e.currentTarget
  dragged = false
  drag = { x: e.clientX, y: e.clientY, moved: false, target }
  target.setPointerCapture?.(e.pointerId)
  target.addEventListener('pointermove', moveDrag)
  target.addEventListener('pointerup', endDrag)
  target.addEventListener('pointercancel', endDrag)
}

function moveDrag(e) {
  if (!drag) return
  const dx = e.clientX - drag.x
  const dy = e.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < DRAG_PX) return
  if (!drag.moved) {
    glideAnim?.cancel() // the hand has it now
    glideAnim = null
  }
  drag.moved = true
  drag.target.classList.add('dragging')
  spotEl.style.transform = `translate(${dx}px, ${dy}px)`
}

function endDrag(e) {
  if (!drag) return
  const { target, moved } = drag
  target.removeEventListener('pointermove', moveDrag)
  target.removeEventListener('pointerup', endDrag)
  target.removeEventListener('pointercancel', endDrag)
  if (moved && e.type === 'pointerup') {
    const r = target.getBoundingClientRect()
    const spot = nearestCorner(r.left + r.width / 2, r.top + r.height / 2, window.innerWidth, window.innerHeight)
    spotOverride = spot
    dragged = true // swallow the click that follows the release
    act({ action: 'spot', spot })
  }
  if (moved) glideNext = spotEl.getBoundingClientRect() // it springs into its corner from here
  spotEl.style.transform = ''
  target.classList.remove('dragging')
  drag = null
  draw()
}

// A press held more than this long (released outside the window, say) stops holding redraws back.
const PRESS_MS = 3000

function onPress() {
  pressing = Date.now()
}

function onRelease() {
  if (!pressing) return
  pressing = 0
  setTimeout(draw, 0) // after the click that follows this release
}

function mount() {
  if (!hostEl) {
    hostEl = document.createElement('livingos-island')
    shadow = hostEl.attachShadow({ mode: 'closed' })
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(ISLAND_CSS)
    shadow.adoptedStyleSheets = [sheet]
    spotEl = h('div', 'spot')
    spotEl.addEventListener('keydown', onKey)
    spotEl.addEventListener('pointerdown', onPress, true)
    shellEl = h('div', 'shell')
    spotEl.append(shellEl)
    shadow.append(spotEl)
    resizer = new ResizeObserver(fit)
  }
  if (leaving) stay()
  let entering = false
  if (!hostEl.isConnected) {
    document.documentElement.append(hostEl)
    drawn = ''
    entering = true
  }
  if (!listening) {
    document.addEventListener('pointerdown', onOutside, true)
    document.addEventListener('fullscreenchange', draw)
    window.addEventListener('pointerup', onRelease, true)
    window.addEventListener('pointercancel', onRelease, true)
    listening = true
  }
  return entering
}

// Forgets what the island was doing: it's going away.
function reset() {
  clearTimeout(closeTimer)
  clearTimeout(undoTimer)
  clearTimeout(noteTimer)
  noteTimerId = null
  noteNow = null
  noteHover = false
  reviewing = false
  hiddenView = null
  closeChat()
  open = false
  auto = false
  picking = false
  drag = null
  pressing = 0
  drawn = ''
  glideNext = null
}

// Takes the island off the page at once, with its glass back to nothing.
function detach() {
  resizer?.disconnect()
  for (const a of [...(spotEl?.getAnimations({ subtree: true }) ?? [])]) a.cancel()
  leaving = null
  sizeAnim = null
  glideAnim = null
  faceEl = null
  form = null
  goal = null
  if (shellEl) {
    shellEl.replaceChildren()
    shellEl.removeAttribute('style')
    shellEl.className = 'shell'
  }
  spotEl?.style.removeProperty('transform')
  hostEl?.remove()
  if (listening) {
    document.removeEventListener('pointerdown', onOutside, true)
    document.removeEventListener('fullscreenchange', draw)
    window.removeEventListener('pointerup', onRelease, true)
    window.removeEventListener('pointercancel', onRelease, true)
    listening = false
  }
}

function unmount() {
  reset()
  detach()
}

// Nothing to show: the island shrinks back into its corner, then goes.
function leave() {
  if (leaving) return
  if (!hostEl?.isConnected || spotEl.hidden || !faceEl) return unmount()
  reset()
  const from = sizeNow()
  sizeAnim?.cancel()
  sizeAnim = null
  resizer.disconnect()
  retire(faceEl)
  faceEl = null
  form = null
  const motion = !reduced()
  const frames = motion
    ? [
        { width: px(from.w), height: px(from.h), borderRadius: px(from.r), opacity: 1 },
        { opacity: 1, offset: 0.5 },
        { width: px(DOT.w), height: px(DOT.h), borderRadius: px(DOT.r), opacity: 0 },
      ]
    : [{ opacity: 1 }, { opacity: 0 }]
  const a = shellEl.animate(frames, { duration: motion ? 320 : 160, easing: motion ? 'cubic-bezier(.45, 0, .25, 1)' : 'ease-in', fill: 'forwards' })
  leaving = a
  a.onfinish = () => {
    if (leaving === a) unmount()
  }
}

// Something came while the island was leaving: it stops where it is and grows from there.
function stay() {
  const a = leaving
  leaving = null
  try {
    a.commitStyles()
  } catch {} // not rendered (the page went fullscreen): it grows from wherever it was
  a.cancel()
  const o = Number.parseFloat(shellEl.style.opacity || '1')
  shellEl.style.removeProperty('opacity')
  if (o < 1) shellEl.animate([{ opacity: o }, { opacity: 1 }], { duration: 160, easing: 'ease-out' })
  goal = null
  drawn = ''
}

// The glass's size and roundness this frame, mid-flight if it's moving.
function sizeNow() {
  const b = shellEl.getBoundingClientRect()
  return { w: b.width, h: b.height, r: Number.parseFloat(getComputedStyle(shellEl).borderTopLeftRadius) || 0 }
}

// The size the face wants: the glass fits it exactly, with the roundness of its shape.
function sizeOf(face) {
  const cs = getComputedStyle(face)
  const r = Number.parseFloat(getComputedStyle(face.firstElementChild).borderTopLeftRadius) || 0
  return { w: Math.ceil(Number.parseFloat(cs.width)), h: Math.ceil(Number.parseFloat(cs.height)), r }
}

const sameSize = (a, b) => Boolean(a && b) && a.w === b.w && a.h === b.h && a.r === b.r

// Sends the glass to `to`, springing from `from` on `curve` (or snapping, with no curve).
function resize(from, to, motion) {
  goal = to
  sizeAnim?.cancel()
  sizeAnim = null
  shellEl.style.width = px(to.w)
  shellEl.style.height = px(to.h)
  shellEl.style.borderRadius = px(to.r)
  if (!from || !motion || sameSize(from, to)) return
  sizeAnim = shellEl.animate(
    [
      { width: px(from.w), height: px(from.h), borderRadius: px(from.r) },
      { width: px(to.w), height: px(to.h), borderRadius: px(to.r) },
    ],
    { duration: motion.ms, easing: motion.easing },
  )
}

// The face changed size by itself (a font arrived, the page left fullscreen): the glass follows.
function fit() {
  if (!faceEl || leaving || spotEl.hidden) return
  const to = sizeOf(faceEl)
  if (!to.w || sameSize(goal, to)) return
  const from = sizeNow()
  resize(from.w ? from : null, to, reduced() ? null : SOFT)
}

// A face on its way out: it blurs away over the new one, and can't be pressed or read meanwhile.
function retire(face, now = false) {
  face.classList.add('out')
  face.inert = true
  face.setAttribute('aria-hidden', 'true')
  if (now || spotEl.hidden) return face.remove()
  const motion = !reduced()
  const a = face.animate(
    motion
      ? [{ opacity: 1, filter: 'blur(0px)', transform: 'none' }, { opacity: 0, filter: 'blur(6px)', transform: 'scale(.96)' }]
      : [{ opacity: 1 }, { opacity: 0 }],
    { duration: motion ? 170 : 120, easing: 'ease-in', fill: 'forwards' },
  )
  a.onfinish = () => face.remove()
  a.oncancel = () => face.remove()
}

// The new face comes in a beat after the glass starts to grow: each line out of a soft blur, rising a
// little, one after the other.
function reveal(face, content, how, from, to) {
  if (reduced()) {
    face.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 60, easing: 'ease-out', fill: 'backwards' })
    return
  }
  const grows = to.w * to.h > from.w * from.h
  const delay = how === 'enter' ? 110 : grows ? 60 : 20
  face.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay, easing: 'ease-out', fill: 'backwards' })
  ;[...content.children].forEach((kid, i) => {
    kid.animate(
      [
        { opacity: 0, filter: 'blur(6px)', transform: 'translateY(6px) scale(.96)' },
        { opacity: 1, filter: 'blur(0px)', transform: 'none' },
      ],
      { duration: 420, delay: delay + Math.min(i, 6) * 32, easing: TEXT_EASE, fill: 'backwards' },
    )
  })
}

// New minutes on the same shape: the characters that changed roll up, the old ones out over them.
function roll(el, from) {
  const to = el.dataset.text
  const plan = rollPlan(from ?? null, to)
  if (!plan.some((c) => c.was !== null)) return
  el.replaceChildren()
  const moves = []
  for (const c of plan) {
    if (c.was === null) {
      el.append(c.ch)
      continue
    }
    const now = h('span', 'in', c.ch)
    const cell = h('span', 'roll', now)
    el.append(cell)
    moves.push(now.animate(
      [{ opacity: 0, filter: 'blur(3px)', transform: 'translateY(.6em)' }, { opacity: 1, filter: 'blur(0px)', transform: 'none' }],
      { duration: 420, easing: TEXT_EASE },
    ))
    if (!c.was) continue
    const was = h('span', 'was', c.was)
    was.setAttribute('aria-hidden', 'true')
    cell.append(was)
    was.animate(
      [{ opacity: 1, filter: 'blur(0px)', transform: 'none' }, { opacity: 0, filter: 'blur(3px)', transform: 'translateY(-.6em)' }],
      { duration: 300, easing: 'ease-in', fill: 'forwards' },
    )
  }
  // Plain text again once it's rolled, for screen readers and the next roll.
  Promise.all(moves.map((a) => a.finished)).then(() => {
    if (el.isConnected) el.textContent = to
  }, () => {})
}

// Puts `content` on the glass. `how`: 'enter' grows the glass out of a dot in its corner, 'morph'
// springs it from the shape it was while the old face blurs away, 'update' swaps the face at once
// (same shape, new numbers) and lets the glass settle to any new width.
function swap(content, how) {
  const face = h('div', 'face', content)
  const old = faceEl
  // A face still on its way in doesn't pop to the next one: it morphs.
  if (how === 'update' && old?.getAnimations({ subtree: true }).some((a) => a.playState === 'running')) how = 'morph'
  const nums = new Map()
  if (old) {
    for (const el of old.querySelectorAll('[data-roll]')) nums.set(el.dataset.roll, el.dataset.text)
    retire(old, how === 'update')
  }
  faceEl = face
  shellEl.append(face)
  shellEl.classList.toggle('wide', content.classList.contains('isx'))
  resizer.disconnect()
  resizer.observe(face)
  if (spotEl.hidden) return // nothing to measure in fullscreen: fit() sizes it when it shows
  const to = sizeOf(face)
  const from = how === 'enter' ? DOT : sizeNow()
  const grows = to.w * to.h >= from.w * from.h
  const motion = reduced() ? null : how === 'update' ? SOFT : grows ? SHAPE : FOLD
  resize(from.w ? from : null, to, motion)
  if (how === 'enter') shellEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: motion ? 200 : 160, easing: 'ease-out' })
  if (how !== 'update') return reveal(face, content, how, from, to)
  if (motion) for (const el of face.querySelectorAll('[data-roll]')) roll(el, nums.get(el.dataset.roll))
}

// Lights the glass once.
function flash(name) {
  shellEl.classList.remove('glow', 'full')
  void shellEl.offsetWidth // a fresh start for the animation
  shellEl.classList.add(name)
}

// Springs the island into its corner from where it was, if it moved there.
function glide(was, spot) {
  const d = glideFrom(was, spotEl.getBoundingClientRect(), spot)
  if (!d || reduced()) return
  glideAnim = spotEl.animate([{ transform: `translate(${d.dx}px, ${d.dy}px)` }, { transform: 'none' }], { duration: GLIDE.ms, easing: GLIDE.easing })
}

// Puts the island in its corner, above the pass pill when they share one, and says which corner.
function place(v) {
  const spot = spotOverride ?? v?.spot ?? 'br'
  spotEl.className = `spot ${spot[0]} ${spot[1]}`
  spotEl.style.bottom = spot[0] === 'b' ? `${bottomGap(spot, pillHeight())}px` : ''
  return spot
}

function draw() {
  if (gone) return
  const v = view
  if (!v && !hiddenView) return leave()
  if (drag) return // a drag is under way: draw when it ends
  if (pressing && Date.now() - pressing < PRESS_MS) return // a press is under way: draw after its click
  if (picking && !v?.choices?.length) picking = false
  const entering = mount()
  spotEl.hidden = Boolean(document.fullscreenElement)
  // While Undo is on offer it stays, whatever comes in; what came shows once it goes.
  const show = hiddenView ? hiddenView : v
  // Where the island was (mid-glide, or where a drag let go), to glide from if it moves.
  const was = glideNext ?? (entering || spotEl.hidden ? null : spotEl.getBoundingClientRect())
  glideNext = null
  glideAnim?.cancel()
  glideAnim = null
  const spot = place(show)
  const q = !hiddenView && v.question && v.question.id !== answeredId ? v.question : null
  // The heads-up: on for its 8 s, or while the pointer holds it. While Undo is on offer there's no view.
  const n = hiddenView ? null : v.note
  if (n && noteShowing(n, Date.now(), foldedId)) noteNow = n
  else if (noteNow && !(noteHover && noteNow.id !== foldedId) && !noteShowing(noteNow, Date.now(), foldedId)) noteNow = null
  if (noteNow) foldLater(noteNow)
  if (q?.kind !== 'review') reviewing = false
  const shape = islandShape({ undo: Boolean(hiddenView), chat: chatting, ask: Boolean(q), note: Boolean(noteNow), open, picking })
  // The open chat is one drawing however the numbers move: its turns are put in by showTalk.
  const key = shape === 'chat' ? shape : JSON.stringify([shape, show, q?.id, noteNow?.id, reviewing, [...settled]])
  if (key !== drawn) {
    drawn = key
    const focused = shadow.activeElement?.dataset?.k ?? null
    pulse = null
    const next =
      shape === 'undo' ? undoCapsule()
      : shape === 'chat' ? chatCard()
      : shape === 'ask' ? askShape(v, q)
      : shape === 'note' ? noteCapsule(v, noteNow)
      : shape === 'capsule' ? capsule(v)
      : card(v)
    const nextForm = shape === 'chat' ? shape : islandForm({ shape, view: show, ask: shape === 'ask' ? q : null, note: shape === 'note' ? noteNow : null, reviewing })
    swap(next, entering ? 'enter' : nextForm === form ? 'update' : 'morph')
    form = nextForm
    if (pulse) flash(pulse)
    // Keeps keyboard focus that was already in the island (from × to Undo, and from Undo back to the
    // island); a question never takes it.
    const want = focused === 'x' ? 'undo' : focused === 'undo' ? 'isl' : focused
    if (want && shape !== 'ask') {
      for (const b of faceEl.querySelectorAll('[data-k]')) if (b.dataset.k === want) b.focus()
    }
  }
  if (!spotEl.hidden) glide(was, spot)
}

// The ask's shape by kind: the drift card, the review's capsule (or its card once opened), or the wide capsule.
function askShape(v, q) {
  if (q.kind === 'drift') return driftCard(v, q)
  if (q.kind === 'start') {
    const reply = (answer) => () => {
      answeredId = q.id
      act({ action: 'start', id: q.id, answer })
      draw()
    }
    return question(v, q, reply('yes'), reply('no'))
  }
  if (q.kind === 'review') {
    if (reviewing) return reviewCard(v, q)
    return question(v, q, () => {
      reviewing = true
      draw()
    }, () => {
      answeredId = q.id
      act({ action: 'review', op: 'later' })
      draw()
    })
  }
  return question(v, q)
}

// Draws a view from the background, or nothing when `next` is null.
export function showIsland(next) {
  if (gone) return
  if (!next) {
    view = null
    return draw()
  }
  if (next.mode === 'timer' && lastProgress !== null && lastProgress < 1 && next.progress >= 1) full = true
  lastProgress = timed(next) ? next.progress : null
  if (answeredId && next.question?.id !== answeredId) answeredId = null
  if (next.question?.kind !== 'review') settled = new Set()
  else settled = new Set([...settled].filter((id) => next.question.tasks.some((t) => t.id === id)))
  if (spotOverride && next.spot === spotOverride) spotOverride = null
  if (view && view.taskId !== next.taskId) picking = false
  if (next.arriveAt && next.arriveAt !== arriveSeen) {
    arriveSeen = next.arriveAt
    if (Date.now() - next.arriveAt < ARRIVE_FRESH_MS && !next.question && !chatting) {
      open = true
      auto = true
      picking = false
      closeSoon(ARRIVE_OPEN_MS)
    }
  }
  view = next
  draw()
}

// Takes the island away for good: the extension was reloaded and this script is orphaned.
export function hideIsland() {
  gone = true
  view = null
  for (const type of TYPING_EVENTS) window.removeEventListener(type, onTyping, true)
  unmount()
}
