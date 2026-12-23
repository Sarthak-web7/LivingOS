// LivingOS inside a web page. Every frame sends heartbeats; the top frame also draws the island
// and the pass pill, and on YouTube watches the videos during a task pass. Content scripts can't import modules at run time, so the build bundles these
// files into one, and nothing here imports from outside src/content.
import { startHeartbeat } from './heartbeat.js'
import { guardTyping, showIsland } from './island.js'
import { startPassPill } from './pass.js'
import { startVideoWatch } from './video.js'

if (window.top === window) {
  guardTyping() // first, before the page's own key listeners
  let latest = null
  const onView = (view) => {
    latest = view ?? null
    showIsland(latest)
  }
  // The island moves up when the pass pill appears or grows, and back when it goes.
  startPassPill(() => latest && showIsland(latest))
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'island') onView(msg.view)
  })
  startHeartbeat(onView)
  if (/(^|\.)youtube\.com$/.test(location.hostname)) startVideoWatch()
} else {
  startHeartbeat(null)
}
