// Number formatting. All durations come in as seconds.

// 9600 -> '2h 40m', 2700 -> '45m', 20 -> '0m'
export function duration(seconds) {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`
  if (s > 0 && m === 0) return '<1m'
  return `${m}m`
}

// Minutes estimate -> '1h 30m', '45m'
export function estimate(min) {
  if (!min) return ''
  return duration(min * 60)
}

// 157 -> '2:37', 3725 -> '1:02:05'
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

// Date or ms -> '09:30'
export function hm(time) {
  return new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}
