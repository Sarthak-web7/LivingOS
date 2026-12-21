// The pass pill: a small countdown in the corner of a site you hold a pass for, in the island's glass.
// It lives in a closed shadow root so the site's styles can't reach it.

const host = location.hostname.replace(/^www\./, '')
const matches = (domain) => host === domain || host.endsWith(`.${domain}`)

let root = null
let shadow = null
let timer = 0
let pass = null
let domain = null
let onChange = null
let lastHeight = 0

const NAMES = { 'youtube.com': 'YouTube', 'instagram.com': 'Instagram', 'reddit.com': 'Reddit', 'x.com': 'X', 'netflix.com': 'Netflix', 'twitch.tv': 'Twitch', 'tiktok.com': 'TikTok', 'facebook.com': 'Facebook' }

const CSS = `
  :host { all: initial; }
  .pill {
    position: fixed; right: 20px; bottom: 20px; z-index: 2147483647;
    display: flex; align-items: center; gap: 10px;
    height: 36px; padding: 0 14px;
    border-radius: 999px; color: #EDEDED;
    background: rgba(18, 18, 22, .72); -webkit-backdrop-filter: blur(22px) saturate(1.7); backdrop-filter: blur(22px) saturate(1.7);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.18), inset 0 0 0 1px rgba(255,255,255,.1), 0 10px 30px rgba(0,0,0,.24);
    font: 500 13px/1 system-ui, sans-serif;
    transition: height 160ms cubic-bezier(.2,.8,.2,1), padding 160ms cubic-bezier(.2,.8,.2,1);
  }
  .time { font-variant-numeric: tabular-nums; }
  .name { color: #B9B9C1; }
  .last { height: 44px; padding: 0 8px 0 16px; }
  .last .time { color: #FF6B8A; }
  button {
    all: unset; cursor: pointer; height: 28px; padding: 0 12px; border-radius: 999px;
    background: #EDEDED; color: #0B0B0C; font: 500 12px/28px system-ui, sans-serif;
  }
  button:focus-visible { outline: 2px solid #9DBDFF; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .pill { transition: none; } }
`

// The pill's height in px (it grows in the last minute), or 0 when there's no pill.
export function pillHeight() {
  if (!shadow?.lastChild?.className) return 0
  return shadow.lastChild.classList.contains('last') ? 44 : 36
}

// Tells the island when the pill appears, grows or goes, so it can sit above it.
function changed() {
  const height = pillHeight()
  if (height === lastHeight) return
  lastHeight = height
  onChange?.()
}

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function mount() {
  if (root) return
  root = document.createElement('livingos-pass')
  shadow = root.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  style.textContent = CSS
  shadow.append(style, document.createElement('div'))
  document.documentElement.append(root)
}

function unmount() {
  clearInterval(timer)
  timer = 0
  root?.remove()
  root = null
  shadow = null
  changed()
}

function render() {
  if (!pass || !shadow) return
  const left = (pass.end - Date.now()) / 1000
  if (left <= 0) return unmount()
  const box = shadow.lastChild
  const lastMinute = left <= 60
  const name = NAMES[domain] ?? domain
  box.className = `pill${lastMinute ? ' last' : ''}`
  box.setAttribute('role', 'status')
  if (lastMinute) {
    if (!box.querySelector('button')) {
      box.innerHTML = `<span class="name"></span><span class="time"></span><button type="button">End now</button>`
      box.querySelector('button').addEventListener('click', () => {
        chrome.runtime.sendMessage({ type: 'pass:end', domain })
      })
    }
    box.querySelector('.name').textContent = '1 minute left'
  } else if (!box.querySelector('.name') || box.querySelector('button')) {
    box.innerHTML = `<span class="name"></span><span class="time"></span>`
  }
  if (!lastMinute) box.querySelector('.name').textContent = name
  box.querySelector('.time').textContent = clock(left)
  changed()
}

async function update() {
  let passes = {}
  try {
    ;({ passes = {} } = await chrome.storage.local.get('passes'))
  } catch {
    return unmount() // the extension was reloaded; this script is orphaned
  }
  domain = Object.keys(passes).find(matches) ?? null
  pass = domain ? passes[domain] : null
  if (!pass || pass.end <= Date.now()) return unmount()
  mount()
  render()
  if (!timer) timer = setInterval(render, 500)
}

// Starts the pill. `whenChanged` runs when the pill's height changes (0 when it goes).
export function startPassPill(whenChanged = null) {
  onChange = whenChanged
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && 'passes' in changes) update()
  })
  // Runs at document_start, so <html> exists but <body> may not yet.
  if (document.documentElement) update()
  else document.addEventListener('readystatechange', update, { once: true })
}
