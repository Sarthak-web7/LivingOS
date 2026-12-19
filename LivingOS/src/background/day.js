// Read-modify-write of a day record ('day:YYYY-MM-DD'). Call only from inside run().
import { dayKey, secOfDay } from '../shared/dates.js'
import { dayStoreKey, normalizeDay } from '../shared/store.js'

export async function updateDay(change, key = dayKey()) {
  const storeKey = dayStoreKey(key)
  const result = await chrome.storage.local.get(storeKey)
  const day = normalizeDay(result[storeKey])
  change(day)
  await chrome.storage.local.set({ [storeKey]: day })
  return day
}

// Adds [startMs, endMs) of `kind` to the day's segments, merging with the last one
// when it is the same kind and touches it. Spans that cross midnight are cut at midnight.
export function addSegment(day, startMs, endMs, kind) {
  const end = secOfDay(endMs)
  const start = Math.max(0, end - Math.round((endMs - startMs) / 1000))
  if (end - start < 1) return 0
  const same = [...day.segs].reverse().find((s) => s[2] === kind)
  if (same && same[1] >= start - 2 && same[1] <= end) {
    same[1] = end
  } else {
    day.segs.push([start, end, kind])
  }
  return end - start
}
