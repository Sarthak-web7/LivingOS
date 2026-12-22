// YouTube on a task pass, the rules without the page: each different video opened counts once and every
// 5th asks "Still on <task>, or scrolling?"; every 20 minutes of playing asks "Still on <task>?"; one
// "It's for <task>" per pass. `vp` lives in session storage (video.js) so a reload keeps the count.

export const HOP_EVERY = 5
export const STILL_MS = 1_200_000

export function freshPass(passStart) {
  return { passStart, ids: [], titles: [], overrideUsed: false, playMs: 0 }
}

// A stored vp belongs to the pass that's live now.
export function samePass(vp, passStart) {
  return Boolean(vp) && vp.passStart === passStart
}

export function openVideo(vp, id, title) {
  if (vp.ids.includes(id)) return { vp, ask: null }
  const next = { ...vp, ids: [...vp.ids, id], titles: [...vp.titles, title] }
  return { vp: next, ask: next.ids.length % HOP_EVERY === 0 ? 'hop' : null }
}

export function addPlay(vp, ms) {
  const playMs = vp.playMs + ms
  const crossed = Math.floor(playMs / STILL_MS) > Math.floor(vp.playMs / STILL_MS)
  return { vp: { ...vp, playMs }, ask: crossed ? 'still' : null }
}

export function useOverride(vp) {
  return { ...vp, overrideUsed: true }
}

// The video id on a /watch page, else null.
export function watchId(url) {
  try {
    const u = new URL(url)
    return u.pathname === '/watch' ? u.searchParams.get('v') || null : null
  } catch {
    return null
  }
}
