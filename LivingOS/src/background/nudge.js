// Two nudges a day, as system notifications, for when no new tab is open to ask:
// in the morning, plan the day; two hours before it ends, cross out today on each deadline.
// Runs from the 30 s checkpoint. `nudged` in storage holds the day each one was last sent.
import { dayKey } from '../shared/dates.js'
import { ritualDue, saveRitual, toCross } from '../shared/ritual.js'
import { getSettings } from '../shared/settings.js'
import { daysLeft, leftText } from '../shared/tally.js'
import { getTasks, todayTasks } from '../shared/tasks.js'

export const PLAN_ID = 'livingos-plan'
export const TALLY_ID = 'livingos-tally'

function notify(id, title, message) {
  return chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title,
    message,
    priority: 1,
  })
}

export async function check(now = Date.now()) {
  if (!chrome.notifications) return
  const settings = await getSettings()
  const { ritual = {}, nudged = {} } = await chrome.storage.local.get(['ritual', 'nudged'])
  const tasks = await getTasks()
  const today = dayKey(now)
  const due = ritualDue({ ritual, settings, tasks, now, today })
  const sent = { ...nudged }
  const outbox = []

  if (due.plan && nudged.plan !== today) {
    const loose = todayTasks(tasks, today).filter((t) => !t.done && !t.start).length
    outbox.push([
      PLAN_ID,
      'Plan your day',
      loose ? `${loose} ${loose === 1 ? 'task has' : 'tasks have'} no time yet. Give each one a place in your day.` : 'Give today a shape before it gets away.',
    ])
    sent.plan = today
  }

  if (due.tally && nudged.tally !== today) {
    const list = toCross(tasks, today)
    const more = list.length > 1 ? ` ${list.length} deadlines to mark.` : ''
    outbox.push([TALLY_ID, 'Cross out today', `${list[0].title}: ${leftText(daysLeft(list[0], today)).toLowerCase()}.${more}`])
    sent.tally = today
  }

  if (!outbox.length) return
  // Marked as sent first: if the system refuses notifications, this doesn't retry every 30 s.
  await chrome.storage.local.set({ nudged: sent })
  for (const [id, title, message] of outbox) {
    await notify(id, title, message).catch((error) => console.warn('[LivingOS] notification refused:', error))
  }
}

// A click opens the planner, or the new tab with the tally in front.
export async function clicked(id) {
  if (id !== PLAN_ID && id !== TALLY_ID) return
  chrome.notifications.clear(id)
  if (id === PLAN_ID) await saveRitual({ planSeen: dayKey() })
  await chrome.tabs.create({ url: chrome.runtime.getURL(id === PLAN_ID ? 'newtab.html#/plan' : 'newtab.html#/?tally=1') })
}
