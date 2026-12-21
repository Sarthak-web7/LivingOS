# Settings Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Settings becomes a right-side panel on the new tab, on the same frame as Customize, with far less text.

**Architecture:** Customize's frame (backdrop, header with ×, Esc, click outside) moves into `src/ui/Sheet.jsx`, which gains an optional pinned footer. `Settings.jsx` becomes `SettingsPanel`, rendered by `Home` whenever the route is `/settings`; `App` renders `Home` for that route instead of a page. The Settings page layout and its styles are deleted.

**Tech Stack:** React 19, Vite 8, plain CSS, lucide-react icons, `node --test` for shared logic, a scratchpad Playwright harness (playwright-core + Chromium 1228 at `%LOCALAPPDATA%/ms-playwright/chromium-1228`) for the UI.

**Spec:** `docs/superpowers/specs/2026-12-21-settings-panel-design.md`

## Global Constraints

- No "·" (middle dot) anywhere in the panel's visible text, in any state. Use commas or separate lines.
- The panel is vanilla: the same solid `--graphite` tone and `--ink` cards as Customize. No glass, even with a wallpaper on.
- Loosening keeps its friction: Hold to commit (2 s), and looser rules start tomorrow (`saveSettings` in `src/shared/settings.js` is unchanged).
- Customize looks exactly as it does today after moving onto the shared frame.
- Labels in normal case, Inter, no all-caps. Cut words before adding them.
- Source files mix CRLF and LF: exact-text edits must normalise line endings.
- The user commits their own work: the commit steps below are skipped unless they ask (if they do: on `main`, staging only this change).

## Review Focus

1. **Short windows (1280 × 640):** with unsaved changes the footer stays on screen and the panel's contents scroll above it. Test in Task 3.
2. **Undoing an edit by hand** (budget + then −): the footer goes away, since nothing is unsaved. Test in Task 3.
3. **Opening `#/settings` directly with a wallpaper on:** the photo is up in the first frame, as on `#/`. Test in Task 4.
4. **Browser Back after opening Settings with the gear:** closes the panel and returns to `#/`. Test in Task 4.
5. **The morning plan nudge comes due while Settings is open:** it waits until the panel closes instead of opening over it. Test in Task 4.

## Test harness (set up once, used by every task)

`C:\Users\user\AppData\Local\Temp\claude\s\485341747018\scratchpad\settings-look.mjs`, with `npm i playwright-core` in that folder. It:
- loads `LivingOS/LivingOS/dist` with `chromium.launchPersistentContext(tmpDir, { executablePath: <chromium-1228 chrome.exe>, headless: true, args: ['--headless=new', '--disable-extensions-except=<dist>', '--load-extension=<dist>'], viewport: { width: 1440, height: 900 } })`;
- gets the extension id from the service worker URL; seeds `chrome.storage.local` with `settings: { ...DEFAULT_SETTINGS, setupDone: true }` and `ritual: { planSeen: <today>, tallySeen: <today> }` so no nudge opens unless a check wants one;
- opens `chrome-extension://<id>/newtab.html` and runs named sections (`--only t1` etc.), printing `PASS name` / `FAIL name: detail` and exiting non-zero on any failure;
- `chrome.storage` is written from the page with `page.evaluate`, and the page re-renders from storage on its own.

Run with: `cd LivingOS/LivingOS && npm run build && node "C:\Users\user\AppData\Local\Temp\claude\s\485341747018\scratchpad\settings-look.mjs" --only <section>`

---

### Task 1: Shared panel frame, Customize moved onto it

**Files:**
- Create: `src/ui/Sheet.jsx`
- Modify: `src/newtab/Customize.jsx` (whole component body)
- Modify: `src/newtab/ntp.css:234-275` (Customize panel block)

**Interfaces:**
- Produces: `Sheet({ title: string, label?: string, onClose: () => void, closeOnOutside?: boolean = true, footer?: ReactNode, children })`. Renders `.sheet-backdrop > aside.sheet[role=dialog][aria-label={label ?? title}] > (.sheet-body > header.sheet-head(h2 + × button aria-label="Close") + children) + footer.sheet-foot` (footer only when given). Esc calls `onClose`; a mousedown on the backdrop itself calls `onClose` only when `closeOnOutside`. Keep the latest `onClose` in a ref (as `src/ui/Dialog.jsx` does) so the Esc listener is added once.

