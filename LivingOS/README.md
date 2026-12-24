# LivingOS, the extension

How to install it, the AI key and the licence are in the [main README](../README.md). This page is the full guide to what it does and how it's built.

A Chrome extension that runs your day: a new-tab dashboard, a focus timer, time tracking on every site, and a daily limit (60 minutes unless you change it) on the sites that pull you away. Past the limit, a gate goes up and every break takes a boss fight.

Design: [docs/design/livingos-screen-plan.md](docs/design/livingos-screen-plan.md). Feature map: [docs/research/livingos-functionality-map.md](docs/research/livingos-functionality-map.md).

## Run it

Needs [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run build        # or: npm run dev  (rebuilds on save)
npm test
```

Then in Chrome: `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → pick the `dist` folder. After a rebuild, press the reload icon on the LivingOS card.

Setup opens on install: your name, a photo, a goal, the sites that pull you away, a daily limit, your hours and the first tasks, with a live preview beside the questions. It suggests sites from the last 7 days of history, read on this computer only. Run it again from the end of Settings. LivingOS replaces the new tab page.

## What's in it

| Where | What |
|---|---|
| New tab | Home: the search, today's schedule, your productive and distracted time with the timer, and your top priorities and deadlines. Click a block to edit it, an empty time to add one, right-click anything for the rest (below). |
| `#/focus` | The focus timer for one task. Pause, end, or mark done. |
| `#/plan` | Plan your day or week on a grid: drag to make, move and stretch blocks. Right-click a block, an empty time, a day's name or a task in the sidebar for the rest (below). |
| `#/time` | Focused vs distracted time by hour or by day, sites, time per task. |
| `#/settings` | Daily limit, sites that count toward it, pass and break lengths, attempts, boss difficulty, day hours, your goal. Loosening a rule takes effect tomorrow and needs a hold to commit; tightening applies now. |
| Toolbar popup (**Ctrl+Shift+K**) | Reminders of today's next three tasks (each with a small timer button), this page (count it for a task, or call it distracting), today's productive time and what's left of the daily limit, quick add, and Show overlay when the island was hidden on the tab. Opens over the page in the island's glass; where Chrome runs no extensions, as an ordinary popup. |
| Overlay: **Tell LivingOS** | At the end of its card. Say what changed in your own words ("too sleepy, I'll do this later", "not today", "make it 30 minutes") and it moves, keeps, shortens or adds tasks, with Undo. Say "don't move it" and the block stays, marked Later, with no reminders. Say "untimed" and the time comes off: it sits in the Untimed row above the day's hours, day after day, until you tick it or say it's done. It can't touch the limit, the listed sites or a running locked block. Shows once you add your own Gemini key in Settings, under AI. |
| The gate | Once the daily limit is used, or during a locked block, replaces any listed site before it loads. One card on your wallpaper: go back, or fight a boss for a break after a 10-second countdown. |

Quick add takes the task, a comma, then any of these in any order: `Essay, 3pm, 45m, tomorrow`. It understands `3pm`, `3-4pm`, `15:00`, `45m`, `1h30m`, `today`, `tomorrow`, a weekday, `due fri`, `by fri` (after a comma), `p1` and `#tag`; in the popup also a site (`coursera.org`).

**Repeat**, in the task dialog and on the Plan page's blocks, copies a task to the weekdays you tick (Mon to Fri with one tick) at the same time. With a deadline it repeats every week until then; without one, each day gets one copy.

### Right-click and keys

Right-click works on Home, Plan and Time: on a block, an empty time, a deadline, a site, a day, a notification, a search suggestion or the empty page. A block can be copied or moved to other days, get another length, priority or colour, and give a change to all its copies. A day can be copied, have its blocks shifted when you're running late, or be cleared of what's unfinished. Links and text boxes keep Chrome's own menu, and Shift + right-click shows it anywhere.

| Key, on every page | Does |
|---|---|
| Alt+N | New task |
| Alt+R | Pause or resume the timer, or pick what to start it for |
| Alt+H, Alt+P, Alt+T | Home, Plan, Time |
| Alt+W, Alt+C, Alt+S | Next wallpaper, Customize, Settings |
| Ctrl+Z, Ctrl+Y | Undo, redo (50 steps, one history for the three pages, until the tab closes) |
| Ctrl+/ | The list of keys |

On Home, Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D, Ctrl+Enter (done) and Delete act on the task under the mouse. Once you've typed in the search, they're the search's.

On Plan and Time, T is today, ← and → go back and forth, and D and W (on Time also M and Y) change the range. On Plan:

| Key | Does |
|---|---|
| Ctrl+C, Ctrl+X, Ctrl+V | Copy, cut, paste where the mouse is |
| Ctrl+D | Duplicate into the next free time |
| Ctrl or Shift + click, Ctrl+A | Select several, or all on show |
| Drag, Ctrl + drag | Move what's selected, or leave a copy |
| Delete, Enter, Esc | Delete, edit, let go |
| N, Ctrl+Enter | New task, mark done |

A running locked block refuses all of it, undo included.

### The boss fight

| Key | Does |
|---|---|
| A / D or ← → | Move |
| Space (or K) | Jump; hold for higher |
| J (or X, or click) | Attack. Hold W to slash up, S in the air to slash down (and bounce) |
| Shift (or L) | Dash. You can't be hit while dashing |

The draw picks one of three: **Ram** charges and leaps, **Stag** adds a lance, thrown shards and pillars, and **Twinhorn** has every attack and three phases.

Every attack has a tell (the boss turns rose, crouches, leans, or marks the floor) and a counter. At half health it gains new attacks. Three hits and you're out; switching tabs ends the attempt. Longer passes, later passes in the day and the difficulty setting all make it harder.

## How it works

- `src/background/`: the service worker. It is the only writer of day records, focus sessions and passes, and runs every write through one queue.
  - `tracker.js` times the active tab: the stopwatch model from v0, plus idle detection and audible tabs.
  - `gemini.js` and `chat.js` are the AI features. They run on the key you add in Settings (`src/shared/aiKey.js`), which lives in IndexedDB and never in the build. With no key they make no requests: the overlay has no Tell LivingOS, and a YouTube visit asks you whether each video is for the task.
  - `calendar.js` syncs with Google Calendar, in builds with a Google client ID: [docs/google-calendar.md](docs/google-calendar.md).
  - `gate.js` puts up one `declarativeNetRequest` redirect rule per listed site once the daily limit is used or a locked block runs, and lifts it while a pass is live.
- `src/gate/`: the gate page. `src/boss/`: the game. `game.js` is the rules, `pose.js` picks each fighter's frame, `arena.js` draws.
- `scripts/boss-art/`: makes the fighters. `python scripts/boss-art/build.py` models, poses and renders them in Blender, then writes the sheets in `public/boss/` and the frame table `src/boss/sheets.js`. `python scripts/boss-art/rooms.py` paints the three rooms behind them (`moss`, `ember`, `theatre`) from code.
- `src/newtab/`, `src/popup/`, `src/content/` (the pass pill, which can't import modules).
- Data lives in `chrome.storage.local`: `settings`, `pending` (loosened settings waiting for tomorrow), `tasks`, `focus`, `passes`, `taskTime`, and one `day:YYYY-MM-DD` record per day.

## Not built yet

Morning check-in, hand-ins, wraps, and the arrangeable Home. See the build order in the screen plan.
