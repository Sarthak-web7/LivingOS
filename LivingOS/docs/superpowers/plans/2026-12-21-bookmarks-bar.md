# Bookmarks Bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a glass, Dynamic-Island-style bookmarks bar to the top of the new tab. It shows the user's real Chrome bookmarks and has folder dropdowns, a right-click menu, edit, delete with undo, and drag and drop. It also adds a way to remove the uploaded wallpaper.

**Architecture:**
- A pure module (`src/shared/bookmarks.js`) holds every decision that can be tested in Node: the tree model, URL rules, open targets, overflow fitting, drop zones and places, and menu contents.
- A thin Chrome layer (`src/ui/bookmarkStore.js`, alongside `wallStore.js`) wraps `chrome.bookmarks`, `chrome.tabs` and `chrome.windows`. It also provides a live-tree hook.
- `BookmarksBar` renders the island on Home and owns the UI state: the open dropdown, the context menu, the dialog and the undo toast.
- Dropdowns and the context menu are portalled `Popover`s, which now take a `style` prop so they can carry the glass CSS variables.

**Tech Stack:** React 19, Vite 8, plain CSS, lucide-react, Chrome MV3 (`bookmarks`, `tabs`, `windows`), IndexedDB, `node --test`. Browser checks use Playwright-core with Chromium 1228.

**Spec:** `docs/superpowers/specs/2026-12-21-bookmarks-bar-design.md`

## Global Constraints

- **Where it shows:** only on Home (`src/newtab/Home.jsx`). Planner, Time, Settings, the popup and the gate don't change. With `ntp.bookmarks: false`, Home must render exactly as it does today.
- **Data:** the user's real Chrome bookmarks. The folder IDs are `'1'` (bar), `'2'` (Other) and `'3'` (Mobile). Other and Mobile show only when they aren't empty. Bookmarks never go into `chrome.storage`.
- **Island:**
  - joined to the window's top edge (`top: 0`), 36 px tall, with bottom corners at 16 px and square top corners
  - centred, hugging its content, and capped at the shell's content width
  - its row height is reserved from the first frame
  - 16 px gap above the date row
- **Glass:** the island and the dropdowns use the same glass as the dashboard panels, driven by `--glass-frost` and `--glass-tint`. The dropdowns use a darker tint than the island. With no wallpaper, the island looks like `.search-field` (`#18181b` with the hairline border).
- **Dropdown:**
  - hangs from the island's bottom edge, with its left edge at the slot's left edge
  - `width = max(slot width, 180px)`
  - shifts left to stay on screen
  - `max-height: 70vh`, and the list scrolls
  - subfolders drill in place, with no flyouts
- **Pinned numbers:**
  - `MIN_DROP_WIDTH = 180`
  - `OPEN_ALL_ASK = 15` (ask when there are more than 15)
  - `HOVER_OPEN_MS = 500`
  - `UNDO_MS = 6000`
  - item titles cut off with an ellipsis at 160 px
  - favicons 16 px
  - item text in Inter 13 px
- **Open targets:**
  - Click opens here: `location.assign` for http(s), `chrome.tabs.update` for everything else.
  - Ctrl, Cmd or middle click opens a background tab.
  - Shift-click opens a new window.
  - Bookmarks ignore `ntp.newTab`.
- **Copy, verbatim:**
  - Customize toggle: "Bookmarks bar", with the note "Your Chrome bookmarks, across the top."
  - Empty bar: "Add bookmark"
  - Empty folder: "Empty"
  - Bookmarklet tooltip: "Runs on a web page"
  - Toast: "Deleted ‘{title}’" with the button "Undo"
  - Open-all confirm: "Open {n} tabs?"
  - Wallpaper remove button label: "Remove your photo"
  - Menu labels as listed in Task 1.
- **Style:** UI copy is in normal case with no all-caps, and as few words as possible. Icons are lucide at `strokeWidth={1.5}`. Use the existing tokens (`--r-row`, `--fast`, `--ease`, `--paper`, `--ash`).
- **Contrast:** every island label and dropdown row passes the WCAG check on all six built-in photos at the default look.
- **No commits.** The user commits their own work.
- **Line endings:** source files mix CRLF and LF, so normalise line endings when matching exact text in edits.

## Review Focus

1. **Huge bar or very long titles** (200 bookmarks, 300-character titles). Expect one row, the rest in », the » dropdown scrolling, and no horizontal page scroll. Test in Task 2.
2. **Bookmarks changed elsewhere while the tab is open** (another window, sync, an import), including deleting the folder whose dropdown is open. Expect a live update, the dropdown closing quietly, and no console errors. Test in Task 3.
3. **Dragging a folder into itself or its own subfolder.** Expect it refused with no move and no console error. Test in Task 5.
4. **Non-web bookmarks** (`chrome://…`, `chrome-extension://…`, `file://…`, `javascript:…`). The first three open through `tabs.update`. Bookmarklets show greyed out and do nothing. Test in Task 2.
5. **Narrow window, or a folder near the right edge.** Expect the dropdown to stay fully on screen and stay at least 180 px wide. Test in Task 3.

---

### Task 1: Bookmark model (pure) and the pref

**Files:**
- Create: `src/shared/bookmarks.js`
- Modify: `src/shared/ntp.js` (`NTP_DEFAULTS` gains `bookmarks: true`, commented "the bookmarks bar across the top")
- Test: `src/shared/bookmarks.test.js`

