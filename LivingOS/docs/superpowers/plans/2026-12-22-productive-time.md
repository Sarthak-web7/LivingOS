# Productive time Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace focus mode with productive time that counts itself per task on the task's own sites, shown by a small island in the page corner, plus a manual timer for offline work.

**Architecture:** Content scripts in every frame send engagement heartbeats (visible, last input, media playing). The background worker turns them into one observation, then calls a pure `step()` in `src/shared/productive.js`. `step()` decides who gets each second (task, hop, helper, away, still watching, pause, timer) and returns spans to write. The background writes the spans into `day:` records and pushes a pre-formatted island view to each visible tab. The content script renders the island in a closed shadow root and sends back button presses.

**Tech Stack:** Chrome MV3 (service worker, `chrome.storage.local`/`session`, `chrome.idle`, `chrome.tabs`), React 19 pages built with Vite 8, `node --test` for pure logic. No new dependencies.

**Spec:** [docs/superpowers/specs/2026-12-22-productive-time-design.md](../specs/2026-12-22-productive-time-design.md). Read it before each task: it holds the reasons, and the plan doesn't repeat them.

## Global Constraints

- Paths are relative to `LivingOS/` (the app folder). Tests: `npm test`. Build: `npm run build`.
- **Don't commit.** The user commits their own work. Each task ends with `npm test` green and the change left in the working tree.
- No new npm dependencies.
- Background state lives in storage: the worker can stop between any two events. Nothing stored may rely on `Infinity` or `undefined` surviving JSON.
- `src/content/*` imports nothing outside `src/content/`, and nothing outside imports it. The built `dist/content.js` must contain no `import` statement.
- Thresholds, copied from the spec:
  - input grace: 2 min
  - hop question: at 7 min
  - still watching: after 20 min of play with no input
  - away question: for gaps of 5 min to 2 h
  - arrival card: 4 s, after more than 7 min off the task's sites
  - heartbeat: every 15 s while visible
  - fallback: for a tab with no heartbeat for 30 s
  - timer after sleep: a gap over 3 min stops it at the last sighting + 30 s
  - `chrome.idle` detection: 120 s
- Segment kinds:
  - `f`: productive, measured
  - `m`: productive, added by you
  - `d`: distracted
  - `n`: other
- Productive = `f` + `m`. `day.tasks[id]` counts both kinds; `day.byYou[id]` counts `m` only.
- Words on screen:
  - Inter (`Inter, system-ui, …` in pages)
  - less text
  - no `·` separators
  - no all-caps labels
- Copy fixed by the spec, used verbatim:
  - "Productive", "added by you"
  - "Start timer", "Productive today"
  - "Helping with …?", "Away 14m. Count it?", "Still watching?"
  - "Count it", "Skip", "Count this site toward", "Later this week", "Show the island"
  - "No productive time yet. Add a site to a task, or start its timer."
- Island look values (spec, The island):
  - **Capsule:** 38 px high, radius 19, `#000`, shadow `0 10px 28px rgba(0,0,0,.28)`, 16 px from the edges. 24 px ring on a `#2b2b31` track with a 7 px dot. 26 px gap, then the minutes: 14 px semibold, tabular, `#ededed`.
  - **Card:** 286 wide, radius 26, padding 16.
  - **Question:** at least 44 px high, radius 22, 12.5 px text, one 2.4 s glow at `#9dbdff` 35%, none under reduced motion.
  - **Colours:** amber `#e9b44c` for the timer; ash `#8a8a93`.

## Review Focus

1. **The worker stops between two steps.** Every value in `track` must survive `JSON.parse(JSON.stringify())`. A playing page's "until" is `null`, never `Infinity`. Test: Task 4a's driver round-trips the track through JSON on every step, and one test compares the result with and without the round trip.
2. **A stale button press.** Someone clicks Yes in one tab after the question has already been settled from another, or after the background moved on. The click must do nothing. Test in Task 4b: `answer()` with an old question id returns the track unchanged and no spans.
3. **The task behind the count is deleted or marked done elsewhere** (the Plan page, another tab, Google Calendar). Counting for it stops. A hop for it settles, and a timer on it stops. Tests in Task 4a (done or deleted active task) and Task 4b (timer on a missing task).
4. **The extension is reloaded while pages are open.** Old content scripts must go quiet, with no error on every mouse move, and remove their island. Manual check in Task 10.
5. **A flood of input events** (mouse moves at 60 Hz). Heartbeats are sent at most once every 10 s for input alone. State changes (visibility, play, URL) go at once. Test in Task 7: `shouldSend()`.

---

### Task 1: Task sites and matching

**Files:**
- Create: `src/shared/tasksites.js`, `src/shared/tasksites.test.js`
- Modify: `src/shared/tasks.js` (`withTaskDefaults`, `newTask`, the top comment), `src/shared/tasks.test.js`

**Interfaces:**
- Consumes: `hostOf`, `hostMatches`, `matchDomain` from `src/shared/sites.js`; `blockOf` from `src/shared/plan.js`; `weekOf` from `src/shared/dates.js`.
- Produces:
  - `normalizeSite(input: string) -> string`: `'domain/path'`, or `''` when it isn't a site.
  - `siteDomain(entry: string) -> string`: the part before the first `/`.
  - `siteMatch(url: string, entry: string) -> number`: `-1` for no match, otherwise the entry's path length (its specificity).
  - `pickTask(url, tasks, { sites, pins, lastWorked, today, nowMin }) -> task | null`
  - `matchingTasks(url, tasks, { sites, today }) -> Array<{ task, group: '' | 'Later this week' | 'Later' }>`
  - `addSite(list: string[], input: string, gated: string[]) -> { list } | { error: string }`
  - Tasks gain `sites: string[]` and `helpers: string[]`, both defaulting to `[]`.

- [ ] **Step 1: Write the failing tests** in `src/shared/tasksites.test.js`

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addSite, matchingTasks, normalizeSite, pickTask, siteMatch } from './tasksites.js'

const TODAY = '2026-12-22' // a Tuesday; its week runs to Sunday 27
const LECTURE = 'https://www.coursera.org/learn/ml/lecture/3'
const t = (id, fields) => ({ id, title: id, day: TODAY, done: false, order: 0, sites: [], helpers: [], start: null, estimate: null, ...fields })
const ctx = (extra = {}) => ({ sites: ['youtube.com'], pins: {}, lastWorked: {}, today: TODAY, nowMin: 600, ...extra })

test('a link is saved as domain/path, lowercase, without scheme, www, query, hash or trailing slash', () => {
  assert.equal(normalizeSite('https://www.Coursera.org/learn/ML/?x=1#y'), 'coursera.org/learn/ml')
  assert.equal(normalizeSite('coursera.org/'), 'coursera.org')
  assert.equal(normalizeSite('http://m.youtube.com'), 'm.youtube.com')
  assert.equal(normalizeSite('docs.google.com/document/d/abc/edit'), 'docs.google.com/document/d/abc/edit')
  assert.equal(normalizeSite('hello'), '')
  assert.equal(normalizeSite(''), '')
})

test('a page matches its domain or a subdomain, and a path prefix at a slash', () => {
  assert.equal(siteMatch(LECTURE, 'coursera.org/learn/ml'), 9)
  assert.equal(siteMatch(LECTURE, 'coursera.org'), 0)
  assert.equal(siteMatch('https://coursera.org/Learn/ML', 'coursera.org/learn/ml'), 9)
  assert.equal(siteMatch('https://learn.coursera.org/x', 'coursera.org'), 0)
  assert.equal(siteMatch('https://www.coursera.org/learn/mlops', 'coursera.org/learn/ml'), -1)
  assert.equal(siteMatch('https://notcoursera.org/', 'coursera.org'), -1)
  assert.equal(siteMatch('chrome://newtab/', 'coursera.org'), -1)
})

test('the most specific site wins', () => {
  const tasks = [t('a', { sites: ['coursera.org'] }), t('b', { sites: ['coursera.org/learn/ml'] })]
  assert.equal(pickTask(LECTURE, tasks, ctx()).id, 'b')
})

test('ties go to the block on now, then the task worked on last, then today before other days', () => {
  const same = { sites: ['coursera.org'] }
  assert.equal(pickTask(LECTURE, [t('a', same), t('b', { ...same, start: '09:30', estimate: 60 })], ctx()).id, 'b')
  assert.equal(pickTask(LECTURE, [t('a', same), t('b', same)], ctx({ lastWorked: { b: 5 } })).id, 'b')
  assert.equal(pickTask(LECTURE, [t('a', { ...same, day: '2026-12-24' }), t('b', same)], ctx()).id, 'b')
})

test('done tasks and sites now on the distraction list never match', () => {
  assert.equal(pickTask(LECTURE, [t('a', { sites: ['coursera.org'], done: true })], ctx()), null)
  assert.equal(pickTask('https://www.youtube.com/playlist?list=1', [t('a', { sites: ['youtube.com/playlist'] })], ctx()), null)
})

test('a pin wins on its site, but only for a task that matches the page', () => {
  const tasks = [t('a', { sites: ['coursera.org'] }), t('b', { sites: ['coursera.org/learn/ml'] }), t('c', { sites: ['x.com'] })]
  assert.equal(pickTask(LECTURE, tasks, ctx({ pins: { 'coursera.org': 'a' } })).id, 'a')
  assert.equal(pickTask(LECTURE, tasks, ctx({ pins: { 'coursera.org': 'c' } })).id, 'b')
})

