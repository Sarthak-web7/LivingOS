// Engagement: what the pages report (heartbeats), combined into the one page a second belongs to.
// A heartbeat (Beat) from one frame: { visible, input, playing, playingSince, full, url, at }, where input
// and playingSince are ms (0 for none), `full` is fullscreen and `at` is when the background received it.
import { GRACE_MS } from './productive.js'

// A frame that hasn't reported for this long is ignored; a visible top frame this quiet falls back.
export const STALE_MS = 30_000

// A tab's frames as one state, or 'fallback' when the tab's own reports can't be trusted (none yet,
// a different page, or a visible page gone quiet), so Chrome's signals decide instead.
// A video playing in a frame counts only while the tab makes sound: muted autoplay in frames is
// almost always an ad, and an embedded lecture is heard.
export function tabEngagement(frames, now, tabUrl, audible = false) {
  const top = frames[0]
  if (!top || top.url !== tabUrl) return 'fallback'
  if (top.visible && now - top.at > STALE_MS) return 'fallback'
  let input = top.input || 0
  let playing = Boolean(top.playing)
  let playingSince = playing ? top.playingSince || 0 : 0
  for (const [id, frame] of Object.entries(frames)) {
    if (id === '0' || now - frame.at > STALE_MS) continue
    input = Math.max(input, frame.input || 0)
    if (frame.playing && audible) {
      playing = true
      playingSince = Math.max(playingSince, frame.playingSince || 0)
    }
  }
  return { visible: Boolean(top.visible), input, playing, playingSince, full: Boolean(top.full) }
}

// The engaged page this second belongs to, or null. Candidates are the active tab of each window:
// { tabId, url, focused, audible, frames }. `idle` is chrome.idle's state.
// Page = { tabId, url, input, playing, playingSince, until, script, full }: `until` is when it stops being
// engaged without a new report (last input + 2 min), or null for "holds until the next step"; `script`
// whether our script reports from it (it can draw the island), `full` whether it's fullscreen.
export function pickPage(candidates, idle, now) {
  if (idle === 'locked') return null
  const found = []
  for (const c of candidates) {
    const eng = tabEngagement(c.frames ?? {}, now, c.url, Boolean(c.audible))
    if (eng === 'fallback') {
      // Where the content script can't run: today's tracker rule.
      const active = Boolean(c.focused) && idle === 'active'
      if (!active && !c.audible) continue
      const page = { tabId: c.tabId, url: c.url, input: active ? now : 0, playing: false, playingSince: 0, until: null, script: false, full: false }
      found.push({ page, rank: active ? 0 : 1 })
      continue
    }
    if (!eng.visible) continue
    const recent = eng.input > 0 && now - eng.input < GRACE_MS
    if (!recent && !eng.playing) continue
    const page = {
      tabId: c.tabId,
      url: c.url,
      input: eng.input,
      playing: eng.playing,
      playingSince: eng.playingSince,
      until: eng.playing ? null : eng.input + GRACE_MS,
      script: true,
      full: eng.full,
    }
    found.push({ page, rank: c.focused && recent ? 0 : eng.playing ? 1 : 2 })
  }
  found.sort((a, b) => a.rank - b.rank || b.page.input - a.page.input)
  return found[0]?.page ?? null
}

const isWeb = (url) => /^https?:\/\//.test(url ?? '')

// Whether you're using Chrome somewhere no page reports from (a new tab, settings): the focused
// window's active tab isn't a web page and the computer is in use. A web page reports for itself,
// so one that hasn't had input yet (you just unlocked the screen) is not activity elsewhere.
export function activeElsewhere(windows, idle) {
  if (idle !== 'active') return false
  return windows.some((w) => w.focused && w.state !== 'minimized' && !isWeb(w.tabs?.find((t) => t.active)?.url))
}

// Whether a heartbeat from a frame says anything new, so the background steps for it. The top frame
// always does (its reply carries the island); a frame's repeat with nothing new is only stored.
export function beatMatters(prev, next) {
  if (!prev) return true
  return next.visible !== prev.visible || next.playing !== prev.playing || next.url !== prev.url || next.input > prev.input
}