- [ ] **Step 1: Take the before picture.** Before touching code, create the harness and its section `t1`: open Customize (`[aria-label="Customize new tab"]`), wait until its images have loaded and 400 ms more, screenshot `aside.sheet` with `animations: 'disabled'` to `C:\Users\user\AppData\Local\Temp\claude\s\485341747018\scratchpad\customize-before.png` when run with `--baseline`. Build and run `--only t1 --baseline`.
- [ ] **Step 2: Write the failing checks** in `t1`:
  - `customize same`: the same screenshot taken without `--baseline` is byte-equal to `customize-before.png` (on mismatch, save `customize-after.png` and print both paths).
  - `frame parts`: `aside.sheet > .sheet-body > header.sheet-head h2` has text `Customize`.
  - `esc closes`: Escape removes `aside.sheet`.
  - `outside closes`: mousedown/up at (20, 450) on the backdrop removes `aside.sheet`.
- [ ] **Step 3: Run** `--only t1`. Expected: `frame parts` FAIL (no `.sheet-body` yet).
- [ ] **Step 4: Build `Sheet` and move Customize onto it.** Customize keeps its contents and its `onPreview`/reset logic; only the frame and its Esc effect go. CSS: `.sheet` becomes `display: flex; flex-direction: column; padding: 0; overflow: hidden`; new `.sheet-body { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 20px 32px; }` (the old `.sheet` padding); new `.sheet-foot { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-top: 1px solid var(--line); background: var(--graphite); }`.
- [ ] **Step 5: Run** `--only t1`. Expected: 4 PASS.
- [ ] **Step 6: Commit** (only if asked): `git add src/ui/Sheet.jsx src/newtab/Customize.jsx src/newtab/ntp.css && git commit -m "Move the Customize panel onto a shared panel frame"`

### Task 2: The "From tomorrow" line

**Files:**
- Modify: `src/shared/settings.js` (add one export after `splitChange`)
- Create: `src/shared/settings.test.js`

**Interfaces:**
- Produces: `fromTomorrowText(settings: Settings, pending: { from: string, settings: Settings } | null): string`. `''` when nothing is waiting; otherwise `'From tomorrow: '` + `splitChange(settings, pending.settings).loosened.join(', ')`.

- [ ] **Step 1: Write the failing tests** (`node:test`, `assert/strict`), with `base = { ...DEFAULT_SETTINGS, setupDone: true }`:
  - `fromTomorrowText(base, null) === ''`
  - `fromTomorrowText(base, { from: '2026-12-22', settings: { ...base, sites: ['youtube.com'], budgetMin: 90 } }) === 'From tomorrow: instagram.com off the list, budget 90 min'`
  - for a pending that loosens every rule at once (sites, budget, pass lengths, wait, hold, attempts, boss), the result contains no `'·'`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, `fromTomorrowText` is not exported.