test('matching tasks: today first, then later this week, then later', () => {
  const s = { sites: ['coursera.org/learn/ml'] }
  const list = matchingTasks(LECTURE, [t('later', { ...s, day: '2027-01-05' }), t('w4', { ...s, day: '2026-12-24' }), t('ml', s), t('old', { ...s, day: '2026-12-20' })], { sites: [], today: TODAY })
  assert.deepEqual(list.map((x) => [x.task.id, x.group]), [['old', ''], ['ml', ''], ['w4', 'Later this week'], ['later', 'Later']])
})

test('adding a site refuses distracting domains, repeats and things that are not sites', () => {
  assert.deepEqual(addSite([], 'https://www.coursera.org/learn/ml/', ['youtube.com']), { list: ['coursera.org/learn/ml'] })
  assert.deepEqual(addSite([], 'm.youtube.com/x', ['youtube.com']), { error: 'youtube.com is behind the gate' })
  assert.deepEqual(addSite(['coursera.org'], 'coursera.org', []), { error: 'Already added' })
  assert.deepEqual(addSite([], 'hello', []), { error: 'Paste a link or type a site, like coursera.org' })
})
```

Add to `src/shared/tasks.test.js`:

```js
test('tasks saved before task sites read as having none', () => {
  const old = withTaskDefaults({ id: 'x', title: 'old', day: TODAY })
  assert.deepEqual([old.sites, old.helpers], [[], []])
})
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL with "Cannot find module … tasksites.js" and a failing `sites` default.

- [ ] **Step 3: Implement `src/shared/tasksites.js` and the task defaults**

- Normalize with `URL`, like `toDomain`: add `https://` when there's no scheme; keep the host only if it has a dot. Lowercase the whole thing, then strip `www.`, the query, the hash and trailing slashes.
- `pickTask`:
  1. Only open tasks match.
  2. Skip entries where `matchDomain(siteDomain(entry), sites)` is true.
  3. Score each task by its best `siteMatch`.
  4. A pin wins if `pins[hostOf(url)]` is one of the matches.
  5. Otherwise sort: score desc, then block on now (`t.day === today && blockOf(t)` contains `nowMin`), then `lastWorked[id]` desc, then `day <= today` before later days, then `order`.
- `matchingTasks`: the same match rules, no pins. Group `''` for `day <= today`, `'Later this week'` for days in `weekOf(today)`, `'Later'` beyond that. Sort by group, then `day`, then `order`.
- `addSite`: normalize; refuse by `matchDomain(siteDomain(entry), gated)` and name the gated entry in the error; refuse repeats.
- In `tasks.js`, `withTaskDefaults` gets `sites: task.sites ?? []`, `helpers: task.helpers ?? []`, and `newTask` gets both as `[]`. Change the top comment: the worker now also writes `helpers` and `done` (through its queue).

- [ ] **Step 4: Run the tests to see them pass**

Run: `npm test`
Expected: PASS, all suites.

---

### Task 2: Writing spans into days, and the store helpers

**Files:**
- Modify: `src/background/day.js`, `src/shared/store.js` (`emptyDay`, new helpers)
- Create: `src/background/fake-chrome.js` (test helper, not a test file), `src/background/day.test.js`, `src/shared/store.test.js`

**Interfaces:**
- Consumes: `dayKey`, `midnightOf` from `src/shared/dates.js`.
- Produces:
  - `splitAtMidnight(from: number, to: number) -> Array<[number, number]>`: in `day.js`.
  - `addSegment(day, startMs, endMs, kind) -> number` (seconds). Both ends lie in one local day; `endMs` may equal the next midnight.
  - `writeSpans(spans: Span[], sites: SiteSpan[]) -> Promise<void>`:
    - `Span = { from, to, kind: 'f'|'m'|'d'|'n', taskId? }`
    - `SiteSpan = { from, to, host }`
    - It writes the affected `day:` records, `taskTime` and `lastWorked` (`{ [taskId]: ms }`) in one `chrome.storage.local.set`.
  - In `store.js`: `emptyDay()` gains `byYou: {}`.
  - `productiveSeconds(day)`, `byYouSeconds(day)`, `timerElapsed(timer, now)`, `liveDay(day, timer, now)`. `liveDay` returns a copy with the running timer stretch added as an `m` segment and to `tasks` and `byYou`.
  - `fakeChrome() -> { storage: { local, session } }`: each area has `get`, `set`, `remove` and stores values with `structuredClone`.

- [ ] **Step 1: Write the failing tests**

`src/background/day.test.js`:

```js
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fakeChrome } from './fake-chrome.js'
import { addSegment, splitAtMidnight, writeSpans } from './day.js'
import { emptyDay } from '../shared/store.js'

const at = (d, h, m, s = 0) => new Date(2026, 11, d, h, m, s).getTime()
beforeEach(() => { globalThis.chrome = fakeChrome() })

test('a span across midnight is cut into two', () => {
  assert.deepEqual(splitAtMidnight(at(22, 23, 59, 30), at(23, 0, 0, 30)), [[at(22, 23, 59, 30), at(23, 0, 0, 0)], [at(23, 0, 0, 0), at(23, 0, 0, 30)]])
})

test('segments are placed by their start; touching ones of a kind merge; an earlier one written late stands alone', () => {
  const day = emptyDay()
  assert.equal(addSegment(day, at(22, 10, 0), at(22, 10, 1), 'f'), 60)
  addSegment(day, at(22, 10, 1), at(22, 10, 2), 'f')
  addSegment(day, at(22, 9, 0), at(22, 9, 5), 'f')
  assert.deepEqual(day.segs, [[36000, 36120, 'f'], [32400, 32700, 'f']])
  addSegment(day, at(22, 23, 59), at(23, 0, 0), 'n')
  assert.deepEqual(day.segs.at(-1), [86340, 86400, 'n'])
})

test('productive spans add to the task, its all-time total and its last-worked time; added-by-you also to byYou', async () => {
  await writeSpans([{ from: at(22, 10, 0), to: at(22, 10, 2), kind: 'f', taskId: 'ml' }, { from: at(22, 11, 0), to: at(22, 11, 1), kind: 'm', taskId: 'ml' }], [{ from: at(22, 10, 0), to: at(22, 10, 2), host: 'coursera.org' }])
  const r = await chrome.storage.local.get(['day:2026-12-22', 'taskTime', 'lastWorked'])
  assert.equal(r['day:2026-12-22'].tasks.ml, 180)
  assert.equal(r['day:2026-12-22'].byYou.ml, 60)
  assert.equal(r['day:2026-12-22'].sites['coursera.org'], 120)
  assert.equal(r.taskTime.ml, 180)
  assert.equal(r.lastWorked.ml, at(22, 11, 1))
})

test('a span that crosses midnight lands in both days', async () => {
  await writeSpans([{ from: at(22, 23, 59), to: at(23, 0, 1), kind: 'f', taskId: 'ml' }], [])
  const r = await chrome.storage.local.get(['day:2026-12-22', 'day:2026-12-23'])
  assert.equal(r['day:2026-12-22'].tasks.ml, 60)
  assert.equal(r['day:2026-12-23'].tasks.ml, 60)
})
```

`src/shared/store.test.js`:

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byYouSeconds, emptyDay, liveDay, productiveSeconds, timerElapsed } from './store.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()

test('productive is measured plus added by you', () => {
  const day = { ...emptyDay(), segs: [[0, 60, 'f'], [60, 100, 'm'], [100, 200, 'd'], [200, 300, 'n']] }
  assert.equal(productiveSeconds(day), 100)
  assert.equal(byYouSeconds(day), 40)
})

test('a running timer shows in the day before it is written', () => {
  const timer = { taskId: 'essay', startedAt: T0, accMs: 60_000, runningSince: T0, lastSeen: T0 }
  assert.equal(timerElapsed(timer, T0 + 30_000), 90)
  const day = liveDay(emptyDay(), timer, T0 + 30_000)
  assert.deepEqual(day.segs, [[36000, 36030, 'm']])
  assert.deepEqual([day.tasks.essay, day.byYou.essay], [30, 30])
  assert.equal(liveDay(emptyDay(), { ...timer, runningSince: null }, T0).segs.length, 0)
})
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL: `fake-chrome.js`, `splitAtMidnight` and `writeSpans` are not defined, and the day test's first expectation fails (today's `addSegment` places by end).

- [ ] **Step 3: Implement**

- `addSegment`:
  - start is `round((startMs - midnightOf(startMs)) / 1000)`.
  - end is `min(start + round((endMs - startMs) / 1000), 86400)`.
  - Keep today's merge rule.
- `writeSpans`:
  - Split every span at midnight.
  - Read every affected `day:` key, plus `taskTime` and `lastWorked`, in one `get`.
  - Apply all the pieces and write once.
  - Callers run it inside `run()`.
- Leave `updateDay`, which `gate.js` uses, as it is.
- Keep `focusedSeconds` and `focusElapsed` for now; Task 6 removes them.
- Update the `segs` comment in `emptyDay` to the four kinds.

- [ ] **Step 4: Run the tests to see them pass**

Run: `npm test`
Expected: PASS.

---

### Task 3: Engagement: combining frames and picking the one page