**Interfaces:**
- Produces, from `src/shared/bookmarks.js`. "Node" means a `chrome.bookmarks.BookmarkTreeNode`.
  - Constants: `BAR_ID='1'`, `OTHER_ID='2'`, `MOBILE_ID='3'`, `MIN_DROP_WIDTH=180`, `OPEN_ALL_ASK=15`, `HOVER_OPEN_MS=500`, `UNDO_MS=6000`
  - `isFolder(node) -> boolean`: true when the node has no `url`
  - `isPermanent(node) -> boolean`: true when the id is `0`, `1`, `2` or `3`, or `node.unmodifiable` is set
  - `barModel(tree) -> { bar: Node[], other: Node|null, mobile: Node|null }`
  - `findNode(tree, id) -> Node|null`
  - `isInside(tree, id, ancestorId) -> boolean`: true when `id === ancestorId` or `id` sits under it
  - `isBookmarklet(url) -> boolean`
  - `normalizeUrl(text) -> string|null`
  - `openWhere({ button, ctrlKey, metaKey, shiftKey }) -> 'here'|'tab'|'window'`
  - `fitCount(widths: number[], room: number, gap: number, moreWidth: number) -> number`
  - `dropZone(pos, start, size, folder: boolean) -> 'before'|'into'|'after'`
  - `dropPlace(node, zone) -> { parentId: string, index?: number }`: `index` uses Chrome's before-removal numbering, so it can be passed straight to `chrome.bookmarks.move`
  - `canDrop(tree, dragId, place) -> boolean`
  - `directBookmarks(folder) -> Node[]`: the folder's own bookmarks, without subfolders or bookmarklets
  - `menuFor(node|null) -> ({ id, label, disabled? } | { sep: true })[]`
  - `snapshot(node) -> Snap`, where `Snap = { title, url? } | { title, children: Snap[] }`
  - `dropTitle(text, url) -> string`

- [ ] **Step 1: Write the failing tests**

Fixture, at the top of the test file:
```js
const uni = { id: '11', parentId: '1', index: 1, title: 'Uni', children: [
  { id: '20', parentId: '11', index: 0, title: 'Week 6', url: 'https://a.com/' },
  { id: '21', parentId: '11', index: 1, title: 'Assignments', children: [{ id: '30', parentId: '21', index: 0, title: 'Pset', url: 'https://b.com/' }] },
  { id: '22', parentId: '11', index: 2, title: 'Run', url: 'javascript:alert(1)' },
] }
const cs50 = { id: '10', parentId: '1', index: 0, title: 'CS50', url: 'https://cs50.harvard.edu/' }
const tree = [{ id: '0', children: [
  { id: '1', title: 'Bookmarks bar', children: [cs50, uni] },
  { id: '2', title: 'Other bookmarks', children: [] },
  { id: '3', title: 'Mobile bookmarks', children: [{ id: '40', parentId: '3', index: 0, title: 'Phone', url: 'https://c.com/' }] },
] }]
const ids = (items) => items.filter((i) => !i.sep).map((i) => i.id)
```

Tests (`node:test` plus `assert/strict`, as in `wallpaper.test.js`):
- `'the bar model: bar items, Other and Mobile only when they hold something'`
  - `barModel(tree).bar.map(n => n.id)` deep-equals `['10','11']`
  - `.other === null`
  - `.mobile.id === '3'`
  - `barModel([])` and `barModel(undefined)` deep-equal `{ bar: [], other: null, mobile: null }`
- `'finding nodes and ancestry'`
  - `findNode(tree,'30').title === 'Pset'`
  - `findNode(tree,'99') === null`
  - `isInside(tree,'30','11')` is true
  - `isInside(tree,'11','11')` is true
  - `isInside(tree,'10','11')` is false
- `'URLs: https added, junk refused'`
  - `normalizeUrl('cs50.harvard.edu') === 'https://cs50.harvard.edu/'`
  - `normalizeUrl(' http://x.com ') === 'http://x.com/'`
  - `normalizeUrl('localhost:3000') === 'https://localhost:3000/'`
  - `normalizeUrl('chrome://bookmarks') === 'chrome://bookmarks'`
  - `normalizeUrl('javascript:void(0)') === 'javascript:void(0)'`
  - `normalizeUrl('not a url') === null`
  - `normalizeUrl('notes') === null`
  - `normalizeUrl('') === null`
- `'bookmarklets'`
  - true for `'javascript:alert(1)'` and `'JavaScript:x'`
  - false for `'https://a.com'` and `undefined`
- `'where a click opens'`
  - `{button:0}` gives `'here'`
  - `{button:1}` gives `'tab'`
  - `{button:0, ctrlKey:true}` gives `'tab'`
  - `{button:0, metaKey:true}` gives `'tab'`
  - `{button:0, shiftKey:true}` gives `'window'`
  - `{button:0, ctrlKey:true, shiftKey:true}` gives `'tab'`
- `'overflow fitting'`
  - `fitCount([100,100,100], 400, 4, 28) === 3`
  - `fitCount([100,100,100], 250, 4, 28) === 2`
  - `fitCount([300], 200, 4, 28) === 0`
  - `fitCount([], 100, 4, 28) === 0`
