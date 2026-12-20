# New Tab Wallpaper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user put a photo behind the new tab (their own upload or one of six built-ins), with the dashboard on Apple Liquid Glass–style panels and live controls for Dim, Blur, Frost, Tint and Bend edges.

**Architecture:**
- A pure module holds the built-in list, the look ranges and defaults, and their CSS variables; the `ntp` prefs gain the choice and the look values.
- A fixed `.wall` layer sits behind the Home shell.
- `.ntp.walled` CSS turns the search field, focus time, schedule and side column into glass, reading the look from CSS variables set on the shell.
- Uploads are shrunk in the browser and kept as one Blob in IndexedDB.
- The Customize panel gets a picker whose sliders preview live through Home state and save on release.

**Tech Stack:** React 19, Vite 8, plain CSS, Chrome MV3 extension pages, IndexedDB, `node --test`, Playwright-core with Chromium 1228 for browser checks.

**Spec:** `docs/superpowers/specs/2026-12-21-new-tab-wallpaper-design.md`

## Global Constraints

- Wallpaper shows only on the Home new tab (`Home.jsx`). Planner, Time, Settings, popup and gate are unchanged.
- With `wallpaper: 'none'`, the new tab must render exactly as today: no `.wall`, no `walled` class, no new styles applying.
- Ranges, verbatim from the spec:
  - Dim 0 to 80%
  - Blur 0 to 20 px
  - Frost 0 to 40 px
  - Tint 0 to 70%, where 0 is Apple's Clear look
  - Bend edges on or off
- Uploads: anything wider than 2560 px is shrunk before saving. Only one upload is kept, and a new one replaces it. It's stored in IndexedDB, never in `chrome.storage`.
- Built-ins: six photos, all under the Unsplash License, shipped in `public/wallpapers/` as WebP about 2560 px wide plus a thumbnail. The photographer's name appears only in the tile tooltip.
- Search suggestions and all dialogs stay solid enough to read easily.
- UI copy is in normal case with no all-caps, and as few words as possible. Font is Inter, as everywhere.
- Look changes apply at once. There is no "takes effect tomorrow" rule; that applies only to Settings.
- The user commits their own work: no `git commit` steps.
- Source files mix CRLF and LF, so normalise line endings when matching exact text in edits.

## Review Focus

1. **Non-image or corrupt upload** (a `.txt` renamed `.png`). Expect a short message and no change to the current wallpaper. Test in Task 3.
2. **`wallpaper: 'upload'` but no Blob in IndexedDB** (data cleared). Expect the plain page with no glass and no console errors. Test in Task 2.
3. **Huge photo** (6000 × 4000). Expect it stored at 2560 × 1707, so the new tab stays quick. Test in Task 3.
4. **Replacing the upload while it is the current wallpaper.** Expect the open page to switch to the new image without a reload. Test in Task 3.
5. **Dragging a slider.** Expect the page to follow live, nothing written to storage until release, and the value kept after closing Customize. Test in Task 3.

---

### Task 1: Wallpaper model and prefs

**Files:**
- Create: `src/shared/wallpaper.js`
- Modify: `src/shared/ntp.js` (`NTP_DEFAULTS`)
- Test: `src/shared/wallpaper.test.js`

