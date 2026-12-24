// Setup's questions, one component each. They get the answers so far (`s`), `set(patch, mark)` to change
// them, and the day being planned. Your name, photo and tasks are saved as you go; the rest at the end.
import { Check, ChevronRight, Swords, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { bustOf } from '../../boss/art.js'
import { colorHex } from '../../shared/colors.js'
import { duration, estimate, plural } from '../../shared/format.js'
import { BOSS_KEYS, oddsFor } from '../../shared/gateFlow.js'
import { goalText } from '../../shared/goal.js'
import { opensText, siteTiles, workSites } from '../../shared/habits.js'
import { saveNtp } from '../../shared/ntp.js'
import { DEFAULT_BLOCK } from '../../shared/plan.js'
import { BOSS_LEVELS, GOAL_MAX } from '../../shared/settings.js'
import { backPerWeek, dayProblem, INSTEAD_IDEAS, NOW_CHOICES, suggestedLimit, taskFrom } from '../../shared/setup.js'
import { siteName, siteNames, toDomain } from '../../shared/sites.js'
import { addTask, removeTask } from '../../shared/tasks.js'
import { siteDomain } from '../../shared/tasksites.js'
import { thumbSrc, wallpaperChoice, WALLPAPERS } from '../../shared/wallpaper.js'
import { AiKey } from '../../ui/AiKey.jsx'
import { DateButton, dayText } from '../../ui/DatePicker.jsx'
import { Favicon } from '../../ui/Favicon.jsx'
import { calendarBuilt, calendarStatus, connectCalendar } from '../../ui/gcal.js'
import { Stepper } from '../../ui/Stepper.jsx'
import { Toggle } from '../../ui/Toggle.jsx'
import { Overlay, sampleOverlays } from './Overlay.jsx'
import { usePinned } from './usePinned.js'

const LOOKS = ['sintra-forest', 'misty-woods', 'ocean-wave', 'foggy-towers', 'headlights', 'rain-on-glass', 'teal-silk', 'ember']
const ANYWHERE = ['docs.google.com', 'coursera.org', 'github.com'] // work sites to offer when history names none
const cap = (word) => word[0].toUpperCase() + word.slice(1)
const onEnter = (fn) => (e) => {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
  e.preventDefault()
  fn()
}

function Title({ heading, children, sub }) {
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="su-title">
        {children}
      </h1>
      {sub && <p className="su-sub">{sub}</p>}
    </>
  )
}

export function NameStep({ data, heading, onNext }) {
  const [name, setName] = useState(data.ntp.name || '') // its own copy, so typing never waits on storage
  return (
    <>
      <Title heading={heading} sub="It plans your hours, counts the ones you work, and puts a limit on the sites that pull you away. This takes about two minutes.">
        LivingOS runs your day from the new tab
      </Title>
      <label className="su-field">
        <span className="label">Your first name</span>
        <input
          className="field su-input"
          value={name}
          maxLength={24}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setName(e.target.value)
            saveNtp({ name: e.target.value })
          }}
          onKeyDown={onEnter(onNext)}
        />
      </label>
    </>
  )
}

export function LookStep({ data, heading }) {
  const choice = wallpaperChoice(data.ntp.wallpaper)
  // Run again with another photo up: it's here too, so picking nothing keeps it.
  const [extra] = useState(() => (choice !== 'none' && !LOOKS.includes(choice) ? [choice] : []))
  const looks = [...extra, ...LOOKS].slice(0, 8)
  const name = (id) => WALLPAPERS.find((w) => w.id === id)?.name ?? 'Your photo'
  const pick = (wallpaper) => saveNtp({ wallpaper })
  return (
    <>
      <Title heading={heading} sub={`It sits behind every new tab. All ${WALLPAPERS.length} photos, and a place for your own, are in Customize.`}>
        Pick a view
      </Title>
      <div className="su-looks">
        <button className="su-look" aria-pressed={choice === 'none'} onClick={() => pick('none')}>
          <span>Plain</span>
        </button>
        {looks.map((id) => (
          <button key={id} className="su-look" aria-pressed={choice === id} aria-label={name(id)} title={name(id)} onClick={() => pick(id)}>
            {thumbSrc(id) ? <img src={thumbSrc(id)} alt="" draggable="false" /> : <span>Your photo</span>}
          </button>
        ))}
      </div>
    </>
  )
}