- `'drop zones: halves for bookmarks, quarters for folders'`
  - `dropZone(10,0,100,false)` gives `'before'`
  - `dropZone(60,0,100,false)` gives `'after'`
  - `dropZone(10,0,100,true)` gives `'before'`
  - `dropZone(25,0,100,true)` gives `'into'`
  - `dropZone(75,0,100,true)` gives `'into'`
  - `dropZone(90,0,100,true)` gives `'after'`
- `'drop places and refusals'`
  - `dropPlace(uni,'into')` deep-equals `{ parentId:'11' }`
  - `dropPlace(cs50,'before')` deep-equals `{ parentId:'1', index:0 }`
  - `dropPlace(cs50,'after')` deep-equals `{ parentId:'1', index:1 }`
  - `canDrop(tree,'11',{parentId:'21'})` is false
  - `canDrop(tree,'11',{parentId:'11'})` is false
  - `canDrop(tree,'10',{parentId:'11'})` is true
  - `canDrop(tree,'2',{parentId:'1'})` is false
  - `canDrop(tree,'10',{parentId:'99'})` is false
- `'menus'`
  - `ids(menuFor(cs50))` deep-equals `['open-tab','open-window','edit','copy','delete','add','add-folder']`
  - `menuFor(uni)[0]` deep-equals `{ id:'open-all', label:'Open all (1)' }`
  - `ids(menuFor(uni))` deep-equals `['open-all','open-all-window','rename','delete','add','add-folder']`
  - `ids(menuFor(tree[0].children[1]))` deep-equals `['open-all','open-all-window','add','add-folder']`, and its open-all item has `disabled: true`
  - `ids(menuFor(null))` deep-equals `['add','add-folder','manager']`
  - for the bookmarklet node `uni.children[2]`, the open-tab and open-window items are `disabled: true`
  - labels, verbatim: `'Open in new tab'`, `'Open in new window'`, `'Edit…'`, `'Copy link'`, `'Delete'`, `'Add bookmark…'`, `'Add folder…'`, `'Open all in new window'`, `'Rename…'`, `'Bookmark manager'`
- `'snapshot keeps the whole subtree for undo'`: `snapshot(uni)` deep-equals `{ title:'Uni', children:[{ title:'Week 6', url:'https://a.com/' }, { title:'Assignments', children:[{ title:'Pset', url:'https://b.com/' }] }, { title:'Run', url:'javascript:alert(1)' }] }`
- `'own bookmarks only, for open all'`: `directBookmarks(uni).map(n => n.id)` deep-equals `['20']`
- `'dropped link titles'`
  - `dropTitle('', 'https://www.example.com/a') === 'example.com'`
  - `dropTitle(' Hello ', 'https://x.com') === 'Hello'`
- `'the pref defaults on'`
  - `withNtpDefaults({}).bookmarks === true`
  - `withNtpDefaults({ bookmarks: false }).bookmarks === false`

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npm test` from `LivingOS/`.
Expected: `bookmarks.test.js` fails on a missing module or export. The other suites pass.

- [ ] **Step 3: Implement `src/shared/bookmarks.js` and the pref**

Rules the tests don't fully pin down:
- `normalizeUrl`:
  1. Trim the text.
  2. If it matches `/^[a-z][\w+.-]*:\d+(\/|$)/i` (host:port), prefix `https://`.
  3. Otherwise, if it has a scheme (`/^[a-z][\w+.-]*:/i`), return `new URL(t).href`.
  4. Otherwise, if it has no spaces and contains a dot, return `new URL('https://' + t).href`.
  5. Otherwise, and on any parse error, return `null`.
- `fitCount`:
  - If everything fits (sum of the widths, plus `gap` between items, is at most `room`), return the full count.
  - Otherwise return the largest `k` where the first `k` widths, their gaps, plus `gap + moreWidth` fit in `room`.
- `dropZone`:
  - For folders: below `start + size/4` gives `'before'`, above `start + 3*size/4` gives `'after'`, and anything else gives `'into'`, boundaries included.
  - For bookmarks: below `start + size/2` gives `'before'`, and anything else gives `'after'`.
- `canDrop` is false when:
  - the dragged node is missing or permanent
  - the target parent is missing or isn't a folder
  - `isInside(tree, place.parentId, dragId)`
- `menuFor`:
  - Put `{sep:true}` between the open group, the edit group and the add group.
  - Permanent folders lose Rename and Delete.
  - Managed (`unmodifiable`) nodes also lose Edit, Delete and Rename.