- [ ] **Step 3: Implement** `fromTomorrowText` in `src/shared/settings.js`.
- [ ] **Step 4: Run** `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** (only if asked): `git add src/shared/settings.js src/shared/settings.test.js && git commit -m "Add the From tomorrow line for waiting settings"`

### Task 3: Settings opens as a panel, with its contents and footer

**Files:**
- Modify: `src/newtab/Settings.jsx` (rewrite; `CalendarSection` keeps its logic)
- Modify: `src/newtab/App.jsx` (drop the `/settings` page branch and the `Settings` import)
- Modify: `src/newtab/Home.jsx` (gear and render)
- Modify: `src/newtab/ntp.css` (new "Settings panel" block after the Customize panel block)
- Modify: `src/newtab/app.css:574-726` and `:940-941` (delete the page styles: `.settings-layout`, `.settings-nav*`, `.group*`, `.row*`, `.banner`, `.savebar*`, and the two narrow-window lines). Keep `.chips`, `.stepper*`, `.sitelist`, `.site-row`, `.site-name`, `.site-add*` (Setup uses `.site-add`).

**Interfaces:**
- Consumes: `Sheet` (Task 1), `fromTomorrowText` (Task 2), `go(route)` from `src/ui/hooks.js`, existing `Stepper`, `SiteList`, `HoldButton`, `Toggle`-style row classes (`.sheet-label`, `.sheet-group`, `.sheet-row`, `.sheet-row-text`, `.sheet-row-note`, `.segmented.sheet-seg`).
- Produces: `SettingsPanel({ data, onClose: () => void })`, exported from `src/newtab/Settings.jsx`; the old `Settings` export is removed. `Home({ data, settingsOpen?: boolean })`; `App`'s last line becomes `return <Home data={data} settingsOpen={route === '/settings'} />` (one element in one place, so `Home` keeps its state between `/` and `/settings`).

Contents, top to bottom (exact copy):

| Label (`.sheet-label`) | Inside |
|---|---|
| none | `fromTomorrowText(...)` as `<p className="set-pending small muted">`, only when non-empty |
| Behind the gate | `.sheet-group.set-sites` wrapping `<SiteList>` |
| Gate | rows "Daily budget" (Stepper step 5, 0–600, unit `min`), "Pass lengths" (chips `5m`…`60m` on their own line under the title: `.set-row.stack`) |
| Getting in | rows "Wait" (1–15 `min`), "Hold to fight" (2–15 `s`), "Fights per visit" (1–5) |
| Boss | `.segmented.sheet-seg` Standard / Hard / Brutal, `role="tablist"` like Customize |
| Your day | rows "Starts", "Ends" (`input.field.num[type=time]`) |
| Google Calendar | not connected: row "Not connected", note = the sign-in problem if any, Connect pill. Connected: row "Connected", note = `Syncing…` while asked else `calendarStatus(gcal, now)`, then Sync now chip (or Reconnect pill on `error === 'signin'`) and a Disconnect link |

Rows: a local `Row({ title, note?, stack?, children })` rendering `div.sheet-row.set-row` (`cursor: default`) with `.sheet-row-text` and the control. No other notes, no section intros, no `document.title` change.

Footer (`Sheet` `footer` prop), shown only when `dirty` or `saved`:
- saved: `<span className="muted small">` "Saved." or, when the save deferred anything, "Saved. Starts tomorrow."; cleared after 2000 ms.
- dirty and loosens: `<span className="small amber-c">Starts tomorrow</span>`, `HoldButton` (2 s, `key={JSON.stringify(draft)}`, label "Hold to commit", grows to fill), Discard link.
- dirty, not loosening: Save pill (grows to fill), Discard link.

`closeOnOutside={!dirty}`. Draft logic (`intended`, `dirty`, `loosened`, `commit`) stays as in today's `Settings`.

- [ ] **Step 1: Write the failing checks** as harness section `t3`; unless a check says otherwise it opens the panel with `goto newtab.html#/settings`:
  - `gear opens`: from `#/`, clicking `button[aria-label="Settings"]` in the top bar shows `aside.sheet[aria-label="Settings"]` and the hash is `#/settings`.
  - `direct route`: `goto newtab.html#/settings` shows the search box and the panel together.
  - `close to home`: × leaves hash `#/` and no `aside.sheet`.
  - `labels`: `.sheet .sheet-label` texts are exactly `Behind the gate, Gate, Getting in, Boss, Your day, Google Calendar`.
  - `no row notes`: with the calendar not connected and no problem, `.sheet .sheet-row-note` count is 0.
  - `no dots`: `aside.sheet` textContent has no `·` in each of: fresh, dirty-strict, dirty-loose, after save (deferred), with a pending loosening seeded, with `gcal: { connected: true, lastSync: Date.now() - 120000 }` seeded.
  - `strict footer`: removing nothing and clicking + on Wait shows `.sheet-foot` with a "Save" button and "Discard"; no `.hold`.
  - `loose footer`: clicking − on Wait shows "Starts tomorrow" and a `.hold` button.
  - `undo hides footer`: + then − on Daily budget leaves no `.sheet-foot`.
  - `save strict`: + on Wait, click Save: footer text "Saved." then gone after 2.5 s; `settings.waitSec` in storage is 240.
  - `hold commit`: remove `instagram.com`, hold `.hold` for 2.3 s: storage `pending.settings.sites` is `['youtube.com']`, footer says "Saved. Starts tomorrow.", then the `.set-pending` line reads "From tomorrow: instagram.com off the list".
  - `outside keeps edits`: with an unsaved change, a click on the backdrop leaves the panel open.
  - `esc drops edits`: with an unsaved change, Escape closes the panel; reopening shows the stored value.
  - `short window`: at 1280 × 640 with an unsaved change, `.sheet-foot` is fully inside the viewport and `.sheet-body` scrollHeight > clientHeight.
  - `vanilla`: `getComputedStyle(aside.sheet).backgroundColor` equals Customize's, and `backdrop-filter` is `none`, with a wallpaper seeded.