**Interfaces:**
- Produces, from `src/shared/wallpaper.js`:
  - `WALLPAPERS: { id, name, by, page }[]`, the six built-ins in this order:

    | id | name | by | page |
    |---|---|---|---|
    | `joshua-tree` | Joshua Tree | Wallace Henry | `https://unsplash.com/photos/7Jkp4or_J68` |
    | `foggy-beach` | Foggy beach | Inc inductgroup | `https://unsplash.com/photos/Gh4OK9XYXXQ` |
    | `moon-wave` | Moon over a wave | Garrett Schmid | `https://unsplash.com/photos/HMnWtsGsUMg` |
    | `sintra-forest` | Sintra forest | Daniel Angele | `https://unsplash.com/photos/gKYrC6ozs6A` |
    | `ocean-wave` | Ocean wave | Tim Marshall | `https://unsplash.com/photos/qKlD2QlK-CY` |
    | `monument-valley` | Monument Valley | Joseph Corl | `https://unsplash.com/photos/rExvwnPLG8w` |

  - `LOOK_RANGES = { dim: [0, 0.8], blur: [0, 20], frost: [0, 40], tint: [0, 0.7] }`
  - `LOOK_DEFAULTS = { dim: 0.3, blur: 0, frost: 24, tint: 0.35, bend: true }`. These are starting values; Task 4 retunes them.
  - `MAX_UPLOAD_WIDTH = 2560`
  - `wallpaperChoice(value) → 'none' | 'upload' | <built-in id>`. Anything unknown is `'none'`.
  - `normalizeLook(ntp) → { dim, blur, frost, tint, bend }`. Clamps each number into `LOOK_RANGES`. A non-finite value takes the default. `bend` must be a boolean, else the default.
  - `builtinSrc(id) → '/wallpapers/<id>.webp' | null`
  - `thumbSrc(id) → '/wallpapers/<id>-thumb.webp' | null`
  - `fitWithin(width, height, maxW = MAX_UPLOAD_WIDTH) → { width, height }`. Only scales down, keeps the aspect ratio, and rounds to whole pixels.
  - `lookVars(look) → { '--wall-dim': '0.3', '--wall-blur': '0px', '--glass-frost': '24px', '--glass-tint': '0.35' }`, as strings.
- Produces, from `ntp.js`: `NTP_DEFAULTS` gains `wallpaper: 'none'`, `uploadedAt: 0` and `...LOOK_DEFAULTS`.

- [ ] **Step 1: Write the failing tests** in `src/shared/wallpaper.test.js`, in the style of `colors.test.js`:
  - `six built-ins with unique ids, names, photographers and Unsplash pages`. Length is 6, ids are unique, and every `page` matches `^https://unsplash\.com/photos/`.
  - `the choice is none, upload or a known built-in`:
    - `wallpaperChoice('moon-wave') === 'moon-wave'`
    - `wallpaperChoice('upload') === 'upload'`
    - `'nope'`, `undefined` and `42` all give `'none'`
  - `defaults sit inside their ranges`. Every numeric key of `LOOK_DEFAULTS` is within `LOOK_RANGES`, and `typeof bend === 'boolean'`.
  - `look values are clamped and junk falls back to defaults`:
    - `normalizeLook({ dim: 2, blur: -5, frost: 'x', tint: NaN, bend: 'yes' })` deep-equals `{ dim: 0.8, blur: 0, frost: LOOK_DEFAULTS.frost, tint: LOOK_DEFAULTS.tint, bend: LOOK_DEFAULTS.bend }`
    - `normalizeLook({})` deep-equals `LOOK_DEFAULTS`
  - `built-in files live under /wallpapers`:
    - `builtinSrc('ocean-wave') === '/wallpapers/ocean-wave.webp'`
    - `thumbSrc('ocean-wave') === '/wallpapers/ocean-wave-thumb.webp'`
    - both give `null` for `'upload'` and `'nope'`
  - `uploads only shrink, keeping their shape`:
    - `fitWithin(6000, 4000)` → `{ width: 2560, height: 1707 }`
    - `fitWithin(5120, 2880)` → `{ width: 2560, height: 1440 }`
    - `fitWithin(1920, 1080)` → `{ width: 1920, height: 1080 }`
    - `fitWithin(3000, 6000)` → `{ width: 2560, height: 5120 }`
  - `the look becomes CSS variables`. `lookVars({ dim: 0.45, blur: 6, frost: 30, tint: 0, bend: false })` deep-equals `{ '--wall-dim': '0.45', '--wall-blur': '6px', '--glass-frost': '30px', '--glass-tint': '0' }`.
  - `new-tab prefs start with no wallpaper and the default look`. `withNtpDefaults({})` has `wallpaper === 'none'` and `uploadedAt === 0`, and every `LOOK_DEFAULTS` key equals its default.

- [ ] **Step 2: Run the tests and confirm they fail.**
  Run: `npm test`
  Expected: FAIL, because `./wallpaper.js` can't be found.

- [ ] **Step 3: Implement `src/shared/wallpaper.js`** with the interfaces above. Add `wallpaper: 'none', uploadedAt: 0, ...LOOK_DEFAULTS` to `NTP_DEFAULTS` in `ntp.js`, with a one-line comment.