- `dropTitle`: use the trimmed text if there is any, otherwise `hostOf(url)` from `sites.js`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test`
Expected: everything passes, including the 14 new tests.

---

### Task 2: The island on Home (live tree, items, overflow, opening, toggle, glass)

**Files:**
- Create: `src/ui/bookmarkStore.js`, `src/newtab/BookmarksBar.jsx`, `src/newtab/bookmarks.css`
- Modify:
  - `src/shared/sites.js`: add `pageFaviconUrl(pageUrl, size)`
  - `src/ui/Favicon.jsx`: an optional `url` prop. When it's given, use `pageFaviconUrl` and take the fallback letter from `hostOf(url)`.
  - `src/newtab/Home.jsx`: render the bar and track `bmBusy`
  - `src/newtab/Customize.jsx`: the toggle
  - `src/newtab/ntp.css`: reserve the row and adjust the shell padding
  - `src/newtab/wallpaper.css`: add `.bm-island` to the shared glass selector
- Test: browser checks in the session scratchpad, `bm-look.mjs`, section `t2`

**Interfaces:**
- Consumes: everything Task 1 produces.
- Produces, from `src/ui/bookmarkStore.js`:
  - `useBookmarkTree() -> Node[] | null`: calls `getTree()` on mount and again on `onCreated`, `onRemoved`, `onChanged`, `onMoved`, `onChildrenReordered` and `onImportEnded`, and removes its listeners on unmount
  - `openUrl(url, where: 'here'|'tab'|'window') -> Promise<void>`: `'tab'` is `chrome.tabs.create({ url, active: false })`, and `'window'` is `chrome.windows.create({ url })`
  - `openAll(urls: string[], where: 'tab'|'window') -> Promise<void>`: `'window'` opens one window holding all of them
  - `addBookmark({ parentId, index, title, url })`, `addFolder({ parentId, index, title })`, `updateNode(id, changes)`, `moveNode(id, place)`
  - `removeNode(node) -> Promise<{ snap, parentId, index }>`: uses `removeTree` for folders and `remove` for bookmarks
  - `restoreNode({ snap, parentId, index }) -> Promise<void>`: rebuilds the subtree in order
- Produces, from `BookmarksBar.jsx`: `BookmarksBar({ walled: boolean, look: object, onBusy: (busy: boolean) => void })`. `look` is `normalizeLook` plus the preview, and the bar passes `lookVars(look)` to its portals.
- Produces the class names later tasks use:
  - `.bm-row`, the reserved row
  - `.bm-island`
  - `.bm-item`, a button with `data-id`, also `.folder` for folders
  - `.bm-more`, the » button
  - `.bm-split`, the divider before Other and Mobile

- [ ] **Step 1: Write the failing browser checks**

Set up the harness:
- Copy the launch prelude from `C:/Users/user/AppData/Local/Temp/claude/s/719318989125/scratchpad/wall-look.mjs` (lines 1-87: the persistent context, `check`, `set`, the seeded settings and day) into this session's scratchpad as `bm-look.mjs`. Keep the `ONLY` env switch.
- Fill in bookmarks through `sw.evaluate(() => chrome.bookmarks.create(…))`:
  - In the bar: `CS50` (`https://cs50.harvard.edu/`), folder `Uni` holding `Week 6`, folder `Assignments` (holding 5 bookmarks) and bookmarklet `Run`, folder `Reading` holding 16 bookmarks, a bookmark with an empty title (`https://github.com/`), `Extensions page` (`chrome-extension://<id>/popup.html`), and `Run me` (`javascript:alert(1)`).
  - Then 30 bookmarks titled `Long title number N — ` repeated to about 120 characters.
  - In Other: 2 bookmarks.

Checks (section `t2`, at 1440×900, no wallpaper first):
- `.bm-island` exists. Its `getBoundingClientRect().top === 0`, `height === 36`, and computed `borderBottomLeftRadius === '16px'` and `borderTopLeftRadius === '0px'`.
- `.top` sits 16 px (±1) below the island's bottom.
- Layout shift: an `addInitScript` records `.top`'s `top` at its first paint (MutationObserver plus rAF). It equals the value 1 s later.
- The first island item labels, in order, start with `['CS50','Uni','Reading']`. The empty-title item has a `<img>` and no text, and its `title` attribute contains `github.com`.
- `.bm-more` is visible.
- `document.scrollingElement.scrollWidth <= innerWidth`.
- The island's width is no more than the `.top` row's width.
- `.bm-split` is visible, and an item named `Other bookmarks` is to its right. After removing both Other children through the API, the `Other bookmarks` item disappears within 1 s.
- `Run me` has `aria-disabled="true"` and `title="Runs on a web page"`. Clicking it doesn't change `page.url()`.
- Ctrl-click on `CS50` creates a new page whose URL starts with `https://cs50.harvard.edu`, and the original page's URL is unchanged.
- Shift-click on `CS50` opens a new window, so `ctx.pages().length` goes up and `chrome.windows.getAll()` returns 2 or more.
- Plain click on `Extensions page` makes the page URL end with `/popup.html`. That's the `tabs.update` path. Go back to the new tab afterwards.
- With the wallpaper set to `moon-wave`, `.bm-island`'s computed `backdropFilter` contains `blur`.
- Customize, with the toggle labelled `Bookmarks bar` off: `.bm-row` count is 0, and `.top`'s top equals `24` (today's padding).

- [ ] **Step 2: Run the checks and confirm they fail**

Run: `npm run build` in `LivingOS/`, then from the scratchpad run `ONLY=t2 node bm-look.mjs "<app>/dist" shots-t2`.
Expected: FAIL on `.bm-island exists` and the checks after it.

- [ ] **Step 3: Implement the store, favicons and bar**

- **Layout:**
  - `.bm-row` is the shell's first child after `<Wallpaper>`: `height: 36px`, `margin-bottom: 16px`, `display: flex`, `justify-content: center`.
  - The shell gets the `with-bar` class, which sets `padding-top: 0`. Keep `.shell.ntp`'s other padding.
