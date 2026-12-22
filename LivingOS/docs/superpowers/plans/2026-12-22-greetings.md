# Greetings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the new tab's three fixed greetings with a varied, name-aware pool picked per tab, like Claude's home screen.

**Architecture:** A pure module `src/shared/greeting.js` owns the lines, the parts of the day and the pick. A small `Greeting` component on the new tab holds one pick per tab and re-picks only when the part of day changes or the name it needs is gone. The name is a new tab pref (`ntp.name`) typed in Customize.

**Tech Stack:** React 19, Vite 8, node:test (`npm test`), plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-22-greetings-design.md`

## Global Constraints

- Look unchanged: `.ntp-hello` stays Inter, 28 px, 600, same place. No serif, no icon.
- No "·" anywhere, no all-caps.
- Greetings never mention tasks, deadlines or tracked time.
- Name: `ntp.name`, default `''`, trimmed when shown, `maxLength` 24.
- Last line shown: `localStorage['livingos.greeting']`.
- No commit steps: the user commits their own work.
- Source files mix CRLF and LF: normalise line endings before exact-text edits.

## Review Focus

- A name of only spaces counts as no name: no "Morning, ?" or "  returns!". (Task 1 test.)
- Hour edges: 04:59 is night, 05:00 early, 08:00 morning, 12:00 afternoon, 17:00 evening, 22:00 night. (Task 1 test.)
- Clearing the name while the tab shows "Sarthak returns!" must re-pick, never show "{name}" or " returns!". (Task 1 test on the pool + Task 2 check.)
- Typing fast in the name field must not drop or reorder characters (the storage round trip lags the keystrokes). (Task 2 check.)
- StrictMode runs `useState` initializers twice: the stored "last" line must be the one on screen. (Task 2 check.)

---

### Task 1: The greeting lines and the pick

**Files:**
- Create: `src/shared/greeting.js`
- Create: `src/shared/greeting.test.js`

**Interfaces:**
- Produces:
  - `partOfDay(now: number) -> 'night' | 'early' | 'morning' | 'afternoon' | 'evening'`
  - `greetingPool(now: number, named: boolean) -> string[]` (templates, `{day}` already filled)
  - `needsName(template: string) -> boolean`
  - `pickGreeting({ now: number, name: string, last?: string | null, rand?: () => number }) -> string` (a template)
  - `fillGreeting(template: string, name: string) -> string`

- [ ] **Step 1: Write the failing tests** in `src/shared/greeting.test.js` (header comment and imports in the style of `ritual.test.js`; `const at = (day, hm) => new Date(\`${day}T${hm}:00\`).getTime()`; 2026-12-25 is a Friday).

  - `parts of the day follow the hour`: 00:00, 04:59 → night; 05:00, 07:59 → early; 08:00, 11:59 → morning; 12:00, 16:59 → afternoon; 17:00, 21:59 → evening; 22:00 → night.
  - `the weekday line names today`: `greetingPool(at('2026-12-25','09:00'), true)` includes `'Happy Friday, {name}'`; the pool at 19:00 and at 23:00 has no line starting `'Happy '`.
  - `night has no any-time lines`: pool at 23:00 excludes `'Welcome back, {name}'`; pool at 14:00 includes it.
  - `without a name, lines that are only the name leave the pool`: `greetingPool(at(…,'14:00'), false)` excludes `'{name} returns!'`; `needsName('{name} returns!') === true`, `needsName('Up late, {name}?') === false`, `needsName('Hello, night owl') === false`.
  - `filling a name`: `fillGreeting('Up late, {name}?', 'Sarthak') === 'Up late, Sarthak?'`; `fillGreeting('Up late, {name}?', '') === 'Up late?'`; `fillGreeting('Morning, {name}', '  ') === 'Morning'`; `fillGreeting('Morning, {name}', '  Sarthak ') === 'Morning, Sarthak'`; `fillGreeting('Hello, night owl', 'Sarthak') === 'Hello, night owl'`.
  - `the pick never repeats the last line`: at 14:00, with `rand` cycling through `[0, 0.2, 0.4, 0.6, 0.8, 0.99]`, `last = 'Good afternoon, {name}'`, every pick is in the pool and none equals `last`.
  - `a space-only name picks as no name`: for many `rand` values, `pickGreeting({ now: at(…,'14:00'), name: '   ', rand })` never returns `'{name} returns!'`.
  - `a last line from another part of day is ignored`: `pickGreeting({ now: at(…,'14:00'), name: 'S', last: 'Up late, {name}?', rand: () => 0 })` returns `greetingPool(at(…,'14:00'), true)[0]`.

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, cannot find `./greeting.js`.