- [ ] **Step 4: Run the tests and confirm they pass.**
  Run: `npm test`
  Expected: all tests pass, old and new.

---

### Task 2: Wallpaper layer, glass panels, built-in photos

**Files:**
- Create: `public/wallpapers/<id>.webp` and `<id>-thumb.webp` for the six ids in Task 1
- Create: `src/ui/wallStore.js`
- Create: `src/newtab/Wallpaper.jsx`
- Create: `src/newtab/wallpaper.css`
- Modify: `src/newtab/Home.jsx` (shell class, style, layer)
- Test: scratchpad `wall-look.mjs`, adapted from `C:/Users/user/AppData/Local/Temp/claude/s/644993128309/scratchpad/ntp-look.mjs`. It reuses that script's Playwright import path, Chromium 1228, the seeded day and `store`/`set` helpers. Copy that script to this session's scratchpad as `ntp-look.mjs` too, for the Task 4 regression run.

**Interfaces:**
- Consumes: `wallpaperChoice`, `normalizeLook`, `builtinSrc`, `lookVars` and `fitWithin` from Task 1.
- Produces, from `src/ui/wallStore.js` (browser only; DB `livingos`, store `wallpaper`, key `'upload'`):
  - `loadUpload(): Promise<Blob | null>`
  - `saveUpload(file: Blob): Promise<void>`. Runs `shrinkImage`, then replaces the stored Blob.
  - `shrinkImage(file: Blob, maxW = MAX_UPLOAD_WIDTH): Promise<Blob>`. Uses `createImageBitmap(file)`, which rejects for non-images; let that throw. Then `fitWithin`, then `OffscreenCanvas.convertToBlob({ type: 'image/webp', quality: 0.86 })`.
- Produces, from `src/newtab/Wallpaper.jsx`:
  - `useWallpaperSrc(choice, uploadedAt) → { src: string | null, missing: boolean }`:
    - a built-in gives `builtinSrc`
    - `'upload'` loads the Blob into an object URL, revoked on change and on unmount, and reloads when `uploadedAt` changes
    - `missing` is true when `'upload'` has no Blob
  - `Wallpaper({ src })`. Renders `<div className="wall" aria-hidden="true"><img …></div>`, where the `img` gets class `ready` on load. It also renders a hidden `<svg>` holding `<filter id="lg-bend">`.
- Home contract, which Task 3 builds on:
  - `look = { ...normalizeLook(ntp), ...preview }`, where `preview` is Home state with default `{}`
  - `walled = choice !== 'none' && !missing`
  - the shell is `<div className="shell ntp[ walled][ bend]" style={walled ? lookVars(look) : undefined}>`
  - `bend` is present only when `walled && look.bend`

- [ ] **Step 1: Fetch the photos.** For each id, download from `images.unsplash.com` into `public/wallpapers/`:
  - full size: `<base>?w=2560&fm=webp&q=78` saved as `<id>.webp`
  - thumbnail: `<base>?w=320&h=180&fit=crop&fm=webp&q=70` saved as `<id>-thumb.webp`

  The bases are:

  | id | base |
  |---|---|
  | `joshua-tree` | `https://images.unsplash.com/photo-1764889289957-242fc538a90c` |
  | `foggy-beach` | `https://images.unsplash.com/photo-1770439491997-33a02c3a08db` |
  | `moon-wave` | `https://images.unsplash.com/photo-1761108583840-14a7e1f870dc` |
  | `sintra-forest` | `https://images.unsplash.com/photo-1529923762146-216d5f67e57d` |
  | `ocean-wave` | `https://images.unsplash.com/photo-1474267119072-677dd7959e96` |
  | `monument-valley` | `https://images.unsplash.com/photo-1785974277796-5ec59dc6ba19` |

  Also put the bright test photo (`https://images.unsplash.com/photo-1539917049388-3d5e27fe7a42`, same full-size params) in the scratchpad only, as `test-bright.webp`.
  Check: 12 files in `public/wallpapers/`, each one starting with the `RIFF….WEBP` header. Full-size files should be under 900 KB each, and their total under 4 MB.

