// "Worth it?": asked when a break ends. The answers (local key `worth`) come back on the next card
// for that site, in your own words: "Last 4 breaks here: 3 not worth it".

const KEEP = 50
const RECENT = 5
const MIN_ANSWERS = 3

// `entry` = { at, domain, answer: 'yes' | 'meh' | 'no' }. Newest last.
export function addWorth(list, entry) {
  return [...(list ?? []), entry].slice(-KEEP)
}

// The card's verdict line for `domain`, from its last up to 5 answers; null with fewer than 3 or no "no".
export function worthLine(list, domain) {
  const recent = (list ?? []).filter((e) => e.domain === domain).slice(-RECENT)
  const no = recent.filter((e) => e.answer === 'no').length
  if (recent.length < MIN_ANSWERS || !no) return null
  return `Last ${recent.length} breaks here: ${no} not worth it`
}