- [ ] **Step 2: Run** `--only t3`. Expected: FAIL (`gear opens`: the gear is a link to the old page).
- [ ] **Step 3: Rewrite `Settings.jsx` as `SettingsPanel`** per the table and footer rules above, and wire it: the gear becomes `<button className="icon-btn" title="Settings" aria-label="Settings" onClick={() => go('/settings')}>`; `Home` renders `{settingsOpen && <SettingsPanel data={data} onClose={() => go('/')} />}` next to the Customize panel; `App` as in Interfaces.
- [ ] **Step 4: Style the panel** in ntp.css: `.set-row { cursor: default; }`, `.set-row.stack { flex-direction: column; align-items: stretch; gap: 10px; }`, compact stepper in rows (`.set-row .stepper-value { min-width: 56px; font-size: 14px; }`), time fields `height: 32px; width: auto`, `.set-sites` turns SiteList's rows into card rows (14 px side padding, the card's line between rows instead of each row's bottom border, `ul` margin 0, the add form as the last row with 10 px padding, the error with the card's padding), `.set-pending { margin: 16px 0 0; }`, footer HoldButton/Save `flex: 1; height: 36px`. Then delete the page styles listed under Files.
- [ ] **Step 5: Build and run** `--only t3` and `--only t1`, then `npm test`. Expected: all PASS.
- [ ] **Step 6: Commit** (only if asked): `git add src/newtab/Settings.jsx src/newtab/App.jsx src/newtab/Home.jsx src/newtab/ntp.css src/newtab/app.css && git commit -m "Turn Settings into a side panel like Customize"`

### Task 4: The edges: first-frame wallpaper, Back, search, nudges

**Files:**
- Modify: `public/wall-boot.js:6`
- Modify: `src/newtab/Home.jsx` (`busy`)

**Interfaces:**
- Consumes: `Home({ data, settingsOpen })` and the route wiring from Task 3.

- [ ] **Step 1: Write the checks** as harness section `t4`:
  - `back closes`: from `#/`, gear, then `page.goBack()`: no `aside.sheet`, hash `#/` or empty.
  - `search opens`: typing "settings" in the search and choosing the Settings suggestion opens the panel.
  - `first frame wallpaper`: seed `localStorage['livingos:wall'] = JSON.stringify({ key: 'x', image: 'data:image/png;base64,iVBORw0KGgo=', vars: {} })`, abort the page's own script with `context.route('**/assets/newtab*.js', (r) => r.abort())` (check the built file name in `dist/assets` first), `goto newtab.html#/settings`: `document.documentElement.classList.contains('walled')` is true.
  - `nudge waits`: seed `ritual: {}`, set Playwright's clock to today 10:00 local (`page.clock.setFixedTime`, before `goto`), `goto newtab.html#/settings`: no `[role=dialog][aria-label="Plan your day"]` after 1 s; close the panel: it appears within 1 s.
- [ ] **Step 2: Run** `--only t4`. Expected: `first frame wallpaper` and `nudge waits` FAIL; `back closes` and `search opens` may already pass from Task 3's routing.
- [ ] **Step 3: Fix both.** `wall-boot.js`: the route test becomes `(route === '/' || route === '/settings')`. `Home`: `busy` also counts `settingsOpen`.
- [ ] **Step 4: Build and run** the whole harness and `npm test`. Expected: every check PASS.
- [ ] **Step 5: Look at it.** Screenshot the panel at 1440 × 900 with the Sintra forest wallpaper, clean and with the loosening footer, to `C:\Users\user\AppData\Local\Temp\claude\s\485341747018\scratchpad\settings-panel-*.png`, and compare by eye with Customize: same header, label size, card radius and row padding.
- [ ] **Step 6: Commit** (only if asked): `git add public/wall-boot.js src/newtab/Home.jsx && git commit -m "Open Settings with the wallpaper up and nudges held back"`
