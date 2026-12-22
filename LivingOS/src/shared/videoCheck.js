// Whether a video fits the task: what Gemini is asked, reading its answer, and the per-task cache.
// Pure: the background (background/gemini.js) sends the request and keeps the cache in local `videoChecks`.

export const CACHE_MAX = 300
const CACHE_MS = 7 * 86_400_000
const NOTES_MAX = 300
const REASON_MAX = 100

const SYSTEM = [
  'You decide whether a YouTube video is part of doing one task.',
  'related is true only when the video teaches, explains, demonstrates or is source material for this task.',
  'It is false for entertainment, music, vlogs, reactions, news, or a different subject.',
  'Give the reason in at most 12 plain words.',
].join(' ')

// The generateContent body: the task (title, the start of its notes, the next step) and the video.
export function videoRequest({ task, nextStep, title, channel }) {
  const lines = [
    `Task: ${task.title}`,
    task.notes ? `Notes: ${String(task.notes).slice(0, NOTES_MAX)}` : null,
    nextStep ? `Next step: ${nextStep}` : null,
    `Video title: ${title}`,
    channel ? `Channel: ${channel}` : null,
  ].filter(Boolean)
  return {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: lines.join('\n') }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: { related: { type: 'BOOLEAN' }, reason: { type: 'STRING' } },
        required: ['related', 'reason'],
      },
    },
  }
}

// { related, reason } from a generateContent response, or null for anything else (blocked, empty, not JSON).
export function readVerdict(response) {
  const text = response?.candidates?.[0]?.content?.parts?.[0]?.text
  if (typeof text !== 'string') return null
  let out
  try {
    out = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof out?.related !== 'boolean') return null
  return { related: out.related, reason: typeof out.reason === 'string' ? out.reason.trim().slice(0, REASON_MAX) : '' }
}

const fresh = (e, now) => now - e.at < CACHE_MS

// The cached verdict for this task and video, if it's under 7 days old.
export function cacheFind(cache, taskId, videoId, now) {
  return (cache ?? []).find((e) => e.taskId === taskId && e.videoId === videoId && fresh(e, now)) ?? null
}

// Adds (or replaces) one verdict; keeps the newest 300 and drops any older than 7 days.
// entry: { taskId, videoId, related, reason, at, why? }
export function cacheAdd(cache, entry, now) {
  const kept = (cache ?? []).filter((e) => fresh(e, now) && !(e.taskId === entry.taskId && e.videoId === entry.videoId))
  return [...kept, entry].slice(-CACHE_MAX)
}
