// YouTube on a task pass. The pass is for the task only, so every video is held paused under a cover
// until it's checked against the task (background/gemini.js), the feed and the up-next are hidden
// (public/youtube-focus.css under html.livingos-focus), the 5th, 10th… different video asks "Still on
// <task>, or scrolling?", and every 20 minutes of playing asks "Still on <task>?". The rules are in
// videoRules.js; this file is the page.
//
// The cover lives in a closed shadow root inside the player, built like the island: no innerHTML, no
// style attributes, a constructed stylesheet the page's CSP can't block.
//
// Storage: local videoPass (the pass's count: videoRules.js freshPass). Not session storage, which
// content scripts can't read.
import { addPlay, freshPass, openVideo, samePass, useOverride, watchId } from './videoRules.js'

const PLAYER = '#movie_player, .html5-video-player'
const TITLE = 'ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1, .slim-video-information-title'
const CHANNEL = 'ytd-watch-metadata ytd-channel-name a, #owner ytd-channel-name a, .slim-owner-channel-name'
const INFO_WAIT_MS = 3000
const PLAYER_WAIT_MS = 5000
const POLL_MS = 400
const FLUSH_MS = 5000

const CSS = `
  :host { all: initial; position: absolute; inset: 0; z-index: 2147483647; }
  :host(.page) { position: fixed; }
  .veil {
    --f: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
    --paper: #ededed; --ash: #b9b9c1; --day: #9dbdff;
    --glass: rgba(18, 18, 22, .72);
    --sheen: linear-gradient(to bottom, rgba(255,255,255,.07), rgba(255,255,255,0) 60%);
    --frost: blur(22px) saturate(1.7);
    --rim: inset 0 1px 0 rgba(255,255,255,.18), inset 0 0 0 1px rgba(255,255,255,.1);
    --drop: 0 14px 36px rgba(0,0,0,.28);
    --well: rgba(255,255,255,.1);
    position: absolute; inset: 0; box-sizing: border-box;
    display: grid; place-items: center; padding: 16px;
    background: rgba(8, 8, 10, .55);
    font: 500 14px/1.35 var(--f); color: var(--paper);
    -webkit-font-smoothing: antialiased; text-align: left;
  }
  .card {
    box-sizing: border-box; width: min(440px, 100%); max-height: 100%; overflow: auto;
    display: flex; flex-direction: column; gap: 12px;
    padding: 18px 20px; border-radius: 19px;
    background-image: var(--sheen); background-color: var(--glass);
    -webkit-backdrop-filter: var(--frost); backdrop-filter: var(--frost);
    box-shadow: var(--rim), var(--drop);
  }
  .card.small { width: auto; padding: 10px 16px; border-radius: 999px; color: var(--ash); font: 500 13px/1 var(--f); }
  p { margin: 0; }
  .line { font: 600 16px/1.3 var(--f); overflow-wrap: anywhere; }
  .reason { font: 400 12.5px/1.35 var(--f); color: var(--ash); }
  ul { margin: 0; padding: 0; list-style: none; max-height: 132px; overflow: auto; }
  li { padding: 3px 0; font: 400 12.5px/1.35 var(--f); color: var(--ash); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  button {
    all: unset; box-sizing: border-box; cursor: pointer;
    display: inline-flex; align-items: center; max-width: 100%;
    height: 30px; padding: 0 13px; border-radius: 15px;
    background: var(--well); color: var(--paper); font: 500 12.5px/30px var(--f);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  button:hover { background: rgba(255,255,255,.16); }
  button.light { background: var(--paper); color: #0b0b0c; }
  button.light:hover { background: #fff; }
  button.quiet { height: auto; padding: 0; background: none; color: var(--ash); font: 400 12.5px/1.35 var(--f); }
  button.quiet:hover { color: var(--paper); background: none; }
  button:disabled { opacity: .4; cursor: default; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--day); outline-offset: 2px; }
  input {
    all: unset; box-sizing: border-box; flex: 1 1 180px; min-width: 0;
    height: 30px; padding: 0 12px; border-radius: 15px;
    background: var(--well); color: var(--paper); font: 400 13px/30px var(--f);
  }
  input::placeholder { color: var(--ash); }
`

const host = location.hostname.replace(/^www\./, '')
const matches = (domain) => host === domain || host.endsWith(`.${domain}`)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const words = (text) => text.trim().split(/\s+/).filter(Boolean).length

let pass = null // the live task pass on this site: { start, end, taskId, ... }
let domain = null
let taskTitle = 'your task'
let held = false // the video stays paused until this video is cleared
let currentId = null
let seq = 0 // bumps on every new video or leaving one, so a late answer for an old one is dropped
let lastTitle = null
let autoplayFor = null // the video whose autoplay toggle was already tried: one click per video at most
let pendingMs = 0
let flushing = false
let hostEl = null
let shadow = null
let ticker = 0
let stopped = false

