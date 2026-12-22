// Heartbeats: each frame tells the background whether it's on screen, when it last had input,
// whether a video or audio in it is playing, and whether it's fullscreen (no island there, so notices
// wait). The background decides what counts.
import { hideIsland } from './island.js'
import { countsAsInput, INPUT_EVENTS, mediaPlaying, nextPlayingSince, shouldSend } from './rules.js'

const MEDIA_EVENTS = ['play', 'playing', 'pause', 'ended', 'waiting', 'stalled', 'emptied']
const PASSIVE = { capture: true, passive: true }

// Starts sending. `onView` gets the island's view from each reply (the top frame only).
export function startHeartbeat(onView) {
  let input = 0
  let playing = false
  let playingSince = 0
  let last = null
  let stopped = false
  const heard = new Set() // media elements heard from, for ones a query can't find

  const alive = () => {
    try {
      return Boolean(chrome.runtime?.id)
    } catch {
      return false
    }
  }

  function playingNow() {
    for (const m of document.querySelectorAll('video, audio')) if (mediaPlaying(m)) return true
    for (const m of heard) {
      if (mediaPlaying(m)) return true
      heard.delete(m)
    }
    return false
  }

  function refreshPlaying() {
    playing = playingNow()
    playingSince = nextPlayingSince(playingSince, playing, Date.now())
  }

  function check() {
    if (stopped) return
    if (!alive()) return stop()
    const now = Date.now()
    const next = { visible: document.visibilityState === 'visible', input, playing, full: Boolean(document.fullscreenElement), url: location.href }
    if (!shouldSend(last, next, now)) return
    last = { ...next, at: now }
    let reply
    try {
      reply = chrome.runtime.sendMessage({ type: 'engage', ...next, playingSince })
    } catch {
      return stop()
    }
    reply.then(
      (r) => {
        if (!stopped && onView && r && 'view' in r) onView(r.view)
      },
      () => {
        if (!alive()) stop()
      },
    )
  }

  const onInput = (e) => {
    if (!countsAsInput(e)) return
    input = Date.now()
    check()
  }
  const onMedia = (e) => {
    if (e.target instanceof HTMLMediaElement) heard.add(e.target)
    refreshPlaying()
    check()
  }
  const onTick = () => {
    refreshPlaying()
    check()
  }

  // The extension was reloaded: go quiet and take the island away.
  function stop() {
    if (stopped) return
    stopped = true
    clearInterval(timer)
    for (const type of INPUT_EVENTS) window.removeEventListener(type, onInput, PASSIVE)
    for (const type of MEDIA_EVENTS) document.removeEventListener(type, onMedia, true)
    document.removeEventListener('visibilitychange', check)
    document.removeEventListener('fullscreenchange', check)
    hideIsland()
  }

  for (const type of INPUT_EVENTS) window.addEventListener(type, onInput, PASSIVE)
  for (const type of MEDIA_EVENTS) document.addEventListener(type, onMedia, true)
  document.addEventListener('visibilitychange', check)
  document.addEventListener('fullscreenchange', check)
  const timer = setInterval(onTick, 1000)
  onTick()
}
