import { BarChart3, CalendarDays, Circle, History, Search as SearchIcon, Settings as Cog, SlidersHorizontal, X } from 'lucide-react'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { buildRows, classify, googleSearchUrl, matchHistory, parseGoogleSuggest, splitMatch, suggestUrl } from '../shared/omnibox.js'
import { clearSearches, forgetSearch, rememberSearch, restoreSearches } from '../shared/ntp.js'
import { searchMenu } from '../shared/pageMenu.js'
import { hostOf } from '../shared/sites.js'
import { send } from '../shared/store.js'
import { Favicon } from '../ui/Favicon.jsx'
import { go } from '../ui/hooks.js'

const PAGE_ICONS = { '/plan': CalendarDays, '/time': BarChart3, '/settings': Cog, customize: SlidersHorizontal }
const googleCache = new Map()

// The search box: Google search, addresses, your history, and your tasks, in one place. `onMenu(e, label, items,
// onPick)` opens a suggestion's right-click menu, `offer(message, back)` a note with Undo.
export const SearchBox = forwardRef(function SearchBox({ data, onCustomize, onEdit, onMenu, offer }, ref) {
  const { ntp, recent, tasks } = data
  const [typed, setTyped] = useState('')
  const [sel, setSel] = useState(-1)
  const [focused, setFocused] = useState(false)
  // The box takes focus when the tab opens, but the list waits for a click or a key,
  // so the day strip under it stays in view.
  const [engaged, setEngaged] = useState(false)
  // Whether anything was typed since it took the focus. Until then the page's keys work (useShortcuts.js).
  const [touched, setTouched] = useState(false)
  const [google, setGoogle] = useState([])
  const [history, setHistory] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const input = useRef(null)

  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), [])

  useEffect(() => {
    input.current?.focus()
  }, [])

  // Google's suggestions, as you type. Answers for older text are dropped.
  useEffect(() => {
    const c = classify(typed)
    if (!ntp.googleSuggest || (c.kind !== 'query' && c.kind !== 'url')) {
      setGoogle([])
      return
    }
    const q = c.text
    if (googleCache.has(q)) {
      setGoogle(googleCache.get(q))
      return
    }
    const ctrl = new AbortController()
    const id = setTimeout(async () => {
      try {
        const res = await fetch(suggestUrl(q), { signal: ctrl.signal, credentials: 'omit' })
        const rows = parseGoogleSuggest(await res.json())
        googleCache.set(q, rows)
        setGoogle(rows)
      } catch {
        // Offline or aborted: keep what's there.
      }
    }, 60)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [typed, ntp.googleSuggest])

  // Your history and bookmarks.
  useEffect(() => {
    const c = classify(typed)
    if (!ntp.historySuggest || (c.kind !== 'query' && c.kind !== 'url')) {
      setHistory([])
      setBookmarks([])
      return
    }
    let live = true
    const text = c.text
    chrome.history
      ?.search({ text, startTime: 0, maxResults: 200 })
      .then((items) => live && setHistory(matchHistory(items, text)))
      .catch(() => {})
    chrome.bookmarks
      ?.search(text)
      .then((items) => {
        if (!live) return
        setBookmarks(
          items
            .filter((b) => b.url && hostOf(b.url))
            .slice(0, 2)
            .map((b) => ({ kind: 'url', text: b.title || hostOf(b.url), url: b.url, source: 'bookmark' })),
        )
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [typed, ntp.historySuggest])

  const rows = buildRows({ input: typed, history, bookmarks, google, tasks, gated: data.gated, recent })
  const open = focused && engaged && rows.length > 0
  const current = sel >= 0 ? rows[sel] : null
  const shown = current && (current.kind === 'query' || current.kind === 'recent') ? current.text : typed

  function change(text) {
    setEngaged(true)
    setTyped(text)
    setSel(-1)
  }

  async function visit(url, newTab) {
    if (newTab) {
      chrome.tabs.create({ url, active: true })
      change('')
      return
    }
    if (/^https?:/i.test(url)) location.assign(url)
    else {
      const tab = await chrome.tabs.getCurrent()
      chrome.tabs.update(tab.id, { url })
    }
  }

  async function activate(row, newTab = ntp.newTab) {
    if (!row) return
    if (row.kind === 'query' || row.kind === 'recent') {
      await rememberSearch(row.text)
      visit(googleSearchUrl(row.text), newTab)
    } else if (row.kind === 'url') {
      visit(row.url, newTab)
    } else if (row.kind === 'task') {
      await send('timer:start', { taskId: row.id })
      change('')
    } else if (row.kind === 'page') {
      change('')
      if (row.route === 'customize') onCustomize()
      else go(row.route)
    }
  }

  async function openWindow(row) {
    if (row.kind !== 'url') await rememberSearch(row.text)
    chrome.windows.create({ url: row.kind === 'url' ? row.url : googleSearchUrl(row.text) })
  }

  // The list stays while its menu is open: the focus goes to the menu, and comes back here after.
  function onRowMenu(e, row) {
    const does = {
      open: () => activate(row),
      'open-tab': () => activate(row, true),
      'open-window': () => openWindow(row),
      copy: () => navigator.clipboard.writeText(row.url ?? row.text).catch(() => {}),
      edit: () => onEdit(row.id),
      forget: () => forgetSearch(row.text),
      'forget-all': async () => {
        const list = await clearSearches()
        offer('Recent searches cleared', () => restoreSearches(list))
      },
    }
    onMenu(e, 'Suggestion actions', searchMenu(row), ({ id }) => does[id]())
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && e.ctrlKey && !touched) return // Mark done, for the task under the mouse
    if (e.key === 'ArrowDown' && !engaged) {
      e.preventDefault()
      setEngaged(true)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSel((s) => Math.min(s + 1, rows.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSel((s) => Math.max(s - 1, -1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      activate(current ?? rows[0], e.altKey || ntp.newTab)
    } else if (e.key === 'Escape') {
      if (sel >= 0) setSel(-1)
      else if (typed) change('')
      else input.current?.blur()
    } else if (e.key === 'Delete' && e.shiftKey && current?.kind === 'recent') {
      e.preventDefault()
      forgetSearch(current.text)
      setSel(-1)
    }
  }

  return (
    <div className={`search ${open ? 'open' : ''}`}>
      <div className="search-field">
        <SearchIcon size={20} strokeWidth={1.75} className="search-lead" />
        <input
          ref={input}
          className="search-input"
          value={shown}
          placeholder="Search Google or type a URL"
          spellCheck={false}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls="search-list"
          aria-activedescendant={sel >= 0 ? `sug-${sel}` : undefined}
          aria-label="Search Google or type a URL"
          data-idle={touched ? undefined : ''}
          onChange={(e) => {
            setTouched(true)
            change(e.target.value)
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onMouseDown={() => setEngaged(true)}
          onBlur={(e) => {
            if (e.relatedTarget?.closest('.ctx')) return
            setTouched(false)
            setFocused(false)
            setEngaged(false)
            setSel(-1)
          }}
        />
        {typed && (
          <button className="icon-btn search-clear" aria-label="Clear" onMouseDown={(e) => e.preventDefault()} onClick={() => change('')}>
            <X size={16} strokeWidth={1.75} />
          </button>
        )}
      </div>
      {open && (
        <div className="search-drop">
          <ul id="search-list" role="listbox" className="search-list">
            {rows.map((row, i) => (
              <Row
                key={`${row.kind}-${row.url ?? row.id ?? row.text}-${i}`}
                id={`sug-${i}`}
                row={row}
                typed={typed}
                selected={i === sel}
                onHover={() => setSel(i)}
                onMenu={(e) => onRowMenu(e, row)}
                onPick={(newTab) => activate(row, newTab || ntp.newTab)}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
})

function Row({ id, row, typed, selected, onHover, onMenu, onPick }) {
  const pick = (e) => onPick(e.ctrlKey || e.metaKey || e.button === 1)
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      className={`sug ${selected ? 'on' : ''} ${row.kind}`}
      onMouseMove={selected ? undefined : onHover}
      onMouseDown={(e) => e.preventDefault()}
      onClick={pick}
      onContextMenu={onMenu}
      onAuxClick={(e) => e.button === 1 && pick(e)}
    >
      <span className="sug-icon">
        <RowIcon row={row} />
      </span>
      <span className="sug-text">
        <RowText row={row} typed={typed} />
      </span>
      <RowMeta row={row} selected={selected} />
    </li>
  )
}

function RowIcon({ row }) {
  if (row.kind === 'url') return <Favicon domain={hostOf(row.url)} size={16} />
  if (row.kind === 'recent') return <History size={16} strokeWidth={1.75} />
  if (row.kind === 'task') return <Circle size={14} strokeWidth={1.75} />
  if (row.kind === 'page') {
    const Icon = PAGE_ICONS[row.route] ?? SlidersHorizontal
    return <Icon size={16} strokeWidth={1.75} />
  }
  return <SearchIcon size={16} strokeWidth={1.75} />
}

function RowText({ row, typed }) {
  if (row.kind === 'query' || row.kind === 'recent') {
    return splitMatch(row.text, row.kind === 'query' ? typed : '').map((part, i) =>
      part.bold ? <b key={i}>{part.text}</b> : <span key={i}>{part.text}</span>,
    )
  }
  if (row.kind === 'url') {
    const host = hostOf(row.url)
    if (row.typed || row.text.toLowerCase().startsWith(host)) return <span>{row.text}</span>
    return (
      <>
        <span>{row.text}</span>
        <span className="sug-sub"> · {host}</span>
      </>
    )
  }
  return <span>{row.text}</span>
}

function RowMeta({ row, selected }) {
  if (row.kind === 'url' && row.gated) return <span className="sug-gated">Gated</span>
  if (row.kind === 'recent') {
    return (
      <button
        className="icon-btn sug-remove"
        aria-label={`Remove ${row.text} from recent searches`}
        onClick={(e) => {
          e.stopPropagation()
          forgetSearch(row.text)
        }}
      >
        <X size={14} strokeWidth={1.75} />
      </button>
    )
  }
  if (!selected) return null
  const words = { query: 'Google Search', url: 'Open', task: 'Start timer', page: 'Open' }
  return <span className="sug-meta">{words[row.kind]}</span>
}
