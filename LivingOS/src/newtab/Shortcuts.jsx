import { useEffect, useState } from 'react'
import { PAGE_NAMES, shortcutsFor } from '../shared/shortcuts.js'
import { Dialog } from '../ui/Dialog.jsx'
import './shortcuts.css'

// The list of keys (shared/shortcuts.js): the ones that work everywhere, and one page's beside them, the page
// you're on first.
export function Shortcuts({ page, onClose }) {
  const [on, setOn] = useState(page)
  const [popup, setPopup] = useState('') // Chrome's own, which can be changed there
  useEffect(() => {
    chrome.commands?.getAll().then((list) => setPopup(list.find((c) => c.name === '_execute_action')?.shortcut ?? ''))
  }, [])
  const { page: own, everywhere } = shortcutsFor(on)

  return (
    <Dialog title="Keyboard shortcuts" onClose={onClose} className="keys-dialog">
      <div className="keys-cols">
        <section>
          <h3 className="label keys-head">Every page</h3>
          <KeyList rows={popup ? [...everywhere, { keys: popup, label: 'LivingOS on any website' }] : everywhere} />
        </section>
        <section>
          <div className="segmented keys-head" role="tablist" aria-label="Page">
            {Object.entries(PAGE_NAMES).map(([id, name]) => (
              <button key={id} type="button" role="tab" aria-selected={on === id} autoFocus={id === page} onClick={() => setOn(id)}>
                {name}
              </button>
            ))}
          </div>
          <KeyList rows={own} />
        </section>
      </div>
    </Dialog>
  )
}

function KeyList({ rows }) {
  return (
    <dl className="keys-list">
      {rows.map(({ keys, label }) => (
        <div key={keys}>
          <dt>{label}</dt>
          <dd>
            {keys.split('+').map((k) => (
              <kbd key={k} className="kbd">
                {k.trim()}
              </kbd>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  )
}