- **Overflow:**
  - A `ResizeObserver` on `.bm-row` measures each item's width once per tree change, by rendering all items with `visibility: hidden` for that one measuring pass.
  - Then call `fitCount(widths, rowWidth - fixedWidth, 2, moreWidth)`. `fixedWidth` is the island padding, plus Other and Mobile and the divider when they're shown.
- **Items:** use the classes above, an `<Favicon url size={16}>` or lucide `Folder`, and the title in a span with `max-width: 160px` and ellipsis.
- **Pointer handling:**
  - `onClick` and `onAuxClick` (button 1) call `openUrl(url, openWhere(e))`.
  - Middle click uses `onMouseDown` with `preventDefault`, so there's no autoscroll.
- **Bookmarklets:** `aria-disabled="true"`, the tooltip "Runs on a web page", and they don't respond to clicks.
- **Home:**
  - Render `{ntp.bookmarks && <BookmarksBar walled={walled} look={look} onBusy={setBmBusy} />}`.
  - `busy` gains `bmBusy`.
- **Customize:** add the toggle first in "On the page", with the label and note from Global Constraints.
- **Glass:**
  - In `wallpaper.css`, add `.bm-island` to the `:is(...)` glass rule, and to the `.bend` rule as well.
  - In the plain look in `bookmarks.css`, give `.bm-island` the same background and border as `.search-field`.
  - Item hover is `rgba(255,255,255,0.1)` when walled and `var(--graphite)` when plain.

- [ ] **Step 4: Run the checks and the unit tests, and confirm they pass**

Run: `npm test && npm run build`, then `ONLY=t2 node bm-look.mjs …`.
Expected: all `t2` checks PASS, with no console errors.

---

### Task 3: Folder dropdowns (drill in, width rule, hover switch, keyboard, glass)

**Files:**
- Create: `src/newtab/BookmarkMenu.jsx`
- Modify:
  - `src/ui/Popover.jsx`: an optional `style` prop, merged under `left`, `top` and `opacity`
  - `src/newtab/BookmarksBar.jsx`: open state, hover switching, `onBusy`
  - `src/newtab/bookmarks.css`
  - `src/newtab/wallpaper.css`: add `.bm-pop.walled` to the glass rule
- Test: `bm-look.mjs`, section `t3`

**Interfaces:**
- Consumes: `useBookmarkTree`, `openUrl`, `findNode`, `isFolder`, `isBookmarklet`, `openWhere` and `MIN_DROP_WIDTH`.
- Produces: `BookmarkMenu({ tree, folderId: string, items?: Node[], anchor: Element, gap: number, width: number, walled: boolean, vars: object, onClose: () => void, onContext?: (node, rect) => void, dragProps?: (node) => object })`.
  - `items` replaces the folder's children for the » dropdown.
  - `onContext` and `dragProps` are filled in by Tasks 4 and 5.
- Produces class names: `.bm-pop`, the popover element, plus `.walled`; `.bm-row-item`, a row button with `data-id`; `.bm-back`, the back row; `.bm-empty`.

- [ ] **Step 1: Write the failing checks (section `t3`, plain, then on `moon-wave`)**

- **Opening Uni:**
  - Click `Uni`. `.bm-pop` is visible.
  - Its rect's `left` equals the `Uni` item's `left` (±1), and its `top` equals `.bm-island`'s `bottom` (±1).
  - Its `width === Math.max(uniWidth, 180)` (±1).
- **Rows:** in order, `['Week 6','Assignments','Run']`. `Assignments` contains an svg chevron. `Run` has `aria-disabled="true"`.
- **Drilling in:**
  - Click `Assignments`. `.bm-back` reads `Assignments`, there are 5 rows, and the `.bm-pop` `left` is unchanged.
  - Click `.bm-back`. You're back on the 3 Uni rows.
- **Keyboard:**
  - Focus `Uni`, then press Enter. The dropdown opens with the first row focused.
  - ArrowDown, then ArrowRight on `Assignments`, drills in. ArrowLeft goes back.
  - Escape closes it, and `document.activeElement` is the `Uni` item.
- **Hover switching:** with Uni open, `page.hover` over `Reading`. `.bm-pop` now lists Reading's rows, and only one `.bm-pop` exists.
- **Not busy-free:** with a dropdown open, `page.keyboard.type('x')` doesn't focus `.search-input`.
- **Opening a row:**
  - Ctrl-click the `Week 6` row opens a new page, and the dropdown stays open.
  - A plain click on a row navigates. Go back afterwards.
- **» dropdown:** opens with the hidden long-title items, is at least 180 px wide, and its scroll height is greater than its client height. It scrolls, and `max-height` is no more than 70 % of `innerHeight`.
- **Narrow window:** at a 800×700 viewport, open the last visible folder or `.bm-more`. `rect.right <= innerWidth` and `rect.left >= 0`.
- **Live removal:** with Uni open, remove Uni through `chrome.bookmarks.removeTree`. `.bm-pop` count goes to 0 within 1 s, with no console errors.
- **Empty folder:** create an empty folder `Empty folder` on the bar and open it. `.bm-empty` reads `Empty`.
- **Glass (walled):** `.bm-pop`'s `backdropFilter` contains `blur`, and the alpha of its background is greater than the island's.

- [ ] **Step 2: Run the checks and confirm they fail**