- [ ] **Step 2: Write the failing browser checks in `wall-look.mjs`.**
  - **Plain:** with default prefs, there's no `.wall`, the shell has no `walled` class, and the `.sched` computed `backdrop-filter` is `none`.
  - **Built-in:** set `ntp.wallpaper = 'moon-wave'` and reload. Then:
    - `.wall img.ready` has `naturalWidth >= 2000`
    - the shell has `walled` and `bend`
    - computed `backdrop-filter` contains `blur` for `.search-field`, `.daystats`, `.sched` and `.ntp-side`
    - `.search-drop`, once opened by typing, has a background alpha of at least 0.9
  - **Speed:** `.wall img.ready` appears within 800 ms of `DOMContentLoaded`.
  - **Look vars:** set `ntp.dim = 0.5` and reload. The shell's inline `--wall-dim` is `0.5`.
  - **Missing upload:** set `ntp.wallpaper = 'upload'` with an empty IndexedDB and reload. There's no `walled` class and no console errors.
  - **Other pages:** `#/plan`, `#/time` and `#/settings` have no `.wall`.
  - Screenshots: `w01-moon-wave.png` and `w02-plain.png`.

- [ ] **Step 3: Build and confirm the checks fail.**
  Run: `npm run build && node <scratchpad>/wall-look.mjs dist <scratchpad>/shots`
  Expected: the Built-in checks FAIL and Plain PASSES.

- [ ] **Step 4: Implement `wallStore.js`, `Wallpaper.jsx`, `wallpaper.css` and the Home wiring.**
  - `.wall`:
    - `position: fixed; inset: 0; z-index: -1`
    - the `img` uses `object-fit: cover`, starts at opacity 0, and fades to 1 over 240 ms on `.ready`. Under `prefers-reduced-motion` it shows at once.
    - `filter: blur(var(--wall-blur))`, scaled up slightly so blurred edges don't show
    - `::after` darkens it with `rgba(0,0,0,var(--wall-dim))`
  - Glass, on `.ntp.walled :is(.search-field, .daystats, .sched, .ntp-side)`:
    - background is rgba with `var(--glass-tint)` alpha
    - `backdrop-filter: blur(var(--glass-frost)) saturate(1.6)`
    - a thin bright top rim (inset highlight), a faint 1 px inner edge, and a soft drop shadow
    - radius 20 px, except the search field, which stays a 28 px pill
    - the schedule and side get inner padding and a bottom margin so their lower edge shows
    - the side column hugs its content, capped at the column height, and scrolls inside
  - `.ntp.walled.bend`: the same panels add `url(#lg-bend)` to `backdrop-filter`.
    - `lg-bend` is an `feImage` holding a data-URL SVG displacement map: neutral 50% grey in the middle, with red and green ramps near the edges, set to `preserveAspectRatio="none"`.
    - That map feeds an `feDisplacementMap` with a scale of about 20.
  - Opened search (field and `.search-drop`): a near-solid dark surface with alpha of at least 0.92.
  - Readability inside `.ntp.walled`:
    - `--ash` goes up to roughly `#a9a9b3`
    - hour lines become `rgba(255,255,255,0.08)`
    - `.icon-btn:hover` gets a translucent white background
    - `.ntp-hello` gets a faint text shadow
  - Import `wallpaper.css` from `Home.jsx`.

- [ ] **Step 5: Build and confirm all checks pass.**
  Run: the Step 3 command.
  Expected: every check PASSes with no page errors. Look at `w01-moon-wave.png`: the glass panels are visible, the rim is visible, and the text is readable.

---

### Task 3: Picker in Customize: tiles, upload, look sliders

**Files:**
- Create: `src/ui/Toggle.jsx`. Move `Toggle` out of `Customize.jsx` unchanged and export it.
- Create: `src/newtab/WallpaperPicker.jsx`
- Modify: `src/newtab/Customize.jsx`. Add a Background section at the top, accept an `onPreview` prop and pass it through, and import `Toggle`.
- Modify: `src/newtab/Home.jsx`. Add `preview` state, pass `onPreview` to `CustomizePanel`, and reset `preview` to `{}` when Customize closes.
- Modify: `src/newtab/wallpaper.css`, for tiles and sliders.
- Test: scratchpad `wall-look.mjs`, adding checks.

