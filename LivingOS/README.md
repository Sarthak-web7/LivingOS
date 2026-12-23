# LivingOS

A Chrome extension that runs your day: a new-tab dashboard, a focus timer, time tracking on every site, and a daily limit (60 minutes unless you change it) on the sites that pull you away. Past the limit, a gate goes up and every break takes a boss fight.

Design: [docs/design/livingos-screen-plan.md](docs/design/livingos-screen-plan.md). Feature map: [docs/research/livingos-functionality-map.md](docs/research/livingos-functionality-map.md).

## Run it

```
npm install
npm run build        # or: npm run dev  (rebuilds on save)
```

Then in Chrome: `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → pick the `dist` folder. After a rebuild, press the reload icon on the LivingOS card.

Setup opens on install: your name, a photo, a goal, the sites that pull you away, a daily limit, your hours and the first tasks, with a live preview beside the questions. It suggests sites from the last 7 days of history, read on this computer only. Run it again from the end of Settings. LivingOS replaces the new tab page.

## What's in it

| Where | What |
|---|---|
| New tab | Home: the Day Line, **Now** (with Start focus), **Next**, **Today**. Press **A** to add a task. Drag tasks to reorder; double-click to rename. |
| `#/focus` | The focus timer for one task. Pause, end, or mark done. |
| `#/time` | Focused vs distracted time by hour or by day, sites, time per task. |
| `#/settings` | Daily limit, sites that count toward it, pass and break lengths, attempts, boss difficulty, day hours, your goal. Loosening a rule takes effect tomorrow and needs a hold to commit; tightening applies now. |
| Toolbar popup (**Ctrl+Shift+K**) | Reminders of today's next three tasks (each with a small timer button), this page (count it for a task, or call it distracting), today's productive time and what's left of the daily limit, quick add, and Show overlay when the island was hidden on the tab. Opens over the page in the island's glass; where Chrome runs no extensions, as an ordinary popup. |
| Overlay: **Tell LivingOS** | At the end of its card. Say what changed in your own words ("too sleepy, I'll do this later", "not today", "make it 30 minutes") and it moves, keeps, shortens or adds tasks, with Undo. Say "don't move it" and the block stays, marked Later, with no reminders. Say "untimed" and the time comes off: it sits in the Untimed row above the day's hours, day after day, until you tick it or say it's done. It can't touch the limit, the listed sites or a running locked block. Needs `VITE_GEMINI_KEY` in `.env.local`. |
| The gate | Once the daily limit is used, or during a locked block, replaces any listed site before it loads. One card on your wallpaper: go back, or fight a boss for a break after a 10-second countdown. |

Quick add takes the task, a comma, then any of these in any order: `Essay, 3pm, 45m, tomorrow`. It understands `3pm`, `3-4pm`, `15:00`, `45m`, `1h30m`, `today`, `tomorrow`, a weekday, `due fri`, `by fri` (after a comma), `p1` and `#tag`; in the popup also a site (`coursera.org`).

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
  - `gate.js` puts up one `declarativeNetRequest` redirect rule per listed site once the daily limit is used or a locked block runs, and lifts it while a pass is live.
- `src/gate/`: the gate page. `src/boss/`: the game. `game.js` is the rules, `pose.js` picks each fighter's frame, `arena.js` draws.
- `scripts/boss-art/`: makes the fighters. `python scripts/boss-art/build.py` models, poses and renders them in Blender, then writes the sheets in `public/boss/` and the frame table `src/boss/sheets.js`. The rooms (`moss`, `ember`, `theatre`) are Hollow Knight: Silksong scenes, copyright Team Cherry: fine for personal use, but swap them before publishing the extension.
- `src/newtab/`, `src/popup/`, `src/content/` (the pass pill, which can't import modules).
- Data lives in `chrome.storage.local`: `settings`, `pending` (loosened settings waiting for tomorrow), `tasks`, `focus`, `passes`, `taskTime`, and one `day:YYYY-MM-DD` record per day.

## Not built yet

Morning check-in, hand-ins, wraps, and the arrangeable Home. See the build order in the screen plan.
