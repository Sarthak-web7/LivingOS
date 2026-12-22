// The toolbar popup's view, worked out from storage and the tab it was opened over. Pure: the page
// (src/popup/) draws it. The popup is the one place that can act on the tab you're on from outside it,
// so besides the task on now it says what this page counts as, and what it could count as.
import { limitLeftSec } from './gateFlow.js'
import { blockOf, minLabel, plannedSeconds } from './plan.js'
import { classify, heldSeconds, taskPassesOf } from './productive.js'
import { hostOf, matchDomain } from './sites.js'
import { distractedSeconds, taskToday } from './store.js'
import { nowAndNext } from './tasks.js'
import { siteDomain } from './tasksites.js'

const NO_TRACK = { pins: {}, active: null, paused: null, hop: null }

const kindOf = (url, { tasks, settings, passes, track, today, now, nowMin }) =>
  classify(url, track ?? NO_TRACK, { tasks, sites: settings.sites, today, now, nowMin, taskPasses: taskPassesOf(passes, now) })

// The big card: the timer's task, else the open task this page counts for, else the block on now or the
// first open task today. Null with nothing open.
//   mode     'timer' | 'timer-paused' | 'counting' | 'paused' | 'now' | 'next' | 'missed'
//   seconds  the task's time today, stacked; a running timer's includes this second
//   openUrl  where its work happens, for a task with a site that isn't this page
export function nowCard(s) {
  const { tasks, timer, day, track, today, now, nowMin, url } = s
  const page = kindOf(url, s)
  const pageTask = !timer && ['task', 'helper'].includes(page.kind) ? tasks.find((t) => t.id === page.taskId && !t.done) : null
  const task = pageTask ?? nowAndNext(tasks, timer, today, nowMin).now
  if (!task) return null
  const block = blockOf(task)
  let mode
  if (timer?.taskId === task.id) mode = timer.runningSince ? 'timer' : 'timer-paused'
  else if (pageTask) mode = track?.paused ? 'paused' : 'counting'
  else if (!block || nowMin < block.start) mode = 'next'
  else mode = nowMin < block.end ? 'now' : 'missed'
  const site = (task.sites ?? []).find((x) => !matchDomain(siteDomain(x), s.settings.sites))
  const planned = plannedSeconds(task)
  const seconds = taskToday(day, timer, task.id, now) + heldSeconds(track, task.id)
  return {
    task,
    mode,
    seconds,
    planned,
    share: planned ? Math.min(seconds / planned, 1) : 0,
    time: block && task.day === today ? `${minLabel(block.start)} – ${minLabel(block.end)}` : '',
    openUrl: site && !pageTask && !timer ? `https://${site}` : null,
  }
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
