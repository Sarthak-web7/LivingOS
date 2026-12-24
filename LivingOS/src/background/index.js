// LivingOS background worker: productive time and the site stopwatch, the gate, Google Calendar.
import * as calendar from './calendar.js'
import * as chat from './chat.js'
import * as counter from './counter.js'
import * as gate from './gate.js'
import * as gemini from './gemini.js'
import { endFocusMode } from './migrate.js'
import * as notify from './notify.js'
import { run } from './queue.js'

const CHECKPOINT = 'checkpoint'

// Listeners are registered at the top level so Chrome finds them when it wakes the worker.
// Each one ends by checking the limit: the time it just wrote may have used it up.
const withLimit = (work) => async () => {
  const result = await work()
  await gate.sweepLimit()
  return result
}
const tick = () => run(withLimit(counter.tick), 'tick')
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
    run(gate.sweep, 'pass sweep')
    run(gate.sweepLocks, 'locks')
    tick()
  } else if (alarm.name === calendar.ALARM) {
    calendar.sync()
  } else if (gate.isPassAlarm(alarm.name)) {
    run(() => gate.endPass(gate.passAlarmDomain(alarm.name), 'expired'), 'pass end')
  }
})

// The pin icon (or its shortcut): the panel over the page, see-through like the island. Where no script of
// ours runs (Chrome's own pages, the Web Store, a tab from before an update), the ordinary popup.
// It's set for that tab alone, so its next press opens it directly, until the tab goes to another page.
async function openPlainPopup(tab) {
  await chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' })
  await chrome.action.openPopup({ windowId: tab.windowId })
}
chrome.action.onClicked.addListener((tab) =>
  chrome.tabs
    .sendMessage(tab.id, { type: 'panel' }, { frameId: 0 })
    .catch(() => openPlainPopup(tab))
    .catch((error) => console.warn('LivingOS: popup', error)),
)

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
  run(gate.sweep, 'pass sweep')
  run(gate.sweepLocks, 'locks')
  tick()
  run(() => gate.rebuildRules(), 'rules')
})

// Settings changes (sites added or removed, a loosening that came due) rebuild the rules.
// A changed task list goes to Google Calendar. Either one, or a Gemini key, changes what the islands show.
// (Never on 'track' or 'timer': a tick writes those itself.)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return
  if ('settings' in changes || 'pending' in changes) run(() => gate.rebuildRules(), 'rules')
  if ('tasks' in changes) calendar.tasksChanged(changes.tasks.oldValue, changes.tasks.newValue)
  if ('tasks' in changes) run(gate.sweepLocks, 'locks') // a lock turned on mid-block applies at once
  if ('tasks' in changes || 'settings' in changes || 'ai' in changes) tick()
})

const handlers = {
  // From the pages' content scripts: heartbeats (the reply carries the island's view) and island presses.
  engage: (msg, sender) => withLimit(() => counter.beat(msg, sender))(),
  'island:act': async (msg, sender) => {
    if (msg.action !== 'visit') return counter.act(msg, sender)
    const r = await gate.startVisit(sender.tab?.url ?? '', msg.taskId)
    await counter.tick()
    return r
  },
  // The popup's "Watch for": the same visit, for the tab it was opened over.
  'visit:start': async ({ url, taskId }) => {
    const r = await gate.startVisit(url, taskId)
    await counter.tick()
    return r
  },
  // The popup: whether × hid the island in its tab, and Show to bring it back.
  'overlay:hidden': (msg) => counter.overlayHidden(msg),
  'overlay:show': (msg) => counter.showOverlay(msg),
  // From the dashboard's notifications list: the same presses as the island's (note, drift, review), and seen.
  'notice:act': (msg) => counter.notice(msg),
  'timer:start': ({ taskId }) => counter.timer('start', taskId),
  'timer:pause': () => counter.timer('pause'),
  'timer:resume': () => counter.timer('resume'),
  'timer:stop': () => counter.timer('stop'),
  'pass:start': (msg) => gate.startPass(msg),
  'start:begin': (msg) => counter.startBegin(msg), // "Start 2 minutes" on the gate
  'pass:end': ({ domain }) => gate.endPass(domain, 'ended'),
  'pass:toBreak': ({ domain }) => gate.endPass(domain, 'break'), // "Take a break instead", "Scrolling"
  'gate:log': ({ field }) => gate.logGate(field),
  'gate:worth': ({ domain, answer }) => gate.logWorth(domain, answer),
  // A task pass's video check: "It's for <task>" with a reason.
  'video:override': (msg) => gemini.overrideVideo(msg),
  // Calendar work runs on its own queue; these return at once and the page watches storage.
  'gcal:connect': () => calendar.connect(),
  'gcal:sync': ({ soon }) => (soon ? calendar.syncSoon() : calendar.sync()),
  'gcal:disconnect': () => void calendar.disconnect(),
}

// Answered outside the queue: a Gemini call can take seconds and mustn't hold up the ticks. They queue
// their own writes.
const direct = {
  'panel:blocked': async (_msg, sender) => openPlainPopup(sender.tab), // the page refused the panel's frame
  'video:check': (msg) => gemini.checkVideo(msg),
  // The overlay's chat: what was said lately, a new message, and taking the last change back.
  'chat:turns': () => chat.turns(),
  'chat:say': (msg) => chat.say(msg),
  'chat:undo': (msg) => chat.undo(msg),
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const now = direct[msg?.type]
  if (now) {
    now(msg, sender)
      .then((result) => reply(result ?? { ok: true }))
      .catch((error) => reply({ ok: false, reason: String(error?.message ?? error) }))
    return true
  }
  const handler = handlers[msg?.type]
  if (!handler) return false
  run(() => handler(msg, sender), msg.type)
    .then((result) => reply(result ?? { ok: true }))
    .catch((error) => reply({ ok: false, reason: String(error?.message ?? error) }))
  return true
})

ensureCheckpoint()
