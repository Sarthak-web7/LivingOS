// The pin icon's panel, over the page. Chrome's own popup window is opaque, so to be see-through like the
// island this lives in the page: the island's glass, with popup.html in a clear frame on top of it.
// A plain script, so web pages (manifest.json) and LivingOS's own pages (a script tag) run the same one.
// The worker sends { type: 'panel' } when the icon is pressed; where nobody answers it opens the
// ordinary popup instead (src/background/index.js).
;(() => {
  if (window.top !== window) return

  const WIDTH = 360
  const EDGE = 12
  // The glass is the island's (src/content/island-css.js): change them together.
  const CSS = `
    :host { all: initial; }
    .glass {
      position: fixed; top: ${EDGE}px; right: ${EDGE}px; z-index: 2147483647;
      width: ${WIDTH}px; max-width: calc(100vw - ${EDGE * 2}px); max-height: calc(100vh - ${EDGE * 2}px);
      overflow: hidden; border-radius: 26px;
      background-image: linear-gradient(to bottom, rgba(255,255,255,.07), rgba(255,255,255,0) 60%);
      background-color: rgba(18, 18, 22, .72);
      -webkit-backdrop-filter: blur(22px) saturate(1.7); backdrop-filter: blur(22px) saturate(1.7);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.18), inset 0 0 0 1px rgba(255,255,255,.1), 0 14px 36px rgba(0,0,0,.28);
      transform-origin: 100% 0;
      opacity: 0; transform: scale(.92); pointer-events: none;
      transition: opacity .16s ease, transform .28s cubic-bezier(.2, 1.15, .4, 1);
    }
    .glass.on { opacity: 1; transform: none; pointer-events: auto; }
    /* A frame is only see-through when its colour scheme is the page's inside it: popup.html is dark. */
    iframe { display: block; width: 100%; height: 100%; border: 0; background: transparent; color-scheme: dark; }
    @media (prefers-reduced-motion: reduce) { .glass { transform: none; transition: none; } }
  `
  const BLOCKED_MS = 1500 // no word from the frame by then: the page refused it (cross-origin isolation)
  let panel = null // { host, glass, frame, timer }

  function close() {
    if (!panel) return
    const { host, glass, timer } = panel
    clearTimeout(timer)
    panel = null
    glass.classList.remove('on')
    setTimeout(() => host.remove(), 200)
  }

  function open() {
    const host = document.createElement('div')
    const root = host.attachShadow({ mode: 'closed' })
    const sheet = new CSSStyleSheet() // a page's CSP can't block a constructed sheet
    sheet.replaceSync(CSS)
    root.adoptedStyleSheets = [sheet]
    const glass = document.createElement('div')
    glass.className = 'glass'
    glass.style.height = '600px'
    const frame = document.createElement('iframe')
    frame.title = 'LivingOS'
    frame.src = chrome.runtime.getURL('popup.html')
    glass.append(frame)
    root.append(glass)
    document.documentElement.append(host)
    const timer = setTimeout(() => {
      close()
      chrome.runtime.sendMessage({ type: 'panel:blocked' }).catch(() => {})
    }, BLOCKED_MS)
    panel = { host, glass, frame, timer }
  }

  // From popup.html: its height (the first one means it's drawn, so the glass shows), and close.
  addEventListener('message', (e) => {
    if (!panel || e.source !== panel.frame.contentWindow) return
    if (e.data?.livingos === 'close') close()
    if (e.data?.livingos === 'size') {
      clearTimeout(panel.timer)
      panel.glass.style.height = `${e.data.height}px`
      if (!panel.glass.classList.contains('on')) {
        panel.glass.classList.add('on')
        panel.frame.focus()
      }
    }
  })
  // As a popup does: a press anywhere else, Esc or leaving the tab closes it.
  addEventListener('pointerdown', (e) => panel && !e.composedPath().includes(panel.host) && close(), true)
  addEventListener('keydown', (e) => panel && e.key === 'Escape' && close(), true)
  document.addEventListener('visibilitychange', () => document.hidden && close())

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type !== 'panel') return
    if (panel) close()
    else open()
    reply({ ok: true })
  })
})()
