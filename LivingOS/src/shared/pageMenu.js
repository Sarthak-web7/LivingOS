// Right-click menus for the parts of the dashboard that aren't tasks, as rows (menu.js): the empty page, the
// numbers beside the search, the deadlines panel, a search suggestion and a notification.
import { grouped } from './menu.js'
import { timerRows } from './planMenu.js'
import { keysOf, PAGE_NAMES } from './shortcuts.js'

// The timer that's on, or the tasks it can be started for.
const timerGroup = (timer, startable, page) =>
  timer ? timerRows(timer, page) : [startable.length > 0 && { id: 'start', label: 'Start timer for', items: startRows(startable) }]

export const startRows = (tasks) => tasks.map((t) => ({ id: 'timer', arg: t.id, label: t.title, keys: t.start ?? 'Untimed' }))

const PARTS = [['bookmarks', 'Bookmarks bar'], ['sites', 'Productive time'], ['plan', 'Schedule'], ['deadlines', 'Top priority']]
const HEADERS = [['greeting', 'Greeting'], ['clock', 'Clock'], ['none', 'Nothing']]
const part = (ntp, [key, label]) => ({ id: 'part', arg: key, label, checked: Boolean(ntp[key]) })

// For the empty page. `undo` and `redo` name the step each would take, or null; `own` are the groups of the
// page itself.
export function pageMenu({ page, ntp, timer, startable, undo, redo, own = [] }) {
  const key = (id) => keysOf(id, page)
  return grouped(
    [{ id: 'new-task', label: 'New task…', keys: key('new-task') }, ...timerGroup(timer, startable, page)],
    [undo && { id: 'undo', label: `Undo ${undo}`, keys: key('undo') }, redo && { id: 'redo', label: `Redo ${redo}`, keys: key('redo') }],
    ...own,
    Object.entries(PAGE_NAMES).filter(([id]) => id !== page).map(([id, label]) => ({ id, label, keys: key(id) })),
    [
      { id: 'wallpaper', label: 'Next wallpaper', keys: key('wallpaper') },
      page === 'home'
        ? { id: 'show', label: 'Show', items: grouped(PARTS.map((p) => part(ntp, p)), HEADERS.map(([value, label]) => ({ id: 'header', arg: value, label, checked: ntp.header === value }))) }
        : part(ntp, PARTS[0]),
    ],
    [
      { id: 'customize', label: 'Customize…', keys: key('customize') },
      { id: 'settings', label: 'Settings…', keys: key('settings') },
      { id: 'shortcuts', label: 'Keyboard shortcuts', keys: key('shortcuts') },
    ],
  )
}

// What a note says once a part of the new tab is hidden or shown.
export const partName = (key) => PARTS.find(([k]) => k === key)[1]

const HIDE = { id: 'hide', label: 'Hide from new tab' }

// For the numbers beside the search. `task` is the timer's.
export function statsMenu({ timer, task, startable }) {
  return grouped(
    [{ id: 'time', label: 'Open Time', keys: keysOf('time', 'home') }, { id: 'settings', label: 'Change daily limit…' }],
    [...timerGroup(timer, startable, 'home'), timer && task && { id: 'edit', label: 'Edit task…' }],
    [HIDE],
  )
}

// For the panel of priorities and deadlines, beside its rows. `waiting` is how many marks tonight's tally waits for.
export const sideMenu = ({ waiting }) =>
  grouped([{ id: 'new-task', label: 'New task…', keys: keysOf('new-task', 'home') }, waiting > 0 && { id: 'tally', label: 'Cross out today…' }], [HIDE])

// For a row under the search (omnibox.js buildRows).
export function searchMenu(row) {
  const forget = row.kind === 'recent' && [{ id: 'forget', label: 'Remove', keys: 'Shift+Del' }, { id: 'forget-all', label: 'Clear recent searches' }]
  if (row.kind === 'task') return [{ id: 'open', label: 'Start timer', keys: 'Enter' }, { id: 'edit', label: 'Edit task…' }]
  if (row.kind === 'page') return [{ id: 'open', label: 'Open', keys: 'Enter' }]
  const page = row.kind === 'url'
  return grouped(
    [
      { id: 'open', label: page ? 'Open' : 'Search', keys: 'Enter' },
      { id: 'open-tab', label: page ? 'Open in new tab' : 'Search in new tab', keys: 'Alt+Enter' },
      { id: 'open-window', label: page ? 'Open in new window' : 'Search in new window' },
    ],
    [{ id: 'copy', label: page ? 'Copy link' : 'Copy' }],
    forget,
  )
}

const BLOCKS = { label: 'Turn off block reminders', patch: { remindBlocks: false }, said: 'Block reminders are off' }
const NOTICES = { label: 'Turn off limit and deadline notices', patch: { remindNotices: false }, said: 'Limit and deadline notices are off' }
const OFF = {
  soon: BLOCKS,
  late: BLOCKS,
  drift: { label: 'Turn off check-ins', patch: { driftMin: 0 }, said: 'Check-ins are off' },
  review: { label: 'Turn off the evening review', patch: { remindReview: false }, said: 'The evening review is off' },
  limit: NOTICES,
  budget: NOTICES,
  deadline: NOTICES,
}

// For a line of the notifications list. `act` is what its button says, or null; `task` whether its task is
// still there. Some kinds have no switch of their own. `patch` is what turning one off sets, `said` the note after.
export function noticeMenu({ kind, act, task }) {
  return grouped([act && { id: 'act', label: act }, task && { id: 'edit', label: 'Edit task…' }], [OFF[kind] && { id: 'off', ...OFF[kind] }, { id: 'settings', label: 'Reminder settings…' }])
}
