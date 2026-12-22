import { Check, Puzzle, Pin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PASS_OPTIONS, saveSettings } from '../shared/settings.js'
import { SUGGESTED_SITES, siteName, toDomain } from '../shared/sites.js'
import { Favicon } from '../ui/Favicon.jsx'
import { go } from '../ui/hooks.js'
import { Stepper } from '../ui/Stepper.jsx'

const STEPS = ['welcome', 'sites', 'day', 'gate', 'pin', 'ready']

// First run: one question per screen, Enter to continue.
export function Setup({ data }) {
  const [step, setStep] = useState(0)
  const [s, setS] = useState(data.settings)
  const set = (patch) => setS((d) => ({ ...d, ...patch }))
  const id = STEPS[step]
  const canContinue = id !== 'sites' || s.sites.length > 0

  async function next() {
    if (!canContinue) return
    if (step < STEPS.length - 1) return setStep(step + 1)
    await finish(false)
  }

  async function finish(addNow) {
    await saveSettings({ ...s, setupDone: true })
    go(addNow ? '/?add=1' : '/')
  }

  useEffect(() => {
    document.title = 'LivingOS · Setup'
    const onKey = (e) => {
      if (e.key === 'Enter' && !e.target.closest('input, button')) next()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  return (
    <div className="ritual">
      <div className="progress" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((x, i) => (
          <span key={x} className={i <= step ? 'on' : ''} />
        ))}
      </div>
      {step > 0 && (
        <button className="link ritual-back" onClick={() => setStep(step - 1)}>
          Back
        </button>
      )}

      <div className="ritual-body">
        {id === 'welcome' && (
          <>
            <h1 className="ritual-title">LivingOS runs your day.</h1>
            <p className="ritual-sub">It becomes your new tab: what to do now, how your time went, and a daily limit on the sites that pull you away. Four quick questions.</p>
          </>
        )}

        {id === 'sites' && (
          <>
            <h1 className="ritual-title">What pulls you away?</h1>
            <p className="ritual-sub">These share one daily limit. You can change the list any time in Settings.</p>
            <SitePicker sites={s.sites} onChange={(sites) => set({ sites })} />
          </>
        )}

        {id === 'day' && (
          <>
            <h1 className="ritual-title">Your day</h1>
            <p className="ritual-sub">When it starts and ends, and how long you can scroll before it costs you.</p>
            <div className="ritual-times">
              <label>
                <span className="label">Starts</span>
                <input className="field num" type="time" value={s.dayStart} onChange={(e) => set({ dayStart: e.target.value })} />
              </label>
              <label>
                <span className="label">Ends</span>
                <input className="field num" type="time" value={s.dayEnd} onChange={(e) => set({ dayEnd: e.target.value })} />
              </label>
            </div>
            <div className="ritual-budget">
              <span className="label">Daily limit for scrolling</span>
              <Stepper big value={s.budgetMin} onChange={(budgetMin) => set({ budgetMin })} step={5} min={0} max={600} unit="min" label="daily limit" />
            </div>
          </>
        )}

        {id === 'gate' && (
          <>
            <h1 className="ritual-title">Past your limit</h1>
            <p className="ritual-sub">
              Your sites open freely for {s.budgetMin} minutes a day. After that, a break takes a 10-second pause and a boss fight. Win and you get a break as long as you chose.
            </p>
            <span className="label">Pass lengths on offer</span>
            <div className="chips center">
              {PASS_OPTIONS.map((m) => {
                const on = s.passLengths.includes(m)
                return (
                  <button
                    key={m}
                    className="chip num"
                    aria-pressed={on}
                    disabled={on && s.passLengths.length === 1}
                    onClick={() => set({ passLengths: on ? s.passLengths.filter((x) => x !== m) : [...s.passLengths, m].sort((a, b) => a - b) })}
                  >
                    {m}m
                  </button>
                )
              })}
            </div>
          </>
        )}

        {id === 'pin' && (
          <>
            <h1 className="ritual-title">Pin LivingOS</h1>
            <p className="ritual-sub">Its toolbar button shows what you're on and any pass that's running. Ctrl+Shift+K opens it from any page to add a task.</p>
            <div className="pin-demo" aria-hidden="true">
              <span className="pin-bar" />
              <span className="pin-icon"><Puzzle size={16} strokeWidth={1.5} /></span>
              <span className="pin-menu">
                <span className="pin-item">
                  <img src="icons/icon32.png" alt="" width="16" height="16" />
                  LivingOS
                  <Pin size={14} strokeWidth={1.5} className="focus-c" />
                </span>
              </span>
            </div>
            <p className="ritual-sub small">Click the puzzle piece in Chrome's toolbar, then the pin next to LivingOS.</p>
          </>
        )}

        {id === 'ready' && (
          <>
            <h1 className="ritual-title">Ready.</h1>
            <p className="ritual-sub">
              {s.sites.map(siteName).join(', ')} {s.sites.length === 1 ? 'has' : 'share'} {s.budgetMin} minutes a day from now on. Add what you need to do today.
            </p>
          </>
        )}
      </div>

      <div className="ritual-foot">
        {id === 'ready' ? (
          <>
            <button className="pill wide" onClick={() => finish(true)}>
              Plan today
            </button>
            <button className="link" onClick={() => finish(false)}>
              Later
            </button>
          </>
        ) : (
          <button className="pill wide" onClick={next} disabled={!canContinue}>
            {id === 'welcome' ? 'Start' : 'Continue'}
            <span className="kbd pill-kbd">Enter</span>
          </button>
        )}
      </div>
    </div>
  )
}

function SitePicker({ sites, onChange }) {
  const [text, setText] = useState('')
  const all = [...new Set([...SUGGESTED_SITES, ...sites])]
  const toggle = (d) => onChange(sites.includes(d) ? sites.filter((x) => x !== d) : [...sites, d])

  return (
    <>
      <div className="site-grid">
        {all.map((d) => {
          const on = sites.includes(d)
          return (
            <button key={d} className={`site-tile ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(d)}>
              <Favicon domain={d} size={24} />
              <span>{siteName(d)}</span>
              {on && <Check size={14} strokeWidth={2} className="site-tile-check" />}
            </button>
          )
        })}
      </div>
      <form
        className="site-add"
        onSubmit={(e) => {
          e.preventDefault()
          const d = toDomain(text)
          if (d && !sites.includes(d)) onChange([...sites, d])
          setText('')
        }}
      >
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a site, like primevideo.com" aria-label="Add a site" />
        <button className="pill quiet" type="submit" disabled={!toDomain(text)}>
          Add
        </button>
      </form>
    </>
  )
}