**Interfaces:**
- Consumes:
  - from Task 1: `WALLPAPERS`, `thumbSrc`, `wallpaperChoice`, `normalizeLook`, `LOOK_RANGES` and `LOOK_DEFAULTS`
  - from Task 2: `loadUpload` and `saveUpload`
  - from `ntp.js`: `saveNtp`
- Produces: `WallpaperPicker({ ntp, onPreview })`, where `onPreview(patch | null)` merges a patch into Home's `preview`, and `null` clears it.

**Picker layout:**
- A section label, "Background".
- A 3-column grid of 16:9 tiles, in this order:
  1. None
  2. Upload, with a plus icon
  3. your upload, only if `loadUpload()` returns a Blob
  4. the six built-ins, using their thumbnails
- The selected tile gets `aria-pressed="true"` and a ring.
- Built-in tiles have `aria-label={name}` and `title={`${name} · Photo by ${by}`}`.
- The Upload tile opens a hidden `<input type="file" accept="image/*">`. On a successful `saveUpload`, save `{ wallpaper: 'upload', uploadedAt: Date.now() }` and refresh the your-upload tile. On failure, show "Couldn't read that image." under the grid and save nothing. Clear the input's value afterwards, so the same file can be picked again.
- When the choice isn't `'none'`, show these controls:
  - Under a "Photo" label:
    - a Dim slider, displayed as a whole percent ("30%")
    - a Blur slider, displayed as "0 px"
  - Under a "Glass" label:
    - a Frost slider, displayed as "24 px"
    - a Tint slider, displayed as a percent
    - a Bend edges `Toggle`
  - A "Reset look" link, which calls `onPreview(null)` and `saveNtp(LOOK_DEFAULTS)`.
- Sliders are native `<input type="range">` using `LOOK_RANGES` as min and max:
  - step 0.01 for Dim and Tint
  - step 1 for Blur and Frost
  - while dragging (`onChange`, which React fires on every input), call `onPreview({ key: value })`
  - on `onPointerUp` and `onKeyUp`, call `saveNtp({ key: value })`
- The existing "Reset to default" link keeps working as is, because `NTP_DEFAULTS` now includes `wallpaper: 'none'`. It leaves the stored upload in place.

- [ ] **Step 1: Write the failing browser checks in `wall-look.mjs`.**
  - **Tiles:**
    - Open Customize. There are 8 tiles: None, Upload and the six built-ins.
    - Click the `Sintra forest` tile. Storage `ntp.wallpaper` becomes `'sintra-forest'` and `.wall img` loads.
    - Its `title` contains `Photo by Daniel Angele`.
  - **Huge upload:**
    - Generate a 6000×4000 PNG in the page (`OffscreenCanvas` with a gradient, as a Blob) and pass it through `setInputFiles` on the hidden input.
    - Storage `ntp.wallpaper` becomes `'upload'`, and there are now 9 tiles.
    - The stored Blob, read in the page from IndexedDB `livingos`/`wallpaper`/`upload`, decodes to 2560×1707.
    - After a reload, `.wall img` still loads.
  - **Replace while showing:**
    - Upload a 1200×800 solid-red PNG while the upload is current.
    - Without a reload, `.wall img` gets a new `src` and its `naturalWidth` is 1200.
  - **Bad file:**
    - Upload a buffer of text named `bad.png` with type `image/png`.
    - The message "Couldn't read that image." shows.
    - `ntp.wallpaper` and `uploadedAt` are unchanged.
  - **Slider live, save on release:**
    - Focus the Dim slider and fire `input` events with values 0.6 and then 0.7 through `page.evaluate`, using the native value setter plus an `input` event. After each one, the shell's `--wall-dim` follows and storage `ntp.dim` is unchanged.
    - Press `ArrowRight`, which triggers keyup. Storage `ntp.dim` becomes about 0.71.
    - Close Customize with Escape. `--wall-dim` stays at about 0.71.
  - **Reset look:** click it. Storage holds `LOOK_DEFAULTS` and `ntp.wallpaper` is unchanged.
  - **Reset to default:** click it. `ntp.wallpaper === 'none'`, there's no `.wall`, and reopening Customize still shows 9 tiles, because the upload is kept.
  - **Controls hidden:** with the choice `'none'`, there are no sliders in the panel.
  - Screenshot: `w03-customize.png`, with the panel open over the Sintra forest photo.

