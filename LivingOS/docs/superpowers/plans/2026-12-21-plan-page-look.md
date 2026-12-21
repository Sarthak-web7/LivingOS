# Plan Page Look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Plan your day page (`#/plan`) sits on the new tab's wallpaper and glass, under the same bookmarks bar and top bar, with fewer words and no "·".

**Architecture:** The planner root takes the new tab's classes (`ntp`, `walled`, `bend`, `with-bar`), so the glass, the photo-text greys and the bookmarks styles in `wallpaper.css` and `bookmarks.css` apply to it unchanged. The sidebar and the calendar become two cards in a grid under a shared top bar (`TopNav.jsx`, used by Home too). Customize and Settings render as their existing Sheet panels from local planner state.

**Tech Stack:** React 19, Vite, plain CSS, lucide-react. Checks: a Playwright harness in the session scratchpad loading a scratch build (`npx vite build --outDir <scratchpad>/dist`), as in earlier rounds.

**Spec:** `docs/superpowers/specs/2026-12-21-plan-page-look-design.md`

## Global Constraints

- No "·" in any text the planner shows: visible text, `title` tooltips, `aria-label`s, `document.title`.
- Inter everywhere, sentence case, no all-caps labels.
- Planning behaviour unchanged: drag to create, drag in from the side, move, stretch, quick block, block card, TaskDialog, Day/Week, Done planning.
- Glass values come from the existing variables only (`--glass-tint`, `--glass-frost`, `--wall-dim`, `--wall-blur`); no new sliders.
- Source files mix CRLF and LF: normalise line endings before exact-text edits.
- The user commits their own work: no commits unless asked.

## Review Focus

- Header/grid alignment: the day names are outside the scroller now; with a scrollbar showing, each day name must sit exactly over its column (Task 2 test `t5 heads align`).
- A narrow window (< 960 px): the stacked layout (top bar, sidebar, calendar) must still scroll and drag (Task 2 test `t6 narrow`).
- A bookmarks dropdown opened on the planner must draw above both cards and close on Esc (Task 1 test `t2 bookmarks drop`).
- An uploaded wallpaper that's missing from IndexedDB: the planner falls back to the solid cards, no black glass (Task 2 test `t4 missing upload`).
- Bright photos: hour labels, day names and sidebar text must keep WCAG contrast (4.5:1 text, 3:1 icons) at default look on every built-in photo plus `test-bright` (Task 2 test `t7 contrast`).

---

### Task 1: Shared top bar, wallpaper, bookmarks bar and panels on the planner

**Files:**
- Create: `src/newtab/TopNav.jsx`
- Modify: `src/newtab/Home.jsx` (the `<nav className="top-nav">` block)
- Modify: `src/newtab/Planner.jsx` (root element, imports, new state)
- Modify: `public/wall-boot.js` (route list)
- Modify: `src/newtab/app.css` (current-page icon style)
- Test: `<scratchpad>/plan-look.mjs` sections `t1`, `t2`, `t3`

**Interfaces:**
- Produces: `export function TopNav({ current, onCustomize, onSettings })`: `current` is `'plan' | 'time' | null`; renders the four controls Home has today with the same `aria-label`s and `title`s ("Plan your day", "Time", "Customize new tab", "Settings"); the matching link gets `aria-current="page"`. `onSettings` is called by the gear (Home passes `() => go('/settings')`).
- Produces: planner root `<div className="planner ntp view-… [walled] [bend] [with-bar]">` with `<header className="top">` holding `<a className="link page-back" href="#/">` (ArrowLeft + "Home") and `<TopNav current="plan" …/>`.

- [ ] **Step 1: Write the failing checks** in `plan-look.mjs` (launch/open/store helpers as in `settings-look.mjs`; seed the 9 tasks from `look.mjs`):
  - `t1 first frame`: seed `ntp: { wallpaper: 'sintra-forest' }`, open `#/plan` once so the page saves `livingos:wall`, then `page.route('**/assets/newtab-*.js', r => r.abort())` and reload `#/plan`: `document.documentElement.classList.contains('walled')` is true and `--wall-image` contains `sintra-forest`.
  - `t2 top bar`: `.planner .top a.page-back[href="#/"]` has text "Home"; four controls with aria-labels `Plan your day`, `Time`, `Customize new tab`, `Settings`; `[aria-label="Plan your day"]` has `aria-current="page"`; on `#/` the same four exist and none has `aria-current`.
  - `t2 bookmarks`: with default `ntp`, `.planner .bm-island` exists and `.planner` computed `padding-top` is `52px`; with `ntp.bookmarks: false` there is no `.bm-island`. `t2 bookmarks drop`: seed one bookmark folder, click it on the planner: `.bm-pop` is visible, `elementFromPoint` at its centre is inside `.bm-pop`, Esc removes it.
  - `t3 panels`: on `#/plan`, click Customize: `aside.sheet[aria-label="Customize new tab"]` shows; Esc closes it and the URL hash is still `#/plan`. Click Settings: `aside.sheet[aria-label="Settings"]` shows, hash still `#/plan`; ×/Esc closes. While one is open the other button is covered (`elementFromPoint` on the Customize icon is not the icon).
