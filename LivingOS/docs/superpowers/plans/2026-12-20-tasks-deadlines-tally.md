# Tasks, Day Plan and Deadline Tally Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tasks work like Google Calendar events (deadline, priority, a time block in the day), the new tab shows the day passing under a smaller search box, and an evening ritual has you cross out one day per deadline as tally marks.

**Architecture:** Pure logic goes in `src/shared/` with `node --test` tests (task fields and parsing, tally slots, block layout, when the rituals show). React pieces read the same `chrome.storage.local` data through `useData()`. The background worker sends two OS notifications a day from its existing 30 s checkpoint.

**Tech Stack:** React 19, Vite 8, lucide-react, Chrome MV3 (`storage`, `alarms`, `notifications`), node:test.

**Spec:** The user's request of 2026-12-20, summarised here (no separate spec file):
1. Search box smaller and higher on the page; it should take less space.
2. Remove the most-visited tiles under the search (Gmail, Amazon, ChatGPT, X…). Chrome's own bookmarks bar stays as it is. Put what's needed in their place.
3. Adding a task works like Google Calendar: title, deadline, priority, and a time in the day.
4. A planner (dialog or own screen) where you give the whole day its time blocks. It nudges you in the morning; you can also open it yourself.
5. Under the search, always on screen: the day's plan with time passing, like Google Calendar's now-line.
6. About 2 hours before the day ends it asks you to cross out one day towards each deadline, drawn as prisoner tally marks (four strokes and a fifth across), so urgency builds as the deadline nears.
7. Top-priority tasks get their own card on the dashboard with a large days-left count.
8. The empty left and right sides hold the tally marks (left) and website analytics (right).

## Global Constraints

