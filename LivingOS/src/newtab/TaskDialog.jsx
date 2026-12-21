import { AlignLeft, Clock, Flag, Globe, Hash, Palette, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { colorHex, knownColor, tagColor } from '../shared/colors.js'
import { hmToMin } from '../shared/dates.js'
import { estimate as estimateText } from '../shared/format.js'
import { DEFAULT_BLOCK, minLabel } from '../shared/plan.js'
import { send } from '../shared/store.js'
import { isUrgent, leftText, daysLeft } from '../shared/tally.js'
import { addTask, parseQuickAdd, patchTask, removeTask, withTaskDefaults } from '../shared/tasks.js'
import { addSite, siteDomain } from '../shared/tasksites.js'
import { ColorSwatches } from '../ui/ColorSwatches.jsx'
import { DateButton } from '../ui/DatePicker.jsx'
import { Dialog } from '../ui/Dialog.jsx'
import { Favicon } from '../ui/Favicon.jsx'
import { Popover } from '../ui/Popover.jsx'
import { PRIORITIES, PriorityIcon } from '../ui/Priority.jsx'
import { spanText, TimeButton } from '../ui/TimeSelect.jsx'
import './tasks.css'

const ESTIMATES = [15, 30, 45, 60, 90, 120, 180, 240]

// Add or edit a task the way you'd make a calendar event: a title, when it happens,
// when it's due, how much it matters and its colour. Typing '45m', 'at 3pm', 'due fri',
// 'p1' or '#tag' in the title fills the fields too. `gated` is the distraction list: those sites
// can't be a task's sites.
export function TaskDialog({ task, initial = {}, tasks = [], today, timerId, gated = [], onClose, onSaved }) {
  const editing = Boolean(task)
  const base = withTaskDefaults(task ?? { day: today, ...initial })
  const [title, setTitle] = useState(task?.title ?? initial.title ?? '')
  const [picked, setPicked] = useState({}) // fields set by hand win over words in the title
  const titleRef = useRef(null)

  const parsed = editing && title === task.title ? { fields: { title }, tokens: [] } : parseQuickAdd(title, today)
  const value = (k) => (k in picked ? picked[k] : (parsed.fields[k] ?? base[k]))
  const pick = (k, v) => setPicked((p) => ({ ...p, [k]: v }))

  const day = value('day') ?? today
  const start = value('start')
  const est = value('estimate')
  const due = value('due')
  const priority = value('priority')
  const tag = value('tag')
  const notes = value('notes')
  const sites = value('sites') ?? []
  const helpers = value('helpers') ?? []
  const [online, setOnline] = useState(base.sites.length > 0 || base.helpers.length > 0)
  const [siteText, setSiteText] = useState('')
  const [siteError, setSiteError] = useState('')
  // Until you pick one, a task wears the colour you last gave its tag.
  const color = 'color' in picked ? picked.color : (knownColor(base.color) ?? tagColor(tasks, tag))
  const startMin = start ? hmToMin(start) : null
  const endMin = startMin === null ? null : Math.min(startMin + (est || DEFAULT_BLOCK), 24 * 60)
  const left = daysLeft({ due }, today)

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
      start: start ?? null,
      estimate: est ?? null,
      due: due ?? null,
      priority,
      tag: tag || null,
      color: color ?? null,
      notes: notes?.trim() || null,
    }
    // Only what you changed here, so a helper added in the background meanwhile isn't lost.
    if ('sites' in picked || siteList !== sites) fields.sites = siteList
    if ('helpers' in picked) fields.helpers = helpers
    if (editing) {
      if (due && !task.due) fields.tallyFrom = today
      await patchTask(task.id, fields)
    } else {
      await addTask(fields)
    }
    onSaved?.()
    onClose()
  }

  async function remove() {
    if (timerId === task.id) await send('timer:stop')
    await removeTask(task.id)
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
          <TimeButton value={startMin} onChange={(m) => pick('start', minLabel(m))} />
          {startMin !== null && (
            <>
              <span className="muted">–</span>
              <TimeButton value={endMin} after={startMin} onChange={(m) => pick('estimate', m - startMin)} />
              <span className="muted small prop-note">{spanText(endMin - startMin)}</span>
              <button type="button" className="icon-btn field-clear" aria-label="Remove the time" title="Remove the time" onClick={() => pick('start', null)}>
                <X size={14} strokeWidth={1.75} />
              </button>
            </>
          )}
          {startMin === null && <EstimateButton value={est} onChange={(v) => pick('estimate', v)} />}
        </Prop>

        <Prop name="online" icon={<Globe size={16} strokeWidth={1.5} />} label="Online" top>
          <button type="button" role="switch" aria-checked={online} aria-label="Online" className="switch td-online" onClick={toggleOnline}>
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

        <Prop name="deadline" icon={<Flag size={16} strokeWidth={1.5} />} label="Deadline">
          <DateButton value={due} today={today} min={today} placeholder="Add deadline" clearable onChange={(v) => pick('due', v)} />
          {due && <span className={`small prop-note ${isUrgent({ due }, today) ? 'amber-c' : 'muted'}`}>{leftText(left)}</span>}
        </Prop>

        <Prop name="priority" icon={<PriorityIcon level={priority} size={16} />} label="Priority">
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

        <Prop name="tag" icon={<Hash size={16} strokeWidth={1.5} />} label="Tag">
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

// One property of the task: an icon and a name on the left, its controls on the right.
function Prop({ name, icon, label, top, children }) {
  return (
    <div className={`prop ${top ? 'prop-top' : ''}`} data-prop={name}>
      <span className="prop-label">
        <span className="prop-icon" aria-hidden="true">
          {icon}
        </span>
        {label}
      </span>
      <div className="prop-value">{children}</div>
    </div>
  )
}

function EstimateButton({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  return (
    <>
      <button type="button" ref={ref} className={`field-btn ${value ? '' : 'is-empty'}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        {value ? `Takes ${estimateText(value)}` : 'How long?'}
      </button>
      {open && (
        <Popover anchor={ref.current} onClose={() => setOpen(false)} className="time-pop" label="How long it takes">
          <ul className="time-list" role="listbox">
            {[null, ...ESTIMATES].map((m) => (
              <li key={m ?? 'none'}>
                <button
                  type="button"
                  role="option"
                  aria-selected={m === value}
                  className={`time-opt ${m === value ? 'on' : ''}`}
                  onClick={() => {
                    onChange(m)
                    setOpen(false)
                  }}
                >
                  {m ? spanText(m) : <span className="muted">No estimate</span>}
                </button>
              </li>
            ))}
          </ul>
        </Popover>
      )}
    </>
  )
}
