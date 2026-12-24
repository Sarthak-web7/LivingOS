// The Time page's right-click menus, as rows (menu.js), and the numbers it can copy.
import { duration } from './format.js'
import { grouped } from './menu.js'
import { keysOf } from './shortcuts.js'
import { siteName } from './sites.js'

// For a site in the list. `kind` is 'd' (on the daily limit), 'f' (a task's) or 'n'; `tasks` are today's open
// ones; `used` is whether the limit has run out, so adding a site shuts it at once. Taking a site off
// again waits for tomorrow, so adding one asks, by opening a row that says so.
export function siteMenu({ host, kind, tasks, used }) {
  const listed = kind === 'd'
  return grouped(
    [{ id: 'open', label: `Open ${siteName(host)}` }],
    listed
      ? [{ id: 'settings', label: 'Change daily limit…' }]
      : [
          { id: 'count', label: 'Count for', disabled: !tasks.length, items: tasks.map((t) => ({ id: 'count', arg: t.id, label: t.title, checked: (t.sites ?? []).includes(host) })) },
          kind === 'n' && { id: 'limit', label: 'Add to daily limit', items: [{ id: 'limit', label: used ? 'Add it, it shuts until tomorrow' : 'Add it, it can come off tomorrow' }] },
        ],
    [{ id: 'copy', label: 'Copy address' }],
  )
}

// For a day in the week, month or year.
export const dayCellMenu = () => grouped([{ id: 'open-day', label: 'Open day' }, { id: 'show', label: 'Show in Plan' }], [{ id: 'numbers', label: 'Copy numbers' }])

// The page's own rows in its menu. `range` is 'day' | 'week' | 'month' | 'year'.
export const rangeGroups = ({ range, atToday, atEnd }) => [
  [
    { id: 'today', label: 'Today', keys: keysOf('today', 'time'), disabled: atToday },
    { id: 'prev', label: `Previous ${range}`, keys: keysOf('prev', 'time') },
    { id: 'next', label: `Next ${range}`, keys: keysOf('next', 'time'), disabled: atEnd },
  ],
  [{ id: 'numbers', label: 'Copy numbers' }],
]

// A day's or a range's numbers as text, to paste somewhere. Times in seconds.
export function numbersText({ title, focus, distracted, limit, done, count }) {
  return [title, `Productive ${duration(focus)}`, `Distracted ${duration(distracted)} of ${duration(limit)} limit`, count > 0 && `Tasks done ${done} of ${count}`].filter(Boolean).join('\n')
}
