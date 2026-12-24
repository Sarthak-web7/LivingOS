// How the new tab looks: what shows around the search box, and where suggestions come from.
// Kept apart from settings: these are looks, so they change right away (no "tomorrow" rule).
import { pushRecent } from './omnibox.js'
import { LOOK_DEFAULTS } from './wallpaper.js'

export const NTP_DEFAULTS = {
  bookmarks: true, // the bookmarks bar across the top
  header: 'greeting', // greeting | clock | none
  name: '', // for the greeting; kept by "Reset to default"
  plan: true, // under the search: today's schedule, top to bottom
  deadlines: true, // beside the schedule: top-priority tallies, then the other deadlines
  sites: true, // beside the search: focused and distracted time
  googleSuggest: true,
  historySuggest: true,
  newTab: false,
  // The photo behind the new tab ('none' | 'upload' | a built-in id) and how it and the glass look.
  wallpaper: 'none',
  uploadedAt: 0,
  ...LOOK_DEFAULTS,
}

export function withNtpDefaults(ntp) {
  return { ...NTP_DEFAULTS, ...(ntp || {}) }
}

export async function saveNtp(patch) {
  const { ntp } = await chrome.storage.local.get('ntp')
  await chrome.storage.local.set({ ntp: { ...withNtpDefaults(ntp), ...patch } })
}

export async function rememberSearch(query) {
  const { recentSearches = [] } = await chrome.storage.local.get('recentSearches')
  await chrome.storage.local.set({ recentSearches: pushRecent(recentSearches, query) })
}

// Forgets them all, and gives them back for Undo.
export async function clearSearches() {
  const { recentSearches = [] } = await chrome.storage.local.get('recentSearches')
  await chrome.storage.local.set({ recentSearches: [] })
  return recentSearches
}

export const restoreSearches = (list) => chrome.storage.local.set({ recentSearches: list })

export async function forgetSearch(query) {
  const { recentSearches = [] } = await chrome.storage.local.get('recentSearches')
  await chrome.storage.local.set({ recentSearches: recentSearches.filter((q) => q !== query) })
}
