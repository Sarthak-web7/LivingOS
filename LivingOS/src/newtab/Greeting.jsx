import { useEffect, useLayoutEffect, useState } from 'react'
import { fillGreeting, keepsGreeting, partOfDay, pickGreeting, readLast, writeLast } from '../shared/greeting.js'

const pick = (now, name, last) => ({ part: partOfDay(now), line: pickGreeting({ now, name, last }) })

// The line above the search: picked when the tab opens and kept while it's open. It picks again
// only when the line stops fitting: a new part of the day, a new day for the weekday line, or the
// name gone while the line can't do without it.
export function Greeting({ now, name = '' }) {
  const [held, setHeld] = useState(() => pick(now, name, readLast(localStorage)))
  const stale = !keepsGreeting(held, now, name)

  // Before paint, so a line that needs the name never shows without it.
  useLayoutEffect(() => {
    if (stale) setHeld((h) => pick(now, name, h.line))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stale])

  // Written here, not in the initializer: StrictMode runs that twice and keeps one of the picks.
  useEffect(() => {
    writeLast(localStorage, held.line)
  }, [held.line])

  return <h1 className="ntp-hello">{fillGreeting(held.line, name)}</h1>
}
