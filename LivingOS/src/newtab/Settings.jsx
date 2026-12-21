import { ArrowLeft } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { BOSS_LEVELS, PASS_OPTIONS, saveSettings, splitChange } from '../shared/settings.js'
import { calendarStatus, connectCalendar, disconnectCalendar, syncCalendar } from '../ui/gcal.js'
import { HoldButton } from '../ui/HoldButton.jsx'
import { useNow } from '../ui/hooks.js'
import { SiteList } from '../ui/SiteList.jsx'
import { Stepper } from '../ui/Stepper.jsx'

const SECTIONS = [
  { id: 'sites', name: 'Sites' },
  { id: 'gate', name: 'Gate rules' },
  { id: 'getting-in', name: 'Getting in' },
  { id: 'day', name: 'Your day' },
  { id: 'calendar', name: 'Google Calendar' },
]

export function Settings({ data }) {
  const { settings, pending } = data
  const intended = pending?.settings ?? settings
  const [draft, setDraft] = useState(intended)
  const [saved, setSaved] = useState('')
  const set = (patch) => {
    setSaved('')
    setDraft((d) => ({ ...d, ...patch }))
  }

  useEffect(() => {
    document.title = 'LivingOS · Settings'
  }, [])

  const dirty = JSON.stringify(draft) !== JSON.stringify(intended)
  const { loosened } = useMemo(() => splitChange(settings, draft), [settings, draft])
  const pendingList = pending ? splitChange(settings, pending.settings).loosened : []

  async function commit() {
    const deferred = await saveSettings(draft)
    setSaved(deferred.length ? 'Saved. The looser rules start tomorrow.' : 'Saved.')
  }

  return (
    <div className="shell page settings">
      <header className="top">
        <a className="link page-back" href="#/">
          <ArrowLeft size={14} strokeWidth={1.5} /> Home
        </a>
      </header>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#/settings`} onClick={(e) => {
              e.preventDefault()
              document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}>
              {s.name}
            </a>
          ))}
        </nav>

        <div className="settings-col">
          {pendingList.length > 0 && (
            <p className="banner">
              From tomorrow: {pendingList.join(' · ')}. Rules you loosen wait a day; rules you tighten start now.
            </p>
          )}

          <section id="sites" className="group">
            <h2 className="group-title">Sites</h2>
            <p className="group-desc">Every site on this list goes behind the gate. Time on them counts against your budget.</p>
            <SiteList sites={draft.sites} onChange={(sites) => set({ sites })} />
          </section>

          <section id="gate" className="group">
            <h2 className="group-title">Gate rules</h2>
            <Row title="Daily distraction budget" desc="Minutes on listed sites per day. When it runs out the gate stays shut until tomorrow.">
              <Stepper value={draft.budgetMin} onChange={(budgetMin) => set({ budgetMin })} step={5} min={0} max={600} unit="min" label="budget" />
            </Row>
            <Row title="Pass lengths" desc="How long a pass can last. You pick one at the gate.">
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
          </section>

          <section id="getting-in" className="group">
            <h2 className="group-title">Getting in</h2>
            <Row title="Wait" desc="Minutes to wait at the gate. Leaving the tab restarts it.">
              <Stepper value={draft.waitSec / 60} onChange={(m) => set({ waitSec: m * 60 })} min={1} max={15} unit="min" label="wait" />
            </Row>
            <Row title="Hold to fight" desc="Seconds to hold the button before a boss fight starts.">
              <Stepper value={draft.holdSec} onChange={(holdSec) => set({ holdSec })} min={2} max={15} unit="s" label="hold" />
            </Row>
            <Row title="Attempts per visit" desc="Boss fights you get per gate visit. After that, only the wait.">
              <Stepper value={draft.attempts} onChange={(attempts) => set({ attempts })} min={1} max={5} label="attempts" />
            </Row>
            <Row title="Boss difficulty" desc="Longer passes and later passes in the day make every level harder.">
              <div className="segmented">
                {BOSS_LEVELS.map((l) => (
                  <button key={l} aria-selected={draft.bossLevel === l} onClick={() => set({ bossLevel: l })}>
                    {l[0].toUpperCase() + l.slice(1)}
                  </button>
                ))}
              </div>
            </Row>
          </section>

          <section id="day" className="group">
            <h2 className="group-title">Your day</h2>
            <Row title="Day starts" desc="The left end of the Day Line.">
              <input className="field num" type="time" value={draft.dayStart} onChange={(e) => set({ dayStart: e.target.value })} aria-label="Day starts" />
            </Row>
            <Row title="Day ends" desc="The right end of the Day Line.">
              <input className="field num" type="time" value={draft.dayEnd} onChange={(e) => set({ dayEnd: e.target.value })} aria-label="Day ends" />
            </Row>
          </section>

          <CalendarSection gcal={data.gcal} />
        </div>
      </div>

      {(dirty || saved) && (
        <div className="savebar" role="region" aria-label="Unsaved changes">
          {saved ? (
            <span className="muted">{saved}</span>
          ) : loosened.length ? (
            <>
              <span className="small">
                <span className="amber-c">Loosens the gate.</span> <span className="muted">Takes effect tomorrow: {loosened.join(' · ')}</span>
              </span>
              <HoldButton key={JSON.stringify(draft)} seconds={2} onComplete={commit} className="savebar-hold">
                Hold to commit
              </HoldButton>
            </>
          ) : (
            <>
              <span className="muted small">Stricter rules start now.</span>
              <button className="pill" onClick={commit}>
                Save changes
              </button>
            </>
          )}
          {!saved && (
            <button className="link" onClick={() => setDraft(intended)}>
              Discard
            </button>
          )}
        </div>
      )}
    </div>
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
    <section id="calendar" className="group">
      <h2 className="group-title">Google Calendar</h2>
      <p className="group-desc">
        Events you make yourself, on your phone or anywhere, become tasks here. Tasks you give a time show up in Google. Invites and your other calendars show as busy time.
      </p>
      {!gcal.connected ? (
        <Row title="Not connected" desc={problem ?? 'Uses the Google account Chrome is signed in to.'}>
          <button className="pill" onClick={connect}>
            Connect
          </button>
        </Row>
      ) : (
        <Row title="Connected" desc={asked === 'sync' ? 'Syncing…' : calendarStatus(gcal, now)}>
          <div className="chips">
            {gcal.error === 'signin' ? (
              <button className="pill" onClick={connect}>
                Reconnect
              </button>
            ) : (
              <button className="chip" disabled={asked === 'sync'} onClick={() => (setAsked('sync'), syncCalendar())}>
                Sync now
              </button>
            )}
            <button className="link" disabled={asked === 'off'} onClick={() => (setAsked('off'), disconnectCalendar())}>
              Disconnect
            </button>
          </div>
        </Row>
      )}
    </section>
  )
}

function Row({ title, desc, children }) {
  return (
    <div className="row">
      <div className="row-text">
        <div className="row-title">{title}</div>
        <div className="row-desc">{desc}</div>
      </div>
      <div className="row-control">{children}</div>
    </div>
  )
}
