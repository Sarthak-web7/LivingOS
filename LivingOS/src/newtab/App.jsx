import { useEffect } from 'react'
import { send } from '../shared/store.js'
import { useData, useRoute } from '../ui/hooks.js'
import { Tips } from '../ui/Tips.jsx'
import { Home } from './Home.jsx'
import { Planner } from './Planner.jsx'
import { Setup } from './Setup.jsx'
import { Time } from './Time.jsx'

export function App() {
  const data = useData()
  const route = useRoute()

  // A new tab catches up on Google Calendar (the worker skips it if it synced in the last minute).
  useEffect(() => {
    send('gcal:sync', { soon: true }).catch(() => {})
  }, [])

  if (!data) return null
  return (
    <>
      <Page data={data} route={route} />
      <Tips />
    </>
  )
}

function Page({ data, route }) {
  if (!data.settings.setupDone || route === '/setup') return <Setup data={data} />
  if (route === '/plan') return <Planner data={data} />
  if (route === '/time') return <Time data={data} />
  // Settings is a panel on the new tab: the same Home, with it open.
  return <Home data={data} settingsOpen={route === '/settings'} />
}
