// The emergency exit, from any wall: type the sentence exactly (no pasting); the pass is five
// minutes and the entry is logged. It ends with "Worth it?" like a break.
import { useState } from 'react'
import { send } from '../shared/store.js'
import { backLabel, Frame, target, useBack } from './parts.jsx'

const SENTENCE = 'I am opening this site for an emergency and it will show up in my week.'

export function Emergency({ domain, data, task }) {
  const [text, setText] = useState('')
  const [opening, setOpening] = useState(false)
  const { back } = useBack(data.day)
  const match = text === SENTENCE

  async function open() {
    setOpening(true)
    const r = await send('pass:start', { domain, minutes: 5, method: 'emergency' })
    if (r?.ok) location.replace(target)
    else setOpening(false)
  }

  return (
    <Frame tone="rose">
      <h1 className="gate-q">Emergency exit</h1>
      <p className="gate-sub">Type this exactly. You get five minutes, and it's logged.</p>
      <p className="gate-sentence num">{SENTENCE}</p>
      <textarea
        className="field gate-type num"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
        spellCheck={false}
        aria-label="Type the sentence"
        autoFocus
      />
      <div className="gate-actions">
        <button className="pill wide" disabled={!match || opening} onClick={open}>
          Open {domain} for 5 min
        </button>
        <button className="link" onClick={() => back(task)}>
          {backLabel(task)}
        </button>
      </div>
    </Frame>
  )
}