**Files:**
- Create: `src/shared/engage.js`, `src/shared/engage.test.js`

**Interfaces:**
- Consumes: `GRACE_MS` from `src/shared/productive.js`. Task 4a creates that file; this task creates it with only the constants block from Task 4a's interface, and Task 4a fills in the rest.
- Produces:
  - `STALE_MS = 30_000`
  - `Beat = { visible, input, playing, playingSince, url, at }`. `input` and `playingSince` are ms, `0` when none; `at` is set by the background on receipt.
  - `tabEngagement(frames: { [frameId]: Beat }, now, tabUrl) -> 'fallback' | { visible, input, playing, playingSince }`
  - `pickPage(candidates: Array<{ tabId, url, focused, audible, frames }>, idle: 'active'|'idle'|'locked', now) -> Page | null`
  - `Page = { tabId, url, input, playing, playingSince, until }`, where `until` is ms, or `null` for "holds until the next step".

- [ ] **Step 1: Write the failing tests** in `src/shared/engage.test.js`

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickPage, tabEngagement } from './engage.js'

const NOW = new Date(2026, 11, 22, 10, 0).getTime()
const URL1 = 'https://www.coursera.org/learn/ml/lecture/3'
const beat = (f) => ({ visible: true, input: 0, playing: false, playingSince: 0, url: URL1, at: NOW - 5_000, ...f })

test('a tab that has never reported, or whose page changed, falls back to Chrome signals', () => {
  assert.equal(tabEngagement({}, NOW, URL1), 'fallback')
  assert.equal(tabEngagement({ 0: beat({ url: 'https://other.org/' }) }, NOW, URL1), 'fallback')
  assert.equal(tabEngagement({ 0: beat({ at: NOW - 40_000 }) }, NOW, URL1), 'fallback')
  assert.equal(tabEngagement({ 0: beat({ at: NOW - 40_000, visible: false }) }, NOW, URL1).visible, false)
})

test("a tab's frames combine: latest input, any playing, ignoring frames silent for 30 s", () => {
  const frames = { 0: beat({ input: NOW - 10_000 }), 7: beat({ playing: true, playingSince: NOW - 60_000, url: 'https://player.vimeo.com/1' }), 9: beat({ playing: true, playingSince: NOW - 9e5, at: NOW - 31_000 }) }
  assert.deepEqual(tabEngagement(frames, NOW, URL1), { visible: true, input: NOW - 10_000, playing: true, playingSince: NOW - 60_000 })
})

const cand = (tabId, f = {}, c = {}) => ({ tabId, url: URL1, focused: true, audible: false, frames: { 0: beat(f) }, ...c })

test('input in the last 2 minutes or something playing makes a page engaged; a locked screen never is', () => {
  assert.equal(pickPage([cand(1, { input: NOW - 60_000 })], 'active', NOW).until, NOW + 60_000)
  assert.equal(pickPage([cand(1, { input: NOW - 180_000 })], 'active', NOW), null)
  assert.equal(pickPage([cand(1, { playing: true, playingSince: NOW - 1000 })], 'idle', NOW).until, null)
  assert.equal(pickPage([cand(1, { input: NOW })], 'locked', NOW), null)
})

test('one second, one place: the focused window with input wins, else the one playing', () => {
  const typing = cand(1, { input: NOW - 1000 })
  const video = cand(2, { playing: true, playingSince: NOW - 1000 }, { focused: false })
  assert.equal(pickPage([video, typing], 'active', NOW).tabId, 1)
  assert.equal(pickPage([video, cand(1, { input: NOW - 300_000 })], 'active', NOW).tabId, 2)
})

test('where the script cannot run: focused and active, or audible', () => {
  const pdf = (c) => ({ tabId: 3, url: 'https://x.org/a.pdf', focused: true, audible: false, frames: {}, ...c })
  assert.equal(pickPage([pdf()], 'active', NOW).input, NOW)
  assert.equal(pickPage([pdf({ focused: false, audible: true })], 'idle', NOW).input, 0)
  assert.equal(pickPage([pdf({ focused: false })], 'active', NOW), null)
})
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL with "Cannot find module … engage.js".

- [ ] **Step 3: Implement `src/shared/engage.js`**

- **`tabEngagement`:**
  - Frame `0` decides `visible` and the URL check.
  - It falls back when frame `0` is missing or its `url` isn't `tabUrl`.
  - It also falls back when frame `0` is older than `STALE_MS` and said visible.
  - Other frames older than `STALE_MS` are ignored.
- **`pickPage`:**
  - A fallback page gets `{ input: focused && idle === 'active' ? now : 0, playing: false, playingSince: 0, until: null }`. It is engaged when `(focused && idle === 'active') || audible`.
  - A reported page has `until: playing ? null : input + GRACE_MS`.

- [ ] **Step 4: Run the tests to see them pass**

Run: `npm test`
Expected: PASS.

---

### Task 4a: The counting core: tasks, hops, helpers, pins, days

**Files:**
- Create: `src/shared/productive.js`, `src/shared/productive.test.js`

**Interfaces:**
- Consumes: `pickTask` and `siteMatch` from Task 1; `hostOf`, `hostMatches`, `matchDomain` from `sites.js`; `dayKey` from `dates.js`.
- Produces (exact names; Tasks 4b, 5 and 6 rely on them):
  - **Constants:**
    - `GRACE_MS = 120_000`, `HOP_MS = 420_000`, `WATCH_MS = 1_200_000`
    - `AWAY_MIN_MS = 300_000`, `AWAY_MAX_MS = 7_200_000`
    - `MAX_STEP_MS = 90_000`, `ASLEEP_MS = 180_000`, `ARRIVE_MS = 420_000`
  - **`Ctx`** = `{ now, today, nowMin, tasks, sites, island, lastWorked }`. `tasks` come with defaults; `sites` is the distraction list; `island` is `settings.island`.
  - **`Obs`** = `{ page: Page | null, active: boolean, idle: 'active'|'idle'|'locked' }`. `active` means anything in Chrome is in use, LivingOS's own pages included.
  - **`Track`**:
    ```
    { day, at, seen: Obs|null, active: taskId|null,
      hop: { taskId, start, held: [[from,to,host]] } | null,
      question: { id, kind: 'away'|'helper'|'watch', taskId, tabId, host, at, from?, to?, held?: [[from,to]] } | null,
      paused: { at, quiet } | null, pins: { [host]: taskId }, noAsk: { [taskId]: host[] },
      lastActive, lastPlace: taskId|null, arrival: { taskId, at, tabId } | null, heard: number }
    ```
    The question `id` is `` `${kind}:${at}` ``.
  - **Functions:**
    - `emptyTrack(now, today) -> Track`
    - `classify(url, track, ctx) -> { kind: 'none'|'distract'|'task'|'helper'|'other', host, taskId? }`
    - `step(track, timer, obs, ctx) -> { track, timer, spans: Span[], sites: SiteSpan[] }`
    - `answer(track, { id, choice: 'yes'|'no'|'count'|'skip' }, ctx) -> { track, spans, helper: { taskId, domain } | null }`
    - `pin(track, host, taskId, ctx) -> { track }`
    - `taskDone(track, taskId, ctx) -> { track, spans }`
    - `heldSeconds(track, taskId) -> number`: the pending hop seconds, for the island's number.

**Order inside `step()`.** This is the one algorithm the tests don't fully fix:

1. **Credit the interval.** Credit `[track.at, now)` using `track.seen`:
   - The engaged part ends at `e = min(now, track.at + MAX_STEP_MS, seen.page.until ?? Infinity)`.
   - Classify `seen.page.url` with the current track.
   - Write by kind:
     - `distract`: `d`.
     - `task`: `f` for that task, unless the still-watching rule holds the time (Task 4b).
     - `helper`: `f` for the active task.
     - `other`: with an active task, held in the hop. A hop starts at `track.at` if none is open. With no active task, it's `n`.
     - `none`: nothing.
   - Every engaged second also goes into `sites` for its host.
   - `lastActive` moves to `e`. If there's no page but `seen.active` is true, it moves to `min(now, at + MAX_STEP_MS)`.
   - `lastPlace` is the task id when that time was on the active task's own sites, otherwise `null`.
2. **A new day.** If `ctx.today !== track.day`:
   - Settle the hop: it counts when `now - hop.start <= HOP_MS`.
   - Clear `active`, `pins`, `noAsk`, `question`, `paused` and `arrival`.
   - Set `day`.
3. **Housekeeping.** If the active task isn't open any more (done or missing), settle its hop the same way and clear `active`.
4. **React to `obs`, at `now`.** Classify `obs.page`.
   - **Task site of task X:**
     - Settle any hop: it counts iff `now - hop.start <= HOP_MS`.
     - Set `active = X`.
     - Arrival: if `now - (lastWorked[X] ?? 0) > ARRIVE_MS` and `track.seen` wasn't on X's sites, set `arrival = { taskId: X, at: now, tabId }`.
   - **Helper of the active task:** settle the hop (counts iff within 7 min).
   - **An open helper question whose page you left** (`obs.page` host differs, or `obs.page` is null with `obs.active`): No without memory. Drop the hop as `n` and clear `active`.
   - **A hop at least `HOP_MS` old with no question:**
     - With `!ctx.island`: drop it and clear `active`.
     - On an `other` page whose host is in `noAsk[taskId]`: drop it and clear `active`.
     - On an `other` page that isn't playing: open `question = { kind: 'helper', taskId, tabId, host, at: now }`.
     - Otherwise wait.
