// The emergency exit, from any wall: type the sentence exactly (no pasting); the pass is five
// minutes and the entry is logged. It ends with "Worth it?" like a break.
import { useState } from 'react'
import { siteName } from '../shared/sites.js'
import { send } from '../shared/store.js'
import { Back, Card, SiteIcon, target } from './parts.jsx'

const SENTENCE = 'This is an emergency and it will show up in my week.'

export function Emergency({ domain, task }) {
  const [text, setText] = useState('')
  const [opening, setOpening] = useState(false)

  async function open() {
    setOpening(true)
    const r = await send('pass:start', { domain, minutes: 5, method: 'emergency' })
    if (r?.ok) location.replace(target)
    else setOpening(false)
  }

  return (
    <Card picture={<SiteIcon domain={domain} />} title="Type this to get in" line={<span className="gate-sentence">{SENTENCE}</span>}>
      <input
        className="field gate-type"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
        onKeyDown={(e) => e.key === 'Enter' && text === SENTENCE && !opening && open()}
        spellCheck={false}
        autoComplete="off"
        aria-label="Type the sentence"
        autoFocus
      />
      <button className="pill quiet gate-btn" disabled={text !== SENTENCE || opening} onClick={open}>
        <span>Open {siteName(domain)} for 5 min</span>
      </button>
      <Back task={task} />
    </Card>
  )
}
