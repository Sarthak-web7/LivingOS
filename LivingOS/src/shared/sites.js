// Sites: turning URLs into domains, matching, and display names.

export const SUGGESTED_SITES = [
  'youtube.com',
  'instagram.com',
  'reddit.com',
  'x.com',
  'netflix.com',
  'twitch.tv',
  'tiktok.com',
  'facebook.com',
]

const NAMES = {
  'youtube.com': 'YouTube',
  'instagram.com': 'Instagram',
  'reddit.com': 'Reddit',
  'x.com': 'X',
  'twitter.com': 'X',
  'netflix.com': 'Netflix',
  'twitch.tv': 'Twitch',
  'tiktok.com': 'TikTok',
  'facebook.com': 'Facebook',
  'primevideo.com': 'Prime Video',
  'hotstar.com': 'Hotstar',
  'discord.com': 'Discord',
  'disneyplus.com': 'Disney+',
  'crunchyroll.com': 'Crunchyroll',
  'pinterest.com': 'Pinterest',
  'snapchat.com': 'Snapchat',
  'threads.com': 'Threads',
  '9gag.com': '9GAG',
  'tumblr.com': 'Tumblr',
  'quora.com': 'Quora',
}

export function siteName(domain) {
  return NAMES[domain] ?? domain
}

// ['youtube.com', 'x.com'] -> 'YouTube and X'; past three, 'YouTube, X and 2 more'. '' for none.
export function siteNames(domains) {
  const names = domains.map(siteName)
  if (names.length > 3) return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

// 'https://www.Reddit.com/r/x' -> 'reddit.com'. Returns '' when it isn't a host.
export function toDomain(input) {
  let text = String(input || '').trim().toLowerCase()
  if (!text) return ''
  if (!/^[a-z]+:\/\//.test(text)) text = `https://${text}`
  try {
    const host = new URL(text).hostname.replace(/^www\./, '')
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : ''
  } catch {
    return ''
  }
}

// Host of a page URL without 'www.', or '' for non-web pages.
export function hostOf(url) {
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return ''
    return u.hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function hostMatches(host, domain) {
  return host === domain || host.endsWith(`.${domain}`)
}

// The entry of `domains` that covers `host`, or null.
export function matchDomain(host, domains) {
  if (!host) return null
  return domains.find((d) => hostMatches(host, d)) ?? null
}

// Chrome's favicon cache (needs the "favicon" permission).
export function faviconUrl(domain, size = 32) {
  if (typeof chrome === 'undefined' || !chrome.runtime?.getURL) return ''
  const url = new URL(chrome.runtime.getURL('/_favicon/'))
  url.searchParams.set('pageUrl', `https://${domain}`)
  url.searchParams.set('size', String(size))
  return url.toString()
}

// The same cache, for a full page URL (a bookmark's own page, not just its site).
export function pageFaviconUrl(pageUrl, size = 32) {
  if (typeof chrome === 'undefined' || !chrome.runtime?.getURL) return ''
  const url = new URL(chrome.runtime.getURL('/_favicon/'))
  url.searchParams.set('pageUrl', pageUrl)
  url.searchParams.set('size', String(size))
  return url.toString()
}
