# Right-click, undo and copying on the Plan page (2026-12-24)

## Why
The user asked for "undoing, then copying, all those things" on Plan your day: different options when you click or right-click, "copy to all, or paste to, or apply to all", working "just the way bookmarks right click work and some more functionality". The Plan page comes first; other sections follow. They asked for the brainstorm and the build together, so the choices below are Claude's calls, not theirs, unless marked **(user)**.

## Goals
- Right-click works on everything you can point at: a block, an empty time, a day's name, a task in the sidebar.
- Every change made on the page can be undone and redone.
- Copying the same work to other days takes two clicks.
- A change to one copy can be given to all of them.

## Non-goals
- No new-tab schedule, popup or overlay yet **(user: "then we'll go for other sections")**. The menu is a shared piece (`src/ui/ContextMenu.jsx`), so they can use it.
- No drag-a-box selection: dragging on the grid already makes a block.
- No pasting text from other apps as tasks.
- Undo covers this page only. The overlay's chat keeps its own Undo.

## What you can do

**Select.** Click a block: its card opens and it's selected. Ctrl or Shift click adds more. Ctrl+A takes every block on show. Esc, or a click on an empty time, lets go. Dragging one of several moves them all; dragging with Ctrl held leaves a copy.

**Right-click a block, or ⋯ on its card**
Edit, Start timer, Mark done / Cut, Copy, Duplicate / Copy to ›, Move to ›, Apply to all copies › / Length ›, Priority ›, Lock my sites, colours / Delete, Delete all copies

**Right-click an empty time**
New block here, Paste here / Copy day, Copy day to ›, Shift blocks › / Select all, Undo, Redo / Clear unfinished

**Right-click a day's name**: the same for that day, with Open day and Paste at the same times.

**Right-click a task in the sidebar**: the block menu, less what needs a time.

**Keys**: Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y, Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D, Ctrl+A, Delete, Enter (edit), Esc. Ctrl+V pastes at the time under the pointer; with the pointer off the grid, on the picked day at the same time. Undo and Redo also have buttons in the bar.

## Rules
- **Copies.** A copy on a day that has none of that task yet joins its repeat (`series`), as Repeat does: one deadline, one tally. A second one on the same day is a task of its own. Changing a copy's title or deadline in this page's dialog makes it a task of its own, so its deadline can't hide behind the others'. The new tab's dialog doesn't do that yet: it has no Apply to all to go with it.
- **All copies** means the open tasks from today on in the same repeat or with the same title. Done ones and past days are left alone.
- **Apply to all** is offered twice: in the menu (time and length, colour and priority, everything) and in a note after you change one copy, which gives the others just that change.
- **Several at once** keep their distance from each other, and stop together at midnight.
- **Today, when the time has gone**: a block moved or copied to today goes to the next free time.
- **Shift blocks** ("running late") moves the day's open blocks; today only those that haven't started.
- **Clear unfinished** leaves done blocks, since the day's numbers count them.
- **Locks.** A running locked block refuses all of this as it does a drag, undo included. In a group the others still change, and the bar says why one didn't. So nothing here starts a lock by accident: the menu has no Lock on a running block (the dialog does), and a copy that lands on now comes without its lock.
- **Undo** puts back only the fields a step changed, so time counted or a helper added meanwhile survives. 50 steps, kept until the tab closes.
- **Google Calendar.** Undoing a delete makes a new event: the old one is already gone from Google. Guests and location on the old event don't come back.

## Approaches
1. **Shared menu, pure rules, one recorder. Chosen.** `planEdit.js` turns a task list into the next one, `planMenu.js` lists the menu rows, `usePlanEdits.js` runs changes one at a time and records what each changed. Rules are tested without a browser.
2. **Keep a whole copy of the task list per step.** Less code, but undoing would also wipe what the worker wrote since: a task marked done from its site, a Google link.
3. **Each action with its own way back, as bookmarks' delete has.** Fine for one action; for twenty it's twenty chances to get one wrong, and no redo.

Submenus open in place with a back row, not sideways: the user chose that for bookmark folders.