5. **Store and return.** Set `seen = obs` and `at = now`.

Settling counted writes each held piece as `f` with its real times. Settling dropped writes them as `n`.

- [ ] **Step 1: Write the test harness and the failing tests** in `src/shared/productive.test.js`

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey } from './dates.js'
import { answer, emptyTrack, GRACE_MS, pin, step, taskDone } from './productive.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()
const min = (n) => n * 60_000
const LECTURE = 'https://www.coursera.org/learn/ml/lecture/3'
const MDN = 'https://developer.mozilla.org/x'
const SO = 'https://stackoverflow.com/questions/1'
const YT = 'https://www.youtube.com/watch?v=1'
const DOC = 'https://docs.google.com/document/d/abc/edit'
const task = (id, f) => ({ id, title: id, day: '2026-12-22', done: false, order: 0, sites: [], helpers: [], start: null, estimate: null, ...f })
const ML = task('ml', { title: 'Week 3 lecture', sites: ['coursera.org/learn/ml'], estimate: 90, order: 1 })
const ESSAY = task('essay', { title: 'Essay', sites: ['docs.google.com/document/d/abc'], order: 2 })

// Observations, as the background would build them at time t.
const typing = (url, tabId = 1) => (t) => ({ page: { tabId, url, input: t, playing: false, playingSince: 0, until: t + GRACE_MS }, active: true, idle: 'active' })
const stopped = (url, last) => (t) => (t - last < GRACE_MS ? { page: { tabId: 1, url, input: last, playing: false, playingSince: 0, until: last + GRACE_MS }, active: true, idle: 'active' } : { page: null, active: false, idle: 'idle' })
const playing = (url, since, input = 0) => () => ({ page: { tabId: 1, url, input, playing: true, playingSince: since, until: null }, active: true, idle: 'active' })
const quiet = () => ({ page: null, active: false, idle: 'idle' })
const locked = () => ({ page: null, active: false, idle: 'locked' })
const newTab = () => ({ page: null, active: true, idle: 'active' })

const ctxAt = (t, s, extra) => ({ now: t, today: dayKey(t), nowMin: (t - new Date(t).setHours(0, 0, 0, 0)) / 60000, tasks: [ML], sites: ['youtube.com'], island: true, lastWorked: s.lastWorked, ...extra })
const start = (t = T0) => ({ track: emptyTrack(t, dayKey(t)), timer: null, spans: [], sites: [], lastWorked: {} })

// step() every 30 s from `from` to `to` inclusive; the track goes through JSON between steps.
function drive(s, from, to, obs, extra = {}, json = true) {
  for (let t = from; t <= to; t += 30_000) {
    const track = json ? JSON.parse(JSON.stringify(s.track)) : s.track
    const r = step(track, s.timer, obs(t), ctxAt(t, s, extra))
    s = absorb({ ...s, track: r.track, timer: r.timer, sites: [...s.sites, ...r.sites] }, r.spans)
  }
  return s
}
// Applies an op such as pause() at time t: fn(track, timer, ctx) returns { track, timer?, spans?, helper? }.
function act(s, t, fn, extra = {}) {
  const r = fn(s.track, s.timer, ctxAt(t, s, extra))
  return absorb({ ...s, track: r.track, timer: 'timer' in r ? r.timer : s.timer, helper: r.helper }, r.spans ?? [])
}
function absorb(s, spans) {
  const lastWorked = { ...s.lastWorked }
  for (const x of spans) if (x.taskId) lastWorked[x.taskId] = Math.max(lastWorked[x.taskId] ?? 0, x.to)
  return { ...s, spans: [...s.spans, ...spans], lastWorked }
}
const sum = (spans, kind, taskId) => spans.filter((x) => x.kind === kind && (!taskId || x.taskId === taskId)).reduce((n, x) => n + (x.to - x.from) / 1000, 0)
const held = (track) => (track.hop?.held ?? []).reduce((n, [a, b]) => n + (b - a) / 1000, 0)
```

Then the tests:

| Test name | Setup (times are T0 + minutes) | Assertions |
|---|---|---|
| typing on a task site counts for its task | `drive(start(), T0, T0+min(1), typing(LECTURE))` | `sum(f,'ml') === 60`; site seconds for `coursera.org` total 60 |
| an open tab stops counting 2 minutes after the last input | typing 0→1, then `stopped(LECTURE, T0+min(1))` 1→6 | `sum(f,'ml') === 180` |
| a muted video playing counts with no input | `playing(LECTURE, T0)` 0→10 | `sum(f,'ml') === 600` |
| a site on the distraction list is distracted, even when a task lists it | tasks `[task('yt',{sites:['youtube.com/playlist']})]`, typing `https://www.youtube.com/playlist?list=1` 0→1 | `sum(d) === 60`, `sum(f) === 0` |
| a helper counts only while its task is active | tasks `[{...ML, helpers:['stackoverflow.com']}]`; typing SO 0→1, LECTURE 1→2, SO 2→3 | `sum(n) === 60`, `sum(f,'ml') === 120`, `track.hop === null` |
| a stay elsewhere under 7 minutes counts once you're back, at the times it happened | LECTURE 0→1, MDN 1→4 | `sum(f) === 60`, `held(track) === 180`, `hop.start === T0+min(1)` |
| (continued) | LECTURE 4→5 | `sum(f,'ml') === 300`, `sum(n) === 0`, a span with `from === T0+min(1)` and kind `f` exists |
| distracting time during a stay is distracted and doesn't stop the 7 minutes | LECTURE 0→1, MDN 1→2, YT 2→4, MDN 4→6, LECTURE 6→6.5 | `sum(f,'ml') === 270`, `sum(d) === 120` |
| at 7 minutes on another site, it asks about that site | LECTURE 0→1, MDN 1→8.5 | `question` has `kind:'helper'`, `taskId:'ml'`, `host:'developer.mozilla.org'`, `tabId:1`, `at: T0+min(8)`; `held === 450`; `sum(f) === 60` |
| moving between unknown sites keeps the 7 minutes | LECTURE 0→1, MDN 1→5, SO 5→8 | `question.host === 'stackoverflow.com'`, `question.at === T0+min(8)` |
| with a video playing, the question waits for a pause | LECTURE 0→1, `playing('https://vimeo.com/1', T0+min(1))` 1→10 | `question === null` |
| (continued) | typing `https://vimeo.com/1` at 10 (one step) | `question.host === 'vimeo.com'` |
| Yes counts the whole stay and adds the site | from the 8.5 state: `act(s, T0+min(8.5), (tr,ti,c) => answer(tr, {id: tr.question.id, choice:'yes'}, c))` | `sum(f,'ml') === 510`, `helper` deepEquals `{ taskId:'ml', domain:'developer.mozilla.org' }`, `question`, `hop` null, `active === 'ml'` |
| No leaves the stay out, ends the task and doesn't ask again today | from the 8.5 state: answer `no` | `sum(n) === 450`, `active === null`, `noAsk` deepEquals `{ ml: ['developer.mozilla.org'] }` |
| (continued) | LECTURE 8.5→9.5, MDN 9.5→17 | `question === null`, `active === null`, `hop === null` |
| leaving without answering counts as No, with nothing remembered | from the 8.5 state: typing SO 8.5→9 | `sum(n) === 480`, `active === null`, `noAsk` deepEquals `{}` |
| landing on another task's site counts the stay and switches task | tasks `[ML, ESSAY]`; LECTURE 0→1, MDN 1→4, DOC 4→5 | `sum(f,'ml') === 240`, `sum(f,'essay') === 60`, `active === 'essay'` |
| Switch pins a task to the site for the day | tasks `[ML, task('quiz',{sites:ML.sites, order:2})]`; LECTURE 0→1; `act(… pin(tr,'coursera.org','quiz',c))`; LECTURE 1→2 | `sum(f,'ml') === 60`, `sum(f,'quiz') === 60` |
| a new day settles the stay and clears pins and No marks | `start(at 23:55 on the 22nd)`: LECTURE 23:55→23:57; set `s.track.pins = {'coursera.org':'ml'}`, `s.track.noAsk = {ml:['x.com']}`; MDN 23:57→00:01 | `sum(f,'ml') === 300`, `sum(n) === 60`, `track.day === '2026-12-23'`, pins and noAsk `{}`, `active === null` |
| a task marked done stops counting for it | LECTURE 0→1; then LECTURE 1→2 with `tasks: [{...ML, done:true}]` | `sum(f) === 60`, `sum(n) === 60`, `active === null` |
| marking the task done during a stay counts the stay | LECTURE 0→1, MDN 1→3, `act(… taskDone(tr,'ml',c))` | `sum(f,'ml') === 180`, `active`, `hop` null |
| arriving after 7 minutes off its sites opens the card | LECTURE 0 (one step) | `arrival` deepEquals `{ taskId:'ml', at:T0, tabId:1 }` |
| (continued) | LECTURE 0→1, MDN 1→4, LECTURE 4 | `arrival.at === T0` (unchanged) |
| (continued) | YT 4→12, LECTURE 12 | `arrival.at === T0+min(12)` |
| with the island off, a stay past 7 minutes isn't counted and nothing is asked | extra `{island:false}`: LECTURE 0→1, MDN 1→9 | `question`, `active`, `hop` null; `sum(f) === 60`; `sum(n) === 480` |
| the worker can stop between any two steps | the "distracting time" sequence and the "video waits" sequence, each run with `json` true and false | the `spans` deepEqual |

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL: `emptyTrack`, `step`, `answer`, `pin` and `taskDone` aren't exported yet. (Task 3 created the file with constants only.)