Run: `npm run build`, then `ONLY=t3 node bm-look.mjs …`.
Expected: FAIL from `.bm-pop is visible` onward.

- [ ] **Step 3: Implement the dropdown**

- **Position and width:**
  - `anchor` is the slot element, and `gap = island.bottom - slot.bottom`. `Popover`'s own clamping keeps it on screen.
  - `width = Math.max(slot.offsetWidth, MIN_DROP_WIDTH)`, set on the inner list.
- **Drill state:** a stack of folder ids inside `BookmarkMenu`. It resets when `folderId` changes.
- **Live tree:** if `findNode(tree, top of the stack)` is null, pop the stack. If the stack root is gone, call `onClose`.
- **Rows:**
  - About 32 px tall, with a 16 px favicon and the title on one line with ellipsis.
  - Subfolders show lucide `Folder`, the name, and a muted `ChevronRight`.
  - The back row is `ChevronLeft` plus the current folder's name.
- **Keyboard:** roving focus with Up and Down. Right or Enter on a folder drills in. Left or Backspace goes back. Escape is handled by Popover's `onClose`, and the bar puts focus back on the slot.
- **Bar state:**
  - `open = { id, anchorEl } | null`.
  - Clicking the open slot closes it.
  - `onPointerEnter` on another folder, `.bm-more` or Other/Mobile slot switches to it, but only while something is open.
  - Call `onBusy(Boolean(open || menu || dialog))` from an effect.
- **Glass:**
  - `.bm-pop.walled` reads `--glass-frost` from `vars`. Its tint is `calc(var(--glass-tint) + 0.15)`, capped by `min(…, 0.85)`.
  - Its top corners are 0 and its bottom corners 14 px.
  - The plain look is `rgba(24,24,27,0.88)` with `backdrop-filter: blur(24px)`.

- [ ] **Step 4: Run the checks and confirm they pass**

Run: `npm run build && ONLY=t2,t3 node bm-look.mjs …`
Expected: all `t2` and `t3` checks PASS.

---

### Task 4: Right-click menu, add/edit dialog, delete with undo, open all

**Files:**
- Create: `src/newtab/BookmarkDialog.jsx`, `src/ui/Toast.jsx`
- Modify: `src/newtab/BookmarksBar.jsx`, `src/newtab/BookmarkMenu.jsx` (wire `onContext`), `src/newtab/bookmarks.css`
- Test: `bm-look.mjs`, section `t4`

**Interfaces:**
- Consumes: `menuFor`, `directBookmarks`, `normalizeUrl`, `OPEN_ALL_ASK`, `UNDO_MS`, and every write in `bookmarkStore`.
- Produces:
  - `BookmarkDialog({ mode: 'add'|'add-folder'|'edit'|'rename'|'open-all', node?, place?: { parentId, index? }, count?, onOpen?, onClose })`, using the shared `Dialog`
  - `Toast({ message: string, action?: string, onAction?: () => void, ms: number, onDone: () => void })`, fixed at the bottom centre with `role="status"`
  - The context menu is a `Popover` anchored at `new DOMRect(x, y, 0, 0)`, with class `.bm-ctx` and rows `.bm-ctx-item` carrying `data-id`.

- [ ] **Step 1: Write the failing checks (section `t4`)**

- **Menu contents:** right-click `CS50`. The `.bm-ctx-item` texts equal `['Open in new tab','Open in new window','Edit…','Copy link','Delete','Add bookmark…','Add folder…']`.
- **Edit:**
  - The dialog's Name field equals `CS50` and URL equals `https://cs50.harvard.edu/`.
  - Set Name to `CS50x`, then Save. `chrome.bookmarks.get(id)[0].title === 'CS50x'`, and the island shows `CS50x`.
- **Add bookmark from an item:**
  - Right-click `CS50x`, choose Add bookmark…, enter Name `Example` and URL `not a url`. Save is disabled.
  - Change the URL to `example.org`, then Save. A new node with `url === 'https://example.org/'` sits at index `cs50.index + 1` in folder `1`.
- **Add folder from empty space:** right-click empty island space, choose Add folder…, Name `New`, Save. The last child of `1` is a folder titled `New`.
- **Rename:** right-click `New`, choose Rename…, enter `Later`. Its title is `Later`.
- **Delete and undo a bookmark:**
  - Right-click `CS50x`, then Delete. It's gone from the API.
  - `.toast` reads `Deleted ‘CS50x’` with an `Undo` button. Clicking Undo restores the title and URL at the same index.
- **Delete and undo a folder:**
  - Delete `Uni` (rebuilt in `t3` setup if needed) and Undo.
  - `Uni` is back with 3 children, and `Assignments` is back with 5.
- **Toast timing:** it's gone after 6.5 s without action.
- **Open all, with confirm:**
  - Open all on `Reading` (16 bookmarks) opens a dialog titled `Open 16 tabs?`.
  - Cancel opens no pages.
  - Repeating it and confirming adds 16 pages.