- [ ] **Step 2: Build to the scratchpad and run** `node plan-look.mjs --only t1,t2,t3`. Expected: FAIL on every check above.
- [ ] **Step 3: Create `TopNav.jsx`** and use it in Home in place of the inline `<nav>` (Home's behaviour and markup otherwise unchanged). Add to `app.css`: `.top-nav [aria-current='page'] { color: var(--paper); background: var(--graphite) }`, and `.ntp.walled .top-nav [aria-current='page']` with `rgba(255,255,255,0.1)`.
- [ ] **Step 4: Planner frame.** In `Planner.jsx`: `const { walled, look } = useWallpaper(ntp, preview)`; `const [panel, setPanel] = useState(null) // 'customize' | 'settings'`; `const [preview, setPreview] = useState({})`; render `{walled && <GlassDefs />}`, `{ntp.bookmarks && <BookmarksBar walled={walled} look={look} onBusy={noop} />}` (module-level `const noop = () => {}`), the top bar, then the existing aside and main. Opening a panel calls `closePops()`. Render `CustomizePanel ntp={{ ...ntp, ...preview }} onPreview={…} onClose={…}` (same preview merge as Home) and `SettingsPanel data={data} onClose={() => setPanel(null)}`. Remove the `.page-back` link from the aside. In `wall-boot.js` the route test becomes `['/', '/settings', '/plan'].includes(route)`; update its comment.
- [ ] **Step 5: Run** `node plan-look.mjs --only t1,t2,t3` and the existing `settings-look.mjs` (copy it next to `plan-look.mjs`, point `DIST` at the scratch build). Expected: all PASS.

### Task 2: Cards, glass and the grid layer

**Files:**
- Modify: `src/newtab/planner.css` (layout, sidebar, toolbar, heads, grid lines, media query)
- Modify: `src/newtab/wallpaper.css` (add `.pl-side`, `.pl-main` to both glass `:is()` lists; planner rules under "Text on the photo")
- Modify: `src/newtab/Planner.jsx` (move `.pl-heads` out of `.pl-scroll`)
- Test: `<scratchpad>/plan-look.mjs` sections `t4`–`t7`, `shots`

**Interfaces:**
- Consumes: Task 1's root classes.
- Produces: `.pl-heads` is a sibling directly before `.pl-scroll` inside `.pl-main`; both have `scrollbar-gutter: stable` and `scrollbar-width: thin` (`.pl-heads` with `overflow: hidden`), so the columns line up.

Values (spec: same radius as the tiles, full width up to 1680 px):
- `.planner`: `grid-template-columns: 276px minmax(0, 1fr)`, rows `auto minmax(0, 1fr)`, areas `'top top' 'side main'`, `column-gap: 16px`, `row-gap: 16px`, `height: 100vh`, `max-width: 1680px`, `margin: 0 auto`, `padding: 24px 24px 24px`; `.planner.with-bar { padding-top: 52px }`. The root stays unpositioned (the bookmarks row measures from the window).
- Cards `.pl-side`, `.pl-main`: `border-radius: 20px`, `overflow: hidden`; solid (no photo): `background: #0e0e10; border: 1px solid var(--line)`.
- On a photo: the glass from `wallpaper.css`; `.ntp.walled .pl-scroll { background: rgba(0,0,0,X) }` with X tuned in Step 4 (start 0.24); grid lines (`.pl-hour`, `.pl-day`, `.pl-head`) `rgba(255,255,255,0.08)`, `.pl-half` `rgba(255,255,255,0.04)`; plan items `rgba(255,255,255,0.05)` fill with the same rim; heads and toolbar backgrounds transparent; scrollbars `rgba(255,255,255,0.16)`.
- `.ntp.walled .planner .page-back` gets the top date's text-shadow.

- [ ] **Step 1: Write the failing checks:**
  - `t4 glass`: on a photo, computed `backdrop-filter` of `.pl-side` and `.pl-main` contains `blur(`; with `ntp: {}` html has no `walled` class and `.pl-main` background is `rgb(14, 14, 16)`. `t4 missing upload`: seed `ntp: { wallpaper: 'upload', uploadedAt: 1 }` with an empty IndexedDB: html not `walled`, cards solid.
  - `t5 heads align`: Week view and Day view: for each column `i`, `|head[i].left − day[i].left| ≤ 1` and same for width (`.pl-head` vs `.pl-day` rects).
  - `t6 narrow`: viewport 900×800: `.pl-side` is above `.pl-main` (its bottom ≤ main's top), and dragging on the grid from 10:00 to 11:00 opens `[aria-label="New block"]`.
  - `t6 drag`: at 1440×900, drag the Gym block to Wednesday 15:00: stored task has `day` = Wednesday's key and `start: '15:00'`.
  - `t7 contrast`: for every built-in photo plus `test-bright` (from scratchpad 810489381097), default look: measure as `wall-tune.mjs` does (screenshot, hide text with `color: transparent`, 90th-percentile background luminance) over `.planner .top a, .pl-title, .pl-sum, .pl-head-wd, .pl-head-num, .pl-hour-label, .pl-section-head span, .plan-item, .cal-head, .cal-day` and icons in `.top-nav`; every item meets 4.5 (text) / 3 (icons).
  - `t7 bend`: with `bend: true` and `false` on `moon-wave`, scroll `.pl-scroll` 4 px per frame for 2 s: if bend's p95 frame gap > 1.5× off's and > 20 ms, the planner skips bend.
- [ ] **Step 2: Run** `--only t4,t5,t6,t7`. Expected: t4 and t5 FAIL; t6 PASS (behaviour unchanged); t7 reports.
- [ ] **Step 3: Implement the CSS and move `.pl-heads`.** Keep the `@media (max-width: 960px)` stack: areas `'top' 'side' 'main'`, `.pl-side { max-height: 34vh }`, `height: auto` with `.pl-main { height: 80vh }`.
- [ ] **Step 4: Tune** X (grid layer) and, if needed, the grid-label grey until `t7 contrast` passes on every photo; if `t7 bend` says skip, add `.planner.bend :is(.pl-side, .pl-main) { backdrop-filter: blur(var(--glass-frost, 24px)) saturate(1.6) }`.
- [ ] **Step 5: Run** all sections, then `--only shots` (week and day, photo and plain, 1440×900) and look at the screenshots. Expected: all PASS; the planner reads as the new tab's glass.

### Task 3: Fewer words, no "·"

**Files:**
- Modify: `src/newtab/Planner.jsx`
- Test: `<scratchpad>/plan-look.mjs` section `t8`

Copy (exact, from the spec):
| Where | Text |
|---|---|
| Hint under "To place" | removed |
| Empty "To place" | `Nothing left to place` |
| Toolbar summary | `{duration} planned` (block count dropped) |
| Block second line | length only (`blockLength(…)`), no days left |
| Quick block and block card "when" | `{dayText}, {start} – {end}, {spanText}` |
| Block card deadline | `Due {dayText}, {left text lowercased}` |
| Block tooltip | `{title}, {start}–{end}` |
| Side item tooltip | `Drag onto a day, click to edit` |
| `document.title` | `Plan` |

- [ ] **Step 1: Write the failing checks** `t8 words`: on `#/plan` week view, `document.title === 'Plan'`; `document.body.innerText` and every `[title]`/`[aria-label]` value contain no `·`; no element text contains "Drag a task onto a day"; `.pl-sum` text matches `/^\d.* planned$/`; the CS50 block's `.evt-time` text is `2h`; click it: the card's `.detail-when` text is `Today, 09:00 – 11:00, 2h` and the deadline line starts `Due ` and contains `, 4 days left`; seed a day with no unplaced tasks: `.pl-empty` text is `Nothing left to place`.
- [ ] **Step 2: Run** `--only t8`. Expected: FAIL.
- [ ] **Step 3: Make the copy changes** in the table.
- [ ] **Step 4: Run** every section of `plan-look.mjs` and `settings-look.mjs`, plus `npm test`. Expected: all PASS.
