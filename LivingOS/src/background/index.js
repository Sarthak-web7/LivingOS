// Background service worker (Manifest V3).
// It is started on demand and stopped when idle: keep state in chrome.storage,
// not in module-level variables.
import { MSG } from '../shared/messages.js'

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) {
    await chrome.storage.sync.set({ enabled: true })
  }
  console.log('[LivingOS] installed:', reason)
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message?.type) {
    case MSG.PING:
      sendResponse({ ok: true, from: 'background', at: Date.now() })
      return false
    default:
      return false
  }
})
