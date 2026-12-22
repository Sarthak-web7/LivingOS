# Gate redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the gate's 3-minute wait and pixel-art fight with a specific task card, a 10-second pause, a lucky draw of one of three simple bosses, task passes with checked YouTube videos, "Worth it?", and locked blocks.

**Architecture:** Every rule that can be pure goes in `src/shared/` (gate flow, locks, worth list, video-check prompt and cache) or `src/content/videoRules.js` (content scripts can't import from outside `src/content`), with `node:test` tests. The background (`src/background/gate.js`, `counter.js`, `notify.js`, new `gemini.js`) applies them. The gate page is split into one file per screen. The fight keeps `src/boss/game.js`, takes a boss instead of a difficulty number, and gets a flat canvas renderer.

**Tech Stack:** Chrome MV3, React 19, Vite 8, `node --test`, Canvas 2D, Web Audio (unchanged), Gemini REST API.

**Spec:** `docs/superpowers/specs/2026-12-22-gate-redesign-design.md`

All paths below are relative to `LivingOS/LivingOS/` unless they start with `../`. Run commands from that folder. **No commit steps: the user commits their own work.** Build on the working tree as it is (it holds uncommitted island motion work).

## Global Constraints

- Settings rule: stricter applies now, looser waits until tomorrow (`splitChange`).
- Fight logic runs in Node without a DOM; every attack warns at least 0.35 s (`MIN_TELL`) at any boss.
- Look: Inter, no all-caps labels, little text, no "·" in any UI copy, dark theme, colour for meaning.
- Colours for the fight: graphite `#151518`, line `#26262B`, paper `#EDEDED`, ash `#8A8A93`, daylight `#9DBDFF`, rose `#FF6B8A`, ink `#0B0B0C`.
- Day records keep every existing `gate` counter; new counters are added flat (no nesting), none renamed.
- Content-script UI is built with `createElementNS`/`createElement` + CSSOM in a closed shadow root (no `innerHTML`, no `style` attributes), like `src/content/island.js`.
- No copy that shames: never "Earned.", "Not yet.", "Earn it.", "And you came here.".
- The pass length never changes the boss or the odds.
- Source files mix CRLF and LF: exact-text edits must normalise line endings.

## Review Focus

1. A break pass taken a few minutes before a locked block: it must end at the block's start, not run into it (test in Task 3).
2. A new day: the break number starts at 1 again and the odds go back to the first row (test in Task 3).
3. Gemini answers with malformed JSON, no candidates, a safety block or a timeout: the verdict is `unknown` and the person is asked, never blocked or waved through (test in Task 10).
4. Reopening a video already opened in this pass, or reloading YouTube: no extra hop is counted and the hop count survives the reload (test in Task 11).
5. Choosing a task chip when the task's block is over or hasn't started: the pass is 15 minutes, not 0 or negative (test in Task 3).

---

### Task 1: Settings: drop the wait, add break length

**Files:**
- Modify: `src/shared/settings.js`, `src/shared/settings.test.js`, `src/newtab/Settings.jsx:100-112`, `src/newtab/Setup.jsx:93`

**Interfaces:**
- Produces: `DEFAULT_SETTINGS.breakMin = 10`; `waitSec` gone from `DEFAULT_SETTINGS` and `splitChange`.

- [ ] **Step 1: Write the failing tests** in `settings.test.js`

```js
test('break length: raising it waits for tomorrow, lowering applies now', () => {
  const cur = { ...DEFAULT_SETTINGS, setupDone: true, breakMin: 10 }
  const up = splitChange(cur, { ...cur, breakMin: 15 })
  assert.equal(up.now.breakMin, 10)
  assert.deepEqual(up.loosened, ['break 15 min'])
  const down = splitChange(cur, { ...cur, breakMin: 5 })
  assert.equal(down.now.breakMin, 5)
  assert.deepEqual(down.loosened, [])
})

test('the wait is gone from the defaults and from loosening', () => {
  assert.equal('waitSec' in DEFAULT_SETTINGS, false)
  assert.equal(DEFAULT_SETTINGS.breakMin, 10)
  const cur = { ...DEFAULT_SETTINGS, waitSec: 180 }
  assert.deepEqual(splitChange(cur, { ...cur, waitSec: 60 }).loosened, [])
})
```

- [ ] **Step 2: Run** `node --test src/shared/settings.test.js`. Expected: the two new tests FAIL.
- [ ] **Step 3: Implement** in `settings.js`: remove `waitSec` from `DEFAULT_SETTINGS`, `splitChange`'s `now` and `loosened`; add `breakMin: 10`, `now.breakMin = Math.min(cur.breakMin, next.breakMin)`, loosened line `` `break ${next.breakMin} min` `` when raised. Remove any existing test that asserts on `waitSec`.
- [ ] **Step 4: Run** `node --test src/shared/settings.test.js`. Expected: PASS.
- [ ] **Step 5: UI.** In `Settings.jsx` replace the wait `Stepper` with a "Break length" radio row of `draft.passLengths` chips setting `breakMin` (same chip style as the pass-length row above it). In `Setup.jsx:93` replace the sentence with: "To open a site on your list, take a 10-second pause, then draw a boss and beat it. Win and you get a break as long as you chose."
- [ ] **Step 6: Run** `npm test` and `npm run build`. Expected: all pass, build succeeds.

---

### Task 2: Locked blocks: the rules and their enforcement

**Files:**
- Create: `src/shared/lock.js`, `src/shared/lock.test.js`
- Modify: `src/shared/tasks.js` (`withTaskDefaults`, `patchTask`, `removeTask`), `src/shared/tasks.test.js`, `src/shared/gcal.js` (`planPull`, `applyLookup`), `src/shared/gcal.test.js`, `src/background/calendar.js` (pass `now` to both), `src/background/notify.js:176-180` (skip a refused move), `src/newtab/TaskDialog.jsx`, `src/newtab/Planner.jsx` (`onLaneUp`, `onDrop`, `BlockDetail` remove)

**Interfaces:**
- Produces (all in `lock.js`; `today` a day key, `nowMin` minutes since midnight):
  - `lockHolds(task, today, nowMin) -> boolean`: `task.locked` and `task.day === today` and `blockOf(task).start <= nowMin < blockOf(task).end`.
  - `lockedNow(tasks, today, nowMin) -> task | null`: the first task (done or not) whose lock holds.
  - `lockRefusal(task, patch, today, nowMin) -> null | { reason: 'locked', until: minutes }`: refuses while the lock holds and the patch changes `day`, `start` or `estimate`, or sets `locked` to false. Any other patch (done, doneAt, notes, helpers, gcal, colour) is allowed.
  - `nextLockStartMin(tasks, today, nowMin) -> minutes | null`: the earliest start, after `nowMin`, of a locked block today.
  - `passesToEnd(passes, lock, seenAt) -> string[]`: domains of passes with `start < seenAt`, except a `task` pass whose `taskId === lock.id`.
- Produces: `withTaskDefaults` adds `locked: false`; `patchTask(id, patch, now = Date.now())` and `removeTask(id, now = Date.now())` resolve to `{ ok: false, reason: 'locked', until }` when refused, otherwise to what they resolve to today; `planPull({ ..., now })` and `applyLookup(tasks, taskId, event, dirty, now = Date.now())` leave a task whose lock holds untouched.

- [ ] **Step 1: Write the failing tests** in `lock.test.js` (task helper: `{ id, day: '2026-12-22', start: '10:00', estimate: 60, locked: true }`)

```js
test('the lock holds only during its block today', () => {
  assert.equal(lockHolds(t, '2026-12-22', 9 * 60 + 59), false)
  assert.equal(lockHolds(t, '2026-12-22', 10 * 60), true)
  assert.equal(lockHolds(t, '2026-12-22', 11 * 60), false)
  assert.equal(lockHolds({ ...t, locked: false }, '2026-12-22', 10 * 60 + 30), false)
  assert.equal(lockHolds(t, '2026-12-23', 10 * 60 + 30), false)
})
test('a done task keeps its lock until the block ends', () => {
  assert.equal(lockedNow([{ ...t, done: true }], '2026-12-22', 630)?.id, t.id)
})
test('mid-block, moving, shortening, unlocking and deleting are refused; done and notes are not', () => {
  for (const patch of [{ start: '12:00' }, { day: '2026-12-23' }, { estimate: 30 }, { locked: false }])
    assert.deepEqual(lockRefusal(t, patch, '2026-12-22', 630), { reason: 'locked', until: 660 })
  assert.equal(lockRefusal(t, { done: true, doneAt: 1 }, '2026-12-22', 630), null)
  assert.equal(lockRefusal(t, { notes: 'x' }, '2026-12-22', 630), null)
})
test('before the block starts, everything is allowed', () => {
  assert.equal(lockRefusal(t, { start: '12:00' }, '2026-12-22', 9 * 60), null)
})
test('the next locked start today', () => {
  assert.equal(nextLockStartMin([t], '2026-12-22', 9 * 60), 600)
  assert.equal(nextLockStartMin([t], '2026-12-22', 630), null)
})
test('a lock ends the passes live when it was first seen, except its own task pass', () => {
  const passes = {
    'youtube.com': { start: 100, method: 'task', taskId: t.id },
    'instagram.com': { start: 100, method: 'boss' },
    'reddit.com': { start: 900, method: 'emergency' },
  }
  assert.deepEqual(passesToEnd(passes, t, 500), ['instagram.com'])
})
```

In `tasks.test.js` (with `fakeChrome`): `patchTask` on a locked block mid-block with `{ start: '12:00' }` resolves to `{ ok: false, reason: 'locked', until: 660 }` and leaves storage unchanged; `removeTask` likewise; `{ done: true }` goes through. A series made by `withRepeats` from a locked task gives every copy `locked: true`. In `gcal.test.js`: `planPull` with an event that moves a task whose lock holds at `now` leaves the task's `start` as it was; at a `now` after the block, the move applies.

- [ ] **Step 2: Run** `node --test src/shared/lock.test.js src/shared/tasks.test.js src/shared/gcal.test.js`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** `lock.js` (uses `blockOf` from `plan.js`); then the `tasks.js`, `gcal.js` changes above. `patchTask`/`removeTask` read the task inside `updateTasks`, check `lockRefusal` with `dayKey(now)` and minutes of `now`, and return the tasks unchanged when refused.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npm test`: all pass.
- [ ] **Step 5: UI.** `TaskDialog.jsx`: a switch row "Lock my sites" (field `locked`) beside the other properties. When `patchTask`/`removeTask` resolve to a refusal, the dialog stays open and shows "Locked until 11:00. You can change it after." (time from `until`). `Planner.jsx`: when a drag, resize, drop or delete is refused, the block snaps back and the same sentence shows for 3 s in a small line under the top bar.
- [ ] **Step 6: Run** `npm run build`. Expected: build succeeds.

---

### Task 3: Gate rules: odds, draw, lengths, passes, card lines, worth

**Files:**
- Create: `src/shared/gateFlow.js`, `src/shared/gateFlow.test.js`, `src/shared/worth.js`, `src/shared/worth.test.js`

**Interfaces:**
- Consumes: `lockedNow`, `nextLockStartMin` (Task 2); `blockOf` (`plan.js`); `daysUntil` (`dates.js`); `todayTasks`, `nowAndNext` (`tasks.js`).
- Produces (`gateFlow.js`):
  - `PAUSE_SEC = 10`, `ODDS = [[60, 30, 10], [35, 45, 20], [15, 45, 40]]`, `BRUTAL_ODDS = [0, 40, 60]`, `BOSS_KEYS = ['easy', 'medium', 'hard']`
  - `breakNo(day) -> number`: `(day.gate.breaks ?? 0) + 1`
  - `oddsFor(breakNo, level) -> { easy, medium, hard }`: row `min(breakNo, 3) - 1`, one row further for `'hard'` (capped at the last), `BRUTAL_ODDS` for `'brutal'`
  - `drawBoss(odds, r) -> 'easy' | 'medium' | 'hard'` with `r` in [0, 1): easy below `odds.easy / 100`, medium below `(easy + medium) / 100`, else hard
  - `breakLengths(passLengths, breakMin, breakNo) -> number[]`: lengths `<= breakMin`; from break 3, only those in `[5, 10]`; never empty (falls back to `[Math.min(...passLengths)]`)
  - `defaultLength(lengths, breakMin) -> number`: `breakMin` if listed, else the longest
  - `taskPassMinutes(task, today, nowMin) -> number`: minutes to the end of the task's block today, clamped to 15..60 (15 when the block is over, not today, or not started)
  - `taskChoices(tasks, current, today) -> task[]`: up to 3 of today's open tasks, `current` first
  - `passFor({ method, minutes, taskId, leftMin, now, lockStartMs }) -> { ok: true, pass } | { ok: false, reason: 'budget' | 'locked' }` where `pass = { start, end, minutes, method, taskId? }`: `boss` refuses at `leftMin <= 0`, caps minutes to `leftMin`, ends at `lockStartMs` if sooner and refuses `'locked'` if that leaves nothing; `task` keeps its minutes and ignores budget and locks; `emergency` is 5 minutes, ignores both
  - `gateScreen({ lock, leftMin, youtube }) -> 'locked' | 'spent' | 'card'`: lock first, then spent (only when not YouTube), else card
  - `cardLines({ task, nextStep, tasks, today, nowMin, visitNo, usedMin, budgetMin, worthLine }) -> string[]`
  - `setNextStep(store, today, taskId, text) -> store` and `nextStepFor(store, today, taskId) -> string | null`, `store = { day, byTask }`, a new day starts empty
- Produces (`worth.js`): `addWorth(list, { at, domain, answer }) -> list` (newest 50, newest last); `worthLine(list, domain) -> string | null`.

- [ ] **Step 1: Write the failing tests** in `gateFlow.test.js`

```js
test('odds by break and level', () => {
  assert.deepEqual(oddsFor(1, 'standard'), { easy: 60, medium: 30, hard: 10 })
  assert.deepEqual(oddsFor(2, 'standard'), { easy: 35, medium: 45, hard: 20 })
  assert.deepEqual(oddsFor(7, 'standard'), { easy: 15, medium: 45, hard: 40 })
  assert.deepEqual(oddsFor(1, 'hard'), { easy: 35, medium: 45, hard: 20 })
  assert.deepEqual(oddsFor(3, 'hard'), { easy: 15, medium: 45, hard: 40 })
  assert.deepEqual(oddsFor(1, 'brutal'), { easy: 0, medium: 40, hard: 60 })
})
test('a new day starts at break 1', () => {
  assert.equal(breakNo(normalizeDay(null)), 1)
  assert.equal(breakNo({ gate: { breaks: 2 } }), 3)
})
test('the draw follows the odds', () => {
  const o = { easy: 60, medium: 30, hard: 10 }
  assert.equal(drawBoss(o, 0), 'easy'); assert.equal(drawBoss(o, 0.59), 'easy')
  assert.equal(drawBoss(o, 0.6), 'medium'); assert.equal(drawBoss(o, 0.89), 'medium')
  assert.equal(drawBoss(o, 0.9), 'hard'); assert.equal(drawBoss({ easy: 0, medium: 40, hard: 60 }, 0), 'medium')
})
test('break lengths: up to the break length, 5 and 10 from the third break', () => {
  assert.deepEqual(breakLengths([5, 10, 15, 30], 10, 1), [5, 10])
  assert.deepEqual(breakLengths([5, 10, 15, 30], 30, 2), [5, 10, 15, 30])
  assert.deepEqual(breakLengths([5, 10, 15, 30], 30, 3), [5, 10])
  assert.deepEqual(breakLengths([15, 30], 30, 3), [15])
  assert.equal(defaultLength([5, 10], 10), 10); assert.equal(defaultLength([5, 10], 15), 10)
})
test('a task pass runs to the block end, 15 to 60 minutes', () => {
  const task = { day: '2026-12-22', start: '10:00', estimate: 120 }
  assert.equal(taskPassMinutes(task, '2026-12-22', 11 * 60 + 20), 40)
  assert.equal(taskPassMinutes(task, '2026-12-22', 10 * 60), 60)
  assert.equal(taskPassMinutes(task, '2026-12-22', 11 * 60 + 55), 15)
  assert.equal(taskPassMinutes(task, '2026-12-22', 13 * 60), 15)
  assert.equal(taskPassMinutes(task, '2026-12-22', 8 * 60), 15)
})
test('passes: budget for breaks only, a lock cuts a break short', () => {
  const now = 1_000_000
  assert.deepEqual(passFor({ method: 'boss', minutes: 10, leftMin: 0, now }), { ok: false, reason: 'budget' })
  assert.equal(passFor({ method: 'boss', minutes: 10, leftMin: 4, now }).pass.minutes, 4)
  assert.equal(passFor({ method: 'boss', minutes: 10, leftMin: 60, now, lockStartMs: now + 180_000 }).pass.end, now + 180_000)
  assert.deepEqual(passFor({ method: 'boss', minutes: 10, leftMin: 60, now, lockStartMs: now }), { ok: false, reason: 'locked' })
  const task = passFor({ method: 'task', minutes: 40, taskId: 'a', leftMin: 0, now, lockStartMs: now + 60_000 })
  assert.deepEqual(task.pass, { start: now, end: now + 2_400_000, minutes: 40, method: 'task', taskId: 'a' })
  assert.equal(passFor({ method: 'emergency', minutes: 30, leftMin: 0, now }).pass.minutes, 5)
})
test('which screen', () => {
  assert.equal(gateScreen({ lock: { id: 'a' }, leftMin: 0, youtube: true }), 'locked')
  assert.equal(gateScreen({ lock: null, leftMin: 0, youtube: false }), 'spent')
  assert.equal(gateScreen({ lock: null, leftMin: 0, youtube: true }), 'card')
  assert.equal(gateScreen({ lock: null, leftMin: 20, youtube: false }), 'card')
})
test('card lines: next step, deadline, next block, visits, verdicts; three at most, rotated', () => {
  const task = { id: 'a', title: 'Lab 3', due: '2026-12-24' } // a Thursday, two days after 2026-12-22
  const next = { id: 'b', title: 'Gym', day: '2026-12-22', start: '16:00', estimate: 60 }
  const all = cardLines({ task, nextStep: 'the methods paragraph', tasks: [task, next], today: '2026-12-22', nowMin: 15 * 60 + 35, visitNo: 1, usedMin: 42, budgetMin: 60, worthLine: 'Last 4 breaks here: 3 not worth it' })
  assert.deepEqual(all, ['Next: the methods paragraph', 'Lab 3 is due Thursday', 'Your 4 pm block starts in 25 min'])
  const second = cardLines({ task, nextStep: 'the methods paragraph', tasks: [task, next], today: '2026-12-22', nowMin: 15 * 60 + 35, visitNo: 4, usedMin: 42, budgetMin: 60, worthLine: 'Last 4 breaks here: 3 not worth it' })
  assert.deepEqual(second, ['Next: the methods paragraph', '4th visit today, 42 of 60 min used', 'Last 4 breaks here: 3 not worth it'])
})
test('deadline wording', () => {
  const dl = (due) => cardLines({ task: { id: 'a', title: 'Lab 3', due }, nextStep: null, tasks: [], today: '2026-12-22', nowMin: 600, visitNo: 1, usedMin: 0, budgetMin: 60, worthLine: null })[0]
  assert.equal(dl('2026-12-22'), 'Lab 3 is due today')
  assert.equal(dl('2026-12-23'), 'Lab 3 is due tomorrow')
  assert.equal(dl('2026-12-24'), 'Lab 3 is due Thursday')
  assert.equal(dl('2026-12-31'), 'Lab 3 is due in 9 days')
  assert.equal(dl('2026-12-20'), 'Lab 3 is overdue')
})
test('next steps belong to today', () => {
  const s = setNextStep({ day: '2026-12-21', byTask: { a: 'old' } }, '2026-12-22', 'a', 'intro')
  assert.equal(nextStepFor(s, '2026-12-22', 'a'), 'intro')
  assert.equal(nextStepFor(s, '2026-12-23', 'a'), null)
})
```

Card-line rules: candidates in the order next step, deadline, next block (only when it starts within 180 min; "in 25 min" under an hour, else `format.duration`), visits ("1st", "2nd", "3rd", "4th"… visit today, `usedMin` of `budgetMin` min used), verdict line; with more than 3, take 3 consecutive candidates starting at index `(visitNo - 1) % n` (wrapping), returned in candidate order. Times read "4 pm" on the hour and "4:30 pm" otherwise.

In `worth.test.js`: `addWorth` keeps the newest 50; `worthLine` uses the last up to 5 answers for that domain, returns `null` with fewer than 3 or with no `'no'`, else `` `Last ${n} breaks here: ${noCount} not worth it` `` (e.g. 4 answers, 3 of them `'no'` → "Last 4 breaks here: 3 not worth it").

- [ ] **Step 2: Run** `node --test src/shared/gateFlow.test.js src/shared/worth.test.js`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** both modules to the interfaces above.
- [ ] **Step 4: Run** the same command. Expected: PASS.

---

### Task 4: Background: passes, locks, counters, messages

**Files:**
- Modify: `src/shared/store.js` (`emptyDay`), `src/background/gate.js`, `src/background/index.js`

**Interfaces:**
- Consumes: `passFor`, `taskPassMinutes` (Task 3); `lockedNow`, `nextLockStartMin`, `passesToEnd` (Task 2); `addWorth` (Task 3).
- Produces:
  - `emptyDay().gate` adds `breaks, taskPasses, starts, worthYes, worthMeh, worthNo, locked, drawnEasy, drawnMedium, drawnHard, checked, blocked, overrides, askedYou, scrolling`, all 0.
  - `gateUrl(target, state, method = null)`: adds `&m=<method>` when given.
  - `startPass({ domain, minutes, method, taskId })`, `method` one of `'boss' | 'task' | 'emergency'`: builds the pass with `passFor` (lock start from `nextLockStartMin` as ms today); counts `passes`, and `breaks` for boss, `taskPasses` for task, `emergencies` as now. Returns `{ ok: true, minutes }` or `{ ok: false, reason }`.
  - `endPass(domain, state)`: sends tabs with `gateUrl(url, state, pass.method)`. State `'break'` is new (Task 8 reads it).
  - `sweepLocks()`: the lock now (`lockedNow`); local key `lockSeen = { id, day, at }` set the first time a lock is seen; ends `passesToEnd(passes, lock, lockSeen.at)` with state `'gated'`.
  - `logWorth(domain, answer)`: `addWorth` into local key `worth`, and counts `worthYes/Meh/No`.
  - Messages: `'pass:toBreak' ({ domain })` → `endPass(domain, 'break')`; `'gate:worth' ({ domain, answer })` → `logWorth`. `sweepLocks` runs on the checkpoint alarm and when `tasks` change.

- [ ] **Step 1:** Change `emptyDay`, `gateUrl`, `startPass`, `endPass` as above; remove the `'wait'` method.
- [ ] **Step 2:** Add `sweepLocks` and `logWorth`; register them and the two messages in `index.js` (`run(gate.sweepLocks, 'locks')` next to `gate.sweep`, and in the `tasks` branch of `storage.onChanged`).
- [ ] **Step 3: Run** `npm test` (store and Time-page tests still pass with the new counters) and `npm run build`. Expected: pass, build succeeds.

---

### Task 5: Task-pass time counts toward the task

**Files:**
- Modify: `src/shared/productive.js` (`classify`, the "Still watching?" opener near line 147), `src/shared/productive.test.js`, `src/background/counter.js` (`load`)

**Interfaces:**
- Produces: `ctx.taskPasses: { [domain]: taskId }` (live passes with method `task`, built in `counter.load` from local `passes`); `classify` returns `{ kind: 'task', host, taskId, pass: true }` for a host matching a `taskPasses` domain, checked before the distraction list.

- [ ] **Step 1: Write the failing tests** in `productive.test.js`: `classify('https://www.youtube.com/watch?v=x', track, { ...ctx, sites: ['youtube.com'], taskPasses: { 'youtube.com': 'a' } })` deep-equals `{ kind: 'task', host: 'youtube.com', taskId: 'a', pass: true }`; without `taskPasses` it is `distract`. Stepping 25 minutes of a playing YouTube page with no input under a task pass opens no `watch` question and credits the seconds to task `a` (use the file's existing step helpers).
- [ ] **Step 2: Run** `node --test src/shared/productive.test.js`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** the `classify` branch, skip opening the watch question when `c.pass`, and build `ctx.taskPasses` in `counter.load`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

---

### Task 6: Three bosses in the fight logic

**Files:**
- Create: `src/boss/bosses.js`
- Modify: `src/boss/game.js`, `src/boss/game.test.js`, `scripts/boss-sim.mjs`

**Interfaces:**
- Produces: `BOSSES = { easy, medium, hard }`, each `{ name, shape, attacks, phases, hp, pace, tellScale, timeLimit }`:

| key | name | shape | attacks | phases (health fractions) | timeLimit | starting hp / pace / tellScale |
|---|---|---|---|---|---|---|
| easy | Square | `'square'` | lunge, slam | `[]` | 75 | 20 / 1.0 / 1.3 |
| medium | Column | `'column'` | lunge, slam, volley, pillars | `[0.5]` | 110 | 30 / 1.15 / 1.15 |
| hard | Diamond | `'diamond'` | lunge, slam, volley, sweep, pillars, rain | `[0.65, 0.3]` | 150 | 40 / 1.3 / 1.0 |

- Produces: `createGame({ boss = 'hard', rng })`; `state.limit` (the boss's time limit) and `state.bossKey`; an attack is in the pool when it is in `attacks` and its `phases` value `<=` the current phase; phase N+1 starts when health drops to `phases[N-1]` of max; Phase III chaining only exists for a boss with two thresholds. `difficultyFor` is removed; tell durations are `max(MIN_TELL, base * tellScale)`.

- [ ] **Step 1: Write the failing tests** in `game.test.js`: replace `difficultyFor keeps its values` and the difficulty-based setups with:
  - `the easy boss stays in phase 1 and only lunges and slams` (run 60 s of fight with a stand-still player and `rng` seeded; every `tell` event's attack is in `['lunge', 'slam']`, `state.boss.phase === 1`)
  - `the medium boss changes phase at 50% and never sweeps or rains`
  - `the hard boss changes phase at 65% and 30%` (the existing test, on `boss: 'hard'`)
  - `each boss ends at its own time limit` (75, 110, 150)
  - `every attack warns at least 0.35 s, for every boss` (the existing re-warn test looped over the three keys)
- [ ] **Step 2: Run** `node --test src/boss/game.test.js`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** `bosses.js` and the `createGame` changes; replace `TIME_LIMIT` uses with `s.limit` (keep the export only if another file still imports it).
- [ ] **Step 4: Run** `node --test src/boss/game.test.js`. Expected: PASS.
- [ ] **Step 5: Sim.** Change `boss-sim.mjs` to run each boss and print, per boss, the reactive and sloppy win rates and the reactive bot's median win time. Targets: easy reactive 65–75% with wins in 25–45 s; medium 40–50% in 45–75 s; hard 20–30% in 70–110 s; sloppy ≤ 2% on medium and hard. Run `node scripts/boss-sim.mjs 300 1`, adjust the three numbers per boss in `bosses.js` until every target holds, then run once more with seed 2 to confirm.
- [ ] **Step 6: Run** `npm test`. Expected: PASS.

---

### Task 7: The simple look: a flat renderer

**Files:**
- Create: `src/boss/flat.js`, `src/boss/flat.test.js`
- Modify: `src/boss/BossFight.jsx`
- Delete: `src/boss/art/` (all files, tests included), `src/boss/names.js`

**Interfaces:**
- Consumes: `BOSSES` (Task 6); the game's `state` and events.
- Produces: `fitWorld(w, h) -> { scale, x, y }` (letterbox 960 × 540 into w × h); `createFlatRenderer(canvas, { reducedMotion }) -> { sizeTo(w, h, dpr), draw(state, events, dt, { name, shape, showControls }) }`; `<BossFight boss onEnd />` (name and shape from `BOSSES[boss]`; controls shown until the first fight ends, remembered in `localStorage['livingos.bossControlsSeen']`).

- [ ] **Step 1: Write the failing test** in `flat.test.js`: `fitWorld(1920, 1080)` → `{ scale: 2, x: 0, y: 0 }`; `fitWorld(1000, 1000)` → `{ scale: 1000 / 960, x: 0, y: (1000 - 540 * 1000 / 960) / 2 }`.
- [ ] **Step 2: Run** `node --test src/boss/flat.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `flat.js` from the spec's "The simple look" list, using the first engine's drawing as the reference (`git show 6a6594e:LivingOS/src/boss/engine.js`, functions `render`, `drawBoss`, `drawPlayer`, `drawHud`). Shapes: square 92 × 92, column 56 × 150, diamond a 104 px square turned 45°; a tell turns the shape rose and squashes it by up to 30% (the game's `crouchOf` value if exported, else by tell progress). Reduced motion: no shake, no flash. Wire `BossFight.jsx` to it, delete `src/boss/art/` and `names.js`.
- [ ] **Step 4: Run** `node --test src/boss/flat.test.js`, `npm test`, `npm run build`. Expected: PASS, build succeeds (no import of `art/` or `names.js` left).

---

### Task 8: The gate page: card, pause, draw, walls, worth

**Files:**
- Create: `src/gate/Card.jsx`, `src/gate/Pause.jsx`, `src/gate/Draw.jsx`, `src/gate/Over.jsx`, `src/gate/Walls.jsx`, `src/gate/Emergency.jsx`
- Modify: `src/gate/Gate.jsx` (becomes the router), `src/gate/gate.css`
- Delete: `src/gate/BossSlot.jsx`

**Interfaces:**
- Consumes: Task 3's `gateFlow.js` and `worth.js`; Task 2's `lockedNow`; Task 4's messages (`pass:start` with `taskId`, `pass:toBreak`, `gate:worth`, `gate:log` with the new fields); Task 7's `<BossFight boss onEnd />`; Task 9's `'start:begin'` message (until Task 9 lands, the press only navigates).
- Produces: the URL states the gate reads: `?state=expired|ended&m=<method>` → Over; `?state=break` → Pause with "Just a break" already chosen; anything else → `gateScreen`.

Screens (copy exactly as quoted; nothing else on screen):

- [ ] **Step 1: Router.** `Gate.jsx` keeps the data loading and pass forwarding it has, picks `gateScreen({ lock: lockedNow(...), leftMin, youtube: domain === 'youtube.com' })`, and holds the step (`card | pause | draw | over | emergency`). It logs `locked` once when the locked wall shows.
- [ ] **Step 2: Card.** The ring (`Ring`, value = today's budget used) holds the current task's title instead of the favicon ("Nothing planned right now" with no task). Under it, `cardLines(...)` (next step from local `nextSteps`, verdict line from local `worth`). Primary `Back to <task>` (or "Back to LivingOS"): logs `back`, shows "Urge passed. N today." for 600 ms (N = today's `back` after logging; no animation under reduced motion), then goes to `https://<task.sites[0]>` or LivingOS home. From break 3 with a current task: a second white button `Start 2 minutes on <task>`: sends `'start:begin' { taskId }`, then goes where Back goes. The quiet link `I still want in`, with "Your call." under it. Logs `visits` once.
- [ ] **Step 3: Pause.** A ring fills over `PAUSE_SEC` with a breathing scale (in 4 s, out 6 s), counting only while `document.visibilityState === 'visible'` (pauses, never restarts). First time ever: "Runs while you're here." (`localStorage['livingos.pauseNoteSeen']`). "What for?" chips: on YouTube, `taskChoices(...)` then `Just a break` (no break chip when the budget is spent; show the emergency link instead); elsewhere only the break steps. A task chip, once the pause is done: `pass:start { domain, method: 'task', taskId, minutes: taskPassMinutes(...) }` then forward. `Just a break` shows: from break 2, a field "When I'm back I'll start with…" (≥ 3 words; saved with `setNextStep` for the current task into local `nextSteps`); length chips from `breakLengths(...)` defaulting to `defaultLength(...)`; `Hold to draw` (`HoldButton`, `settings.holdSec`). `Back to <task>` stays visible, same place as on the card.
- [ ] **Step 4: Draw.** Tries are counted as `BossSlot` did (`attempts` in session storage, 20-minute visit) — move that code here. Holding spends a try, draws with `drawBoss(oddsFor(breakNo(day), settings.bossLevel), Math.random())`, logs `fights` and `drawnEasy|drawnMedium|drawnHard`, plays a ~1.5 s reveal (the three shapes in a row, a highlight stepping across and slowing onto the drawn one; under reduced motion it shows the result at once), then `<BossFight boss onEnd />`. Win: "Won in 0:42" for 1 s, logs `wins`, `pass:start { method: 'boss', minutes }`, forward. Loss: "Lost this one. 2 tries left." (or "1 try left.") for 1.5 s, logs `losses`, back to the draw step. No tries left: "No fights left. They're back at 10:42." with Back and the emergency link.
- [ ] **Step 5: Walls and Over.** `Walls.jsx`: locked ("Locked until 11:00", Back to the locked task, or to the next open task / home when it's done; on YouTube the locked task's own chip opens a task pass; emergency link) and spent ("Budget spent." as now). `Over.jsx`: "Time's up." (or "Pass ended." for state `ended`); for `m` = `boss` or `emergency`, "Worth it?" with Yes / Meh / No sending `gate:worth`; primary Back; quiet link "Another break" (for `m=task`: "Another visit") → card. `Emergency.jsx`: the existing emergency screen, unchanged copy, shown from all three walls.
- [ ] **Step 6: Remove** `useWait`, the wait ring, the waiting-room music calls, the "Pass N today" corner, every use of `bossName`; restyle in `gate.css` (keep the tone classes; the card's two-line ring centre, chips like the length chips, the breathing ring).
- [ ] **Step 7: Run** `npm test` and `npm run build`. Expected: pass, build succeeds. Then the scratch check in Task 12 for these screens.

---

### Task 9: "Start 2 minutes": the island asks "Keep going?"

**Files:**
- Modify: `src/shared/notices.js` (`KINDS`, `ASK_ORDER`, `present`), `src/shared/notices.test.js`, `src/shared/island.js` (`noticeQuestion`), `src/background/notify.js` (`update`, `act`), `src/background/counter.js` (timer start on `start:begin`, `timerStop` result), `src/background/index.js`, `src/content/island.js` (the wide ask's buttons for kind `start`)

**Interfaces:**
- Produces: message `'start:begin' ({ taskId })` → starts that task's timer, logs `starts`, writes local `startCheck = { taskId, at, day }`. `KINDS.start = { level: 'ask' }`; `ASK_ORDER = ['start', 'review', 'drift']`. In `notify.update`, once `now - startCheck.at >= 120_000` on the same day, the item `{ id: 'start:<at>', kind: 'start', day, at: now, open: true, taskId, before: '2 minutes in. ', strong: 'Keep going?', after: '' }` is added and `startCheck` removed. `present` shows a `start` ask at once (it skips the 10-minute cap and the playing rule). `noticeQuestion` for `start`: `{ id, kind: 'start', before: '2 minutes in. ', strong: 'Keep going?', after: '', yes: 'Keep going', no: 'Take a break' }`. The island sends `{ action: 'start', id, answer: 'yes' | 'no' }`; `notify.act` closes the item and returns `{ timerStop: true }` for `'no'`; counter applies `timerOp(s, 'stop')` for that result.

- [ ] **Step 1: Write the failing tests** in `notices.test.js`: `present` shows an open, unshown `start` ask even when `lastInterrupt` is 1 minute ago and a video is playing; with a `drift` ask also open, `start` wins.
- [ ] **Step 2: Run** `node --test src/shared/notices.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS, build succeeds.

---

### Task 10: Gemini checks a video against the task

**Files:**
- Create: `src/shared/videoCheck.js`, `src/shared/videoCheck.test.js`, `src/background/gemini.js`
- Modify: `src/background/index.js`

**Interfaces:**
- Produces (`videoCheck.js`, pure):
  - `videoRequest({ task, nextStep, title, channel }) -> body`: Gemini `generateContent` body; system text says to answer whether the video helps with the task, `generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { related: { type: 'BOOLEAN' }, reason: { type: 'STRING' } }, required: ['related', 'reason'] } }`; the user text holds the task title, the first 300 characters of `task.notes`, the next step, the video title and channel.
  - `readVerdict(response) -> { related, reason } | null`: `null` for anything but a candidate whose first part's text parses to a boolean `related` (the reason cut to 100 characters).
  - `cacheFind(cache, taskId, videoId, now) -> entry | null`; `cacheAdd(cache, entry, now) -> cache` (newest 300, drops entries older than 7 days); `entry = { taskId, videoId, related, reason, at, why? }`.
- Produces (`gemini.js`): `generate(body, { timeoutMs = 4000 }) -> json | null` (POST to `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=` + `import.meta.env.VITE_GEMINI_KEY`, `AbortController` timeout, `null` on no key, network error, non-2xx or timeout); `checkVideo({ taskId, videoId, title, channel }) -> { verdict: 'related' | 'unrelated' | 'unknown', reason }` (cache in local `videoChecks`; logs `checked`, and `blocked` for unrelated); `overrideVideo({ taskId, videoId, why })` (marks the cache entry related with `why`, logs `overrides`).
- Messages: `'video:check'` is answered **outside** the `run` queue (a 4 s call must not hold up ticks); `'video:override'` goes through `run`.

- [ ] **Step 1: Write the failing tests** in `videoCheck.test.js`:

```js
test('a well-formed answer is read', () => {
  const r = { candidates: [{ content: { parts: [{ text: '{"related":false,"reason":"A music video"}' }] } }] }
  assert.deepEqual(readVerdict(r), { related: false, reason: 'A music video' })
})
test('anything else is no verdict', () => {
  for (const r of [null, {}, { candidates: [] }, { promptFeedback: { blockReason: 'SAFETY' } },
    { candidates: [{ content: { parts: [{ text: 'not json' }] } }] },
    { candidates: [{ content: { parts: [{ text: '{"related":"yes"}' }] } }] }])
    assert.equal(readVerdict(r), null)
})
test('the request carries the task and the video', () => {
  const body = videoRequest({ task: { title: 'Lab 3', notes: 'x'.repeat(400) }, nextStep: 'methods', title: 'Titration basics', channel: 'ChemLab' })
  const text = JSON.stringify(body)
  for (const s of ['Lab 3', 'methods', 'Titration basics', 'ChemLab']) assert.ok(text.includes(s))
  assert.ok(!text.includes('x'.repeat(301)))
  assert.equal(body.generationConfig.responseMimeType, 'application/json')
})
test('the cache keeps 300 entries for 7 days', () => {
  let c = []
  for (let i = 0; i < 305; i++) c = cacheAdd(c, { taskId: 'a', videoId: `v${i}`, related: true, reason: '', at: i }, 1000)
  assert.equal(c.length, 300)
  assert.equal(cacheFind(c, 'a', 'v304', 1000).videoId, 'v304')
  assert.equal(cacheFind(c, 'a', 'v304', 1000 + 8 * 86_400_000), null)
})
```

- [ ] **Step 2: Run** `node --test src/shared/videoCheck.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `videoCheck.js`, then `gemini.js`, then the two messages in `index.js` (a small `direct` handler map checked before `handlers`).
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS, build succeeds; `dist/background.js` contains the Gemini URL.

---

### Task 11: YouTube focus mode and the video cover

**Files:**
- Create: `public/youtube-focus.css`, `src/content/videoRules.js`, `src/content/videoRules.test.js`, `src/content/video.js`
- Modify: `public/manifest.json` (a second `content_scripts` entry: `matches: ["https://www.youtube.com/*", "https://m.youtube.com/*"]`, `css: ["youtube-focus.css"]`, `run_at: "document_start"`), `src/content/index.js` (start the video watcher in the top frame on YouTube)

**Interfaces:**
- Consumes: messages `video:check`, `video:override` (Task 10), `pass:toBreak`, `pass:end` (Task 4); local `passes`, `tasks`, `nextSteps`.
- Produces (`videoRules.js`, pure): `HOP_EVERY = 5`, `STILL_MS = 1_200_000`; `freshPass(passStart) -> vp` (`{ passStart, ids: [], titles: [], overrideUsed: false, playMs: 0 }`); `samePass(vp, passStart) -> boolean`; `openVideo(vp, id, title) -> { vp, ask: 'hop' | null }` (a new id is added; `'hop'` when the count reaches a multiple of 5; a known id changes nothing); `addPlay(vp, ms) -> { vp, ask: 'still' | null }` (`'still'` each time `playMs` crosses a multiple of 20 minutes); `useOverride(vp) -> vp`; `watchId(url) -> string | null` (the `v` parameter on `/watch`, else null).
- `youtube-focus.css`: every rule scoped under `html.livingos-focus`; hides the home feed's contents, Shorts shelves and the Shorts guide entry, `/shorts/` pages' player, the related column, end-screen cards and autoplay's up-next. Selectors are best-effort.

- [ ] **Step 1: Write the failing tests** in `videoRules.test.js`:

```js
test('the fifth different video asks, a repeat does not count', () => {
  let vp = freshPass(1), ask
  for (const id of ['a', 'b', 'c', 'd']) ({ vp, ask } = openVideo(vp, id, id))
  assert.equal(ask, null)
  ;({ vp, ask } = openVideo(vp, 'b', 'b')); assert.equal(ask, null); assert.equal(vp.ids.length, 4)
  ;({ vp, ask } = openVideo(vp, 'e', 'e')); assert.equal(ask, 'hop')
  for (const id of ['f', 'g', 'h', 'i']) ({ vp, ask } = openVideo(vp, id, id))
  assert.equal(ask, null)
  ;({ vp, ask } = openVideo(vp, 'j', 'j')); assert.equal(ask, 'hop')
})
test('a reload keeps the count for the same pass, a new pass starts over', () => {
  const vp = openVideo(freshPass(7), 'a', 'a').vp
  const stored = structuredClone(vp)
  assert.equal(samePass(stored, 7), true)
  assert.equal(samePass(stored, 8), false)
})
test('every 20 minutes of playing asks once', () => {
  let { vp, ask } = addPlay(freshPass(1), 1_199_000); assert.equal(ask, null)
  ;({ vp, ask } = addPlay(vp, 2_000)); assert.equal(ask, 'still')
  ;({ vp, ask } = addPlay(vp, 600_000)); assert.equal(ask, null)
  ;({ vp, ask } = addPlay(vp, 600_000)); assert.equal(ask, 'still')
})
test('watch ids', () => {
  assert.equal(watchId('https://www.youtube.com/watch?v=abc123&t=4'), 'abc123')
  assert.equal(watchId('https://www.youtube.com/results?search_query=x'), null)
})
```

- [ ] **Step 2: Run** `node --test src/content/videoRules.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `videoRules.js`.
- [ ] **Step 4: Implement** `video.js` (top frame, YouTube only):
  - Active while local `passes['youtube.com']` is live with method `task`; toggles `html.livingos-focus`; turns YouTube's autoplay toggle off when it is on.
  - Keeps `vp` in `chrome.storage.session` key `videoPass`, replaced by `freshPass` when `!samePass`.
  - On a new watch id (initial load, `yt-navigate-finish`, `popstate`): holds the `<video>` paused (re-pauses on `play` while held) and shows the cover "Checking…"; reads the title and channel for that id (waiting up to 3 s, falling back to `document.title`); `openVideo`; on `'hop'` shows the hop question first ("Still on <task>, or scrolling?" with the titles opened this pass, buttons `Still on <task>` / `Scrolling` → `pass:toBreak`, logs `scrolling`); then `video:check`.
  - Verdicts: `related` → cover off, play. `unrelated` → "This doesn't look like part of <task>." + the reason in small grey type, `Back` (`history.back()`), `Take a break instead` (`pass:toBreak`), and, if `!vp.overrideUsed`, the quiet link `It's for <task>` → field "Why?" (≥ 3 words) → `video:override`, `useOverride`, play. `unknown` → "Is this for <task>?" `Yes` (play; logs `askedYou`) / `No` (`history.back()`).
  - While playing and not held, every second `addPlay(vp, 1000)`; `'still'` → pause, "Still on <task>?" `Yes` (play) / `End it` (`pass:end`).
  - The cover: a closed shadow root over `#movie_player`'s box, the island's frosted glass (tint 0.72, blur 22 px, bright rim), Inter/system font, built like `island.js`.
- [ ] **Step 5: Wire** `index.js` and the manifest entry.
- [ ] **Step 6: Run** `npm test` and `npm run build`. Expected: PASS; `dist/manifest.json` lists `youtube-focus.css` and `dist/youtube-focus.css` exists.

---

### Task 12: Privacy line and the whole-thing check

**Files:**
- Modify: `../PRIVACY.md`
- Scratch (not in the repo): a Chromium check script in the session scratchpad

- [ ] **Step 1:** Add to `../PRIVACY.md`: "When a task visit to YouTube is running, LivingOS sends the title and channel of each video you open, with that task's title, notes and next step, to Google's Gemini API to check whether the video belongs to the task. Nothing else is sent, and answers are kept on your computer for 7 days."
- [ ] **Step 2: Run** `npm test` and `npm run build`. Expected: every test passes, build succeeds.
- [ ] **Step 3: Scratch check in Chromium** (Playwright from the npx cache, `executablePath` `%LOCALAPPDATA%/ms-playwright/chromium-1228/chrome-win64/chrome.exe`, `--load-extension=dist`, `settings.setupDone: true`, reminders off; a local `127.0.0.1` page stands in for a listed site where YouTube isn't reachable). Check and screenshot:
  1. The card shows the task title and its lines; Back shows "Urge passed. 1 today." and goes to the task's site.
  2. The pause counts only while the tab is visible (hide it for 5 s: the ring holds).
  3. Break 1: lengths up to `breakMin`; the draw reveal lands on a boss and the fight shows plain shapes in a plain room.
  4. A loss shows "Lost this one. 2 tries left."; three losses show "No fights left. They're back at …".
  5. Break 2 asks for the typed line; break 3 offers only 5 and 10 and shows "Start 2 minutes on <task>".
  6. A locked block shows "Locked until …"; moving it on the Plan page is refused with the reason.
  7. A pass ending shows "Worth it?"; the third answer makes the verdict line appear on the card.
  8. On YouTube with a task pass (if reachable): focus mode hides the feed and Shorts; a video shows "Checking…", then plays or shows the blocked cover; the fifth video asks "Still on <task>, or scrolling?".
- [ ] **Step 4:** List anything the scratch check couldn't reach (real Gemini answers, real YouTube) as manual checks for the user, with what to look for.