- [ ] **Step 3: Implement `src/shared/productive.js`**

Follow the order above.
- `answer()` returns the input unchanged when `track.question?.id !== id`.
- `yes` settles the hop as counted. It returns `helper: { taskId, domain: question.host }` and keeps `active`.
- `no` drops the hop, clears `active`, and appends the host to `noAsk[taskId]`.
- `pin()` sets `pins[host] = taskId`, and `active = taskId` when the current page is on that host.
- `taskDone()` settles that task's hop (counted iff within 7 min) and clears `active`.

- [ ] **Step 4: Run the tests to see them pass**

Run: `npm test`
Expected: PASS.

---

### Task 4b: Away, still watching, pause, and the timer

**Files:**
- Modify: `src/shared/productive.js`, `src/shared/productive.test.js`

**Interfaces:**
- Consumes: everything from Task 4a.
- Produces:
  - `pause(track, timer, ctx) -> { track, spans }`
  - `resume(track, timer, ctx) -> { track }`
  - `timerStart(track, timer, taskId, ctx) -> { track, timer, spans }`
  - `answer()` now also handles away (`count`, `skip`) and watch (`yes`).
  - `Timer = { taskId, startedAt, accMs, runningSince: ms|null, lastSeen }`. Task 6 pauses, resumes and stops it by writing the key.

**What `step()` gains:**

- **Timer:** when a timer exists, it replaces the whole automatic path (no hop, no questions, no arrival).
  - **A running timer that slept:** if `now - timer.lastSeen > ASLEEP_MS`, write `m` for `[runningSince, lastSeen + 30_000)`, then pause it (`runningSince: null`).
  - **A running timer otherwise:** the engaged part of the interval on a `distract` page is `d`, and the rest of `[track.at, now)` is `m` for `timer.taskId`. `accMs` grows by the `m` part.
  - **A paused timer:** engaged pages give `d` or `n`.
  - **Every step:** `runningSince = now` if running, and `lastSeen = now`.
  - **A done or missing timer task:** the timer ends (`timer: null`) after its span is written.
- **Away:** in the react phase, while not paused, obs on the active task's own site.
  - When `lastPlace === active` and `AWAY_MIN_MS <= now - lastActive <= AWAY_MAX_MS`, open `question = { kind: 'away', taskId, tabId, host, at: now, from: lastActive, to: now }`.
  - A gap over `AWAY_MAX_MS` ends the active task first; in that case `lastPlace` is stale, so there's no question.
  - An open away question whose page you left is dropped (Skip).
- **Still watching:** while crediting a `task` or `helper` page that's playing.
  - Let `quietSince = max(input, playingSince, heard)`.
  - When `quietSince + WATCH_MS` falls inside the interval, `f` stops there. If no question is open and the island is on, open `question = { kind: 'watch', taskId, tabId, host, at: quietSince + WATCH_MS, from: quietSince + WATCH_MS, held: [] }`. Later seconds go into `question.held`.
  - With the island off, the seconds after that point are `n` until there's input.
  - In the react phase: input after `question.from` on that tab counts `held` as `f` and clears the question. A page that's no longer playing, or a different tab, drops `held` as `n`.
- **Pause:**
  - Paused, engaged pages give `d` or `n`, and no question opens.
  - In the react phase, `obs.idle !== 'active'` sets `paused.quiet = true`.
  - When `paused.quiet` is true and `obs.page` is a task site, the pause clears and `lastActive = now`.
- **`pause()`:** settles the hop (counted iff within 7 min), drops any question (watch `held` as `n`), sets `paused = { at: now, quiet: false }` and `lastPlace = null`.
- **`resume()`:** clears `paused` and sets `lastActive = now`.
- **`timerStart()`:**
  - For the same task: a paused timer resumes (`runningSince = now`); a running one stays as it is.
  - Otherwise: settle the hop (counted iff within 7 min), clear `active` and `question`, and return a new timer `{ taskId, startedAt: now, accMs: 0, runningSince: now, lastSeen: now }`.
- **`answer`:**
  - `count` writes `m` for `[from, to)`.
  - `skip` writes nothing.
  - `yes` on watch writes `held` as `f` and sets `heard = now`.

- [ ] **Step 1: Write the failing tests** (same file, same harness; import the new functions)

| Test name | Setup | Assertions |
|---|---|---|
| coming back after 14 minutes away asks to count it | typing LECTURE 0→1; `stopped(LECTURE, T0+min(1))` 1→17; typing LECTURE at 17 | `question` has `kind:'away'`, `taskId:'ml'`, `from:T0+min(3)`, `to:T0+min(17)` |
| Count it writes the gap as added by you | then answer `count` | the new spans deepEqual `[{ from:T0+min(3), to:T0+min(17), kind:'m', taskId:'ml' }]` |
| Skip writes nothing | answer `skip` instead | no new spans; `question === null` |
| a gap under 5 minutes isn't asked about | typing 0→1; stopped 1→7; typing at 7 | `question === null` |
| over 2 hours the task stops being active | typing 0→1; stopped 1→124; typing MDN at 124 →125 | `question`, `hop`, `active` null |
| coming back somewhere else isn't asked about | typing 0→1; stopped 1→17; typing MDN at 17 | `question === null` |
| a locked screen counts as away | typing 0→1; `locked` 1→12; typing LECTURE at 12 | `question.from === T0+min(1)`, `question.to === T0+min(12)` |
| other activity in Chrome in between isn't away time | typing 0→1; stopped 1→3; `newTab` 3→17; typing LECTURE at 17 | `question === null` |
| after 20 minutes of play with no input it asks and holds the time | `playing(LECTURE, T0)` 0→25 | `sum(f) === 1200`; `question` has `kind:'watch'`, `from:T0+min(20)`; held seconds in `question.held` total 300 |
| any input counts the held time and restarts the 20 minutes | then `playing(LECTURE, T0, T0+min(25))` 25→44 | `sum(f) === 2640`, `question === null` |
| Yes to Still watching counts it | from 25: answer `yes` | `sum(f) === 1500`, `track.heard === T0+min(25)` |
| a video stopping with no answer drops the held time | from 25: `quiet` 25→26 | `sum(n) === 300`, `question === null` |
| with the island off, play past 20 minutes stops counting | extra `{island:false}`: playing 0→25 | `sum(f) === 1200`, `sum(n) === 300`, `question === null` |
| Pause stops counting at once and settles a stay | LECTURE 0→1, MDN 1→3, `pause` at 3, LECTURE 3→4 | `sum(f) === 180`, `sum(n) === 60`, `hop === null` |
| counting comes back by itself after 2 quiet minutes | then `quiet` 4→6, LECTURE 6→7 | `paused === null`, `sum(f) === 240` |
| activity without a quiet stretch keeps it paused | `pause` at 0, LECTURE 0→5 | `sum(f) === 0`, `paused !== null` |
| no away question after a pause | LECTURE 0→1, `pause` at 1, `quiet` 1→15, LECTURE at 15 | `paused === null`, `question === null` |
| resume restarts counting at once | `pause` at 0, `resume` at 1, LECTURE 1→2 | `sum(f) === 60` |
| the timer counts wall-clock time as added by you | `timerStart(…,'essay',…)` at 0 with tasks `[ML, ESSAY]`; `quiet` 0→10 | `sum(m,'essay') === 600`, `timer.accMs === 600_000`, `timer.runningSince === T0+min(10)` |
| seconds on a distracting site go to distracted, not the timer | timer essay; typing YT 0→2; `quiet` 2→10 | `sum(d) === 120`, `sum(m) === 480` |
| automatic counting is off while a timer exists | timer essay; typing LECTURE 0→1; then `s.timer = {...s.timer, runningSince:null}`; LECTURE 1→2 | `sum(m,'essay') === 60`, `sum(f) === 0`, `sum(n) === 60` |
| starting the timer settles a stay and ends the active task | LECTURE 0→1, MDN 1→3, `timerStart` essay at 3 | `sum(f,'ml') === 180`, `active`, `hop` null |
| after the computer slept, the timer stops at the last sighting plus 30 s | `timerStart` at 0; one step at 10 | `sum(m) === 30`, `timer.runningSince === null`, `timer.accMs === 30_000` |
| a timer whose task is gone stops | timer essay, tasks `[ML, ESSAY]`: `quiet` 0→0.5; then `quiet` 0.5→1 with tasks `[ML]` | `timer === null`, `sum(m,'essay') === 30` |
| an answer to a question that's no longer open does nothing | `answer(track, { id:'helper:0', choice:'yes' }, ctx)` on a fresh track | `track` is the same object; `spans` deepEqual `[]` |

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL with `pause`, `resume`, `timerStart` not exported, and the away, watch and timer tests failing.

- [ ] **Step 3: Implement** in `src/shared/productive.js`, following "What `step()` gains" above.

- [ ] **Step 4: Run the tests to see them pass**

