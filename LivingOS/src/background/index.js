// LivingOS background worker: tracking, focus sessions, the gate, Google Calendar.
import * as calendar from './calendar.js'
import * as focus from './focus.js'
import * as gate from './gate.js'
import * as nudge from './nudge.js'
import { run } from './queue.js'
import { setupIdle, sync } from './tracker.js'

const CHECKPOINT = 'checkpoint'

// Listeners are registered at the top level so Chrome finds them when it wakes the worker.
chrome.tabs.onActivated.addListener(() => run(sync, 'sync'))
chrome.tabs.onRemoved.addListener(() => run(sync, 'sync'))
chrome.windows.onFocusChanged.addListener(() => run(sync, 'sync'))
chrome.idle.onStateChanged.addListener(() => run(sync, 'sync'))
chrome.tabs.onUpdated.addListener((_id, change, tab) => {
  if (tab.active && (change.url || change.audible !== undefined)) run(sync, 'sync')
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === CHECKPOINT) {
    run(sync, 'sync')
    run(focus.checkpoint, 'focus checkpoint')
    run(gate.sweep, 'pass sweep')
    run(() => nudge.check(), 'nudge')
  } else if (alarm.name === calendar.ALARM) {
    calendar.sync()
  } else if (gate.isPassAlarm(alarm.name)) {
    run(() => gate.endPass(gate.passAlarmDomain(alarm.name), 'expired'), 'pass end')
  }
})

chrome.notifications?.onClicked.addListener((id) => run(() => nudge.clicked(id), 'nudge click'))

async function ensureCheckpoint() {
  const alarm = await chrome.alarms.get(CHECKPOINT)
  if (!alarm) await chrome.alarms.create(CHECKPOINT, { periodInMinutes: 0.5 })
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  setupIdle()
  ensureCheckpoint()
  calendar.ensureAlarm()
  run(() => gate.rebuildRules(), 'rules')
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html#/setup') })
})

chrome.runtime.onStartup.addListener(() => {
  setupIdle()
  ensureCheckpoint()
  calendar.ensureAlarm()
  // Time from before Chrome closed wasn't watched.
  run(() => chrome.storage.local.set({ session: null }), 'startup')
  run(focus.checkpoint, 'focus checkpoint')
  run(gate.sweep, 'pass sweep')
  run(() => gate.rebuildRules(), 'rules')
})

// Settings changes (sites added or removed, a loosening that came due) rebuild the rules.
// A changed task list goes to Google Calendar.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return
  if ('settings' in changes || 'pending' in changes) run(() => gate.rebuildRules(), 'rules')
  if ('tasks' in changes) calendar.tasksChanged(changes.tasks.oldValue, changes.tasks.newValue)
})

const handlers = {
  'focus:start': ({ taskId }) => focus.start(taskId),
  'focus:pause': () => focus.pause(),
  'focus:resume': () => focus.resume(),
  'focus:end': () => focus.end(),
  'pass:start': (msg) => gate.startPass(msg),
  'pass:end': ({ domain }) => gate.endPass(domain, 'ended'),
  'gate:log': ({ field }) => gate.logGate(field),
  // Calendar work runs on its own queue; these return at once and the page watches storage.
  'gcal:connect': () => calendar.connect(),
  'gcal:sync': ({ soon }) => (soon ? calendar.syncSoon() : calendar.sync()),
  'gcal:disconnect': () => void calendar.disconnect(),
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const handler = handlers[msg?.type]
  if (!handler) return false
  run(() => handler(msg), msg.type)
    .then((result) => reply(result ?? { ok: true }))
    .catch((error) => reply({ ok: false, reason: String(error?.message ?? error) }))
  return true
})

ensureCheckpoint()