export function GoalStep({ data, s, set, heading, onNext }) {
  return (
    <>
      <Title heading={heading} sub="Just one thing. You'll see it in the morning when you plan, and again before a boss fight.">
        What are you working toward?
      </Title>
      <label className="su-field">
        <span className="label">Your goal</span>
        <input className="field su-input" value={s.goal} maxLength={GOAL_MAX} autoFocus autoComplete="off" placeholder="Pass physics with an A" onChange={(e) => set({ goal: e.target.value })} onKeyDown={onEnter(onNext)} />
      </label>
      <div className={`su-field su-date ${s.goal.trim() ? '' : 'off'}`} inert={!s.goal.trim()}>
        <span className="label">By</span>
        <DateButton value={s.goalDue} onChange={(goalDue) => set({ goalDue })} today={data.today} min={data.today} clearable placeholder="Add a date" />
      </div>
    </>
  )
}

export function SitesStep({ s, set, habits, heading, onNext }) {
  const [text, setText] = useState('')
  const [tiles, setTiles] = useState(() => siteTiles({ habits, sites: s.sites })) // kept still while you pick
  const known = Object.keys(habits).length > 0
  useEffect(() => {
    if (known) setTiles(siteTiles({ habits, sites: s.sites }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known])

  const toggle = (d) => set({ sites: s.sites.includes(d) ? s.sites.filter((x) => x !== d) : [...s.sites, d] }, 'sites')
  const typed = toDomain(text)
  function add() {
    if (!typed) return
    if (!s.sites.includes(typed)) set({ sites: [...s.sites, typed] }, 'sites')
    if (!tiles.includes(typed)) setTiles([...tiles, typed])
    setText('')
  }

  return (
    <>
      <Title heading={heading} sub={known ? 'Counted from your last 7 days of history. It stays on this computer.' : 'These will share one daily limit.'}>
        What pulls you away?
      </Title>
      <div className="su-sites">
        {tiles.map((d) => (
          <button key={d} className="su-site" aria-pressed={s.sites.includes(d)} onClick={() => toggle(d)}>
            <Favicon domain={d} size={20} />
            <span className="su-site-name">{siteName(d)}</span>
            {habits[d] && <span className="su-site-note num">{opensText(habits[d])}</span>}
            {s.sites.includes(d) && <Check size={14} strokeWidth={2.25} className="su-site-check" />}
          </button>
        ))}
      </div>
      <form
        className="su-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => !text.trim() && onEnter(onNext)(e)} placeholder="Another site, like primevideo.com" aria-label="Another site" />
        <button className="pill quiet" type="submit" disabled={!typed}>
          Add
        </button>
      </form>
      {!s.sites.length && <p className="su-note">Pick at least one to go on.</p>}
    </>
  )
}

export function LimitStep({ s, set, touched, heading, first }) {
  const back = backPerWeek(s.baselineMin, s.budgetMin)
  const mine = touched.limit || !first // your own limit: the suggestion leaves it alone
  const guess = (m) => {
    const baselineMin = s.baselineMin === m ? null : m
    set({ baselineMin, ...(baselineMin && !mine ? { budgetMin: suggestedLimit(baselineMin) } : {}) })
  }
  return (
    <>
      <Title heading={heading} sub={`${siteNames(s.sites)} ${s.sites.length === 1 ? 'opens' : 'open'} freely until the limit${s.sites.length === 1 ? '' : ', which they share'}.`}>
        How much is enough?
      </Title>
      <div className="su-field">
        <span className="label">A day on {s.sites.length === 1 ? 'it' : 'them'} now, roughly</span>
        <div className="chips su-chips">
          {NOW_CHOICES.map((m, i) => (
            <button key={m} className="chip num" aria-pressed={s.baselineMin === m} onClick={() => guess(m)}>
              {estimate(m)}
              {i === NOW_CHOICES.length - 1 && ' or more'}
            </button>
          ))}
        </div>
      </div>
      <div className="su-field">
        <span className="label">Your daily limit</span>
        <Stepper
          big
          value={s.budgetMin}
          onChange={(budgetMin) => set({ budgetMin }, 'limit')}
          step={5}
          min={0}
          max={600}
          unit="min"
          label="daily limit"
        />
      </div>
      <p className="su-back" aria-live="polite">
        {back > 0 && (
          <>
            That's <b className="num">{duration(back * 60)}</b> back every week.
          </>
        )}
      </p>
    </>
  )
}

export function PastStep({ s, set, heading, onNext, onPractice }) {
  const odds = oddsFor(1, s.bossLevel)
  return (
    <>
      <Title heading={heading} sub={`Your sites close. Beat a boss and one opens for up to ${s.breakMin} minutes.`}>
        When the limit is up
      </Title>
      <div className="su-field">
        <span className="label">Bosses</span>
        <div className="segmented" role="tablist" aria-label="Bosses">
          {BOSS_LEVELS.map((l) => (
            <button key={l} role="tab" aria-selected={s.bossLevel === l} onClick={() => set({ bossLevel: l })}>
              {cap(l)}
            </button>
          ))}
        </div>
        <div className="su-odds">
          <ul aria-label="Chances on the first break of the day">
            {BOSS_KEYS.map((k) => (
              <li key={k} className={odds[k] ? '' : 'none'}>
                <img className="su-boss" src={bustOf(k)} alt="" />
                <span>
                  {cap(k)} <span className="num">{odds[k]}%</span>
                </span>
              </li>
            ))}
          </ul>
          <button className="chip su-try" onClick={onPractice}>
            <Swords size={13} strokeWidth={1.75} /> Try the easy one
          </button>
        </div>
      </div>
      <div className="su-field">
        <label className="label" htmlFor="su-instead">
          Instead of scrolling, I'll
        </label>
        <input id="su-instead" className="field su-input" value={s.instead} maxLength={GOAL_MAX} autoComplete="off" placeholder="Something small, shown before a fight" onChange={(e) => set({ instead: e.target.value })} onKeyDown={onEnter(onNext)} />
        <div className="chips su-chips">
          {INSTEAD_IDEAS.map((idea) => (
            <button key={idea} className="chip" aria-pressed={s.instead === idea} onClick={() => set({ instead: s.instead === idea ? '' : idea })}>
              {idea}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

export function DayStep({ s, set, heading, onNext }) {
  const problem = dayProblem(s)
  const [drift] = useState(s.driftMin || 45) // turning it back on brings back the minutes it had
  return (
    <>
      <Title heading={heading} sub="It plans with you when the day starts, and looks back before it ends.">
        When is your day?
      </Title>
      <div className="su-times">
        <label className="su-field">
          <span className="label">Starts</span>
          <input className="field num su-input" type="time" value={s.dayStart} onChange={(e) => set({ dayStart: e.target.value })} onKeyDown={onEnter(onNext)} />
        </label>
        <label className="su-field">
          <span className="label">Ends</span>
          <input className="field num su-input" type="time" value={s.dayEnd} aria-invalid={Boolean(problem)} onChange={(e) => set({ dayEnd: e.target.value })} onKeyDown={onEnter(onNext)} />
        </label>
      </div>
      {problem && (
        <p className="su-note rose-c" role="alert">
          {problem}
        </p>
      )}
      <div className="su-field">
        <span className="label">Reminders</span>
        <div className="sheet-group su-group">
          <Toggle label="Before each block" note="5 minutes ahead" on={s.remindBlocks} onChange={(remindBlocks) => set({ remindBlocks })} />
          <Toggle label="When I drift off" note={`After ${drift} minutes off your tasks`} on={s.driftMin > 0} onChange={(on) => set({ driftMin: on ? drift : 0 })} />
          <Toggle label="Evening review" note="30 minutes before the day ends" on={s.remindReview} onChange={(remindReview) => set({ remindReview })} />
          <Toggle label="Windows notifications" note="Only when Chrome isn't in front" on={s.systemNotify} onChange={(systemNotify) => set({ systemNotify })} />
        </div>
      </div>
    </>
  )
}

export function TodayStep({ data, s, day, planned, later, now, habits, heading, beforeNext, onNext }) {
  const [line, setLine] = useState('')
  const [site, setSite] = useState(null)
  const today = data.today
  const make = (text, at = site) => taskFrom(text, { tasks: data.tasks, day, now, dayStart: s.dayStart, gated: s.sites, site: at, goal: s.goal, goalDue: s.goalDue })
  const made = make(line)
  const places = workSites(habits, s.sites)
  const where = places.length ? places : ANYWHERE.filter((d) => !s.sites.includes(d))
  const goal = s.goal.trim()
  const goalPlanned = data.tasks.some((t) => !t.done && t.title.trim().toLowerCase() === goal.toLowerCase())

  async function add() {
    if (!made) return
    setLine('')
    setSite(null)
    await addTask(made)
  }
  // Continue with a task still in the box adds it.
  useEffect(() => {
    beforeNext.current = add
    return () => {
      beforeNext.current = null
    }
  })

  const reads = made && [
    dayText(made.day, today),
    made.start,
    estimate(made.estimate ?? DEFAULT_BLOCK),
    made.due && `due ${dayText(made.due, today).replace(/^To/, 'to')}`,
    made.priority === 1 && 'top priority',
    made.sites?.[0],
  ].filter(Boolean)

  return (
    <>
      <Title heading={heading} sub="Say what and when, in any order. Without a time it takes the first free one.">
        What's on {day === today ? 'today' : 'tomorrow'}?
      </Title>
      <form
        className="su-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        {/* Enter adds what's typed; with nothing typed it moves on. */}
        <input className="field su-input" value={line} onChange={(e) => setLine(e.target.value)} onKeyDown={(e) => !line.trim() && onEnter(onNext)(e)} autoFocus autoComplete="off" placeholder="Essay, 3pm, 45m" aria-label="A task" />
        <button className="pill quiet" type="submit" disabled={!made}>
          Add
        </button>
      </form>
      {made ? (
        <p className="su-reads num" aria-live="polite">
          {reads.join(', ')}
        </p>
      ) : (
        goal && !goalPlanned && (
          <button className="chip su-goal-chip" onClick={() => setLine(`${goal}, 1h`)}>
            {goal}, 1h
          </button>
        )
      )}
      {made && where.length > 0 && (
        <div className="su-field su-where">
          <span className="label">On a website? Time there counts for it by itself</span>
          <div className="chips su-chips">
            {where.map((d) => (
              <button key={d} type="button" className="chip" aria-pressed={site === d} onClick={() => setSite(site === d ? null : d)}>
                <Favicon domain={d} size={14} /> {d}
              </button>
            ))}
          </div>
        </div>
      )}
      {planned.length + later.length > 0 && (
        <ul className="su-tasks" aria-label="Planned">
          {[...planned, ...later].map((t) => (
            <li key={t.id}>
              <span className="num su-task-at">{t.day === day ? t.start : dayText(t.day, today)}</span>
              <span className="su-dot" style={{ '--c': colorHex(t.color) ?? 'var(--ash)' }} />
              <span className="su-task-title">{t.title}</span>
              {t.sites[0] && <Favicon domain={siteDomain(t.sites[0])} size={14} />}
              <button className="icon-btn" aria-label={`Remove ${t.title}`} title="Remove" onClick={() => removeTask(t.id)}>
                <X size={14} strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {calendarBuilt() && <CalendarRow gcal={data.gcal} now={now} />}
    </>
  )
}

function CalendarRow({ gcal, now }) {
  const [problem, setProblem] = useState(null)
  async function connect() {
    setProblem(null)
    const { reason } = await connectCalendar()
    if (reason) setProblem(reason)
  }
  const on = gcal.connected && gcal.error !== 'signin'
  return (
    <div className="sheet-group su-group su-cal">
      <div className="sheet-row set-row">
        <span className="sheet-row-text">
          <span>Google Calendar</span>
          <span className="sheet-row-note">{on ? calendarStatus(gcal, now) : (problem ?? 'Events you add on your phone show up here')}</span>
        </span>
        {on ? (
          <span className="su-on">
            <Check size={14} strokeWidth={2.25} /> Connected
          </span>
        ) : (
          <button className="chip" onClick={connect}>
            Connect
          </button>
        )}
      </div>
    </div>
  )
}

function useShortcut() {
  const [keys, setKeys] = useState('')
  useEffect(() => {
    chrome.commands.getAll().then((all) => setKeys(all.find((c) => c.name === '_execute_action')?.shortcut ?? '')).catch(() => {})
  }, [])
  return keys
}

export function ReachStep({ data, s, set, planned, now, heading }) {
  const pinned = usePinned()
  const keys = useShortcut()
  const { counting, limit, rest } = sampleOverlays({ data, s, planned, now })
  return (
    <>
      <Title heading={heading} sub="A small counter sits in the corner of every website. Click it for more.">
        With you on every page
      </Title>
      <ul className={`su-legend ${s.island ? '' : 'off'}`}>
        <li>
          <Overlay v={counting} />
          <span>On a task's site, your time counts by itself</span>
        </li>
        <li>
          <Overlay v={limit} />
          <span>On {siteNames(s.sites.slice(0, 1))}, what's left of your limit</span>
        </li>
        <li>
          <Overlay v={rest} />
          <span>Anywhere else, today's productive time and a timer</span>
        </li>
      </ul>
      <div className="sheet-group su-group">
        <Toggle label="Show the overlay" note="Tabs that are already open need a reload" on={s.island} onChange={(island) => set({ island })} />
        <div className="sheet-row set-row">
          <span className="sheet-row-text">
            <span>Pin LivingOS</span>
            <span className="sheet-row-note">
              {pinned ? `Your next three tasks, one click away${keys ? `, or ${keys}` : ''}` : 'Click the puzzle piece in the toolbar, then the pin beside LivingOS'}
            </span>
          </span>
          {pinned && (
            <span className="su-on" role="status">
              <Check size={14} strokeWidth={2.25} /> Pinned
            </span>
          )}
        </div>
      </div>
      <AiKey ai={data.ai} className="su-group su-ai" />
    </>
  )
}

export function ReadyStep({ data, s, day, planned, loosened, heading, onEdit }) {
  const name = data.ntp.name.trim()
  const goal = goalText(s, data.today)
  const [next, ...others] = planned
  const rows = [
    ['goal', 'Goal', goal || 'Not set'],
    ['limit', 'Daily limit', s.budgetMin ? `${duration(s.budgetMin * 60)} for ${siteNames(s.sites)}` : `None for ${siteNames(s.sites)}`],
    ['past', 'Past it', `${cap(s.bossLevel)} bosses`],
    ...(s.instead.trim() ? [['past', 'Instead', s.instead.trim()]] : []),
    ['day', 'Your day', `${s.dayStart} to ${s.dayEnd}`],
    ['today', day === data.today ? 'Today' : 'Tomorrow', next ? `${next.title} at ${next.start}${others.length ? `, and ${plural(others.length, 'more', 'more')}` : ''}` : 'Nothing yet'],
  ]
  return (
    <>
      <Title heading={heading} sub={loosened.length ? `Looser rules start tomorrow: ${loosened.join(', ')}.` : 'All of it can change later, in Settings.'}>
        {name ? `You're set, ${name}` : "You're set"}
      </Title>
      <ul className="su-recap">
        {rows.map(([step, label, value]) => (
          <li key={label}>
            <button onClick={() => onEdit(step)} aria-label={`${label}: ${value}. Change it`}>
              <span className="su-recap-label">{label}</span>
              <span className="su-recap-value">{value}</span>
              <ChevronRight size={16} strokeWidth={1.75} />
            </button>
          </li>
        ))}
      </ul>
      <details className="su-privacy">
        <summary>What leaves this computer</summary>
        <ul>
          <li>What you type in the search box goes to Google for suggestions. You can turn that off in Customize.</li>
          {data.ai.on ? (
            <>
              <li>When you open YouTube for a task, each video's title and channel go to Google's Gemini with that task's title and notes, to check that it fits.</li>
              <li>What you write in Tell LivingOS goes to Gemini with your tasks' titles and times.</li>
            </>
          ) : (
            <li>AI is off. Nothing goes to Google's Gemini unless you add a key.</li>
          )}
          {calendarBuilt() && <li>Google Calendar, if you connect it, syncs with Google.</li>}
          <li>Everything else, your history and your goal included, stays here.</li>
        </ul>
      </details>
    </>
  )
}