Run: `npm test`
Expected: PASS, including every Task 4a test.

---

### Task 5: The island's view

**Files:**
- Create: `src/shared/island.js`, `src/shared/island.test.js`

**Interfaces:**
- Consumes: `classify` and `heldSeconds` (Task 4a); `matchingTasks` (Task 1); `colorHex` (`colors.js`); `duration` and `plural` (`format.js`); `hostOf` (`sites.js`); `DEFAULT_BLOCK` (`plan.js`).
- Produces: `islandView({ tabId, url, track, timer, day, ctx, dismissedAt = 0, spots = {} }) -> View | null`. `ctx` is the same `Ctx` that `step()` takes (Task 4a), so `classify` sees the same tasks, distraction list and pins. `View` is:
  ```
  View = { mode: 'counting'|'idle'|'paused'|'helper'|'hop'|'timer'|'timer-paused',
    taskId, title, color: hex|null, minutes, planned, progress, state, label,
    arriveAt, question: null | { id, kind, before, strong, after, yes, no },
    choices: Array<{ id, title, color, minutes, group }>, buttons: string[], spot: 'br'|'bl'|'tr'|'tl' }
  ```

**Rules:**
- **No view** (`null`) when `!ctx.island`, when `hostOf(url)` is `''`, or when `dismissedAt` is later than all of: `arrival.at`, `question.at` and `timer.startedAt`.
- **Mode:**
  - A timer exists: `timer` or `timer-paused` on every page.
  - A `task` page:
    - `paused` while paused;
    - `counting` when `track.seen.page?.tabId === tabId`;
    - otherwise `idle`.
  - A `helper` page: `helper` (or `paused`).
  - An `other` page while a hop is open and this tab is the seen page or the question's tab: `hop`.
  - Anything else: `null`.
- **State text:** `Counting`, `Not counting`, `Paused`, `Counting` (helper), `Side trip`, `Timer`, `Timer paused`.
- **Label:** `` `${title}, ${plural(floor(seconds/60), 'minute')} today, ${state.toLowerCase()}` ``.
- **Seconds:** `day.tasks[id]`, plus `heldSeconds` for a hop. A running timer adds `(now - runningSince)/1000`.
- **Planned:** `estimate * 60`, else `DEFAULT_BLOCK * 60` when the task has a `start`, else none.
  - `planned` text is `` `of ${duration(p)} planned` `` or `''`.
  - `progress = p ? seconds / p : 0`.
- **Buttons:**
  - automatic modes: `['pause'|'resume', 'done']`, plus `'switch'` when there are 2 or more choices
  - timer: `['pause'|'resume', 'stop', 'done']`
- **Choices:** from `matchingTasks`, only when there are 2 or more.
- **Question:** only on `question.tabId`.
- **`arriveAt`:** `arrival.at` on `arrival.tabId`, else `0`.

- [ ] **Step 1: Write the failing tests** in `src/shared/island.test.js`

Build the inputs with `emptyTrack` from Task 4a. Use `T0`, `ML` (blue, estimate 90) and `LECTURE` as in Task 4a. `day = { ...emptyDay(), tasks: { ml: 2520 } }`. `ctx` is built as in Task 4a's `ctxAt`; "island off" means `ctx.island = false`.

| Test name | Assertions |
|---|---|
| counting on the task site | `mode 'counting'`, `title 'Week 3 lecture'`, `color '#71a6f3'`, `minutes '42m'`, `planned 'of 1h 30m planned'`, `progress` ≈ `42/90`, `state 'Counting'`, `label 'Week 3 lecture, 42 minutes today, counting'`, `buttons ['pause','done']`, `spot 'br'` |
| not counting in a tab that isn't the one in use | same page in tab 2 → `mode 'idle'`, `state 'Not counting'` |
| planned length: estimate, else block, else none | no estimate and no start → `planned ''`, `progress 0`; `start '14:00'` and no estimate → `planned 'of 1h planned'` |
| a stay elsewhere shows on its page with its held minutes | `hop: { taskId:'ml', start:T0, held:[[T0, T0+180000, 'developer.mozilla.org']] }`, seen tab 1 on MDN, `day.tasks.ml = 600` → `mode 'hop'`, `minutes '13m'`, `state 'Side trip'`; tab 2 on SO → `null` |
| a helper shows only while its task is active | `helpers ['stackoverflow.com']`; `active 'ml'` on SO → `mode 'helper'`; `active null` → `null` |
| paused | `paused: {at:T0, quiet:false}` → `mode 'paused'`, `buttons ['resume','done']` |
| the timer shows on every site | timer on essay, page `https://mail.google.com/mail/u/0/` → `mode 'timer'`, `state 'Timer'`, `buttons ['pause','stop','done']`; paused → `'timer-paused'`, `'Timer paused'`, `['resume','stop','done']` |
| hidden when switched off, dismissed or not a site | `ctx.island false` → `null`; `dismissedAt` after `arrival.at` → `null`; a question with `at` after `dismissedAt` → shown; `chrome-extension://x/newtab.html` → `null` |
| questions read as the mockups do | helper → `{ before:'Helping with ', strong:'Week 3 lecture', after:'?', yes:'Yes', no:'No' }`; away 14 min → `{ before:'Away ', strong:'14m', after:'. Count it?', yes:'Count it', no:'Skip' }`; watch → `{ before:'Still watching?', strong:'', after:'', yes:'Yes', no:null }`; on another tab → `question null` |
| Switch lists the open tasks that match, today first | `ML`, `quiz` (today), `w4` (`2026-12-24`), `later` (`2027-01-05`), all on ML's site; `day.tasks { ml:2520, quiz:600 }` → choices `[['ml','42m',''],['quiz','10m',''],['w4','0m','Later this week'],['later','0m','Later']]` (id, minutes, group), and `buttons` includes `'switch'`; with one match → `choices []`, no `'switch'` |
| arrival opens the card only in its tab | `arrival {taskId:'ml', at:T0, tabId:1}` → `arriveAt T0` in tab 1, `0` in tab 2 |
| a corner per site | `spots {'coursera.org':'tl'}` → `spot 'tl'` |
| no middle dot anywhere | `JSON.stringify` of every view built above has no `'·'` |

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL with "Cannot find module … island.js".

- [ ] **Step 3: Implement `islandView`** in `src/shared/island.js`, following the rules above.

- [ ] **Step 4: Run the tests to see them pass**

Run: `npm test`
Expected: PASS.

---

### Task 6: The background: from focus mode to productive time

**Files:**
- Create: `src/background/counter.js`, `src/background/migrate.js`, `src/background/migrate.test.js`
- Delete: `src/background/tracker.js`, `src/background/focus.js`, `src/newtab/Focus.jsx`
- Modify:
  - `src/background/index.js`
  - `src/shared/settings.js` (`DEFAULT_SETTINGS.island: true`), `src/shared/settings.test.js`
  - `src/shared/store.js` (remove `focusedSeconds`, `focusElapsed`)
  - `src/shared/tasks.js` (`nowAndNext(tasks, timer, today, nowMin)`), `src/shared/tasks.test.js` (rename `focus` to `timer`)
  - `src/ui/hooks.js` (`KEYS`: `'focus'` → `'timer'`; `data.timer = raw.timer ?? null`)
  - `src/newtab/App.jsx` (remove the `/focus` route)
  - `src/newtab/app.css` (remove `.stage`, `.stage-*` and `.timer` rules, after grepping that only `Focus.jsx` used them; `gate.css` has its own)
  - Mechanical renames in `Home.jsx`, `Planner.jsx`, `Search.jsx`, `Schedule.jsx`, `TaskDialog.jsx`, `Gate.jsx`, `Popup.jsx`, `DayStats.jsx` (list below)

**Interfaces:**
- Consumes: `pickPage` (Task 3); `step`, `answer`, `pause`, `resume`, `pin`, `taskDone`, `timerStart` (Task 4); `islandView` (Task 5); `writeSpans` (Task 2); `getTasks`, `setDone`, `patchTask` (`tasks.js`); `getSettings`; `getDay`; `run` (`queue.js`).
- Produces:
  - **Messages:**
    - `engage`: `{ visible, input, playing, playingSince, url }` → reply `{ view: View | null }`. The view is for frame 0; other frames ignore it.
    - `island:act`:
      - `{ action: 'pause'|'resume'|'done'|'stop'|'dismiss', taskId? }`
      - `{ action: 'pin', taskId }`
      - `{ action: 'answer', id, choice }`
      - `{ action: 'spot', spot }`
    - `timer:start { taskId }`, `timer:pause`, `timer:resume`, `timer:stop`, `timer:done`
    - The `focus:*` messages are gone.
  - **Push to a tab:** `chrome.tabs.sendMessage(tabId, { type: 'island', view }, { frameId: 0 })`.
  - **Storage:**
    - local: `track`, `timer`, `lastWorked`, `islandSpots`
    - session: `beats` (`{ [tabId]: { [frameId]: Beat } }`), `dismissed` (`{ [tabId]: ms }`)
  - **`endFocusMode(now = Date.now())`** in `migrate.js`. A running session is written as `f` up to `now`, or up to `lastSeen + 30_000` when `now - lastSeen > 180_000`. Then the `focus` and `session` keys are removed.

**What `counter.js` does:**

