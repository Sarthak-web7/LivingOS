import { useEffect, useState } from 'react'

export default function Options() {
  const [enabled, setEnabled] = useState(true)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    chrome.storage.sync.get({ enabled: true }).then((items) => setEnabled(items.enabled))
  }, [])

  async function save() {
    await chrome.storage.sync.set({ enabled })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <main style={{ maxWidth: 560, margin: '32px auto', padding: '0 16px' }}>
      <h1>LivingOS Options</h1>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '16px 0' }}>
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Enable LivingOS
      </label>
      <button type="button" onClick={save}>Save</button>
      {saved && <span style={{ marginLeft: 12 }}>Saved</span>}
    </main>
  )
}
