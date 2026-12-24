import { useState } from 'react'
import { checkKey, cleanKey, GET_KEY_URL, removeKey, saveKey } from '../shared/aiKey.js'
import './aikey.css'

const PROBLEMS = {
  key: "Google doesn't recognise that key. Copy it again and paste the whole thing.",
  offline: "Couldn't reach Google to check it. Try again.",
}

// Opened near the bottom of a panel, the form comes into view whole.
const reveal = (form) => form?.scrollIntoView({ block: 'nearest' })

// Your own Gemini key, as rows of a sheet: in Settings and in setup. Like Google Calendar it works on its
// own: adding (once Google says it's a working key) and removing take effect at once.
export function AiKey({ ai, className = '' }) {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function save(e) {
    e.preventDefault()
    const key = cleanKey(text)
    if (!key || busy) return
    setBusy(true)
    const why = await checkKey(key)
    if (!why) {
      await saveKey(key)
      setText('')
      setAdding(false)
    }
    setProblem(why ? PROBLEMS[why] : '')
    setBusy(false)
  }

  const note = ai.on ? 'Your Gemini key is saved on this computer' : 'Optional. Tell LivingOS and the YouTube video check need your own Gemini key'
  return (
    <div className={`sheet-group ${className}`}>
      <div className="sheet-row set-row">
        <span className="sheet-row-text">
          <span>{ai.on ? 'AI is on' : 'AI is off'}</span>
          <span className="sheet-row-note">{note}</span>
        </span>
        {ai.on ? (
          <button type="button" className="chip" onClick={() => removeKey()}>
            Remove
          </button>
        ) : (
          !adding && (
            <button type="button" className="chip" onClick={() => setAdding(true)}>
              Add key
            </button>
          )
        )}
      </div>
      {!ai.on && adding && (
        <form className="sheet-row set-row stack" onSubmit={save} ref={reveal}>
          <span className="ai-line">
            <input
              className="field"
              type="password"
              value={text}
              onChange={(e) => (setText(e.target.value), setProblem(''))}
              placeholder="Paste your key"
              aria-label="Gemini key"
              aria-invalid={Boolean(problem)}
              autoComplete="off"
              spellCheck={false}
              autoFocus
            />
            <button className="pill" disabled={busy || !cleanKey(text)}>
              {busy ? 'Checking…' : 'Save'}
            </button>
          </span>
          {problem && (
            <span className="ai-problem" role="alert">
              {problem}
            </span>
          )}
          <a className="link small ai-get" href={GET_KEY_URL} target="_blank" rel="noreferrer">
            Get a key from Google AI Studio
          </a>
          <span className="sheet-row-note">With a free key, Google may read what's sent and use it to improve its products</span>
        </form>
      )}
    </div>
  )
}