- **`tick()`:**
  1. Observe:
     - Candidates are the active tab of each non-minimized window from `chrome.windows.getAll({ populate: true })`, http(s) only, each with its `beats`.
     - `idle = chrome.idle.queryState(120)`.
     - `page = pickPage(...)`.
     - `active = page !== null || (some window focused && idle === 'active')`.
  2. Build `Ctx`.
  3. Call `step`.
  4. Persist: `writeSpans`, then save `track` and `timer`.
  5. Push views to the candidate tabs, skipping a tab whose view JSON is the same as the last one sent. Keep that cache in memory; losing it only means one extra push.
- **`beat(msg, sender)`:** stores the beat under `sender.tab.id` / `sender.frameId` with `at = now`, calls `tick()`, and returns `{ view }` for the sender's tab.
- **`act()` and the timer messages:**
  - Each first calls `tick()`, then applies the op.
  - With a timer:
    - `pause` and `resume` set `runningSince` to `null` or `now`
    - `stop` deletes it
    - `done` deletes it and calls `setDone(taskId, true)`
  - Without one:
    - `pause` and `resume` call `pause()` and `resume()`
    - `done` calls `taskDone` and `setDone`
    - `pin` calls `pin(track, hostOf(sender.tab.url), taskId)`
    - `answer` calls `answer()`; a returned helper is added with `patchTask(taskId, { helpers: [...helpers, domain] })`
    - `dismiss` sets `dismissed[tabId] = now`
    - `spot` sets `islandSpots[host] = spot`
  - Then write and push.
- **Lifecycle:**
  - `startup()` sets `track.seen = null` before the first tick, because time from before Chrome closed wasn't watched.
  - `tabClosed(tabId)` drops `beats[tabId]` and `dismissed[tabId]`.
  - `tabLoading(tabId)` drops `beats[tabId]`.
  - `setupIdle()` calls `chrome.idle.setDetectionInterval(120)`.
- **`index.js` wiring:**
  - These run `tick` through `run()`: `tabs.onActivated`, `windows.onFocusChanged`, `idle.onStateChanged`, the 30 s checkpoint alarm, `tabs.onUpdated` (on `status === 'loading'`, `tabLoading` first; then `tick` when an active tab's `url` or `audible` changed), and `storage.onChanged` for `tasks` or `settings`. Never for `track` or `timer`, since `tick` writes those itself.
  - `tabs.onRemoved` calls `tabClosed`.
  - `onInstalled` runs `setupIdle()` and `endFocusMode()`.
  - `onStartup` runs `startup()`.
  - `onMessage` passes `sender` through: `handler(msg, sender)`.
- **Mechanical renames in the pages** (visible changes come in Task 8):
  - `focus` → `timer` from `data`, and `focusId` → `timerId` props.
  - `send('focus:start')` → `send('timer:start')`, with no `go('/focus')` after it.
  - `send('focus:end')` → `send('timer:stop')`; also `focus:pause` → `timer:pause` and `focus:resume` → `timer:resume`.
  - `focusElapsed` → `timerElapsed`.
  - `focusedSeconds(day)` → `productiveSeconds(liveDay(day, timer, now))`.
  - Each `focus?.runningSince` push of an `'f'` segment → `liveDay(...)`.
  - `Gate.jsx` `goBack` → `home('/')`.
  - The DayStats running chip loses its `href="#/focus"`: render it as a `span` for now.

- [ ] **Step 1: Write the failing tests**

`src/background/migrate.test.js` (with `fakeChrome` from Task 2):

| Test name | Setup | Assertions |
|---|---|---|
| a running focus session is written as before, then forgotten | local `focus: { taskId:'ml', startedAt:T0, accMs:0, runningSince:T0, lastSeen:T0 + min(5) - 10_000 }`; `endFocusMode(T0 + min(5))` | `day:2026-12-22` `tasks.ml === 300`, `taskTime.ml === 300`; keys `focus` and `session` are gone |
| a session not seen for a while stops at the last sighting plus 30 s | `lastSeen: T0 + min(1)`, `endFocusMode(T0 + min(30))` | `tasks.ml === 90` |
| nothing running: the keys go, nothing is written | `focus: null` | no `day:` key; `focus` gone |

`src/shared/settings.test.js`: add `'the island switch applies on Save, either way'`. `splitChange({...base, island:true}, {...base, island:false})` gives `now.island === false` and `loosened` deepEqual `[]`; and the same the other way round.

`src/shared/tasks.test.js`: rename the `focus` variable in the now-and-next test to `timer` (the behaviour is the same).

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL with "Cannot find module … migrate.js" and `DEFAULT_SETTINGS.island` undefined.

- [ ] **Step 3: Implement** `migrate.js`, `counter.js`, the `index.js` wiring, the settings default, and the renames listed above. Delete `tracker.js`, `focus.js` and `Focus.jsx`.

- [ ] **Step 4: Verify**

Run: `npm test`, then `npm run build`
Expected: tests PASS; the build succeeds.

Run: `grep -rn "focus:\|focusElapsed\|focusedSeconds\|/focus\|tracker.js\|focus.js" src`
Expected: no matches.

---

### Task 7: The content script: heartbeats and the island

**Files:**
- Create:
  - `src/content/rules.js` and `src/content/rules.test.js` (pure)
  - `src/content/heartbeat.js`
  - `src/content/island.js`
  - `src/content/island-css.js`
  - `src/content/pass.js` (the pass pill, moved from `index.js` unchanged, plus `pillHeight()`)
- Modify: `src/content/index.js` (boot only)

**Interfaces:**
- Consumes: the messages from Task 6, and the `View` shape from Task 5.
- Produces:
  - `shouldSend(last: Sent|null, next: Snapshot, now) -> boolean`, with `Snapshot = { visible, input, playing, url }` and `Sent = Snapshot & { at }`.
  - `nearestCorner(x, y, vw, vh) -> 'br'|'bl'|'tr'|'tl'`
  - `bottomGap(spot, pillHeight) -> number`
  - `startHeartbeat(onView: ((view) => void) | null)`
  - `showIsland(view)`, `hideIsland()`
  - `startPassPill()`, `pillHeight() -> number` (0 when no pill)

**Behaviour:**

- **Heartbeat (every frame):**
  - Capture-phase, passive listeners on `window`: `keydown`, `pointerdown`, `pointermove`, `wheel`, `scroll`, `touchstart`. Each sets `input = Date.now()`.
  - Capture-phase listeners on `document` for media: `play`, `playing`, `pause`, `ended`, `waiting`, `stalled`, `emptied`. On each, recompute `playing` = some `video` or `audio` with `!paused && !ended && readyState >= 3`.
  - `playingSince` is set when `playing` turns true and is `0` otherwise.
  - A 1 s interval and every event call `shouldSend`. When it's true, send `engage`.
- **`shouldSend` returns true when any of these holds:**
  - nothing has been sent yet
  - `visible`, `playing` or `url` changed
  - the page is visible and 15 s have passed since the last send
  - `input` is newer than the last send, and either 10 s have passed or the input last sent was 60 s or more old
- **Orphaned script:** when `chrome.runtime?.id` is missing, or `sendMessage` throws, stop the interval, remove the listeners and call `hideIsland()`.
- **Index:**
  - Only the top frame (`window.top === window`) starts the pass pill and passes `onView`.
  - It also listens for `{ type: 'island', view }` pushes.
- **Island DOM:**
  - `<livingos-island>` in `document.documentElement`, with a closed shadow root.
  - Styles: `shadow.adoptedStyleSheets = [sheet]`, where `sheet.replaceSync(ISLAND_CSS)`.
  - `position: fixed`, `z-index: 2147483647`. Values from Global Constraints.
- **Icons:** inline SVG strings in `island.js` for the dot, pause, link, stopwatch, check and ×.
  - Ring colour: `view.color ?? '#9dbdff'`.
  - Timer modes use `#e9b44c`.
  - Idle and paused use a grey ring.
- **Capsule:** a `button` with `aria-label = view.label`.
  - A click (pointer moved under 4 px) toggles the card. In `paused` mode a click sends `resume` instead (spec: clicking the island resumes at once).
  - A drag follows the pointer. On release, `nearestCorner` → send `island:act { action: 'spot', spot }`.
  - Bottom offset: `bottomGap(spot, pillHeight())`.
- **Card:**
  - Header: state text and ×. × sends `dismiss`.
  - Then the title, the minutes with `planned`, and a 4 px bar at `min(progress, 1)`.
  - Then the buttons in `view.buttons` order: Pause/Resume dark, Done light, Stop dark, Switch quiet.
  - Switch swaps the card body for "Count this site toward" and the choices under their `group` headings. A pick sends `pin`.
  - Done shows a check for 1 s, then whatever view arrives next.
  - Esc, pressed with focus inside the island, closes the card.
  - When `view.arriveAt` is new, the card opens for 4 s.
- **Question:** when `view.question` is set, render the wide capsule: ring, `before`, `<strong>strong</strong>`, `after`, then `yes` (light) and `no` (dark, omitted when `null`).
  - It sends `answer` with `view.question.id`.
  - It never calls `focus()`.
  - It glows once (2.4 s) when `question.id` is new; reduced motion means no glow.
- **Timer ring:** glows once in amber when `progress` crosses 1.
- **Fullscreen:** hide while `document.fullscreenElement`, and listen for `fullscreenchange`.

- [ ] **Step 1: Write the failing tests** in `src/content/rules.test.js`

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bottomGap, nearestCorner, shouldSend } from './rules.js'