- [ ] **Step 3: Implement `src/shared/greeting.js`.** Hours: night 22:00–05:00, early 05:00–08:00, morning 08:00–12:00, afternoon 12:00–17:00, evening 17:00–22:00. The pool for a part = its own lines, then the any-time lines (every part but night), then `Happy {day}, {name}` with the English weekday (early, morning, afternoon only). Without a name, drop templates where `needsName` is true. `needsName(t)` = contains `{name}` but not `, {name}`. `fillGreeting` trims the name; with one, replaces `{name}`; without, removes `, {name}`. `pickGreeting` filters `last` out of the pool (falls back to the whole pool if that empties it) and picks `Math.floor(rand() * n)`; `rand` defaults to `Math.random`. Exact copy:

  ```js
  const LINES = {
    night: ['Hello, night owl', 'Up late, {name}?', 'Burning the midnight oil, {name}?', 'Still going, {name}?'],
    early: ['Early start, {name}', 'Good morning, {name}', 'Up early, {name}?'],
    morning: ['Good morning, {name}', 'Morning, {name}', 'Ready for today, {name}?'],
    afternoon: ['Good afternoon, {name}', 'Afternoon, {name}', 'Back at it, {name}', 'How’s the day going, {name}?'],
    evening: ['Good evening, {name}', 'Evening, {name}', 'How was your day, {name}?', 'Winding down, {name}?'],
  }
  const ANY_TIME = ['Welcome back, {name}', 'Hey there, {name}', '{name} returns!']
  ```

- [ ] **Step 4: Run `npm test`.** Expected: PASS, 276 earlier tests plus the new ones, 0 failing.

---

### Task 2: Greeting on the new tab, name in Customize

**Files:**
- Create: `src/newtab/Greeting.jsx`
- Modify: `src/newtab/Home.jsx:4` (import) and `:95` (the greeting `<h1>`)
- Modify: `src/shared/ntp.js:6-19` (`NTP_DEFAULTS` gains `name: ''`) and `:40-45` (delete `greeting()`)
- Modify: `src/newtab/Customize.jsx:16-27` (name field) and `:51` (reset keeps the name)
- Modify: `src/newtab/ntp.css:10-16` (`.ntp-hello`), near `:307` (`.sheet-name`)

**Interfaces:**
- Consumes: `partOfDay`, `pickGreeting`, `fillGreeting`, `needsName` from Task 1.
- Produces: `Greeting({ now: number, name: string })` rendering `<h1 className="ntp-hello">`.

- [ ] **Step 1: Write `Greeting`.** It keeps `{ part, line }` in state. The first render already shows a line (pick in the `useState` initializer, reading `localStorage['livingos.greeting']` as `last`); the line is written to that key in an effect whenever it changes, never inside the initializer (StrictMode calls initializers twice). When `partOfDay(now)` differs from the held part, or the trimmed name is empty and `needsName(line)`, pick again with the held line as `last`. Render `fillGreeting(line, name)`.

- [ ] **Step 2: Wire it in.** Home renders `<Greeting now={now} name={ntp.name} />` where the greeting `<h1>` was; drop the `greeting` import; delete `greeting()` from `ntp.js`; add `name: ''` to `NTP_DEFAULTS`. Add `text-wrap: balance` to `.ntp-hello` so a long line with a 24-character name breaks evenly.

- [ ] **Step 3: Name field in Customize.** Right under the "Above the search" segmented control, only while `ntp.header === 'greeting'`: `<input className="field sheet-name" maxLength={24} placeholder="Your first name" aria-label="Your name" spellCheck={false} autoComplete="off">`. It keeps its own `useState` value (seeded from `ntp.name`) so typing doesn't wait on storage, and calls `saveNtp({ name })` on every change. `.sheet-name`: full width, `margin-top: 8px`. "Reset to default" becomes `chrome.storage.local.set({ ntp: { ...NTP_DEFAULTS, name: ntp.name || '' } })`.

- [ ] **Step 4: Run `npm test` and `npm run build`.** Expected: all tests pass; build finishes with no errors (a leftover import of the old `greeting` would fail it).

- [ ] **Step 5: Check it in Chrome.** Load `dist` in Playwright's Chromium (see memory: `ms-playwright/chromium-1228`, `--load-extension=dist`, `settings.setupDone = true`), open the new tab and confirm:
  - with `ntp.name = ''` the `<h1>` has no "{name}", no stray comma and no "returns!";
  - typing "Sarthak" quickly in Customize shows "Sarthak" in the field and in the greeting when it has a name slot;
  - reloading 6 times never shows the same line twice in a row, and `localStorage['livingos.greeting']` matches the template of the line on screen;
  - with a line like "Sarthak returns!" on screen, clearing the name swaps it for a nameless line;
  - "Reset to default" keeps the name;
  - a screenshot on a wallpaper shows the greeting in the same place and size as before.
