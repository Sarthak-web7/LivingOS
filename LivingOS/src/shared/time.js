// Time helpers shared by the background script and the panel.

// The longest stretch of one session we trust. The background saves the running
// session at least once a minute, so a longer gap means the computer slept or
// Chrome was closed: that time wasn't really watched.
export const MAX_GAP_SECONDS = 120;

// Seconds the current session has been running (0 if there is none).
export function runningSeconds(session, now) {
  if (!session) return 0;
  const seconds = Math.floor((now - session.startedAt) / 1000);
  return Math.min(Math.max(seconds, 0), MAX_GAP_SECONDS);
}

// The two biggest units of a duration, as [value, unit] pairs.
// 754 -> [[12, 'm'], [34, 's']], 45 -> [[45, 's']], 3725 -> [[1, 'h'], [2, 'm']]
export function durationParts(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return [[h, 'h'], [m, 'm']];
  if (m > 0) return [[m, 'm'], [s, 's']];
  return [[s, 's']];
}

// 754 -> "12m 34s", 45 -> "45s", 3725 -> "1h 02m"
export function formatDuration(totalSeconds) {
  return durationParts(totalSeconds)
    .map(([value, unit], i) => `${i > 0 ? String(value).padStart(2, '0') : value}${unit}`)
    .join(' ');
}
