# Reminders and Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One notification system: the island shows heads-ups and questions on web pages (block reminders, a drift check after a long stretch off tasks, the end-of-day review), the dashboard gets a bell with a list, and Windows notifications fire only when Chrome isn't in front.

**Architecture:** Pure logic in `src/shared/notices.js` (what's due, the drift clock, what to present) and `src/shared/review.js` (the evening review). The background worker runs it inside `counter.tick` through a new `src/background/notify.js` (replacing `nudge.js`), keeps one `inbox` list in storage, and hands each tab its notice through the island view. The dashboard reads `inbox` like any other key.

**Tech Stack:** Chrome MV3 extension, React 19, Vite 8, node:test (`npm test`), plain CSS, lucide-react icons.

**Spec:** `docs/superpowers/specs/2026-12-22-reminders-notifications-design.md` (research: `docs/research/notifications-research.md`)

## Global Constraints

- The content script imports nothing outside `src/content/`. The background works out the view; the page only draws it.
- Island DOM: `createElement`/`createElementNS` + CSSOM in the closed shadow root. No `innerHTML`, no `style` attributes (use `style.setProperty` through the existing `vars()` helper).
- All worker state lives in storage and survives JSON; the worker can stop between any two lines.
- Look: the island's dark frosted glass, Inter, tabular `.num` for numbers. No "·" anywhere, no all-caps, short text.
- Settings keys (flat, in `DEFAULT_SETTINGS`): `remindBlocks: true`, `driftMin: 45` (0 = off), `remindReview: true`, `remindNotices: true`, `systemNotify: true`. None is a gate loosening.
- Times: heads-up shows 8 s (`NOTE_MS = 8000`); cap one new interruption per 10 min (`CAP_MS = 600_000`), `soon` exempt; `soon` 5 min before a block; `late` 10 min into it; drift Break quiet 30 min (`BREAK_MS = 1_800_000`); 20 min with nothing in Chrome resets the drift stretch (`RESET_MS = 1_200_000`); review opens 30 min before Day ends (`REVIEW_LEAD_MIN = 30`); review Later on the island hides it 30 min; list keeps 7 days (`KEEP_DAYS = 7`).
- Windows notifications only for `soon`, `review`, `plan`, `tally`; only when no Chrome window is focused and `systemNotify` is on.
- No commit steps: the user commits their own work. Leave everything uncommitted.
- Source files mix CRLF and LF: normalise line endings before exact-text edits.
- Test times are local: `const T0 = new Date(2026, 11, 22, 10, 0).getTime()` (10:00 on 2026-12-22).

## Review Focus

- **Midnight with a question open:** yesterday's drift or review item must never show today, on the island or under Needs you. (Task 4 test `earlier days never present`; Task 2 `prune`.)
- **Sleep or Chrome closed for hours:** the drift clock must not count the gap: one step credits at most 90 s, and 20 min with nothing in Chrome resets the stretch. (Task 3 tests.)
- **A block moved, deleted or done after its `soon` was made:** the heads-up must not show for it. (Task 4 test `expireNotes drops notes whose task moved, went or is done`.)
- **Two blocks at the same minute:** one `soon` each; the island shows one at a time (newest first), the other after the first's 8 s; both stay in the list. (Task 4 test.)
- **Night-owl hours (Day ends 00:30, after midnight):** the review must open at 23:30, not all day. (Task 5 test.)

---

## File Map

| File | Change | Responsibility |
|---|---|---|
| `src/shared/settings.js` | modify | the five new defaults |
| `src/shared/notices.js` | create | kinds, inbox list ops, due notices, drift clock, expiry, presentation, badge |
| `src/shared/notices.test.js` | create | tests for the above |
| `src/shared/review.js` | create | review window, open tasks, tomorrow slot, day summary |
| `src/shared/review.test.js` | create | tests |
| `src/background/notify.js` | create (replaces `nudge.js`) | runs the notices each tick, writes `inbox`/`driftClock`, Windows notifications, answers |
| `src/background/notify.test.js` | create | tests against `fake-chrome.js` |
| `src/background/nudge.js` | delete | moved into notify |
| `src/background/counter.js` | modify | `front` from observe, calls notify, passes notices to views, delegates presses |
| `src/background/index.js` | modify | drop nudge, new message handlers, notification clicks |
| `src/shared/island.js` (+ test) | modify | `note`, `drift` and `review` in the view |
| `src/content/island.js`, `island-css.js`, `rules.js` (+ test) | modify | heads-up shape, drift card, review capsule and card |
| `src/ui/hooks.js` | modify | `inbox`, `doneAsk` in the data |
| `src/newtab/Inbox.jsx` | create | the bell and its panel |
| `src/newtab/Review.jsx` | create | the evening review dialog |
| `src/newtab/TopNav.jsx`, `Home.jsx`, `Planner.jsx`, `Time.jsx` | modify | bell in the top bar; review opens by itself and on `#/?review=1`, task on `#/?task=<id>` |
| `src/newtab/inbox.css` | create | bell, badge, panel, review dialog rows |
| `src/newtab/Settings.jsx` | modify | Reminders section |

---

### Task 1: Settings defaults and the inbox list

**Files:**
- Modify: `src/shared/settings.js` (`DEFAULT_SETTINGS`)
- Create: `src/shared/notices.js`, `src/shared/notices.test.js`

**Interfaces:**
- Produces (all in `notices.js`):
  - `KINDS`: `{ soon: { level: 'note', urgent: true, system: true }, late: { level: 'note' }, plan: { level: 'note', system: true }, tally: { level: 'note', system: true }, drift: { level: 'ask' }, review: { level: 'ask', system: true }, budget: { level: 'list' }, deadline: { level: 'list' } }`
  - Constants from Global Constraints: `NOTE_MS, CAP_MS, SOON_MIN = 5, LATE_MIN = 10, BREAK_MS, RESET_MS, KEEP_DAYS`.
  - Item shape: `{ id, kind, day, at, taskId?, before, strong, after, until?, open?, answer?, answeredAt?, seen, shownAt?, sysAt?, laterUntil?, data? }`. `before`/`strong`/`after` are the line, with `strong` in bold ("Physics lab" + " in 5 min").
  - `emptyInbox() -> { items: [], lastInterrupt: 0 }`
  - `addItems(inbox, items) -> inbox`: appends items whose id isn't there yet, with `seen: false`; returns the same object when nothing was added.
  - `prune(inbox, today) -> inbox`: drops items with `day < addDays(today, -KEEP_DAYS)`; same object when nothing dropped.
  - `markSeen(inbox, ids?) -> inbox`: `seen: true` on the ids (all items when omitted).
  - `closeItem(inbox, id, answer, now) -> inbox`: `open: false, answer, answeredAt: now, seen: true`.
  - `badgeCount(inbox, doneAsk, today) -> number`: today's open asks + items not seen (each once) + 1 if `doneAsk?.open`.
  - `badgeText(n) -> string`: `''` for 0, `'1'`–`'9'`, `'9+'` above nine.

- [ ] **Step 1: Write the failing tests** in `src/shared/notices.test.js`:

```js
test('addItems adds new ids once, unseen', () => {
  const a = addItems(emptyInbox(), [{ id: 'soon:a:2026-12-22', kind: 'soon', day: '2026-12-22' }])
  assert.equal(a.items.length, 1)
  assert.equal(a.items[0].seen, false)
  const b = addItems(a, [{ id: 'soon:a:2026-12-22', kind: 'soon', day: '2026-12-22' }])
  assert.equal(b, a, 'same object when nothing new')
})

test('prune keeps 7 days', () => {
  const inbox = { items: [{ id: 'x', day: '2026-12-15' }, { id: 'y', day: '2026-12-14' }], lastInterrupt: 0 }
  assert.deepEqual(prune(inbox, '2026-12-22').items.map((i) => i.id), ['x'])
})

test('badge counts open asks, unseen items and Done?', () => {
  const inbox = { items: [
    { id: 'd', kind: 'drift', day: '2026-12-22', open: true, seen: true },
    { id: 's', kind: 'soon', day: '2026-12-22', seen: false },
    { id: 'old', kind: 'drift', day: '2026-12-21', open: true, seen: true },
    { id: 'b', kind: 'budget', day: '2026-12-22', seen: true },
  ], lastInterrupt: 0 }
  assert.equal(badgeCount(inbox, { open: { taskId: 't' } }, '2026-12-22'), 3)
  assert.equal(badgeText(0), '')
  assert.equal(badgeText(12), '9+')
})

test('closeItem answers and marks seen', () => {
  const inbox = { items: [{ id: 'd', kind: 'drift', open: true, seen: false }], lastInterrupt: 0 }
  const i = closeItem(inbox, 'd', 'break', T0).items[0]
  assert.deepEqual([i.open, i.answer, i.answeredAt, i.seen], [false, 'break', T0, true])
})
```

Also in `src/shared/settings.test.js`: `DEFAULT_SETTINGS` has the five keys with the values in Global Constraints, and `splitChange(cur, { ...cur, driftMin: 0 }).loosened` is `[]`.

- [ ] **Step 2: Run** `node --test src/shared/notices.test.js src/shared/settings.test.js`. Expected: FAIL (module not found / missing keys).
- [ ] **Step 3: Implement** the defaults and the functions above. Pure, no `chrome`.
- [ ] **Step 4: Run** the same command. Expected: PASS.

---

### Task 2: What's due (block reminders, plan, tally, budget, deadlines) and expiry

**Files:**
- Modify: `src/shared/notices.js`, `src/shared/notices.test.js`

**Interfaces:**
- Consumes: Task 1 item shape; `blockOf` (plan.js), `todayTasks`, `deadlineTasks`, `toPlace` (tasks.js), `toCross`, `tallyOpensAt` (ritual.js), `hmToMin`, `addDays`, `midnightOf` (dates.js), `duration` (format.js).
- Produces:
  - `dueNotices(c) -> Item[]` where `c = { tasks, settings, due /* ritualDue result */, now, today, nowMin, lastWorked, activeId, timerTaskId, distractedSec }`. Items get `at: now`, `day: today`. Ids and lines:
    - `soon:<taskId>:<today>` while `remindBlocks` and `start - 5 <= nowMin < start` for an open task planned today: strong = title, after = ` in ${start - nowMin} min`, `until` = the block's start (ms), `data: { start: task.start }`.
    - `late:<taskId>:<today>` while `remindBlocks`, `start + 10 <= nowMin < end`, task open, `activeId !== id`, `timerTaskId !== id`, and `(lastWorked[id] ?? 0) <` the block start in ms: after = ` started ${nowMin - start} min ago`, `until` = block end (ms), `data: { start }`.
    - `plan:<today>` while `due.plan`: strong `Plan your day`, after `. ${n} to place` when `toPlace` has n > 0, else `''`; `until` = today's `tallyOpensAt` (ms).
    - `tally:<today>` while `due.tally`: strong `Cross out today`, after `. ${n} to mark`; `until` = next midnight.
    - `budget80:<today>` / `budget100:<today>` while `remindNotices`, budget > 0, inside the day's hours, distracted ≥ 80% / 100%: 80 → strong `${duration(distractedSec)} of ${budgetMin}m`, after ` distracted`; 100 → strong `Budget used`, after `: ${duration(distractedSec)} distracted`.
    - `deadline:<taskId>:<today>` while `remindNotices` and `nowMin >= dayStart`, for each `deadlineTasks` entry due today or tomorrow: strong = title, after ` due today` / ` due tomorrow`.
  - `expireNotes(inbox, { now, tasks, due }) -> inbox`: marks `seen: true` (without `shownAt`) every unseen note (`KINDS[kind].level === 'note'`) that is past `until`, whose task is gone or done, whose task's `start` no longer equals `data.start`, or (plan/tally) whose `due` flag is now false. Same object when nothing changed.

- [ ] **Step 1: Write the failing tests** (a `task(id, f)` helper as in `island.test.js`; settings from `DEFAULT_SETTINGS`):
  - `soon fires from 5 min before the start, once per block`: task start `'10:05'` at T0 → one item `soon:a:2026-12-22`, line `['', 'A', ' in 5 min']`, `until === new Date(2026, 11, 22, 10, 5).getTime()`; start `'10:06'` → none; start `'10:00'` → none.
  - `late fires 10 min in when the task wasn't touched`: start `'09:50'`, estimate 60, `lastWorked: {}` → `late:a:…` with after ` started 10 min ago`; with `activeId: 'a'` → none; with `lastWorked: { a: <09:55 ms> }` → none; with `remindBlocks: false` → none.
  - `budget at 80 and 100 percent, inside the day only`: budget 60, `distractedSec: 2880` → `budget80`; 3600 → both; at 23:00 with dayEnd 22:00 → none.
  - `deadlines due today or tomorrow, from day start`: due `'2026-12-23'` → after ` due tomorrow`; due `'2026-12-25'` → none.
  - `plan and tally follow ritualDue`: `due: { plan: true, tally: false }` → `plan:2026-12-22`.
  - `expireNotes drops notes whose task moved, went or is done`: a `soon` item for task a with `data.start '10:05'`; tasks where a has start `'11:00'` → seen; a done → seen; a gone → seen; untouched → same object.
- [ ] **Step 2: Run** `node --test src/shared/notices.test.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `dueNotices` and `expireNotes`.
- [ ] **Step 4: Run** again. Expected: PASS.

---

### Task 3: The drift clock

**Files:**
- Modify: `src/shared/notices.js`, `src/shared/notices.test.js`

**Interfaces:**
- Consumes: `classify`, `HOP_MS`, `MAX_STEP_MS` (productive.js); `todayTasks`, `nowAndNext` (tasks.js).
- Produces:
  - `emptyClock(now, today) -> { day, at, lastUse, offMs: 0, quietUntil: 0, notToday: false }`
  - `onTaskNow(track, timer, obs, ctx) -> boolean`: true when `timer?.runningSince`, or (not `track.paused`) and the page in use classifies as `task` or `helper`, or `track.hop` exists and `ctx.now - track.hop.start < HOP_MS`.
  - `driftStep(clock, { now, today, onTask, using, paused }) -> clock`: new day → `emptyClock`. Step = `min(now - clock.at, MAX_STEP_MS)`. `onTask` → `offMs = 0`; else `paused` → unchanged; else `using` → `offMs += step`, `lastUse = now`; else if `now - lastUse >= RESET_MS` → `offMs = 0`. Always `at = now`.
  - `driftDue(clock, { settings, island, now, nowMin, tasks, today, openDrift }) -> boolean`: `settings.driftMin > 0 && island && !openDrift && !clock.notToday && now >= clock.quietUntil && clock.offMs >= settings.driftMin * 60000 && hmToMin(dayStart) <= nowMin < hmToMin(dayEnd) && todayTasks(tasks, today).some(t => !t.done)`.
  - `driftItem(clock, { now, today, tasks, timer, nowMin }) -> Item`: `{ id: 'drift:' + now, kind: 'drift', open: true, strong: duration(offMs / 1000), after: ' off your tasks', taskId: nowAndNext(tasks, timer, today, nowMin).now?.id, data: { offMin: Math.round(offMs / 60000) } }`.
  - `answerDrift(clock, answer, now) -> clock`: answers `'break'` (offMs 0, `quietUntil = now + BREAK_MS`), `'came-up' | 'back' | 'went-back' | 'dismiss'` (offMs 0), `'not-today'` (offMs 0, `notToday: true`).

- [ ] **Step 1: Write the failing tests:**
  - `a stretch off tasks grows only while Chrome is in use`: 30 steps of 60 s `using` → `offMs === 1_800_000`; then one step `onTask` → 0.
  - `a long gap counts at most 90 s`: one step 3 h later with `using` → `offMs === 90_000`.
  - `20 minutes away from Chrome resets the stretch`: 40 min of use, then a step 21 min later with `using: false` → 0; 19 min later → unchanged.
  - `paused counting doesn't add`: `paused: true, using: true` → unchanged.
  - `a new day starts fresh`: clock with `notToday: true, day: '2026-12-21'` → `notToday false, offMs 0`.
  - `driftDue at 45 min, inside the day, with an open task`: true at 45 min; false at 44 min; false with `driftMin: 0`; false at 23:00 (dayEnd 22:00); false with every task done; false with `openDrift: true`; false within `quietUntil`; false with `notToday`.
  - `answers`: `'break'` sets `quietUntil === T0 + 1_800_000`; `'not-today'` sets `notToday`.
  - `onTaskNow`: running timer → true; on a task site → true; a hop 3 min old → true, 8 min old → false; paused on a task site → false.
- [ ] **Step 2: Run** `node --test src/shared/notices.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.

---

### Task 4: What a page shows (presentation, cap, breakpoints)

**Files:**
- Modify: `src/shared/notices.js`, `src/shared/notices.test.js`

**Interfaces:**
- Produces: `present(inbox, { now, today, playing }) -> { ask: Item | null, note: Item | null, shown: string[], interrupt: boolean }`.
  - Only items with `day === today`.
  - **ask:** the first open ask in the order review, then drift, skipping one with `laterUntil > now`. One already shown (`shownAt` set) always passes. An unshown one passes only when not `playing` and `now - inbox.lastInterrupt >= CAP_MS`.
  - **note:** a note with `shownAt` and `now - shownAt < NOTE_MS` (still in its 8 s) passes always. Otherwise the newest unseen note without `shownAt`; it passes when `KINDS[kind].urgent`, or when not `playing` and the cap allows (an ask passing for the first time in this same call uses the cap up).
  - `shown`: ids passing for the first time (the background sets `shownAt = now, seen = true` on them). `interrupt`: whether any of those wasn't urgent (the background sets `lastInterrupt = now`).

- [ ] **Step 1: Write the failing tests:**
  - `a fresh note shows, then folds after 8 s`: unseen `late` → `note.id`, `shown: [id]`, `interrupt: true`; same inbox with `shownAt: T0` at `T0 + 7999` → note; at `T0 + 8000` → null.
  - `the cap holds a second interruption for 10 minutes; soon skips it`: `lastInterrupt: T0 - 60_000`, unseen `late` → null; unseen `soon` → shown, `interrupt: false`.
  - `a playing video holds asks and notes, not soon`: `playing: true` with an unseen drift and an unseen tally → both null; unseen soon → shown.
  - `review comes before drift; Later hides it`: both open → review; review `laterUntil: T0 + 1` → drift.
  - `earlier days never present`: an open drift with `day: '2026-12-21'` → `ask: null`.
  - `two blocks at the same minute`: two unseen soon items (`at` equal, ids a and b, b added second) → b first; with b `shownAt: T0 - 9000` → a.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `present`.
- [ ] **Step 4: Run.** Expected: PASS.

---

### Task 5: The evening review logic

**Files:**
- Create: `src/shared/review.js`, `src/shared/review.test.js`

**Interfaces:**
- Consumes: `todayTasks` (tasks.js), `blockOf`, `suggestStart` (plan.js), `productiveSeconds`, `distractedSeconds` (store.js), `addDays`, `hmToMin`, `minToHm` (dates.js), `minuteOf` (ritual.js).
- Produces:
  - `REVIEW_LEAD_MIN = 30`
  - `reviewOpensAt(settings) -> minutes`: `end = hmToMin(dayEnd)`, treated as 1440 when `end <= hmToMin(dayStart)`; returns `max(end - 30, hmToMin(dayStart))`.
  - `reviewOpen(settings, now) -> boolean`: `minuteOf(now) >= reviewOpensAt(settings)`.
  - `reviewTasks(tasks, today) -> Task[]`: open tasks with `day === today`, in `todayTasks` order.
  - `canTomorrow(task) -> boolean`: `!task.series`.
  - `tomorrowSlot(task, tasks, today, settings) -> { day, start }`: tomorrow keeps `task.start` when that block overlaps none of tomorrow's blocks (other tasks), else `minToHm(suggestStart(others, tomorrow, task.estimate, { today, nowMin: 0, dayStart }))`.
  - `daySummary({ day, tasks, settings, today, items }) -> { productiveSec, distractedSec, budgetMin, done, planned, top, off }`: `planned`/`done` count tasks with `day === today`; `top` = up to 3 `{ id, title, color, seconds }` from `day.tasks`, most first, skipping unknown ids; `off` = today's answered drift items as `{ minutes: data.offMin, answer }`.
  - `ANSWER_TEXT = { break: 'a break', 'came-up': 'something came up', back: 'went back', 'went-back': 'went back', 'not-today': 'not today', dismiss: '' }`.

- [ ] **Step 1: Write the failing tests:**
  - `review opens 30 min before the day ends`: dayEnd `'22:00'` → 1290; at 21:29 false, 21:30 true.
  - `night owl: Day ends after midnight`: dayStart `'08:00'`, dayEnd `'00:30'` → 1410 (23:30), so false at 10:00.
  - `only today's open tasks`: done, yesterday's and tomorrow's tasks are left out.
  - `tomorrow keeps the time when free, else the first free slot`: tomorrow has a block 10:00–11:00; a 60-min task at `'09:00'` → `{ day: '2026-12-23', start: '09:00' }`; at `'10:30'` → `'11:00'`.
  - `a repeated session has no Tomorrow`: `canTomorrow({ series: 's' }) === false`.
  - `day summary`: two tasks planned today, one done; `day.tasks { a: 4800, b: 3300, gone: 99 }` → `top` ids `['a', 'b']`, `done: 1, planned: 2`; an answered drift item `{ offMin: 45, answer: 'break' }` → `off: [{ minutes: 45, answer: 'break' }]`.
- [ ] **Step 2: Run** `node --test src/shared/review.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.

---

### Task 6: The background: notify.js in the tick

**Files:**
- Create: `src/background/notify.js`, `src/background/notify.test.js`
- Delete: `src/background/nudge.js`
- Modify: `src/background/counter.js`, `src/background/index.js`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces (`notify.js`):
  - `update({ s, obs, day, front }) -> Promise<inbox>`: called by `counter.tick` after the `doneAsk` step, with `s` the loaded state (`s.ctx`, `s.track`, `s.timer`, `s.doneAsk`). In order: read `inbox`, `driftClock`, `ritual`, `lastWorked`, settings; `prune`; `addItems(dueNotices(...))`; `driftStep` with `onTaskNow`, `using = Boolean(obs.page) || obs.active`, `paused = Boolean(s.track.paused)`; close an open drift item with `'went-back'` (and `answerDrift`) when on a task; add `driftItem` when `driftDue`; add `review:<today>` (strong `Day's ending`, after `` `. ${n} open` ``, `open: true`) when `remindReview && reviewOpen && reviewTasks` is non-empty and no item has that id; close it `'settled'` when open and `reviewTasks` is empty; `expireNotes`; Windows notifications (below). Writes `inbox` only when its JSON changed; writes `driftClock` every call. Returns the inbox.
  - `presentNow(inbox, { now, today, playing }) -> Promise<{ ask, note }>`: runs `present`, writes `shownAt`/`seen`/`lastInterrupt` for what it returns, and returns `{ ask, note }`. `counter.tick` calls it only when the page in use has an island view (`islandView` for it is not null); otherwise asks are still passed to tabs (from the open items) but nothing is marked shown.
  - Windows: for each item with `KINDS[kind].system`, not `seen`, no `sysAt`, still valid (`open` or `until > now`), when `!front && settings.systemNotify && chrome.notifications`: `chrome.notifications.create(item.id, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title: item.strong, message: (item.before + item.strong + item.after).trim(), priority: item.kind === 'soon' ? 2 : 1 })`, then `sysAt = now`. Refusals are caught and logged once, like nudge.js.
  - `act(msg, s) -> Promise<{ timerStart?: taskId } | null>` for presses from the island and the dashboard:
    - `{ action: 'note', id, op }`: `op` `'open'` opens `'https://' + task.sites[0]` in a new active tab; `'timer'` returns `{ timerStart: taskId }` for counter to start; `'plan'` opens `newtab.html#/plan`; `'tally'` opens `newtab.html#/?tally=1`; every op (also `'x'`) marks the item seen.
    - `{ action: 'drift', id, answer }`: `closeItem` + `answerDrift`; `'back'` opens the item's task's first site, or returns `{ timerStart }` when it has none.
    - `{ action: 'review', op, taskId? }`: `'done'` → `setDone(taskId, true)`; `'tomorrow'` → `patchTask(taskId, tomorrowSlot(...))` when `canTomorrow`; `'all'` → that for every `reviewTasks` entry that `canTomorrow`; `'later'` → `laterUntil = now + 1_800_000` on `review:<today>`.
    - `{ action: 'seen' }`: `markSeen` on everything (the dashboard opened the panel).
  - `clicked(id) -> Promise<void>` (Windows notification click): clears it, marks it seen, opens: soon/late → the task's site or `newtab.html`; plan → `#/plan` (and `saveRitual({ planSeen: today })`); tally → `#/?tally=1`; review → `#/?review=1`.
- `counter.js` changes: `observe` also returns `front = windows.some((w) => w.focused)`; `tick` calls `notify.update` then `presentNow`; `viewFor`/`pushViews` pass `notice: { ask, note: tabId === obs.page?.tabId ? note : null }` to `islandView` (ask: the presented ask, else the open review/drift item already shown); `act` sends `note`/`drift`/`review` actions to `notify.act` and starts the timer when it returns `timerStart` (through the existing `timerOp`).
- `index.js`: remove `nudge` import and its checkpoint call (the tick already runs on the checkpoint); `chrome.notifications?.onClicked` → `notify.clicked`; message handlers `'notice:act'` → `notify.act` (dashboard: same shapes as above, `sender` unused).

- [ ] **Step 1: Write the failing tests** in `notify.test.js` (setup as in `counter.test.js`: `fakeChrome()`, `windows.getAll` returning `[]`, `idle.queryState` `'active'`; stub `chrome.notifications = { create: async (id) => sent.push(id) }`, `chrome.runtime = { getURL: (p) => p }`, `chrome.tabs = { sendMessage: async () => {}, create: async (o) => opened.push(o.url) }`):
  - `a block about to start goes to Windows when Chrome isn't in front, once`: a task starting in 4 min; `counter.tick()` twice → `sent` equals `['soon:<id>:<today>']`; `inbox.items[0].sysAt > 0`.
  - `no Windows notification while Chrome is in front`: `windows.getAll` returns `[{ focused: true, state: 'normal', tabs: [] }]` → `sent` empty, item stays.
  - `the review opens with open tasks and settles when they're done`: settings dayEnd set so the review is open now; one open task today → open `review:<today>`; `notify.act({ action: 'review', op: 'done', taskId })` then `tick` → task done, item `open: false, answer: 'settled'`.
  - `Tomorrow moves the task`: `op: 'tomorrow'` → task `day === addDays(today, 1)`.
  - `drift Back opens the task's site`: an open drift item with `taskId` of a task with `sites: ['coursera.org/learn/ml']` → `opened` equals `['https://coursera.org/learn/ml']`, item answered `'back'`, `driftClock.offMs === 0`.
  - `drift Back starts the timer for a task with no site`: then `timer.taskId` is that task.
- [ ] **Step 2: Run** `node --test src/background/notify.test.js src/background/counter.test.js`. Expected: notify tests FAIL; counter tests still PASS.
- [ ] **Step 3: Implement** `notify.js`, the counter and index changes; delete `nudge.js` (check `grep -rn nudge src` is empty afterwards).
- [ ] **Step 4: Run** `npm test`. Expected: all PASS.

---

### Task 7: The island view

**Files:**
- Modify: `src/shared/island.js`, `src/shared/island.test.js`

**Interfaces:**
- Consumes: Task 4's `{ ask, note }`; `reviewTasks`, `canTomorrow` (review.js).
- Produces: `islandView({ ..., notice = { ask: null, note: null } })`. Both the task view and `quietView` carry:
  - `note`: `null` or `{ id, kind, at /* shownAt */, before, strong, after, action: { key, label } | null }`. Actions: soon/late → `{ key: 'open', label: 'Open' }` when the task has a site, else `{ key: 'timer', label: 'Start timer' }`; plan → `{ key: 'plan', label: 'Plan' }`; tally → `{ key: 'tally', label: 'Open' }`.
  - `question` (when no tab question or Done? comes first):
    - drift: `{ id, kind: 'drift', before: '', strong: '45m', after: ' off your tasks', prompt: 'What happened?', choices: [{ key: 'break', label: 'Taking a break' }, { key: 'came-up', label: 'Something came up' }, { key: 'back', label: 'Back to <title>' } /* only with a live task */], more: { key: 'not-today', label: 'Not today' } }`
    - review: `{ id, kind: 'review', before: "Day's ending. ", strong: '<n> open', after: '', yes: 'Review', no: 'Later', numbers: '<productive> productive, <distracted> distracted', tasks: [{ id, title, color, minutes, tomorrow: canTomorrow(t) }] }` with n and tasks from `reviewTasks(ctx.tasks, ctx.today)`, numbers from `day`.
  - `dismissedAt` comparison: `latest` also takes `notice.ask?.shownAt` and `notice.note?.at`, so a new notice brings a hidden island back.

- [ ] **Step 1: Write the failing tests** (existing `view()` helper):
  - `a heads-up rides on the view`: `notice.note` = a soon item for ML (which has a site) → `v.note.action.key === 'open'`, `v.note.strong === 'Week 3 lecture'`; for ESSAY-like task with no sites → `'timer'`.
  - `the drift card's answers`: `notice.ask` = drift item with `taskId: 'ml'` → `v.question.kind === 'drift'`, choice labels `['Taking a break', 'Something came up', 'Back to Week 3 lecture']`.
  - `the review lists today's open tasks`: two open tasks today → `v.question.strong === '2 open'`, `v.question.tasks.length === 2`.
  - `a tab's own question comes first`: a `track.question` on tab 1 plus a drift notice → `kind` is the tab question's.
  - `a new heads-up brings back a hidden island`: `dismissedAt: T0`, note `at: T0 + 1` → view not null.
  - `the quiet island carries notices too`: on `MDN` with no task → `v.mode === 'rest'` and `v.question.kind === 'drift'`.
- [ ] **Step 2: Run** `node --test src/shared/island.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

### Task 8: The island draws them

**Files:**
- Modify: `src/content/island.js`, `src/content/island-css.js`, `src/content/rules.js`, `src/content/rules.test.js`

**Interfaces:**
- Consumes: Task 7's view fields. Sends `chrome.runtime.sendMessage({ type: 'island:act', action: 'note' | 'drift' | 'review', ... })` with the Task 6 shapes.
- Produces (`rules.js`): `NOTE_MS = 8000`; `noteShowing(note, now, foldedId) -> boolean` = `Boolean(note) && note.id !== foldedId && now - note.at < NOTE_MS`.

Shapes, in `draw()` priority: undo > question > note > open card > capsule.
- **Heads-up (`note`):** the wide capsule like `question()`: ring, the line (strong in `<b>`), the action as a light button, a × that folds it. Glows once per id. A timer folds it at `at + NOTE_MS`; pointer inside holds it open, leaving folds it after `LEAVE_MS`. Folding remembers the id (`foldedId`) and sends `{ action: 'note', id, op: 'x' }` only for ×.
- **Drift:** a card (`.isx` look, 260 px): top row ring + `45m off your tasks` + ×; `What happened?`; one `.opt` row per choice; `Not today` as a quiet text button. × sends `answer: 'dismiss'`.
- **Review:** the wide capsule (`Day's ending. 3 open`, **Review**, **Later**). Review opens a card (local `reviewing` flag): the `numbers` line, one row per task (colour dot, title, minutes, **Done**, **Tomorrow** when `tomorrow`), then **All to tomorrow** and **Later**. Rows send `{ action: 'review', op: 'done' | 'tomorrow', taskId }`; the list redraws from the next view.
- None of these takes focus; Esc folds the card as today.

- [ ] **Step 1: Write the failing test** in `rules.test.js`: `noteShowing` true at `at + 7999`, false at `at + 8000`, false when `foldedId === note.id`, false for `null`.
- [ ] **Step 2: Run** `node --test src/content/rules.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the helper, the three shapes and their CSS (glass and sizes from the existing `.ask`, `.isx`, `.opt`, `.btn` rules; drift card max-width 260 px, review card 300 px).
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS, build succeeds.
- [ ] **Step 5: Check in Chromium** with a scratch script (scratchpad, Playwright from the npx cache, `--load-extension=dist`, local http server; set `settings.setupDone` first): seed a task starting in 4 min with a site → the heads-up widens with **Open**, folds after ~8 s; seed `driftClock.offMs = 2_760_000` with an open task → after a heartbeat the drift card shows, **Taking a break** closes it and `driftClock.quietUntil` is set; seed `settings.dayEnd` 20 min ahead with an open task → the review capsule, **Review** opens the card, **Tomorrow** moves the task. Screenshot each.

---

### Task 9: The bell on the dashboard

**Files:**
- Create: `src/newtab/Inbox.jsx`, `src/newtab/inbox.css`
- Modify: `src/ui/hooks.js`, `src/newtab/TopNav.jsx`, `src/newtab/Home.jsx`, `src/newtab/Planner.jsx`, `src/newtab/Time.jsx`, `src/newtab/wallpaper.css` (the panel joins the glass list)

**Interfaces:**
- Consumes: `badgeCount`, `badgeText`, `KINDS`, `emptyInbox` (notices.js); `send` (store.js); `Popover` (ui/Popover.jsx).
- Produces:
  - `useData()` adds `inbox: raw.inbox ?? emptyInbox()` and `doneAsk: raw.doneAsk ?? null` (both keys added to `KEYS`).
  - `TopNav({ current, data, onCustomize, onSettings, onRitual, onTask })`: renders `<InboxButton data={data} onRitual={onRitual} onTask={onTask} />` first. Without `onRitual`/`onTask` the panel navigates to `#/?review=1`, `#/?tally=1`, `#/?task=<id>`.
  - `InboxButton`: a `.icon-btn` with lucide `Bell` 16 px; `aria-label` "Notifications" (+ ", 3 new" when counted); the badge (`.inbox-badge`, `badgeText`) when the count is above 0. Click toggles the panel; opening sends `send('notice:act', { action: 'seen' })`.
  - The panel (`Popover`, `side="bottom"`, width 340 px, `label="Notifications"`): **Needs you** (open asks today: drift with its three answers + Not today as buttons; review with **Review**; `doneAsk.open` as "Done with <title>?" with **Done** / **Not yet**, sent as the existing `island:act` answer `{ action: 'answer', id: 'done:<taskId>', choice }` through `send('island:act', …)`), then **Today** and **Earlier** (newest first; row: lucide icon 14 px per kind (`Clock` soon/late, `Moon` review, `CircleHelp` drift, `CalendarDays` plan, `PenLine` tally, `Hourglass` budget, `Flag` deadline), the line, `hm(at)`, and its action: Open/Start timer → `send('notice:act', { action: 'note', id, op })`; Plan → `go('/plan')`; tally/review → `onRitual(kind)`; budget → `go('/time')`; deadline → `onTask(taskId)`). An unseen row has a small dot. Empty: "Nothing yet today."
  - `Home` passes `onRitual={setRitual}` and `onTask={(id) => setDialog({ task })}`, and on mount reads `review=1` and `task=<id>` from the hash like `tally=1`.
- The background must accept `{ type: 'island:act' }` from a page with no `sender.tab` for the Done? answer: `counter.act` uses `sender.tab?.id` only for dismiss/undismiss/spot, so this works as is; check it.

- [ ] **Step 1:** Implement, then `npm run build`. Expected: build succeeds.
- [ ] **Step 2: Check in Chromium** (scratch script on `newtab.html`, `chrome.storage.local` seeded): an inbox with one unseen `soon` and an open drift → badge `2`; open the panel → both sections render, the badge drops to `1` (the open drift); **Taking a break** in the panel → the drift leaves Needs you; an empty inbox → no badge, "Nothing yet today." Screenshot on a photo and on no photo. Check the panel text contrast with the existing `wall-tune.mjs` approach (≥ 4.5:1 on the darkest and brightest photos).

---

### Task 10: The evening review dialog

**Files:**
- Create: `src/newtab/Review.jsx`
- Modify: `src/newtab/Home.jsx`, `src/newtab/inbox.css`

**Interfaces:**
- Consumes: `reviewTasks`, `canTomorrow`, `daySummary`, `ANSWER_TEXT` (review.js); `saveRitual` (ritual.js); `Dialog`; `send`.
- Produces: `ReviewDialog({ data, onClose })`: title `longDate()`, heading "Day's ending", the numbers row (`<productive> productive`, `<distracted> of <budget>m distracted`, `<done> of <planned> done`), **Still open** rows (colour dot, title, today's minutes, **Done**, **Tomorrow** when `canTomorrow`) sending `send('notice:act', { action: 'review', op, taskId })`, **What you did** (`top` rows with `duration`, then one "Off your tasks" row per `off` entry: `<minutes>m` + `, <answer text>` when there is one), footer **Later** (closes) and **All to tomorrow** (`op: 'all'`, then closes). With nothing open: "Everything's settled." and one **Done** button. On mount `saveRitual({ reviewSeen: today })`.
- `Home`: `ritual` state gains `'review'`; it opens by itself (same effect as plan/tally, review first) when today's `review:<today>` item is open and `data.ritual.reviewSeen !== today`.

- [ ] **Step 1:** Implement, then `npm run build`. Expected: build succeeds.
- [ ] **Step 2: Check in Chromium:** seed an open review item, two open tasks today and a day record → the dialog opens by itself once (reload: it doesn't again); **Tomorrow** moves a task and its row leaves; **All to tomorrow** empties the list; `#/?review=1` opens it again. Screenshot.

---

### Task 11: Reminders in Settings

**Files:**
- Modify: `src/newtab/Settings.jsx`

**Interfaces:**
- Consumes: the five settings keys; `Toggle`, the existing `Row` and `.chips` patterns.
- Produces: a "Reminders" section between "Productive time" and "Your day":
  - Toggle "Block reminders", note "Before a block starts, and if it starts without you" → `remindBlocks`.
  - Row "Check in when off tasks" with chips `Off` / `30m` / `45m` / `60m` → `driftMin` 0/30/45/60 (`aria-pressed`).
  - Toggle "Evening review", note "30 minutes before your day ends" → `remindReview`.
  - Toggle "Budget and deadline notices" → `remindNotices`.
  - Toggle "Windows notifications", note "When Chrome isn't in front" → `systemNotify`.
- Saving uses the existing plain Save path (none of these is a loosening).

- [ ] **Step 1:** Implement, then `npm test` and `npm run build`. Expected: PASS, build succeeds.
- [ ] **Step 2: Check in Chromium:** open `#/settings`, set drift to Off and Save → `settings.driftMin === 0` in storage, footer says "Saved." (not "Starts tomorrow").

---

### Task 12: Whole check

- [ ] **Step 1:** `npm test`. Expected: every test passes (286 before this work, plus the new ones).
- [ ] **Step 2:** `npm run build`. Expected: no errors; `dist/content.js` contains no `import` statement.
- [ ] **Step 3:** Re-run the earlier scratch suites that cover the island and the new tab (`island-look.mjs`, `round3-island.mjs`, `dash.mjs`, `ntp-look.mjs` from their scratchpads if still there) to catch regressions in the shapes and top bar. Expected: their checks pass, or any change is explained by the bell (top bar now has five icons).
- [ ] **Step 4:** Update the spec with any call made during the build that differs from it, and write the manual checks for the user (real Chrome, real Windows): a block reminder while in another app pops a Windows notification and clicking it opens the site; the drift card appears after a real 45-minute stretch; the review at 30 minutes before Day ends; nothing appears in fullscreen YouTube.
