import { useEffect, useState } from 'react'
import { MSG } from '../shared/messages.js'

export default function Popup() {
  const [pageTitle, setPageTitle] = useState(null)
  const [status, setStatus] = useState('')

  useEffect(() => {
    async function loadPageInfo() {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab?.id) return
      try {
        const info = await chrome.tabs.sendMessage(tab.id, { type: MSG.GET_PAGE_INFO })
        setPageTitle(info?.title ?? tab.title)
      } catch {
        // No content script on this page (e.g. chrome:// pages or the Web Store).
        setPageTitle(tab.title ?? 'Unavailable on this page')
      }
    }
    loadPageInfo()
  }, [])

  async function pingBackground() {
    const res = await chrome.runtime.sendMessage({ type: MSG.PING })
    setStatus(res?.ok ? `Background replied at ${new Date(res.at).toLocaleTimeString()}` : 'No reply')
  }

  return (
    <main className="popup">
      <h1>LivingOS</h1>
      <p className="label">Current page</p>
      <p className="value">{pageTitle ?? 'Loading…'}</p>
      <div className="actions">
        <button type="button" onClick={pingBackground}>Ping background</button>
        <button type="button" className="secondary" onClick={() => chrome.runtime.openOptionsPage()}>
          Options
        </button>
      </div>
      {status && <p className="status">{status}</p>}
    </main>
  )
}