- Dark only; colour carries meaning: Daylight `#9dbdff` = focus, Rose `#ff6b8a` = distraction, Amber `#e9b44c` = a deadline within 48 h. Priority gets no colour of its own: it is drawn as signal bars in Paper/Ash.
- Keep the current look: Geist / Geist Mono, `--graphite` surfaces, 1 px `--line` borders, `.pill`, `.chip`, `.label`, `.icon-btn`, `.segmented` from `base.css` / `app.css`.
- Priority values: `1` = Top, `2` = High, `3` = Normal (default). Tokens `p1`, `p2`, `p3` in quick add.
- Time blocks snap to 15 minutes; a click on an empty slot makes a 60 minute block (Google Calendar's default).
- Tally window opens at `dayEnd − 2 h` and lasts to midnight; one mark per task per day; only today's mark can be made.
- Days left = whole calendar days from today to the deadline (`daysUntil`).
- No commits: the user commits their own work.

## Review Focus

- Tasks saved before this change have no `priority`, `start`, `tally` or `tallyFrom`: they must read as Normal, unscheduled, counting from the day they were made. (Test in Task 1.)
- A deadline set before the day the task was made (or already past) must give a tally that is all spent and "overdue", never an empty or negative row. (Test in Task 2.)
- A long deadline (120 days) must give 120 slots that wrap in the rail. (Test in Task 2.)
- A day that ends before 02:00 must not open the tally window before the day starts: the window clamps to `dayStart`. (Test in Task 3.)
- A block that runs past midnight (23:30 for 60 min) is cut at 24:00, and overlapping blocks sit side by side, not on top of each other. (Test in Task 3.)

---

### Task 1: Task model and quick-add parsing

**Files:**
- Modify: `src/shared/tasks.js`
- Test: `src/shared/tasks.test.js` (create)

**Interfaces:**
- Produces: `newTask(fields)` with new fields `priority: 3`, `start: null` ('HH:MM' on `day`), `tally: []` (crossed day keys), `tallyFrom: null`; `withTaskDefaults(task)`; `todayTasks` sorted open-scheduled by `start`, then open-unscheduled by `priority` then `order`, done last; `nowAndNext(tasks, focus, today, nowMin?)` prefers the focused task, then the block covering `nowMin`, then the first open; `deadlineTasks(tasks, today)` open tasks with `due`, sorted by priority then due; `crossDay(id, key)`; `parseQuickAdd` also reads `p1|p2|p3` → `priority` and `at 3pm|at 15:30` → `start`.

- [ ] Write tests: `parseQuickAdd('essay p1 at 3pm due fri')` gives `{title:'essay', priority:1, start:'15:00', due:<fri>}`; `at 9:05am` → `'09:05'`; `at 25:00` is left in the title; `withTaskDefaults({id,title})` gives `priority 3, start null, tally [], tallyFrom null`; `todayTasks` order (scheduled by time, then P1 before P3, done last); `deadlineTasks` excludes done and no-due tasks and puts P1 first; `nowAndNext` with `nowMin` inside a block returns that block's task.
- [ ] Run `npm test` and see them fail.
- [ ] Implement in `tasks.js`.
- [ ] Run `npm test` and see them pass.

### Task 2: Tally logic

**Files:**
- Create: `src/shared/tally.js`
- Test: `src/shared/tally.test.js`

**Interfaces:**
- Consumes: `withTaskDefaults`, `dayKey`, `addDays`, `daysUntil`.
- Produces: `tallySlots(task, today) → Array<'crossed'|'missed'|'today'|'left'>` covering every day from `tallyFrom ?? dayKey(createdAt)` to `due` inclusive (start clamped to `due` when later); `daysLeft(task, today) → number`; `isUrgent(task, today) → boolean` (days left ≤ 2, overdue included); `crossedToday(task, today) → boolean`.

- [ ] Write tests: made today, due in 4 days → `['today','left','left','left','left']`; with today in `tally` → first slot `'crossed'`; two days ago made, nothing crossed → `['missed','missed','today',…]`; due before `createdAt` day → one slot, `'today'` if due is today, `'missed'` if past; 120-day deadline → 121 slots; `isUrgent` true at 2 days and when overdue, false at 3.
- [ ] Run, fail, implement, run, pass.

### Task 3: Plan logic and ritual timing

**Files:**
- Create: `src/shared/plan.js`
- Test: `src/shared/plan.test.js`

**Interfaces:**
- Produces: `SNAP = 15`; `DEFAULT_BLOCK = 60`; `snap(min)`; `blockOf(task) → {start, end} | null` (minutes, `end` = start + (estimate || 60), capped at 1440); `layoutBlocks(tasks, dayKey) → [{task, start, end, col, cols}]`; `tallyOpensAt(settings) → minutes` = `max(dayEnd − 120, dayStart)`; `ritualDue({ritual, settings, tasks, now, today}) → {plan: boolean, tally: boolean}`: `plan` when set up, `now ≥ dayStart`, before the tally window, `ritual.planned !== today` and `ritual.planSeen !== today`; `tally` when in the window, some deadline task not crossed today, and `ritual.tallySeen !== today`.
- [ ] Write tests: `snap(67) === 60`, `snap(68) === 75`; block 23:30 + 60 → end 1440; two overlapping blocks get `col 0/1, cols 2` and a third non-overlapping one `cols 1`; `tallyOpensAt({dayStart:'08:00', dayEnd:'22:00'}) === 1200`; `dayEnd '01:00'` clamps to `dayStart`; `ritualDue` cases for both flags.
- [ ] Run, fail, implement, run, pass.

### Task 4: UI primitives

**Files:**
- Create: `src/ui/Priority.jsx` (`PRIORITIES`, `<PriorityIcon level size/>`: 3 signal bars, lit count = 4 − level), `src/ui/Tally.jsx` (`<Tally slots size onCross urgent/>`: groups of five as SVG, four upright strokes and a fifth across, jitter seeded by index so it looks hand-scratched; the `'today'` stroke is a button when `onCross` is given and animates in when crossed), `src/ui/Popover.jsx` (fixed-position popover anchored to an element rect, closes on outside click and Esc), `src/ui/DatePicker.jsx` (quick chips + month grid), `src/ui/TimeSelect.jsx` (15 min list, optional `after` start to label durations like Google Calendar).
- [ ] Build; render them inside Task 5's dialog for visual checks.

### Task 5: Google Calendar–style task dialog

**Files:**
- Create: `src/newtab/TaskDialog.jsx`, `src/newtab/tasks.css`
- Modify: `src/newtab/Home.jsx` (Add task / edit open it), `src/newtab/QuickAdd.jsx` (overlay uses it)

**Interfaces:**
- Produces: `<TaskDialog task? initial? onClose/>`. Rows: big title input (quick-add tokens still work and show as chips), Day + start–end time (or "Add time" + duration), Deadline (date picker + days left), Priority (segmented Top/High/Normal), Tag. Footer: Delete (edit only), "Open planner", Cancel, Save. Enter saves, Esc closes.

### Task 6: New tab layout

**Files:**
- Create: `src/newtab/DayStrip.jsx`, `src/newtab/Deadlines.jsx`, `src/newtab/SitesRail.jsx`
- Modify: `src/newtab/Home.jsx`, `src/newtab/ntp.css`, `src/newtab/Customize.jsx`, `src/shared/ntp.js`, `src/shared/omnibox.js` (page row "Plan your day" → `/plan`)
- Delete: `src/newtab/Shortcuts.jsx` and the `.tiles` styles

- Search field 46 px high (was 56), greeting 26 px, top padding `clamp(20px, 7vh, 80px)`, centre column 560 px.
- Three columns ≥ 1180 px wide: Deadlines (left 270 px) · centre · Sites (right 270 px); below that width the rails drop under the centre column side by side.
- DayStrip: hours `dayStart…dayEnd`, a plan lane (blocks, the elapsed part of each filled), an actual lane (focus in Daylight, distraction in Rose), a now-line across both, and a "Now / Next" line with a "Plan day" button.
- Deadlines: P1 tasks with a deadline as hero cards (64 px days-left number, title, due date, tally); others as compact rows; "Cross out today" button while the window is open.
- SitesRail: focused / distracted (with budget bar), top 6 sites today with bars (Rose for gated sites).
- `NTP_DEFAULTS` becomes `{header, plan, tasks, deadlines, sites, googleSuggest, historySuggest, newTab}`.

### Task 7: Planner screen (`#/plan`)

**Files:**
- Create: `src/newtab/Planner.jsx`, `src/newtab/planner.css`
- Modify: `src/newtab/App.jsx`

- Left: "To place" list (open tasks with no time for that day, Later group below), draggable; Add task button. Right: a 24 h grid, 48 px an hour, scrolled to the day start, hours outside the day shaded, now-line on today. Drag on empty grid to make a block, click for 60 min; both open a quick popover (title, priority, deadline, "More options" → TaskDialog). Drag a block to move it, drag its bottom edge to resize, click it for a detail popover (Edit, Focus, Done, Unschedule, Delete). Day arrows and Today. "Done planning" sets `ritual.planned = today` and goes Home.

### Task 8: Rituals and nudges

**Files:**
- Create: `src/newtab/Rituals.jsx`, `src/background/nudge.js`
- Modify: `src/newtab/Home.jsx`, `src/ui/hooks.js` (`ritual` key), `src/background/index.js`, `public/manifest.json` (add `notifications`, drop `topSites`)

- Morning dialog when `ritualDue().plan`: tasks to place and the nearest deadlines, "Plan my day" / "Later"; showing it sets `ritual.planSeen`.
- Evening dialog when `ritualDue().tally`: every deadline task with its tally; click today's mark to cross it; showing it sets `ritual.tallySeen`.
- Background: at each checkpoint, one notification for each (`nudged.plan`, `nudged.tally` hold the day it was sent); clicking it opens `newtab.html#/plan` or `newtab.html#/?tally=1`.

### Task 9: Verify

- [ ] `npm test` passes; `npm run build` succeeds.
- [ ] Playwright (Chromium 1228, built `dist`): screenshots of the new tab (morning dialog, empty plan, planned day, tally window with crossing), the task dialog with pickers, the planner (create by drag, move, resize, drop from list), narrow width. No page errors.
