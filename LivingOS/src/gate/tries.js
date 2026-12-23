// Fights spent per visit, in session storage: { attempts: { [domain]: { used, at } } } (gateFlow.js counts them).
import { useEffect, useState } from 'react'
import { fightsLeft, triesOf, triesUsed } from '../shared/gateFlow.js'

// Spends one. False when none were left.
export async function spendTry(domain, allowed) {
  const { attempts = {} } = await chrome.storage.session.get('attempts')
  const now = Date.now()
  if (!fightsLeft(attempts[domain], allowed, now)) return false
  attempts[domain] = { used: triesUsed(attempts[domain], now) + 1, at: now }
  await chrome.storage.session.set({ attempts })
  return true
}

// This site's entry, kept live: a gate in another tab spends the same ones. Null until it's read.
export function useTries(domain) {
  const [tries, setTries] = useState(null)
  useEffect(() => {
    if (!domain) return
    const read = async () => setTries(triesOf((await chrome.storage.session.get('attempts')).attempts, domain))
    const onChanged = (changes, area) => {
      if (area === 'session' && 'attempts' in changes) read()
    }
    read()
    chrome.storage.onChanged.addListener(onChanged)
    return () => chrome.storage.onChanged.removeListener(onChanged)
  }, [domain])
  return tries
}
