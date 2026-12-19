import { X } from 'lucide-react'
import { useState } from 'react'
import { siteName, toDomain } from '../shared/sites.js'
import { Favicon } from './Favicon.jsx'

// Editable list of distracting sites with an "Add a site" field.
export function SiteList({ sites, onChange, note }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  function add() {
    const domain = toDomain(text)
    if (!domain) return setError('Type a site address, like reddit.com')
    if (sites.includes(domain)) return setError(`${domain} is already on the list`)
    onChange([...sites, domain])
    setText('')
    setError('')
  }

  return (
    <div className="sitelist">
      <ul>
        {sites.map((d) => (
          <li key={d} className="site-row">
            <Favicon domain={d} size={20} />
            <span className="site-name">{siteName(d)}</span>
            <span className="muted small">{siteName(d) !== d ? d : ''}</span>
            {note?.(d)}
            <button className="icon-btn" onClick={() => onChange(sites.filter((s) => s !== d))} aria-label={`Remove ${d}`} title="Remove">
              <X size={14} strokeWidth={1.5} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="site-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input
          className="field"
          value={text}
          placeholder="Add a site, like reddit.com"
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
          aria-label="Add a site"
        />
        <button className="pill quiet" type="submit" disabled={!text.trim()}>
          Add
        </button>
      </form>
      {error && <p className="small rose-c">{error}</p>}
    </div>
  )
}
