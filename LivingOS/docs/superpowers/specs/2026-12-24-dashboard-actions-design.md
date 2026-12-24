# Right-click and shortcuts on the whole dashboard (2026-12-24)

## Why
After the Plan page got right-click, undo and copying ([plan-actions](2026-12-24-plan-actions-design.md)), the user asked to "brainstorm and bring right click functionality and shortcuts to the whole dashboard wherever applicable". As then, the brainstorm and the build were asked for together, so the choices below are Claude's calls, not theirs, unless marked **(user)**.

"The whole dashboard" is the three pages of the new tab: Home, Plan and Time. The popup, the overlay on websites and the gate aren't part of it.

## Goals
- Right-click does something useful on everything you can point at, and on the empty page.
- The same thing has the same menu wherever it shows.
- Every page is one key away, and a list of the keys is too.
- What a menu or a key changes can be undone.

## Non-goals
- Bookmarks keep the menus they have.
- Picking several blocks stays on the Plan page.
- No changing the keys. Chrome does that for the popup's shortcut (chrome://extensions/shortcuts).
- A right-click can't loosen a rule: no "take off the limit", which waits for tomorrow and a hold in Settings.

## What gives way to Chrome
- **Text boxes and links keep Chrome's own menu**: paste, spelling, open in a new tab. So do Google Calendar's events, which are links.
- **Shift + right-click** gives Chrome's menu anywhere.
- **Typing on Home goes to the search**, so no plain letters there. Alt + letter works on every page, also with the cursor in the search. Chrome on Windows takes only Alt+D, E and F.
- Plan and Time have no search, so they get plain letters too, the ones Google Calendar uses.

## Menus

| Where | What |
|---|---|
| Home: a block or an untimed task | The Plan page's block menu, with Show in Plan |
| Home: an empty time | New block here, Paste here / Copy day, Copy day to ›, Shift blocks › / Undo, Redo / Clear unfinished / Open in Plan |
| Home: a top priority or a deadline; Time: a task's row | Edit, Start timer, Mark done / Cross out today / Deadline ›, Priority › / colours / Show in Plan / Delete |
| Home: productive, distracted, timer | Open Time, Change daily limit / the timer / Hide from new tab |
| Home: the deadlines panel | New task / Cross out today / Hide from new tab |
| Home: a search suggestion | Open, new tab, new window / Copy / Remove, Clear recent searches |
| Plan: a day in the small calendar | The menu of a day's name |
| Time: a block in the timeline | The block menu |
| Time: a site | Open / Count for ›, Add to daily limit › / Copy address |
| Time: a day | Open day, Show in Plan / Copy numbers |
| A notification | Its action, Edit task / Turn off these reminders |
| The empty page | New task, the timer / Undo, Redo / this page's own / the other pages / Next wallpaper, Show › / Customize, Settings, Keyboard shortcuts |

New in the block menu on all pages: the timer's Pause and Stop when it's on that task, Open for a task with a site, and Ctrl+Enter for Mark done.

## Keys

| Everywhere | |
|---|---|
| Alt+N | New task |
| Alt+H, Alt+P, Alt+T | Home, Plan, Time |
| Alt+R | The timer: pause, resume, or pick what to start it for |
| Alt+W | Next wallpaper |
| Alt+C, Alt+S | Customize, Settings |
| Ctrl+Z, Ctrl+Y | Undo, redo |
| Ctrl+/ | The list of keys (also ? on Plan and Time) |

| Home, on what the mouse is on | |
|---|---|
| Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D | Copy, cut, paste, duplicate |
| Ctrl+Enter, Del | Mark done, delete |

| Plan, besides what it had | |
|---|---|
| T, D, W, ← → | Today, day, week, earlier and later |
| N, Ctrl+Enter | New task, mark done |

| Time | |
|---|---|
| T, D, W, M, Y, ← → | Today, day, week, month, year, earlier and later |

Menus and the tooltips in the top bar show the keys, so they're learned in passing.

## Rules
- **What a key acts on at Home** is what's under the mouse, or what the keyboard is on if that moved last. Home has no selection, because a click there opens the task.
- **The empty search.** A new tab opens with the cursor in the search. Until something is typed, Ctrl+Z, Ctrl+C, Del and the rest go to the page. Ctrl+V always goes to the search while the cursor is in it, since pasting a link into a new tab is what people do. Copying a task takes the cursor out, so the next Ctrl+V pastes the task.
- **Undo** is one history for the three pages, until the tab closes. Ticking a task off, crossing out a day and the task dialog are in it now, on Home too. After deleting a bookmark Ctrl+Z brings the bookmark back while its note shows. There's one note at a time, so Ctrl+Z is always for the last thing done.
- **A deadline's row stands for the whole repeat.** Its deadline, priority and colour go to every open session, and Delete takes them all. Mark done isn't offered on a repeated one: that's for the session's own block.
- **Alt+R never switches tasks.** With a timer on, it pauses and resumes that one. With none, it starts the task under the mouse, or lists today's.
- **Add to daily limit asks first**, inside the menu, since it can't come off before tomorrow. It isn't in Undo for the same reason.
- **Hide, wallpaper, clearing searches and turning a reminder off** each show a note with Undo.
- **Copy numbers** puts plain text on the clipboard: the day, productive, distracted, tasks done.

## Approaches
1. **One table of keys, one hook for tasks, one for the page. Chosen.** `shared/shortcuts.js` lists every key once: the pages, the menus, the tooltips and the list all read it. `newtab/useTaskActions.jsx` is the Plan page's own code moved out, so all three pages change tasks the same way. `newtab/usePage.jsx` holds the empty page's menu and the keys that work everywhere.
2. **Each page with its own menus and listener.** Quick for one page, but the Plan page's 200 lines would exist three times and drift apart.
3. **A command palette (Ctrl+K) instead.** One place for everything, but the search box is already that: it finds pages and tasks. It also wouldn't be right-click.

## Ideas left out
- Arrow keys to nudge a picked block by 15 minutes: every press would be a step to undo.
- Right-click on the overlay on websites: it's someone else's page, and their menu matters more there.
