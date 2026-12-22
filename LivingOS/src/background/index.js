// LivingOS background worker: productive time and the site stopwatch, the gate, Google Calendar.
import * as calendar from './calendar.js'
import * as counter from './counter.js'
import * as gate from './gate.js'
import { endFocusMode } from './migrate.js'
import * as notify from './notify.js'
import { run } from './queue.js'

const CHECKPOINT = 'checkpoint'

// Listeners are registered at the top level so Chrome finds them when it wakes the worker.
const tick = () => run(counter.tick, 'tick')
chrome.tabs.onActivated.addListener(tick)
chrome.windows.onFocusChanged.addListener(tick)
chrome.idle.onStateChanged.addListener(tick)
chrome.tabs.onRemoved.addListener((tabId) => run(() => counter.tabClosed(tabId), 'tab closed'))
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  // A page loading in the tab: its old heartbeats no longer describe it.
  if (change.status === 'loading') run(() => counter.tabLoading(tabId), 'tab loading')
  if (tab.active && (change.url || change.audible !== undefined)) tick()
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === CHECKPOINT) {
    tick()
    run(gate.sweep, 'pass sweep')
  } else if (alarm.name === calendar.ALARM) {
    calendar.sync()
  } else if (gate.isPassAlarm(alarm.name)) {
    run(() => gate.endPass(gate.passAlarmDomain(alarm.name), 'expired'), 'pass end')
  }
})

// Windows notifications (a block about to start, the review, plan, tally): a click opens what the list would.
chrome.notifications?.onClicked.addListener((id) => run(() => notify.clicked(id), 'notification click'))

async function ensureCheckpoint() {
  const alarm = await chrome.alarms.get(CHECKPOINT)
  if (!alarm) await chrome.alarms.create(CHECKPOINT, { periodInMinutes: 0.5 })
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  counter.setupIdle()
  run(() => endFocusMode(), 'end focus mode')
  ensureCheckpoint()
  calendar.ensureAlarm()
  run(() => gate.rebuildRules(), 'rules')
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html#/setup') })
})

chrome.runtime.onStartup.addListener(() => {
  counter.setupIdle()
  ensureCheckpoint()
  calendar.ensureAlarm()
  run(counter.startup, 'startup')
  tick()
  run(gate.sweep, 'pass sweep')
  run(() => gate.rebuildRules(), 'rules')
})

// Settings changes (sites added or removed, a loosening that came due) rebuild the rules.
// A changed task list goes to Google Calendar. Either one changes what the islands show.
// (Never on 'track' or 'timer': a tick writes those itself.)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return
  if ('settings' in changes || 'pending' in changes) run(() => gate.rebuildRules(), 'rules')
  if ('tasks' in changes) calendar.tasksChanged(changes.tasks.oldValue, changes.tasks.newValue)
  if ('tasks' in changes || 'settings' in changes) tick()
})

const handlers = {
  // From the pages' content scripts: heartbeats (the reply carries the island's view) and island presses.
  engage: (msg, sender) => counter.beat(msg, sender),
  'island:act': (msg, sender) => counter.act(msg, sender),
  // From the dashboard's notifications list: the same presses as the island's (note, drift, review), and seen.
  'notice:act': (msg) => counter.notice(msg),
  'timer:start': ({ taskId }) => counter.timer('start', taskId),
  'timer:pause': () => counter.timer('pause'),
  'timer:resume': () => counter.timer('resume'),
  'timer:stop': () => counter.timer('stop'),
  'pass:start': (msg) => gate.startPass(msg),
  'pass:end': ({ domain }) => gate.endPass(domain, 'ended'),
  'gate:log': ({ field }) => gate.logGate(field),
  // Calendar work runs on its own queue; these return at once and the page watches storage.
  'gcal:connect': () => calendar.connect(),
  'gcal:sync': ({ soon }) => (soon ? calendar.syncSoon() : calendar.sync()),
  'gcal:disconnect': () => void calendar.disconnect(),
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const handler = handlers[msg?.type]
  if (!handler) return false
  run(() => handler(msg, sender), msg.type)
    .then((result) => reply(result ?? { ok: true }))
    .catch((error) => reply({ ok: false, reason: String(error?.message ?? error) }))
  return true
})

ensureCheckpoint()
