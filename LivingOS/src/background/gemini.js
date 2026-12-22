// Gemini, for one job: whether a video opened on a task pass is part of that task. The key comes from
// .env.local (VITE_GEMINI_KEY) and is put in at build; with no key every check is 'unknown' and the page
// asks you instead.
//
// Storage: local videoChecks (verdicts per task and video: shared/videoCheck.js)
import { dayKey } from '../shared/dates.js'
import { nextStepFor } from '../shared/gateFlow.js'
import { getTasks } from '../shared/tasks.js'
import { cacheAdd, cacheFind, readVerdict, videoRequest } from '../shared/videoCheck.js'
import { logGate } from './gate.js'
import { run } from './queue.js'

// The lite model: gemini-flash-latest (Gemini 3.8 Flash) took about 4 s per answer, so half the checks
// hit the 4 s limit; the lite one answers in about a second, with the same verdicts on the videos tried.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key='
const WHY_MAX = 200

// Vite writes the key in at build. Under node there is no import.meta.env, so there's no key.
function apiKey() {
  try {
    return import.meta.env.VITE_GEMINI_KEY ?? ''
  } catch {
    return ''
  }
}

// One generateContent call. null for no key, a network error, a non-2xx answer or the timeout.
export async function generate(body, { timeoutMs = 4000, key = apiKey() } = {}) {
  if (!key) return null
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), timeoutMs)
  try {
    const res = await fetch(ENDPOINT + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: abort.signal,
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

const UNKNOWN = { verdict: 'unknown', reason: '' }
const asVerdict = (e) => ({ verdict: e.related ? 'related' : 'unrelated', reason: e.reason ?? '' })

// Is this video part of the task? Asked once per task and video (cached for 7 days). Runs outside the
// worker's queue so a slow answer doesn't hold up the ticks; only its writes go through the queue.
export async function checkVideo({ taskId, videoId, title, channel }, { ask = generate } = {}) {
  const now = Date.now()
  const got = await chrome.storage.local.get(['videoChecks', 'nextSteps'])
  const cached = cacheFind(got.videoChecks, taskId, videoId, now)
  if (cached) return asVerdict(cached)
  const task = (await getTasks()).find((t) => t.id === taskId)
  const nextStep = nextStepFor(got.nextSteps, dayKey(now), taskId)
  const verdict = task && title ? readVerdict(await ask(videoRequest({ task, nextStep, title, channel }))) : null
  return run(async () => {
    if (!verdict) {
      await logGate('askedYou') // the page asks "Is this for <task>?"
      return UNKNOWN
    }
    const entry = { taskId, videoId, related: verdict.related, reason: verdict.reason, at: now }
    const { videoChecks } = await chrome.storage.local.get('videoChecks')
    await chrome.storage.local.set({ videoChecks: cacheAdd(videoChecks, entry, Date.now()) })
    await logGate('checked')
    if (!verdict.related) await logGate('blocked')
    return asVerdict(entry)
  }, 'video')
}

// "It's for <task>" with a reason: this video counts as part of the task from now on. The page allows it
// once per task pass. Call from inside run().
export async function overrideVideo({ taskId, videoId, why }) {
  const now = Date.now()
  const { videoChecks } = await chrome.storage.local.get('videoChecks')
  const had = cacheFind(videoChecks, taskId, videoId, now)
  const entry = { taskId, videoId, related: true, reason: had?.reason ?? '', at: now, why: String(why ?? '').trim().slice(0, WHY_MAX) }
  await chrome.storage.local.set({ videoChecks: cacheAdd(videoChecks, entry, now) })
  await logGate('overrides')
  return { ok: true }
}
