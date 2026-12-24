import { useEffect, useMemo, useState } from 'react'
import { BOSS_LEVELS, GOAL_MAX, PASS_OPTIONS, fromTomorrowText, saveSettings, splitChange } from '../shared/settings.js'
import { INSTEAD_IDEAS } from '../shared/setup.js'
import { AiKey } from '../ui/AiKey.jsx'
import { DateButton } from '../ui/DatePicker.jsx'
import { CALENDAR_GUIDE, calendarBuilt, calendarStatus, connectCalendar, disconnectCalendar, syncCalendar } from '../ui/gcal.js'
import { HoldButton } from '../ui/HoldButton.jsx'
import { useNow } from '../ui/hooks.js'
import { Sheet } from '../ui/Sheet.jsx'
import { SiteList } from '../ui/SiteList.jsx'
import { Stepper } from '../ui/Stepper.jsx'
import { Toggle } from '../ui/Toggle.jsx'

// Settings, as a side panel on the same frame as Customize. Unlike Customize, nothing applies
// until it's saved: stricter rules start at once, looser ones are held to commit and start tomorrow.
export function SettingsPanel({ data, onClose }) {
  const { settings, pending } = data
  const intended = { ...settings, ...pending?.settings } // one saved by an older version lacks the newer settings
  const [draft, setDraft] = useState(intended)
  const [saved, setSaved] = useState('')
  const set = (patch) => {
    setSaved('')
    setDraft((d) => ({ ...d, ...patch }))
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(intended)
  // Against what's already decided (a waiting loosening included), so a stricter edit made while
  // one waits is a plain Save that starts now, and only a new loosening is held and waits.
  const { loosened } = useMemo(() => splitChange(intended, draft), [intended, draft])
  const waiting = fromTomorrowText(settings, pending)

  useEffect(() => {
    if (!saved) return
    const id = setTimeout(() => setSaved(''), 2000)
    return () => clearTimeout(id)
  }, [saved])

  async function commit() {
    await saveSettings(draft)
    setSaved(loosened.length ? 'Saved. Starts tomorrow.' : 'Saved.')
  }

  const discard = (
    <button className="link small" onClick={() => setDraft(intended)}>
      Discard
    </button>
  )
  let footer = null
  if (saved) footer = <span className="muted small">{saved}</span>
  else if (dirty && loosened.length)
    footer = (
      <>
        <span className="small amber-c">Starts tomorrow</span>
        <HoldButton key={JSON.stringify(draft)} seconds={2} onComplete={commit} className="set-commit">
          Hold to commit
        </HoldButton>
        {discard}
      </>
    )
  else if (dirty)
    footer = (
      <>
        <button className="pill set-commit" onClick={commit}>
          Save
        </button>
        {discard}
      </>
    )

  return (
    <Sheet title="Settings" onClose={onClose} closeOnOutside={!dirty} footer={footer}>
      {waiting && <p className="set-pending small muted">{waiting}</p>}

      <p className="sheet-label">Daily limit</p>
      <div className="sheet-group">
        <Row title="Scrolling per day" note="Your sites open freely until then. After that, every break takes a boss fight.">
          <Stepper value={draft.budgetMin} onChange={(budgetMin) => set({ budgetMin })} step={5} min={0} max={600} unit="min" label="daily limit" />
        </Row>
      </div>

      <p className="sheet-label">Sites that count</p>
      <div className="sheet-group set-sites">
        <SiteList sites={draft.sites} onChange={(sites) => set({ sites })} />
      </div>

      <p className="sheet-label">Past the limit</p>
      <div className="sheet-group">
        <Row title="Pass lengths" stack>
          <div className="chips">
            {PASS_OPTIONS.map((m) => {
              const on = draft.passLengths.includes(m)
              return (
                <button
                  key={m}
                  className="chip num"
                  aria-pressed={on}
                  disabled={on && draft.passLengths.length === 1}
                  onClick={() => set({ passLengths: on ? draft.passLengths.filter((x) => x !== m) : [...draft.passLengths, m].sort((a, b) => a - b) })}
                >
                  {m}m
                </button>
              )
            })}
          </div>
        </Row>
        <Row title="Break length" stack>
          <div className="chips">
            {draft.passLengths.map((m) => (
              <button key={m} className="chip num" aria-pressed={draft.breakMin === m} onClick={() => set({ breakMin: m })}>
                {m}m
              </button>
            ))}
          </div>
        </Row>
        <Row title="Fights per visit">
          <Stepper value={draft.attempts} onChange={(attempts) => set({ attempts })} min={1} max={5} label="fights" />
        </Row>
      </div>

      <p className="sheet-label">Boss</p>
      <div className="segmented sheet-seg" role="tablist" aria-label="Boss">
        {BOSS_LEVELS.map((l) => (
          <button key={l} role="tab" aria-selected={draft.bossLevel === l} onClick={() => set({ bossLevel: l })}>
            {l[0].toUpperCase() + l.slice(1)}
          </button>
        ))}
      </div>

      <p className="sheet-label">Productive time</p>
      <div className="sheet-group">
        <Toggle label="Show the overlay" note="The counter in the corner of websites. On your listed sites it shows the time left" on={draft.island !== false} onChange={(island) => set({ island })} />
      </div>

      <p className="sheet-label">Reminders</p>
      <div className="sheet-group">
        <Toggle label="Block reminders" note="Before a block starts, and if it starts without you" on={draft.remindBlocks !== false} onChange={(remindBlocks) => set({ remindBlocks })} />
        <Row title="Check in when off tasks" stack>
          <div className="chips">
            {[0, 30, 45, 60].map((m) => (
              <button key={m} className="chip num" aria-pressed={draft.driftMin === m} onClick={() => set({ driftMin: m })}>
                {m ? `${m}m` : 'Off'}
              </button>
            ))}
          </div>
        </Row>
        <Toggle label="Evening review" note="30 minutes before your day ends" on={draft.remindReview !== false} onChange={(remindReview) => set({ remindReview })} />
        <Toggle label="Limit and deadline notices" on={draft.remindNotices !== false} onChange={(remindNotices) => set({ remindNotices })} />
        <Toggle label="Windows notifications" note="When Chrome isn't in front" on={draft.systemNotify !== false} onChange={(systemNotify) => set({ systemNotify })} />
      </div>

      <p className="sheet-label">Your day</p>
      <div className="sheet-group">
        <Row title="Starts">
          <input className="field num" type="time" value={draft.dayStart} onChange={(e) => set({ dayStart: e.target.value })} aria-label="Day starts" />
        </Row>
        <Row title="Ends">
          <input className="field num" type="time" value={draft.dayEnd} onChange={(e) => set({ dayEnd: e.target.value })} aria-label="Day ends" />
        </Row>
      </div>

      <p className="sheet-label">Your goal</p>
      <div className="sheet-group">
        <Row title="Working toward" note="Shown before a fight, and in the morning plan" stack>
          <input className="field" value={draft.goal} onChange={(e) => set({ goal: e.target.value })} maxLength={GOAL_MAX} placeholder="Pass physics with an A" aria-label="Working toward" autoComplete="off" />
        </Row>
        {draft.goal.trim() && (
          <Row title="By">
            <DateButton value={draft.goalDue} onChange={(goalDue) => set({ goalDue })} today={data.today} min={data.today} clearable />
          </Row>
        )}
        <Row title="Instead of scrolling, I'll" note="Shown before a fight" stack>
          <input className="field" value={draft.instead} onChange={(e) => set({ instead: e.target.value })} maxLength={GOAL_MAX} placeholder={INSTEAD_IDEAS[0]} aria-label="Instead of scrolling, I'll" autoComplete="off" />
        </Row>
      </div>

      <p className="sheet-label">AI</p>
      <AiKey ai={data.ai} />

      {calendarBuilt() ? <CalendarSection gcal={data.gcal} /> : <CalendarMissing />}

      <a className="link small set-again" href="#/setup">
        Run setup again
      </a>
    </Sheet>
  )
}

// Built without a Google client (README): there is nothing to connect to.
function CalendarMissing() {
  return (
    <>
      <p className="sheet-label">Google Calendar</p>
      <div className="sheet-group">
        <Row title="Not set up" note="Syncing needs a Google client ID of your own">
          <a className="chip" href={CALENDAR_GUIDE} target="_blank" rel="noreferrer">
            How to
          </a>
        </Row>
      </div>
    </>
  )
}

// Google Calendar works on its own: connecting, syncing and disconnecting take effect at once.
function CalendarSection({ gcal }) {
  const now = useNow(30_000)
  const [problem, setProblem] = useState(null)
  const [asked, setAsked] = useState(null) // what was just clicked, until storage shows it happened

  useEffect(() => setAsked(null), [gcal.connected, gcal.lastSync, gcal.error])
  // Nothing to show for it (Google had no changes and the error stayed the same): stop waiting.
  useEffect(() => {
    if (!asked) return
    const id = setTimeout(() => setAsked(null), 15_000)
    return () => clearTimeout(id)
  }, [asked])

  async function connect() {
    setProblem(null)
    const { reason } = await connectCalendar()
    if (reason) setProblem(reason)
  }

  return (
    <>
      <p className="sheet-label">Google Calendar</p>
      <div className="sheet-group">
        {!gcal.connected ? (
          <Row title="Not connected" note={problem}>
            <button className="pill" onClick={connect}>
              Connect
            </button>
          </Row>
        ) : (
          <Row title="Connected" note={asked === 'sync' ? 'Syncing…' : calendarStatus(gcal, now)}>
            {gcal.error === 'signin' ? (
              <button className="pill" onClick={connect}>
                Reconnect
              </button>
            ) : (
              <button className="chip" disabled={asked === 'sync'} onClick={() => (setAsked('sync'), syncCalendar())}>
                Sync now
              </button>
            )}
          </Row>
        )}
      </div>
      {gcal.connected && (
        <button className="link small set-under" disabled={asked === 'off'} onClick={() => (setAsked('off'), disconnectCalendar())}>
          Disconnect
        </button>
      )}
    </>
  )
}

// A panel row like Customize's toggles: a title, an optional note, and a control on the right
// (or underneath, with `stack`).
function Row({ title, note, stack = false, children }) {
  return (
    <div className={`sheet-row set-row${stack ? ' stack' : ''}`}>
      <span className="sheet-row-text">
        <span>{title}</span>
        {note && <span className="sheet-row-note">{note}</span>}
      </span>
      {children}
    </div>
  )
}
