import { useCallback, useEffect, useRef, useState } from 'react'
import { startingSites } from '../shared/habits.js'
import { DEFAULT_SETTINGS, saveSettings, splitChange } from '../shared/settings.js'
import { dayProblem, planDay, readDraft, STEPS } from '../shared/setup.js'
import { saveRitual } from '../shared/ritual.js'
import { todayTasks } from '../shared/tasks.js'
import { HoldButton } from '../ui/HoldButton.jsx'
import { go, useNow } from '../ui/hooks.js'
import { readHabits } from '../ui/readHabits.js'
import { Practice } from './setup/Practice.jsx'
import { Stage } from './setup/Stage.jsx'
import { DayStep, GoalStep, LimitStep, LookStep, NameStep, PastStep, ReachStep, ReadyStep, SitesStep, TodayStep } from './setup/steps.jsx'
import { useWallpaper } from './Wallpaper.jsx'
import './ntp.css'
import './wallpaper.css'
import './setup/setup.css'

const SCREENS = {
  name: NameStep,
  look: LookStep,
  goal: GoalStep,
  sites: SitesStep,
  limit: LimitStep,
  past: PastStep,
  day: DayStep,
  today: TodayStep,
  reach: ReachStep,
  ready: ReadyStep,
}

// Setup: one question at a time on the left; on the right a browser window that fills in with your
// answers. The rules are in shared/setup.js. The first run keeps a draft; run again from Settings, it
// starts from the settings in force and changes no rule until the end.
export function Setup({ data }) {
  const [first] = useState(() => !data.settings.setupDone)
  const [draft, setDraft] = useState(null)

  useEffect(() => {
    const from = { ...data.settings, ...data.pending?.settings }
    if (!first) return setDraft(readDraft(undefined, from))
    chrome.storage.local.get('setupDraft').then((r) => setDraft(readDraft(r.setupDraft, from)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return draft && <Flow data={data} first={first} draft={draft} setDraft={setDraft} />
}

function Flow({ data, first, draft, setDraft }) {
  const { step, s, touched } = draft
  const now = useNow(10_000)
  const { walled } = useWallpaper(data.ntp, null)
  const [habits, setHabits] = useState(null) // null while history is being read
  const [practicing, setPracticing] = useState(false)
  const [fromEnd, setFromEnd] = useState(false) // editing one answer from the last page: Continue goes back there
  const leaving = useRef(false)
  const beforeNext = useRef(null) // the task step's line, still in its box: added before moving on
  const heading = useRef(null)

  const set = useCallback((patch, mark) => {
    setDraft((d) => ({ ...d, s: { ...d.s, ...patch }, touched: mark ? { ...d.touched, [mark]: true } : d.touched }))
  }, [setDraft])
  const show = (to) => setDraft((d) => ({ ...d, step: to }))

  useEffect(() => {
    document.title = 'Set up LivingOS'
    let live = true
    readHabits().then((h) => live && setHabits(h))
    return () => {
      live = false
    }
  }, [])

  // The sites you keep opening start on the list, until you've changed it yourself.
  useEffect(() => {
    if (first && habits && !touched.sites) set({ sites: startingSites(habits, DEFAULT_SETTINGS.sites) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habits])

  useEffect(() => {
    if (first && !leaving.current) chrome.storage.local.set({ setupDraft: draft })
  }, [first, draft])

  // Finished in another tab: nothing left to do in this one.
  useEffect(() => {
    if (first && data.settings.setupDone && !leaving.current) go('/')
  }, [first, data.settings.setupDone])

  // A new screen takes the focus, so Enter keeps working and a screen reader starts at its title.
  // A screen with a box to type in has already put it there.
  useEffect(() => {
    if (!document.activeElement?.matches('.su-body input')) heading.current?.focus({ preventScroll: true })
  }, [step])

  const at = STEPS.indexOf(step)
  const last = step === 'ready'
  const day = planDay({ now, dayEnd: s.dayEnd })
  const planned = todayTasks(data.tasks, day).filter((t) => !t.done && t.day === day)
  // Put on another day while setting up: listed too, or it looks lost.
  const later = first ? data.tasks.filter((t) => !t.done && t.day > day).sort((a, b) => (a.day < b.day ? -1 : 1)) : []
  const blocked = (step === 'sites' && !s.sites.length) || (step === 'day' && Boolean(dayProblem(s)))
  // Run again, a looser rule is held to commit and starts tomorrow, as in Settings.
  const loosened = first ? [] : splitChange({ ...data.settings, ...data.pending?.settings }, s).loosened

  async function next() {
    if (blocked || last) return
    await beforeNext.current?.()
    show(fromEnd ? 'ready' : STEPS[at + 1])
    setFromEnd(false)
  }

  function back() {
    show(fromEnd ? 'ready' : STEPS[at - 1])
    setFromEnd(false)
  }

  async function skip() {
    if (!first) return go('/')
    show('ready')
  }

  async function finish(route) {
    leaving.current = true
    if (first) await saveRitual({ planSeen: data.today }) // they've just planned: no "Plan your day" on top of it
    await saveSettings({ ...s, goal: s.goal.trim(), goalDue: s.goal.trim() ? s.goalDue : null, instead: s.instead.trim(), setupDone: true })
    await chrome.storage.local.remove('setupDraft')
    go(route)
  }

  const main = planned.length ? { route: '/', label: 'Open my new tab' } : { route: '/plan', label: 'Plan my day' }

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Enter' || practicing || e.target.closest('input, button, a, summary, [role=dialog]')) return
      if (!last) next()
      else if (!loosened.length) finish(main.route)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const Screen = SCREENS[step]
  const shared = { data, s, set, touched, now, day, planned, later, habits: habits ?? {}, first, loosened, heading, beforeNext, onNext: next }

  return (
    <div className={`su${walled ? ' walled' : ''}`}>
      <main className="su-pane">
        <header className="su-head">
          <div className="progress su-progress" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
            {STEPS.map((x, i) => (
              <span key={x} className={i <= at ? 'on' : ''} />
            ))}
          </div>
          {(!last || !first) && (
            <button className="link small" onClick={skip}>
              {first ? 'Skip to the end' : 'Cancel'}
            </button>
          )}
        </header>

        <div className="su-body" key={step}>
          <Screen
            {...shared}
            onPractice={() => setPracticing(true)}
            onEdit={(to) => {
              setFromEnd(true)
              show(to)
            }}
          />
        </div>

        <footer className="su-foot">
          {last && loosened.length > 0 && (
            <HoldButton seconds={2} onComplete={() => finish(main.route)} className="su-hold">
              Hold to commit
            </HoldButton>
          )}
          {last && !loosened.length && (
            <button className="pill" onClick={() => finish(main.route)}>
              {main.label}
              <span className="kbd su-kbd">Enter</span>
            </button>
          )}
          {!last && (
            <button className="pill" onClick={next} disabled={blocked}>
              {fromEnd ? 'Done' : at === 0 ? 'Start' : 'Continue'}
              <span className="kbd su-kbd">Enter</span>
            </button>
          )}
          {at > 0 && (
            <button className="link" onClick={back}>
              Back
            </button>
          )}
          {last && !planned.length && !loosened.length && (
            <button className="link su-later" onClick={() => finish('/')}>
              Open my new tab
            </button>
          )}
        </footer>
      </main>

      <Stage step={step} data={data} s={s} now={now} day={day} walled={walled} />
      {practicing && <Practice tries={s.attempts} onClose={() => setPracticing(false)} />}
    </div>
  )
}
