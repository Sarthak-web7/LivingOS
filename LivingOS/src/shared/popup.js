// The toolbar popup's view, worked out from storage and the tab it was opened over. Pure: the page
// (src/popup/) draws it. It reminds you of the next tasks today, and, being the one place that can act on
// the tab you're on from outside it, says what this page counts as and what it could count as.
import { estimate } from './format.js'
import { limitLeftSec } from './gateFlow.js'
import { blockLength, blockOf, isUntimed, minLabel, saidLater } from './plan.js'
import { classify, heldSeconds, taskPassesOf } from './productive.js'
import { hostOf, matchDomain } from './sites.js'
import { distractedSeconds, taskToday } from './store.js'
import { todayTasks } from './tasks.js'
import { siteDomain, siteMatch } from './tasksites.js'

const NO_TRACK = { pins: {}, active: null, paused: null, hop: null }
const REMIND = 3

const kindOf = (url, { tasks, settings, passes, track, today, now, nowMin }) =>
  classify(url, track ?? NO_TRACK, { tasks, sites: settings.sites, today, now, nowMin, taskPasses: taskPassesOf(passes, now) })

// Today's next three open tasks: the one on the timer first, then the block on now, then what's coming, then
// the ones you said you'd do later.
//   rows     { task, at: '15:00 – 16:00' or 'Untimed', when: 'in 25m', '20m left' or 'Later', timer: 'on' | 'paused' | null,
//            seconds: its time today with the timer's running stretch, openUrl: where its work happens,
//            for a task with a site that isn't this page }
//   more     how many are left out, all later today
//   missed   how many open ones have their block behind them
//   planned  whether today has any task at all, done ones included
export function reminders({ tasks, timer, day, track, settings, today, now, nowMin, url }) {
  const all = todayTasks(tasks, today)
  const timed = timer ? tasks.find((t) => t.id === timer.taskId) : null
  const rest = all.filter((t) => !t.done && t.id !== timed?.id)
  const over = (t) => t.start && blockOf(t).end <= nowMin
  const list = [...(timed ? [timed] : []), ...rest.filter((t) => !over(t) && !saidLater(t)), ...rest.filter(saidLater)]
  const row = (task) => {
    const block = task.day === today ? blockOf(task) : null
    const site = (task.sites ?? []).find((x) => !matchDomain(siteDomain(x), settings.sites))
    let when = ''
    if (saidLater(task)) when = 'Later'
    else if (block && nowMin < block.start) when = `in ${estimate(block.start - nowMin)}`
    else if (block && nowMin < block.end) when = blockLength(block.start, block.end, nowMin)
    return {
      task,
      at: block ? `${minLabel(block.start)} – ${minLabel(block.end)}` : isUntimed(task) ? 'Untimed' : '',
      when,
      timer: task === timed ? (timer.runningSince ? 'on' : 'paused') : null,
      seconds: taskToday(day, timer, task.id, now) + heldSeconds(track, task.id),
      openUrl: site && siteMatch(url ?? '', site) < 0 ? `https://${site}` : null,
    }
  }
  return { rows: list.slice(0, REMIND).map(row), more: Math.max(0, list.length - REMIND), missed: rest.filter((t) => over(t) && !saidLater(t)).length, planned: all.length > 0 }
}

// This page, or null where there's nothing to say (a new tab, a Chrome page, or
// any page that isn't listed while a timer runs the show).
//   kind  'pass' (a listed site with a pass), 'limit' (a listed site), 'task' or 'other'
//   can   what a pick from its list does: 'count' (add the site to a task), 'visit' (YouTube, for a
//         task: a task pass) or null
export function pageRow(s) {
  const { tasks, timer, settings, passes, day, track, now, url } = s
  const host = hostOf(url ?? '')
  if (!host) return null
  const title = (id) => tasks.find((t) => t.id === id)?.title ?? 'a task'
  const listed = matchDomain(host, settings.sites)
  if (listed) {
    const pass = passes[listed]?.end > now ? passes[listed] : null
    if (pass) return { kind: 'pass', host, domain: listed, end: pass.end, forTask: pass.method === 'task' ? title(pass.taskId) : null, can: null }
    return { kind: 'limit', host, domain: listed, leftSec: limitLeftSec(settings.budgetMin, distractedSeconds(day)), can: listed === 'youtube.com' ? 'visit' : null }
  }
  if (timer) return null
  const page = kindOf(url, s)
  if (page.kind === 'task' || page.kind === 'helper') return { kind: 'task', host, domain: host, title: title(page.taskId), paused: Boolean(track?.paused), can: null }
  return { kind: 'other', host, domain: host, can: 'count' }
}

// Counts `domain` for task `id`: on its sites, and on those of every open session when it's repeated.
export function withSite(tasks, id, domain) {
  const series = tasks.find((t) => t.id === id)?.series
  const hit = (t) => t.id === id || (series && t.series === series && !t.done)
  return tasks.map((t) => (hit(t) && !(t.sites ?? []).includes(domain) ? { ...t, sites: [...(t.sites ?? []), domain] } : t))
}

// Takes it off again (Undo), from the same tasks.
export function withoutSite(tasks, id, domain) {
  const series = tasks.find((t) => t.id === id)?.series
  const hit = (t) => t.id === id || (series && t.series === series && !t.done)
  return tasks.map((t) => (hit(t) ? { ...t, sites: (t.sites ?? []).filter((x) => x !== domain) } : t))
}
