import { useEffect, useState } from 'react'

// Whether LivingOS is on Chrome's toolbar, checked every second so the page notices when you pin it.
export function usePinned() {
  const [pinned, setPinned] = useState(null)
  useEffect(() => {
    const read = () => chrome.action.getUserSettings().then((r) => setPinned(Boolean(r.isOnToolbar))).catch(() => {})
    read()
    const id = setInterval(read, 1000)
    return () => clearInterval(id)
  }, [])
  return pinned
}
