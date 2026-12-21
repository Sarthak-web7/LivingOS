import { X } from 'lucide-react'
import { useEffect } from 'react'
import { NTP_DEFAULTS, saveNtp } from '../shared/ntp.js'
import { Toggle } from '../ui/Toggle.jsx'
import { WallpaperPicker } from './WallpaperPicker.jsx'

// A side panel: the background, what shows on the new tab, and where suggestions come from.
// Changes apply at once; onPreview carries a slider's value while it's being dragged.
export function CustomizePanel({ ntp, onClose, onPreview }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  const set = (key) => (value) => saveNtp({ [key]: value })

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="sheet" role="dialog" aria-label="Customize new tab">
        <header className="sheet-head">
          <h2>Customize</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} strokeWidth={1.75} />
          </button>
        </header>

        <WallpaperPicker ntp={ntp} onPreview={onPreview} />

        <p className="sheet-label">Above the search</p>
        <div className="segmented sheet-seg" role="tablist">
          {[
            ['greeting', 'Greeting'],
            ['clock', 'Clock'],
            ['none', 'Nothing'],
          ].map(([value, label]) => (
            <button key={value} role="tab" aria-selected={ntp.header === value} onClick={() => saveNtp({ header: value })}>
              {label}
            </button>
          ))}
        </div>

        <p className="sheet-label">On the page</p>
        <div className="sheet-group">
          <Toggle label="Bookmarks bar" note="Your Chrome bookmarks, across the top." on={ntp.bookmarks} onChange={set('bookmarks')} />
          <Toggle label="Focus time" note="Focused and distracted minutes, beside the search." on={ntp.sites} onChange={set('sites')} />
          <Toggle label="Schedule" note="Today as a calendar, under the search." on={ntp.plan} onChange={set('plan')} />
          <Toggle label="Top priority" note="Deadlines counting down, beside the schedule." on={ntp.deadlines} onChange={set('deadlines')} />
        </div>

        <p className="sheet-label">Suggestions</p>
        <div className="sheet-group">
          <Toggle label="From Google" note="Sends what you type to Google, as Chrome's address bar does." on={ntp.googleSuggest} onChange={set('googleSuggest')} />
          <Toggle label="From your history and bookmarks" note="Stays on this computer." on={ntp.historySuggest} onChange={set('historySuggest')} />
        </div>

        <p className="sheet-label">Results</p>
        <div className="sheet-group">
          <Toggle label="Open in a new tab" note="Alt+Enter does this for one search." on={ntp.newTab} onChange={set('newTab')} />
        </div>

        <button
          className="link small sheet-reset"
          onClick={() => {
            onPreview(null)
            chrome.storage.local.set({ ntp: { ...NTP_DEFAULTS } })
          }}
        >
          Reset to default
        </button>
      </aside>
    </div>
  )
}