- **Permanent folder:** the menu on `Other bookmarks` (re-add one child first) has no `Rename…` or `Delete`.
- **Bookmark manager:** the menu on empty space ends with `Bookmark manager`. Clicking it opens a page whose URL starts with `chrome://bookmarks`.
- **Keyboard:** focus `CS50x` (after Undo) and press Shift+F10. `.bm-ctx` appears near the item's rect, within 40 px.
- **Inside a dropdown:** right-click on a row inside the Uni dropdown shows the menu. Delete removes the row, and the dropdown stays open showing 2 rows.
- **Empty bar:** with every bar child moved to Other through the API, the island shows a button `Add bookmark` that opens the add dialog. Move them back afterwards.

- [ ] **Step 2: Run the checks and confirm they fail**

Run: `npm run build && ONLY=t4 node bm-look.mjs …`
Expected: FAIL from `.bm-ctx-item` onward.

- [ ] **Step 3: Implement the menu, dialog and toast**

- **Opening the menu:**
  - `onContextMenu` on items, rows and the island background calls `preventDefault()`, then opens `.bm-ctx` at `(e.clientX, e.clientY)`.
  - For keyboard-fired events, where `clientX` and `clientY` are 0, use the target's rect instead.
- **Menu actions:**
  - `copy` uses `navigator.clipboard.writeText(url)`.
  - `manager` uses `chrome.tabs.create({ url: 'chrome://bookmarks' })`.
- **Open all:** when `directBookmarks(folder).length > OPEN_ALL_ASK`, open the dialog in `mode 'open-all'` with the title `Open ${n} tabs?` and the buttons Cancel and Open.
- **Where "Add" puts things:**
  - From an item: `{ parentId: node.parentId, index: node.index + 1 }`.
  - From empty space in the island: `{ parentId: BAR_ID }`.
  - From empty space in a dropdown: `{ parentId: <that folder> }`.
- **Delete:** `removeNode` keeps its result in toast state. Undo calls `restoreNode`. A new delete replaces the toast.
- **Look:** the context menu uses the same glass classes as `.bm-pop`, but with all corners at `--r-row`.

- [ ] **Step 4: Run the checks and confirm they pass**

Run: `npm run build && ONLY=t2,t3,t4 node bm-look.mjs …`
Expected: all PASS.

---

### Task 5: Drag and drop

**Files:**
- Create: `src/newtab/useBookmarkDrag.js`
- Modify: `src/newtab/BookmarksBar.jsx`, `src/newtab/BookmarkMenu.jsx`, `src/newtab/bookmarks.css`
- Test: `bm-look.mjs`, section `t5`

**Interfaces:**
- Consumes: `dropZone`, `dropPlace`, `canDrop`, `dropTitle`, `normalizeUrl`, `HOVER_OPEN_MS`, `moveNode`, `addBookmark`.
- Produces: `useBookmarkDrag({ tree, axis: 'x'|'y', onHoverFolder: (node, el) => void }) -> { itemProps(node), containerProps(parentId), indicator: { id, zone } | null }`.
  - It's used by the island (`axis 'x'`) and by `BookmarkMenu` rows (`axis 'y'`).
  - It drags with MIME `application/x-livingos-bookmark` (the id) plus `text/uri-list`.

- [ ] **Step 1: Write the failing checks (section `t5`)**

Use `page.mouse.down`, `move` and `up` with steps, which drive native drag and drop in Chromium.
- **Reorder:** dragging `CS50x` to the right quarter of `Reading` puts `CS50x` straight after `Reading` in the API order of folder `1`.
- **Into a folder:** dragging the `Example` bookmark to the middle of `Uni` makes it Uni's last child.
- **Hover-open:** while dragging `Later` over `Uni`'s middle, hold for 600 ms. `.bm-pop` for Uni opens. Moving onto the top quarter of `Week 6` and dropping makes `Later` Uni's child at index 0.
- **Dragging out:** with Uni open, drag the `Week 6` row onto the left quarter of `CS50x` on the island. `Week 6`'s parent becomes `1`, at `CS50x`'s former index.
- **Refused move:** drag `Uni` onto the middle of the `Assignments` row (Uni open with hover-open). Uni's parent is still `1`, with no console errors.
- **Indicator:** during a drag, an insertion indicator `.bm-drop-line` is visible. After the drop it's gone.
- **External link:** dispatch `dragenter`, `dragover` and `drop` events on the left half of `CS50x`, with a `DataTransfer` holding `text/uri-list = https://example.net/` and `text/plain = Example net`. A bookmark `Example net` is created at `CS50x`'s index.
- **Click still works:** a plain click on `CS50x` after all of this still navigates, so drag didn't swallow the click. Go back afterwards.

- [ ] **Step 2: Run the checks and confirm they fail**

Run: `npm run build && ONLY=t5 node bm-look.mjs …`
Expected: FAIL on the first move.

- [ ] **Step 3: Implement the hook**

- **Drag start:** set both MIME types and `effectAllowed = 'copyMove'`. Permanent or managed nodes aren't `draggable`.
- **Drag over:**
  - Compute `dropZone(clientX or clientY, rect start, rect size, isFolder(node))`, then `dropPlace(node, zone)`.
  - `preventDefault` only when `canDrop` passes, or when the drag carries an external `text/uri-list`.
  - Set `indicator`.
  - Start the `HOVER_OPEN_MS` timer on `'into'` for folders.
- **Drop:**
  - An internal drag calls `moveNode(id, place)`.
  - An external drop calls `addBookmark({ ...place, title: dropTitle(text, url), url: normalizeUrl(url) })` when `normalizeUrl(url)` isn't null.
