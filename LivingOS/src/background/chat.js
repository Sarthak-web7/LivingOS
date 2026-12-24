// "Tell LivingOS" in the overlay: sends your message to Gemini, does what it picked (shared/chat.js decides
// what that means) and answers with what really changed. Undo takes the last change back.
//
// Storage: session chat ([{ who: 'me' | 'it', text, at, id, undo: { before, added }, undone }]), gone when
// Chrome closes.
import { chatRequest, liveTurns, readPlan, TEXT_MAX, turnsView, workOut } from '../shared/chat.js'
import { dayKey } from '../shared/dates.js'
import { lockRefusal, lockText } from '../shared/lock.js'
import { getSettings } from '../shared/settings.js'
import { getDay } from '../shared/store.js'
import { getTasks, updateTasks } from '../shared/tasks.js'
import * as counter from './counter.js'
import { generate } from './gemini.js'
import { restDrift } from './notify.js'
import { run } from './queue.js'

const TIMEOUT_MS = 10_000
// Why nothing came back (gemini.js generate).
const FAILED = {
  none: 'I need a Gemini key to read this. Add yours in Settings, under AI.',
  key: 'Google turned down your Gemini key. Check it in Settings, under AI.',
  quota: 'Your Gemini key is out of requests for now. Nothing was changed, so try again later.',
  offline: "I couldn't reach Gemini. Nothing was changed, so try again.",
}
const LOST = "I didn't get that. Try naming the task."

const minuteOf = (ms) => (ms - new Date(ms).setHours(0, 0, 0, 0)) / 60000

async function readTurns(now) {
  const { chat } = await chrome.storage.session.get('chat')
  return liveTurns(chat, now)
}

async function writeTurns(turns) {
  await chrome.storage.session.set({ chat: turns })
  return { turns: turnsView(turns) }
}

// What the day looks like now.
async function look(now) {
  const today = dayKey(now)
  const [tasks, settings, day, got] = await Promise.all([getTasks(), getSettings(), getDay(today), chrome.storage.local.get(['timer', 'gcal', 'gcalBusy'])])
  return { tasks, settings, day, today, now, nowMin: minuteOf(now), timer: got.timer ?? null, busy: got.gcal?.connected ? (got.gcalBusy?.items ?? []) : [] }
}

export async function turns() {
  return { turns: turnsView(await readTurns(Date.now())) }
}

// Runs outside the worker's queue while Gemini thinks; then works the actions out on the tasks as they are
// by then, inside it.
export async function say({ text }, { ask = generate, timer = counter.timer } = {}) {
  const said = String(text ?? '').trim().slice(0, TEXT_MAX)
  if (!said) return turns()
  const at = Date.now()
  const { body, refs } = chatRequest({ text: said, turns: await readTurns(at), ...(await look(at)) })
  const response = await ask(body, { timeoutMs: TIMEOUT_MS })
  const failed = FAILED[response.failed]
  const plan = failed ? null : readPlan(response, refs)
  return run(async () => {
    const now = Date.now()
    const answer = { who: 'it', text: failed ?? (plan?.reply || LOST), at: now, id: crypto.randomUUID() }
    if (plan?.actions.length) {
      const r = workOut(plan.actions, await look(now))
      const changed = Object.keys(r.patches).length > 0 || r.added.length > 0
      if (changed) {
        await updateTasks((tasks) => [...tasks.map((t) => (r.patches[t.id] ? { ...t, ...r.patches[t.id] } : t)), ...r.added])
        answer.undo = { before: r.before, added: r.added.map((t) => t.id) }
      }
      if (r.quiet) await restDrift({ now, today: dayKey(now) })
      if (r.timer) await (typeof r.timer === 'string' ? timer(r.timer) : timer('start', r.timer.start))
      answer.text = r.lines.join('\n')
    }
    return writeTurns([...(await readTurns(now)), { who: 'me', text: said, at: now }, answer])
  }, 'chat')
}

// Puts back the fields the message changed and takes away the tasks it added. A locked block that has
// started since holds, as it does everywhere.
export function undo({ id }) {
  return run(async () => {
    const now = Date.now()
    const all = await readTurns(now)
    const turn = all.find((t) => t.id === id)
    if (!turn?.undo || turn.undone) return writeTurns(all)
    const { before, added } = turn.undo
    const tasks = await getTasks()
    const refused = tasks
      .map((t) => (before[t.id] ? [t, before[t.id]] : added.includes(t.id) ? [t, { locked: false }] : null))
      .filter(Boolean)
      .map(([t, fields]) => [t, lockRefusal(t, fields, dayKey(now), Math.floor(minuteOf(now)))])
      .find(([, no]) => no)
    if (refused) return writeTurns([...all, { who: 'it', text: `${refused[0].title}: ${lockText(refused[1])}`, at: now, id: crypto.randomUUID() }])
    await updateTasks((list) => list.filter((t) => !added.includes(t.id)).map((t) => (before[t.id] ? { ...t, ...before[t.id] } : t)))
    return writeTurns(all.map((t) => (t.id === id ? { ...t, undone: true } : t)))
  }, 'chat undo')
}