- [ ] **Step 2: Build and confirm the new checks fail.**
  Run: `npm run build && node <scratchpad>/wall-look.mjs dist <scratchpad>/shots`
  Expected: the Task 3 checks FAIL and the Task 2 checks still PASS.

- [ ] **Step 3: Implement** `Toggle.jsx`, `WallpaperPicker.jsx`, and the changes to Customize, Home and the CSS, as described above.
  - Tiles have a 10 px radius, and the selected one gets a 2 px `--paper` ring.
  - The None tile is plain `--ink` with the word "None".
  - The Upload tile has a dashed `--line` border and a lucide `Plus` icon.
  - The slider track is 2 px in `--line`, filled in `--paper`, with a 14 px `--paper` thumb.
  - The value sits right-aligned in `.num` style.

- [ ] **Step 4: Build and confirm all checks pass.**
  Run: the Step 2 command.
  Expected: every Task 2 and Task 3 check PASSes, with no page errors.

---

### Task 4: Tune defaults for readability; check Bend edges cost; regression

**Files:**
- Modify: `src/shared/wallpaper.js` (`LOOK_DEFAULTS`) and `src/newtab/wallpaper.css` (glass and text values), as the measurements require.
- Test: scratchpad `wall-tune.mjs`, plus a rerun of `wall-look.mjs` and the copied `ntp-look.mjs`.

**Interfaces:**
- Consumes: everything above.
- Produces: final `LOOK_DEFAULTS`. Unit tests reference `LOOK_DEFAULTS` by name, so they need no edits.

- [ ] **Step 1: Write `wall-tune.mjs`.** For each of the six built-ins, plus `test-bright.webp` (shown by storing it as the upload through the hidden file input), at the current defaults:
  1. Take screenshot A.
  2. Inject `.ntp * { color: transparent !important; text-shadow: none !important; caret-color: transparent !important } .ntp svg { visibility: hidden !important }` and take screenshot B, which shows the background only.
  3. In the page, decode B into an `OffscreenCanvas`.
  4. For each element matching `.top-date, .ntp-hello, .ds-num, .ds-label, .sched-status, .sched-hour-label, .side-head h2, .dl-title` (`.evt` is skipped because it has its own surface):
     - take the 90th-percentile relative luminance of B's pixels inside the element's box
     - compute the WCAG contrast against the element's computed `color`
     - it passes at 4.5 or more, or 3 or more where the font size is 24 px or larger
  5. Print a table of photo × element: min contrast and PASS/FAIL.
  6. Save A as `t-<id>.png`.
  7. Repeat with `tint: 0` for a Clear look, saved as `t-<id>-clear.png`. Report these but don't require them to pass.

- [ ] **Step 2: Run it and confirm it reports.**
  Run: `npm run build && node <scratchpad>/wall-tune.mjs dist <scratchpad>/tune`
  Expected: a full table. Some FAILs are expected at the starting defaults, especially on `test-bright`.

- [ ] **Step 3: Tune.** Adjust these, one at a time, rebuilding and rerunning until every default-look row PASSes on all seven photos:
  - `LOOK_DEFAULTS.dim`, `.tint` and `.frost`
  - the walled `--ash`, the hour line, and the greeting shadow in `wallpaper.css`

  Keep `dim` as low as possible so the photos still show. Look at the screenshots each round.

- [ ] **Step 4: Measure what Bend edges costs.** In `wall-tune.mjs`, add a run on `moon-wave` at the defaults:
  - scroll `.sched-scroll` by 4 px per animation frame for 2 s and record the frame gaps from `requestAnimationFrame`
  - do it once with `bend: true` and once with `bend: false`
  - print both p95 values

  If p95 with bend is more than 1.5 × the value without it and over 20 ms, set `LOOK_DEFAULTS.bend = false`.
  Expected: both p95 values are printed, and the decision is written in the final report.

- [ ] **Step 5: Run the regression.**
  Run: `npm test && node <scratchpad>/wall-look.mjs dist <scratchpad>/shots && node <scratchpad>/ntp-look.mjs dist <scratchpad>/shots-plain`
  Expected:
  - all unit tests pass
  - every wall check passes
  - all of `ntp-look.mjs`'s checks pass, confirming the page with no wallpaper is unchanged
  - no page errors in any run