- **Clean-up:** clear the indicator and the timer on `dragleave`, `drop` and `dragend`.
- **Indicator look:** `.bm-drop-line` is 2 px wide on the island (vertical) and 2 px tall in dropdowns (horizontal), in `var(--paper)` at 0.8 opacity. An `'into'` folder gets the hover pill.

- [ ] **Step 4: Run the checks and confirm they pass**

Run: `npm run build && ONLY=t2,t3,t4,t5 node bm-look.mjs …`
Expected: all PASS.

---

### Task 6: Remove the uploaded wallpaper

**Files:**
- Modify:
  - `src/ui/wallStore.js`: `removeUpload()`
  - `src/newtab/WallpaperPicker.jsx`: the × button, and clearing `mine` when no image is stored
  - `src/newtab/wallpaper.css`
- Test: `bm-look.mjs`, section `t6`

**Interfaces:**
- Produces: `removeUpload() -> Promise<void>` in `src/ui/wallStore.js`. It deletes the `upload` key from the `wallpaper` store.

- [ ] **Step 1: Write the failing checks (section `t6`)**

Set up by calling `setInputFiles` on `.wall-file` with `C:/Users/user/AppData/Local/Temp/claude/s/719318989125/scratchpad/test-bright.webp`. Then:
- **The button:**
  - Hovering the `Your photo` tile shows a button with `aria-label="Remove your photo"`.
  - It isn't a descendant of the tile `button`: `closest('.wall-tile')` on it is `null`.
- **Removing the current background:**
  - With the upload as the current background, clicking it means: the `Your photo` tile is gone, `ntp.wallpaper === 'none'`, the shell has no `walled` class, and IndexedDB `livingos/wallpaper/upload` reads `undefined`.
  - A second new-tab page, open the whole time, also drops `walled` within 1 s.
- **Removing it when it isn't current:**
  - Upload again, choose `moon-wave`, then remove the upload.
  - `ntp.wallpaper === 'moon-wave'`, the shell is still walled, and the `Your photo` tile is gone.
- **Keyboard:** Tab onto the tile shows the × (`:focus-within`), and Tab again focuses it.

- [ ] **Step 2: Run the checks and confirm they fail**

Run: `npm run build && ONLY=t6 node bm-look.mjs …`
Expected: FAIL on `Remove your photo` not found.

- [ ] **Step 3: Implement the remove button**

- Wrap the `Your photo` `Tile` in a `.wall-tile-wrap` (`position: relative`). The sibling `.wall-remove` button sits top-right: a 20 px circle with lucide `X` at 12 px on a dark translucent fill.
- It shows on `.wall-tile-wrap:hover` and `:focus-within`, and stays hidden otherwise with `opacity: 0`. It stays in the tab order.
- On click:
  1. `await removeUpload()`
  2. `saveNtp({ uploadedAt: Date.now(), ...(choice === 'upload' ? { wallpaper: 'none' } : {}) })`
- In the picker's load effect, call `setMine(null)` when the blob is null.

- [ ] **Step 4: Run the checks and confirm they pass**

Run: `npm run build && ONLY=t6 node bm-look.mjs …`
Expected: all `t6` PASS.

---

### Task 7: Readability on every photo, and the full regression run

**Files:**
- Test only:
  - copy `wall-tune.mjs` and `run-all.sh` from `C:/Users/user/AppData/Local/Temp/claude/s/719318989125/scratchpad/` into this session's scratchpad
  - extend `wall-tune.mjs`
- Modify only if a check fails: `src/newtab/bookmarks.css` and `src/newtab/wallpaper.css` (tint and text-shadow values)

- [ ] **Step 1: Add the bookmarks to the contrast run**

In `wall-tune.mjs`'s contrast mode:
- Add the text of `.bm-item` and `.bm-more`.
- With the `Uni` dropdown open, add `.bm-row-item` and `.bm-back`.
- Fill in the same bookmarks as `bm-look.mjs` before measuring.
- These get the same threshold as the other labels: 4.5:1 for text, 3:1 for icons.

- [ ] **Step 2: Run it**

Run: `SKIP_CLEAR=1 node wall-tune.mjs "<app>/dist" tune-bm` from the scratchpad.
Expected: `DEFAULT … PASS` for all 7 photos (the six built-ins plus `test-bright.webp`). If one fails, raise the island or dropdown tint step, or add the date's text shadow to `.bm-item`, and rerun.

- [ ] **Step 3: Run the earlier suites**

Run: `npm test`, then `node ntp-look.mjs` and `node wall-look.mjs` against `dist`, copied from the old scratchpad with their harness path unchanged.
Expected: everything passes. If a check fails only because the date row moved down under the island, set `ntp.bookmarks: false` in that suite's seed, which keeps today's layout, and note it.

- [ ] **Step 4: Run all the `bm-look.mjs` sections together, and take screenshots for the user**

Run: `node bm-look.mjs "<app>/dist" shots-bm` (with `ONLY` unset).
Expected: every section PASSes with 0 console errors.

Save these screenshots:
- `bm-plain.png`
- `bm-walled.png`
- `bm-dropdown.png`, with Uni open on `moon-wave`
- `bm-drill.png`, inside Assignments
- `bm-context.png`
- `bm-toast.png`
- `wall-remove.png`