const NOW = 1_000_000_000
const snap = (f) => ({ visible: true, input: 0, playing: false, url: 'https://a.org/', ...f })
const sent = (f, at) => ({ ...snap(f), at })

test('sends at once on a change of visibility, play or page', () => {
  assert.equal(shouldSend(null, snap(), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 1000), snap({ visible: false }), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 1000), snap({ playing: true }), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 1000), snap({ url: 'https://a.org/2' }), NOW), true)
})

test('repeats every 15 s while visible, never while hidden', () => {
  assert.equal(shouldSend(sent({}, NOW - 15_000), snap(), NOW), true)
  assert.equal(shouldSend(sent({}, NOW - 14_000), snap(), NOW), false)
  assert.equal(shouldSend(sent({ visible: false }, NOW - 60_000), snap({ visible: false }), NOW), false)
})

test('input alone sends at most every 10 s, but at once after a quiet minute', () => {
  assert.equal(shouldSend(sent({ input: NOW - 12_000 }, NOW - 10_000), snap({ input: NOW }), NOW), true)
  assert.equal(shouldSend(sent({ input: NOW - 6_000 }, NOW - 5_000), snap({ input: NOW }), NOW), false)
  assert.equal(shouldSend(sent({ input: NOW - 75_000 }, NOW - 5_000), snap({ input: NOW }), NOW), true)
})

test('the island snaps to the nearest corner and sits above the pass pill', () => {
  assert.equal(nearestCorner(100, 100, 1000, 800), 'tl')
  assert.equal(nearestCorner(900, 700, 1000, 800), 'br')
  assert.equal(nearestCorner(900, 100, 1000, 800), 'tr')
  assert.equal(nearestCorner(100, 700, 1000, 800), 'bl')
  assert.equal(bottomGap('br', 0), 16)
  assert.equal(bottomGap('br', 36), 66)
  assert.equal(bottomGap('bl', 36), 16)
})
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL with "Cannot find module … rules.js".

- [ ] **Step 3: Implement** `rules.js`, then `heartbeat.js`, `island-css.js`, `island.js`, `pass.js` and `index.js`, following the behaviour above.

- [ ] **Step 4: Verify**

Run: `npm test`, then `npm run build`, then `grep -c "^import" dist/content.js`
Expected: tests PASS, the build succeeds, and grep prints `0`.

---

### Task 8: The pages: Productive, the timer, the Time page

**Files:**
- Modify:
  - `src/newtab/DayStats.jsx`, `src/newtab/Planner.jsx` (BlockDetail), `src/newtab/Search.jsx`, `src/popup/Popup.jsx`
  - `src/newtab/Time.jsx`, `src/ui/DayLine.jsx`, `src/newtab/Schedule.jsx`
  - `src/newtab/Customize.jsx`, `src/newtab/Settings.jsx`, `src/newtab/Home.jsx` (the comment on line 23)
  - `src/newtab/tasks.css` (the timer popover, if `.detail-pop` needs any additions)

**Interfaces:**
- Consumes: `productiveSeconds`, `byYouSeconds`, `liveDay`, `timerElapsed` (Task 2); the `timer:*` messages (Task 6); `Popover`; `Toggle`.
- Produces: no new exports.

**Changes:**

- **DayStats:**
  - "Focused" becomes **Productive**, showing `productiveSeconds(liveDay(day, timer, now))`.
  - Its `title` is `` `${duration(byYou)} added by you` `` when `byYou > 0`.
  - The play button sends `timer:start` for `current.id` and stays put.
  - While a timer exists, the chip (task colour dot, `clock(timerElapsed)`) is a button that opens a `Popover` with `className="detail-pop"`, laid out like the Plan page's: the task title, `clock(elapsed)`, "of 1h 30m planned" when planned, and then Pause/Resume, Stop and Done (Done sends `timer:done`).
- **Planner BlockDetail:** the Focus chip becomes "Start timer" (`timer:start`), and the popover closes.
- **Search:** a task row sends `timer:start` and clears the box. Its hint word becomes "Start timer".
- **Popup:**
  - "Start timer", Pause/Resume and Stop.
  - The status line reads `Timer 12:04` or `Paused 12:04`, with no "·".
  - "Productive today" shows `productiveSeconds(liveDay(...))`.
- **Time:**
  - `within()` also counts `m`; columns use `f: t.f + t.m`.
  - "Focused" becomes "Productive" in the hero stat, the legend, the tooltip, the aria label and the hidden table.
  - Under the hero, `` `${duration(byYou)} added by you` `` when `byYou > 0`.
  - The Tasks empty text: "No productive time yet. Add a site to a task, or start its timer."
- **DayLine and Schedule:** `k === 'f' || k === 'm'` draws as productive. DayLine titles say "Productive", and `describe()` says "minutes productive".
- **Customize:** the toggle becomes "Productive time", with the note "Productive and distracted minutes, beside the search."
- **Settings:** a new "Productive time" group before "Your day" holds `<Toggle label="Show the island" note="The counter in the corner of task sites" on={draft.island} onChange={(island) => set({ island })} />`.

- [ ] **Step 1: Run the tests** (no new pure logic in this task)

Run: `npm test`
Expected: PASS.

- [ ] **Step 2: Make the changes listed above.**

- [ ] **Step 3: Verify**

Run: `npm test`, then `npm run build`, then `grep -rn "Focused\|Focus time\|Start focus\|·" src/newtab src/popup src/ui`
Expected: tests PASS, the build succeeds, and grep shows no visible "Focused", "Focus time", "Start focus" or new "·". The middle dots in the `document.title` strings already in `Time.jsx` are outside this change; leave them.

---

### Task 9: A task's sites in the task dialog

**Files:**
- Modify: `src/newtab/TaskDialog.jsx`, `src/newtab/tasks.css`, `src/newtab/Home.jsx`, `src/newtab/Planner.jsx` (pass `gated={settings.sites}`)

**Interfaces:**
- Consumes: `addSite` (Task 1); `Favicon`; the `.switch` styles (`ntp.css`); `siteDomain` (Task 1).
- Produces: `TaskDialog` takes a new `gated: string[]` prop, and saves `sites` and `helpers`.

**Changes:**
- **The Online row:** after "When", a `Prop` named `online` with the lucide `Globe` icon and the label "Online". It holds a `button.switch[role=switch]`, on when the task has sites.
- **When it's on:**
  - An input with the placeholder "Paste a link or type a site".
  - Enter adds the site through `addSite(sites, text, gated)`. An `error` shows under it in `rose-c`.
  - Chips show a `Favicon` for `siteDomain(entry)`, the entry, and an × that removes it.
- **Helpers:** when the task has any, a second line labelled "Helpers" with removable chips.
- **Switching off** clears `sites` and `helpers`.
- **Save** adds `sites` and `helpers` to `fields`. The new values are picked like the other fields, so a parsed title doesn't override them.

- [ ] **Step 1: Run the tests**

Run: `npm test`
Expected: PASS. The rule is already tested through `addSite` in Task 1.

- [ ] **Step 2: Make the changes listed above.**

- [ ] **Step 3: Verify**

Run: `npm run build`
Expected: succeeds.

---

### Task 10: Manifest, privacy, and the check in Chrome

**Files:**
- Modify: `public/manifest.json`, `../PRIVACY.md` (the repo root)

**Changes:**
- **Manifest:**
  - `description` becomes "Runs your day: a plan, productive time per task, time tracking, and a gate in front of the sites that pull you away."
  - The content script entry gets `"all_frames": true`.
- **PRIVACY.md:**
  - "focus sessions" becomes "timers".
  - Add the bullet "- **Whether you're typing, scrolling or playing a video on a page, and when**, to count productive time. Never what you type or watch. It stays in your browser."
  - Set "Last updated" to today's date.

- [ ] **Step 1: Make the changes listed above.**

- [ ] **Step 2: Verify the build**

Run: `npm test`, then `npm run build`
Expected: PASS; the build succeeds.

- [ ] **Step 3: The check in Chrome**

The user loads `dist/` unpacked, or reloads it. Each line is one check.

1. After the reload, any focus session that was running has been written, and the new tab shows "Productive".
2. Add a task with the site `coursera.org/learn/<course>` and open a lecture. The card opens for 4 s, then shrinks to the capsule. After a minute of scrolling, the capsule shows `1m`.
3. Leave the tab open and don't touch it for 3 minutes. The ring turns grey. A playing video, muted included, keeps it counting.
4. Open another site for 2 minutes and come back. The minutes include the trip.
5. Stay on another site for 7 minutes. "Helping with …?" appears once with a slow glow. Yes adds the site under Helpers in the dialog.
6. Lock the screen for 6 minutes and come back to the lecture. "Away 6m. Count it?" appears. Count it adds the time, and the hover on Productive says "added by you".
7. Start the timer from the new tab. The amber island shows on Gmail. Pause, Stop and Done work from the island and from the new tab popover.
8. Open a PDF on a task site. No island, but the minutes keep growing on the new tab.
9. Reload the extension with a task site open. Moving the mouse there throws no errors in the page console, and the old island goes away.
10. Turn off "Show the island" in Settings and Save. The island goes from every tab.

---
