import { useCallback, useEffect, useState } from 'react'
import { send } from '../shared/store.js'
import { useData, useRoute } from '../ui/hooks.js'
import { Tips } from '../ui/Tips.jsx'
import { Home } from './Home.jsx'
import { Planner } from './Planner.jsx'
import { Setup } from './Setup.jsx'
import { Shortcuts } from './Shortcuts.jsx'
import { Time } from './Time.jsx'

export function App() {
  const data = useData()
  const route = useRoute()

  // A new tab catches up on Google Calendar (the worker skips it if it synced in the last minute).
  useEffect(() => {
    send('gcal:sync', { soon: true }).catch(() => {})
  }, [])

  // Shift + right-click is for Chrome's own menu: no page hears of it.
  useEffect(() => {
    const onMenu = (e) => e.shiftKey && e.button === 2 && e.stopPropagation()
    addEventListener('contextmenu', onMenu, true)
    return () => removeEventListener('contextmenu', onMenu, true)
  }, [])

  const [keys, setKeys] = useState(false) // the list of keys
  const openKeys = useCallback(() => setKeys(true), [])

  if (!data) return null
  return (
    <>
      <Page data={data} route={route} onShortcuts={openKeys} />
      {keys && <Shortcuts page={PAGE_OF[route] ?? 'home'} onClose={() => setKeys(false)} />}
      <Tips />
    </>
  )
}

const PAGE_OF = { '/plan': 'plan', '/time': 'time' }

function Page({ data, route, onShortcuts }) {
  if (!data.settings.setupDone || route === '/setup') return <Setup data={data} />
  if (route === '/plan') return <Planner data={data} onShortcuts={onShortcuts} />
  if (route === '/time') return <Time data={data} onShortcuts={onShortcuts} />
  // Settings is a panel on the new tab: the same Home, with it open.
  return <Home data={data} settingsOpen={route === '/settings'} onShortcuts={onShortcuts} />
}
