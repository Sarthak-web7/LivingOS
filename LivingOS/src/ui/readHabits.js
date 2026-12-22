// Reads the last week of Chrome history for setup (shared/habits.js says what it means). Everything stays
// in this page: only counts for sites on the two built-in lists come out, and nothing is stored or sent.
import { habitsOf, knownSite, WEEK_MS } from '../shared/habits.js'
import { hostOf } from '../shared/sites.js'

const MAX_PAGES = 5000

export async function readHabits(now = Date.now()) {
  try {
    const pages = await chrome.history.search({ text: '', startTime: now - WEEK_MS, maxResults: MAX_PAGES })
    const known = pages.map((p) => ({ page: p, domain: knownSite(hostOf(p.url)) })).filter((k) => k.domain)
    const visits = await Promise.all(
      known.map(async ({ page, domain }) => {
        // One visit ever: the page already says when. More: ask for each.
        if (page.visitCount === 1) return [{ domain, at: page.lastVisitTime }]
        return (await chrome.history.getVisits({ url: page.url })).map((v) => ({ domain, at: v.visitTime }))
      }),
    )
    return habitsOf(visits.flat(), now)
  } catch {
    return {} // no history to read: setup offers its usual list
  }
}