function add(node, ...kids) {
  for (const kid of kids) if (kid != null && kid !== '') node.append(kid)
  return node
}

function h(tag, cls, ...kids) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  return add(node, ...kids)
}

function button(cls, label, onPress) {
  const b = h('button', cls, label)
  b.type = 'button'
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    onPress()
  })
  return b
}

// The extension was reloaded: this copy of the script can't reach it any more.
function orphaned() {
  stopped = true
  clearInterval(ticker)
  release()
  hostEl?.remove()
  document.documentElement.classList.remove('livingos-focus')
}

function send(type, msg = {}) {
  try {
    return chrome.runtime.sendMessage({ type, ...msg }).catch(() => null)
  } catch {
    orphaned()
    return Promise.resolve(null)
  }
}

const video = () => document.querySelector(`${PLAYER.split(',')[0]} video`) ?? document.querySelector('video.html5-main-video') ?? document.querySelector('video')
const playing = (v) => Boolean(v) && !v.paused && !v.ended && v.readyState > 2

function hold() {
  held = true
  video()?.pause()
}

function release() {
  held = false
}

function play() {
  release()
  removeCover()
  video()?.play()?.catch?.(() => {})
}

// YouTube starts videos itself (autoplay, the k key, the miniplayer): while held, it's paused again.
function onPlay(e) {
  if (held && pass && e.target instanceof HTMLVideoElement) e.target.pause()
}

// YouTube's own autoplay toggle, turned off once per video (the player draws it after the page loads).
function turnAutoplayOff() {
  if (autoplayFor === currentId) return
  const on = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]')
  if (!on) return
  autoplayFor = currentId
  ;(on.closest('button') ?? on).click()
}

// ---------- The cover ----------

async function mountCover() {
  if (!hostEl) {
    hostEl = document.createElement('livingos-cover')
    shadow = hostEl.attachShadow({ mode: 'closed' })
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(CSS)
    shadow.adoptedStyleSheets = [sheet]
    // Typing in "Why?" mustn't reach YouTube's keyboard shortcuts (f, k, j, l, numbers).
    for (const type of ['keydown', 'keyup', 'keypress']) hostEl.addEventListener(type, (e) => e.stopPropagation())
  }
  let player = document.querySelector(PLAYER)
  for (let waited = 0; !player && waited < PLAYER_WAIT_MS; waited += 100) {
    await sleep(100)
    player = document.querySelector(PLAYER)
  }
  hostEl.classList.toggle('page', !player)
  const parent = player ?? document.documentElement
  if (hostEl.parentNode !== parent) parent.append(hostEl)
}

function removeCover() {
  hostEl?.remove()
}

async function showCover(card) {
  await mountCover()
  shadow.replaceChildren(h('div', 'veil', card))
}

const checking = () => showCover(h('div', 'card small', 'Checking…'))

// One question on the cover; resolves with the key of the button pressed.
function ask(lines, buttons) {
  return new Promise((done) => {
    const row = h('div', 'row', ...buttons.map(([key, label, cls]) => button(cls, label, () => done(key))))
    showCover(h('div', 'card', ...lines, row))
  })
}

function back() {
  const at = location.href
  history.back()
  setTimeout(() => {
    if (location.href === at) location.assign('/') // nothing to go back to: the (hidden) home page
  }, 400)
}

function toBreak() {
  send('pass:toBreak', { domain })
}

// "This doesn't look like part of Lab 3." with Back, Take a break instead and, once per pass, the quiet
// "It's for Lab 3" with a reason of at least 3 words.
async function unrelated(id, reason, my) {
  const vp = await readVp()
  if (my !== seq) return
  const line = h('p', 'line', `This doesn't look like part of ${taskTitle}.`)
  const why = reason ? h('p', 'reason', reason) : null
  const row = h('div', 'row', button('light', 'Back', back), button('', 'Take a break instead', toBreak))
  const card = h('div', 'card', line, why, row)
  if (!vp.overrideUsed) {
    const link = button('quiet', `It's for ${taskTitle}`, () => {
      const input = h('input')
      input.placeholder = 'Why?'
      input.setAttribute('aria-label', `Why is this for ${taskTitle}?`)
      const sendIt = button('light', 'Send', async () => {
        if (words(input.value) < 3) return
        sendIt.disabled = true
        await send('video:override', { taskId: pass.taskId, videoId: id, why: input.value.trim() })
        await writeVp(useOverride(await readVp()))
        if (my === seq) play()
      })
      sendIt.disabled = true
      input.addEventListener('input', () => {
        sendIt.disabled = words(input.value) < 3
      })
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') sendIt.click()
      })
      link.replaceWith(h('div', 'row', input, sendIt))
      input.focus()
    })
    card.append(link)
  }
  showCover(card)
}

// ---------- One video ----------

const text = (sel) => document.querySelector(sel)?.textContent?.trim() ?? ''
const tabTitle = () => document.title.replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/, '').trim()

