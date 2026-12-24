import { AlignLeft, CircleHelp, Clock, Flag, Globe, Hash, Lock, Palette, Repeat, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { colorHex, knownColor, tagColor } from '../shared/colors.js'
import { hmToMin } from '../shared/dates.js'
import { lockText } from '../shared/lock.js'
import { DEFAULT_BLOCK, minLabel, suggestStart } from '../shared/plan.js'
import { siteNames } from '../shared/sites.js'
import { send } from '../shared/store.js'
import { isUrgent, leftText, daysLeft } from '../shared/tally.js'
import { addTask, canRepeat, leavesRepeat, parseQuickAdd, patchTask, removeTask, repeatDays, repeatTask, sessionDays, withTaskDefaults } from '../shared/tasks.js'
import { addSite, siteDomain } from '../shared/tasksites.js'
import { ColorSwatches } from '../ui/ColorSwatches.jsx'
import { DateButton } from '../ui/DatePicker.jsx'
import { Dialog } from '../ui/Dialog.jsx'
import { Favicon } from '../ui/Favicon.jsx'
import { PRIORITIES, PriorityIcon } from '../ui/Priority.jsx'
import { REPEAT_TIP, RepeatDays } from '../ui/RepeatDays.jsx'
import { spanText, TimeButton } from '../ui/TimeSelect.jsx'
import './tasks.css'

// Add or edit a task the way you'd make a calendar event: a title, when it happens,
// when it's due, how much it matters and its colour. Typing '45m', 'at 3pm', 'due fri',
// 'p1' or '#tag' in the title fills the fields too. Without a time it starts at the first free slot of its
// length (from now today, from `dayStart` on other days), and you move it; Untimed leaves it without one.
// Repeat copies it to other weekdays when you save, with or without a deadline.
// `gated` is the distraction list: those sites can't be a task's sites.
// `change(label, fn)` runs what the dialog writes; the Plan page passes its own, so it can be undone. With
// `splits`, one session of a repeated task given another title or deadline becomes a task of its own.
export function TaskDialog({ task, initial = {}, tasks = [], today, dayStart, timerId, gated = [], change = (label, fn) => fn(), splits, onClose, onSaved }) {
  const editing = Boolean(task)
  const base = withTaskDefaults(task ?? { day: today, ...initial })
  const [title, setTitle] = useState(task?.title ?? initial.title ?? '')
  const [picked, setPicked] = useState({}) // fields set by hand win over words in the title
  const titleRef = useRef(null)

  const parsed = editing && title === task.title ? { fields: { title }, tokens: [] } : parseQuickAdd(title, today)
  const value = (k) => (k in picked ? picked[k] : (parsed.fields[k] ?? base[k]))
  const pick = (k, v) => setPicked((p) => ({ ...p, [k]: v }))

  const untimed = 'start' in picked ? picked.start === null : Boolean(editing && !base.start && !parsed.fields.start)
  const from = value('day') ?? today
  const day = untimed && from < today ? today : from // an untimed one from an earlier day is on today's list
  const est = value('estimate')
  const free = minLabel(suggestStart(tasks, day, est, { today, nowMin: minuteNow(), dayStart }))
  const start = untimed ? null : (value('start') ?? free)
  const due = value('due')
  const priority = value('priority')
  const tag = value('tag')
  const notes = value('notes')
  const sites = value('sites') ?? []
  const helpers = value('helpers') ?? []
  const locked = Boolean(value('locked'))
  const [refused, setRefused] = useState('') // why a running locked block refused the save or the delete
  const [online, setOnline] = useState(base.sites.length > 0 || base.helpers.length > 0)
  const [siteText, setSiteText] = useState('')
  const [weekdays, setWeekdays] = useState(initial.repeat ?? []) // copied to these days too
  const [siteError, setSiteError] = useState('')
  // Until you pick one, a task wears the colour you last gave its tag.
  const color = 'color' in picked ? picked.color : (knownColor(base.color) ?? tagColor(tasks, tag))
  const startMin = hmToMin(start ?? free)
  const endMin = Math.min(startMin + (est || DEFAULT_BLOCK), 24 * 60)
  const left = daysLeft({ due }, today)
  const repeatable = canRepeat({ day, due, done: task?.done }, today)
  const tips = {
    untimed: 'No set time and no reminders. It stays on your day until you mark it done.',
    lock: `Shuts ${siteNames(gated) || 'your distracting sites'} for as long as this task lasts, even if you have time left on your limit. Once it starts, you can't move, shorten or delete the task until it ends.`,
    online: 'For work you do on a website. Add the site, and time you spend there counts for this task by itself.',
    deadline: 'The day it has to be finished. It shows on the new tab with the days left.',
    priority: 'Higher ones come first in your deadlines.',
    tag: 'A word that groups tasks. A new task with the same tag gets the same colour.',
  }

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && save()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  // Adds what's typed in the site box. Returns the new list, or null when it isn't a site.
  function addTyped() {
    const r = addSite(sites, siteText, gated)
    if (r.error) {
      setSiteError(r.error)
      return null
    }
    pick('sites', r.list)
    setSiteText('')
    setSiteError('')
    return r.list
  }

  function toggleOnline() {
    if (online) {
      pick('sites', [])
      pick('helpers', [])
      setSiteText('')
      setSiteError('')
    }
    setOnline(!online)
  }

  async function save() {
    const clean = (parsed.fields.title ?? title).trim()
    if (!clean) {
      titleRef.current?.focus()
      return
    }
    // A site still in the box counts as added; one that isn't a site keeps the dialog open.
    let siteList = sites
    if (online && siteText.trim()) {
      siteList = addTyped()
      if (!siteList) return
    }
    const fields = {
      title: clean,
      day,
      start,
      estimate: est ?? null,
      due: due ?? null,
      priority,
      tag: tag || null,
      color: color ?? null,
      notes: notes?.trim() || null,
      locked,
    }
    // Only what you changed here, so a helper added in the background meanwhile isn't lost.
    if ('sites' in picked || siteList !== sites) fields.sites = siteList
    if ('helpers' in picked) fields.helpers = helpers
    if (editing && due && !task.due) fields.tallyFrom = today
    if (editing && splits && leavesRepeat(task, fields)) fields.series = null
    const r = await change(editing ? 'edit' : 'new task', async () => {
      const kept = editing && (await patchTask(task.id, fields))
      if (kept?.ok === false) return kept
      const saved = editing ? task : await addTask(fields)
      const days = repeatable ? repeatDays(day, due, weekdays, today) : []
      if (days.length) await repeatTask(saved.id, days)
    })
    if (r?.ok === false) return setRefused(lockText(r))
    onSaved?.()
    onClose()
  }

  async function remove() {
    const r = await change('delete', () => removeTask(task.id))
    if (r?.ok === false) return setRefused(lockText(r))
    if (timerId === task.id) await send('timer:stop')
    onClose()
  }

  const footer = (
    <>
      {editing ? (
        <button type="button" className="link small dialog-delete" onClick={remove}>
          <Trash2 size={14} strokeWidth={1.5} /> Delete task
        </button>
      ) : (
        <span className="dialog-tip small muted">
          Try <span className="kbd">at 3pm</span> <span className="kbd">45m</span> <span className="kbd">due fri</span> <span className="kbd">p1</span> in the title
        </span>
      )}
      <span className="grow" />
      <button type="button" className="pill quiet" onClick={onClose}>
        Cancel
      </button>
      <button type="button" className="pill" onClick={save} title="Ctrl+Enter">
        {editing ? 'Save' : 'Add task'}
      </button>
    </>
  )

  return (
    <Dialog title={editing ? 'Edit task' : 'New task'} label={editing ? 'Edit task' : 'Add a task'} onClose={onClose} className="task-dialog" footer={footer}>
      <div className={`td-title ${color ? 'has-color' : ''}`} style={{ '--c': colorHex(color) ?? 'var(--line)' }}>
        <input
          ref={titleRef}
          className="td-title-input"
          value={title}
          placeholder="What needs doing?"
          aria-label="Title"
          spellCheck={false}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.ctrlKey && save()}
        />
      </div>
      {parsed.tokens.length > 0 && (
        <div className="dialog-tokens" aria-label="Read from the title">
          {parsed.tokens.map((t) => (
            <span key={t.kind} className="chip token num">
              {t.label}
            </span>
          ))}
        </div>
      )}

      <div className="props">
        <Prop name="when" icon={<Clock size={16} strokeWidth={1.5} />} label="When">
          <DateButton kind="day" value={day} today={today} onChange={(v) => pick('day', v ?? today)} />
          {!untimed && (
            <>
              <TimeButton value={startMin} onChange={(m) => pick('start', minLabel(m))} />
              <span className="muted">–</span>
              <TimeButton value={endMin} after={startMin} onChange={(m) => pick('estimate', m - startMin)} />
              <span className="muted small prop-note">{spanText(endMin - startMin)}</span>
            </>
          )}
          <button type="button" className="chip td-untimed" aria-pressed={untimed} data-tip={tips.untimed} onClick={() => pick('start', untimed ? (base.start ?? parsed.fields.start ?? free) : null)}>
            Untimed
          </button>
        </Prop>

        {repeatable && (
          <Prop name="repeat" icon={<Repeat size={16} strokeWidth={1.5} />} label="Repeat" tip={REPEAT_TIP} help>
            <RepeatDays value={weekdays} onChange={setWeekdays} from={day} due={due} taken={sessionDays(tasks, task?.id)} today={today} />
          </Prop>
        )}

        {!untimed && (
          <Prop name="lock" icon={<Lock size={16} strokeWidth={1.5} />} label="Lock my sites" tip={tips.lock} help>
            <button type="button" role="switch" aria-checked={locked} aria-label="Lock my sites" className="switch" data-tip={tips.lock} onClick={() => pick('locked', !locked)}>
              <span />
            </button>
          </Prop>
        )}

        <Prop name="online" icon={<Globe size={16} strokeWidth={1.5} />} label="Online" tip={tips.online} help top>
          <button type="button" role="switch" aria-checked={online} aria-label="Online" className="switch td-online" data-tip={tips.online} onClick={toggleOnline}>
            <span />
          </button>
          {online && (
            <div className="td-sites">
              <input
                className="prop-input"
                value={siteText}
                placeholder="Paste a link or type a site"
                aria-label="Add a site"
                aria-invalid={Boolean(siteError)}
                spellCheck={false}
                onChange={(e) => {
                  setSiteText(e.target.value)
                  setSiteError('')
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return
                  e.preventDefault()
                  addTyped()
                }}
              />
              {siteError && <p className="small rose-c td-site-error">{siteError}</p>}
              {sites.length > 0 && <SiteChips list={sites} onRemove={(s) => pick('sites', sites.filter((x) => x !== s))} />}
              {helpers.length > 0 && (
                <div className="td-helpers">
                  <span className="small muted">Helpers</span>
                  <SiteChips list={helpers} onRemove={(s) => pick('helpers', helpers.filter((x) => x !== s))} />
                </div>
              )}
            </div>
          )}
        </Prop>

        <Prop name="deadline" icon={<Flag size={16} strokeWidth={1.5} />} label="Deadline" tip={tips.deadline}>
          <DateButton value={due} today={today} min={today} placeholder="Add deadline" clearable onChange={(v) => pick('due', v)} />
          {due && <span className={`small prop-note ${isUrgent({ due }, today) ? 'amber-c' : 'muted'}`}>{leftText(left)}</span>}
        </Prop>

        <Prop name="priority" icon={<PriorityIcon level={priority} size={16} />} label="Priority" tip={tips.priority}>
          <div className="segmented prio-seg" role="radiogroup" aria-label="Priority">
            {PRIORITIES.map((p) => (
              <button type="button" key={p.level} role="radio" aria-checked={priority === p.level} aria-selected={priority === p.level} onClick={() => pick('priority', p.level)}>
                <PriorityIcon level={p.level} size={12} />
                {p.name}
              </button>
            ))}
          </div>
        </Prop>

        <Prop name="colour" icon={<Palette size={16} strokeWidth={1.5} />} label="Colour">
          <ColorSwatches value={color} onChange={(v) => pick('color', v)} />
        </Prop>

        <Prop name="tag" icon={<Hash size={16} strokeWidth={1.5} />} label="Tag" tip={tips.tag}>
          <input
            className="prop-input"
            value={tag ?? ''}
            placeholder="Add a tag, like physics"
            aria-label="Tag"
            spellCheck={false}
            onChange={(e) => pick('tag', e.target.value.replace(/^#/, '').trim().toLowerCase() || null)}
          />
        </Prop>

        <Prop name="notes" icon={<AlignLeft size={16} strokeWidth={1.5} />} label="Notes" top>
          <textarea
            className="prop-input prop-notes"
            value={notes ?? ''}
            placeholder="Add notes or a link"
            aria-label="Notes"
            rows={2}
            onChange={(e) => pick('notes', e.target.value)}
          />
        </Prop>
      </div>
      {refused && (
        <p className="small amber-c td-refused" role="alert">
          {refused}
        </p>
      )}
    </Dialog>
  )
}

// A task's sites as chips: the site's icon, the entry, and an × to take it off.
function SiteChips({ list, onRemove }) {
  return (
    <div className="td-chips">
      {list.map((entry) => (
        <span key={entry} className="chip td-chip">
          <Favicon domain={siteDomain(entry)} size={14} />
          <span className="td-chip-name">{entry}</span>
          <button type="button" className="icon-btn" aria-label={`Remove ${entry}`} title="Remove" onClick={() => onRemove(entry)}>
            <X size={12} strokeWidth={1.75} />
          </button>
        </span>
      ))}
    </div>
  )
}

const minuteNow = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

// One property of the task: an icon and a name on the left, its controls on the right. `tip` says what it
// does when you rest on the name; `help` puts a question mark there, for a name that doesn't explain itself.
function Prop({ name, icon, label, tip, help, top, children }) {
  return (
    <div className={`prop ${top ? 'prop-top' : ''}`} data-prop={name}>
      <span className="prop-label" data-tip={tip}>
        <span className="prop-icon" aria-hidden="true">
          {icon}
        </span>
        {label}
        {help && <CircleHelp className="prop-help" size={13} strokeWidth={1.6} aria-hidden="true" />}
      </span>
      <div className="prop-value">{children}</div>
    </div>
  )
}
