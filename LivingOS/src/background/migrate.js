// Upgrading from focus mode, which productive time replaced. Runs on install and update.
import { writeSpans } from './day.js'

// A focus session still running is written as before (up to now, or up to the last sighting plus
// 30 s when it went unseen for over 3 minutes), then the old keys go: `focus`, and `session` from
// the old site stopwatch.
export async function endFocusMode(now = Date.now()) {
  const { focus } = await chrome.storage.local.get('focus')
  if (focus?.runningSince) {
    const lastSeen = focus.lastSeen ?? now
    const until = now - lastSeen > 180_000 ? lastSeen + 30_000 : now
    if (until > focus.runningSince) await writeSpans([{ from: focus.runningSince, to: until, kind: 'f', taskId: focus.taskId }], [])
  }
  await chrome.storage.local.remove(['focus', 'session'])
}