// The video's title and channel, once the page shows this video's (up to 3 s), else the tab's title.
async function videoInfo(id) {
  for (let waited = 0; waited < INFO_WAIT_MS; waited += 150) {
    const flexy = document.querySelector('ytd-watch-flexy')
    const title = text(TITLE)
    if ((!flexy || flexy.getAttribute('video-id') === id) && title && title !== lastTitle) return { title, channel: text(CHANNEL) }
    await sleep(150)
  }
  return { title: text(TITLE) || tabTitle(), channel: text(CHANNEL) }
}

async function readVp() {
  try {
    const { videoPass } = await chrome.storage.local.get('videoPass')
    return samePass(videoPass, pass?.start) ? videoPass : freshPass(pass?.start)
  } catch {
    orphaned()
    return freshPass(pass?.start)
  }
}

const writeVp = (vp) => chrome.storage.local.set({ videoPass: vp }).catch(() => {})

async function onVideo(id) {
  if (id === currentId) return
  currentId = id
  const my = ++seq
  hold()
  checking()
  const { title, channel } = await videoInfo(id)
  if (my !== seq) return
  lastTitle = title
  const opened = openVideo(await readVp(), id, title)
  await writeVp(opened.vp)
  if (my !== seq) return

  if (opened.ask === 'hop') {
    const list = h('ul', null, ...opened.vp.titles.map((t) => h('li', null, t)))
    const answer = await ask(
      [h('p', 'line', `Still on ${taskTitle}, or scrolling?`), list],
      [['still', `Still on ${taskTitle}`, 'light'], ['scrolling', 'Scrolling', '']],
    )
    if (my !== seq) return
    if (answer === 'scrolling') {
      await send('gate:log', { field: 'scrolling' })
      return toBreak()
    }
    checking()
  }

  const r = await send('video:check', { taskId: pass.taskId, videoId: id, title, channel })
  if (my !== seq) return
  if (r?.verdict === 'related') return play()
  if (r?.verdict === 'unrelated') return unrelated(id, r.reason, my)
  const answer = await ask([h('p', 'line', `Is this for ${taskTitle}?`)], [['yes', 'Yes', 'light'], ['no', 'No', '']])
  if (my !== seq) return
  if (answer === 'yes') play()
  else back()
}

function leaveVideo() {
  if (currentId === null) return
  currentId = null
  seq += 1
  removeCover() // a held video stays held (paused) in the miniplayer until it's cleared
}

// Every 20 minutes of playing: "Still on Lab 3?" Yes plays on, End it ends the pass.
async function flushPlay() {
  if (flushing || !pendingMs) return
  flushing = true
  const ms = pendingMs
  pendingMs = 0
  const r = addPlay(await readVp(), ms)
  await writeVp(r.vp)
  flushing = false
  if (r.ask !== 'still' || !pass) return
  const my = seq
  hold()
  const answer = await ask([h('p', 'line', `Still on ${taskTitle}?`)], [['yes', 'Yes', 'light'], ['end', 'End it', '']])
  if (my !== seq) return
  if (answer === 'yes') play()
  else send('pass:end', { domain })
}

// ---------- On and off with the pass ----------

let sinceFlush = 0
function tickPage() {
  if (stopped || !pass) return
  if (pass.end <= Date.now()) return update()
  document.documentElement.classList.add('livingos-focus')
  const id = watchId(location.href)
  if (id) onVideo(id)
  else leaveVideo()
  if (currentId) turnAutoplayOff()
  if (!held && playing(video())) pendingMs += POLL_MS
  sinceFlush += POLL_MS
  if (sinceFlush >= FLUSH_MS) {
    sinceFlush = 0
    flushPlay()
  }
}

function switchOff() {
  pass = null
  clearInterval(ticker)
  ticker = 0
  leaveVideo()
  release()
  document.documentElement.classList.remove('livingos-focus')
}

async function update() {
  let got
  try {
    got = await chrome.storage.local.get(['passes', 'tasks'])
  } catch {
    return orphaned()
  }
  const passes = got.passes ?? {}
  domain = Object.keys(passes).find(matches) ?? null
  const live = domain ? passes[domain] : null
  if (!live || live.method !== 'task' || live.end <= Date.now()) return switchOff()
  const fresh = pass?.start !== live.start
  pass = live
  taskTitle = (got.tasks ?? []).find((t) => t.id === live.taskId)?.title ?? 'your task'
  if (fresh) {
    currentId = null // a new pass checks the open video again
    tickPage()
  }
  if (!ticker) ticker = setInterval(tickPage, POLL_MS)
}

// Starts watching. Top frame, YouTube only (content/index.js).
export function startVideoWatch() {
  document.addEventListener('play', onPlay, true)
  document.addEventListener('yt-navigate-finish', () => pass && tickPage())
  window.addEventListener('popstate', () => pass && tickPage())
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && ('passes' in changes || 'tasks' in changes)) update()
  })
  update()
}
