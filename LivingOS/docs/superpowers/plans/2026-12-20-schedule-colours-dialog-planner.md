# Schedule, Colours, Dialog and Planner Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the new tab's horizontal day strip into a roomy vertical schedule on the right with top-priority tally cards under it, give tasks user-chosen colours, rebuild the task dialog as a proper dialog, and present the planner as a real calendar page (sidebar, mini calendar, Day and Week views).

**Architecture:** Colours are a `color` key on each task, mapped to hex in `src/shared/colors.js`; one shared event style (`.evt`, tinted fill plus a colour bar) draws blocks on both the dashboard schedule and the planner. A shared `Dialog` shell (header, body, footer) is used by the task dialog and both ritual dialogs. The planner keeps its pointer model but works across 1 or 7 day columns.

**Tech Stack:** React 19, Vite 8, plain CSS with the existing tokens, `node --test`, Playwright-core for browser checks.

**Spec:** the user's request of 2026-12-20 (second round), summarised here:
1. The on-dashboard calendar goes vertical (top to bottom) on the right side, with more spacing; the page overall is less cluttered.
2. Bottom-right shows the daily tally (cross off days left) for top-priority tasks.
3. Colour: the user can put colours on specific tasks, especially timed ones; not the whole UI.
4. The task dialog looks shabby: rebuild it as a proper dialog (study dialog screens).
5. The planner page ("the standalone screen for the timings") must be presented properly, like web calendar layouts.
References (Mobbin): Evernote and ClickUp task dialogs, 7shifts colour picker, Proton / Homerun event dialogs; Motion, ClickUp, Amie, Evernote calendar pages (sidebar with mini month and backlog, week grid, tinted events with a colour bar, now-line with a time pill).

## Global Constraints

- Dark only; tokens from `src/ui/base.css`. Task colours are the one new colour family, shown only on a task's own block, dot or card accent.
- No commits: the user commits their own work.
- Old tasks without `color`/`notes` must read as `null` (no crash, neutral look).
- 24-hour times (`10:00`), Geist / Geist Mono, sentence-case copy, buttons named for what they do.
- Keyboard: Esc closes the newest popover first, then the dialog; Ctrl+Enter saves.

## Review Focus

- A task with an unknown colour key (edited storage) draws neutral, not broken.
- Week view: dragging a block into another day's column moves its day, not only its time.
- Dashboard schedule with zero blocks today still shows the hours and invites a click.
- Many top-priority tasks: the bottom-right panel scrolls; it never pushes the schedule to nothing.
- Narrow window (≤1180 px): rails stack under the centre and the schedule keeps a fixed height.

---

### Task 1: Colours and notes on tasks

**Files:** Create `src/shared/colors.js`, `src/shared/colors.test.js`; Modify `src/shared/tasks.js`, `src/shared/tasks.test.js`, `src/shared/plan.js`, `src/shared/plan.test.js`

**Interfaces — Produces:**
- `TASK_COLORS: { key, name, hex }[]` (red, orange, yellow, green, teal, blue, purple, pink)
- `colorHex(key) -> string | null`
- `tagColor(tasks, tag) -> key | null` (colour of the most recent task with that tag and a colour)
- `withTaskDefaults` adds `color: null`, `notes: null`; `newTask` includes them
- `columnAt(x, width, n) -> 0..n-1` in plan.js

- [ ] Tests first: `colorHex('teal')` is a hex, `colorHex('nope')` null; `tagColor` picks the newest coloured task with the tag, null without; `withTaskDefaults({})` has `color: null, notes: null`; `columnAt` clamps both ends.
- [ ] Watch them fail, implement, `npm test` green.

### Task 2: Shared UI — Dialog shell, colour swatches, event style, mini-calendar marks

**Files:** Create `src/ui/Dialog.jsx`, `src/ui/ColorSwatches.jsx`, `src/ui/events.css`; Modify `src/ui/DatePicker.jsx` (Calendar `marks` prop)

- `Dialog({ title, onClose, footer, className, label, children })`: backdrop, panel, header bar (title + close), scrolling body, footer bar. Esc closes (popovers stop Esc first).
- `ColorSwatches({ value, onChange, size })`: a "No colour" swatch plus the eight; radio group semantics, the chosen one ringed with a check.
- `.evt` style: `--c` custom property, tinted fill `color-mix(--c 16%, base)`, 3 px bar, title, mono time; states `is-past`, `is-done`, `is-now`.

### Task 3: The task dialog, rebuilt

**Files:** Modify `src/newtab/TaskDialog.jsx`, `src/newtab/tasks.css`, `src/newtab/Rituals.jsx`

- Header "New task" / "Edit task"; title row with a colour bar in the chosen colour; parsed tokens as chips only when present.
- Property rows with an icon + label column: When, Deadline, Priority, Colour, Tag, Notes.
- Footer: Delete (edit) or the typing tip (new); Cancel, Save.
- Colour defaults to the tag's colour (`tagColor`) until the user picks one. Saves `color`, `notes`.
- PlanNudge and TallyDialog move onto the same shell.

### Task 4: The dashboard — schedule right, tally bottom-right, sites and deadlines left

**Files:** Create `src/newtab/Schedule.jsx`; Modify `Home.jsx`, `Deadlines.jsx` (exports `TopPriority`, `DeadlineList`), `SitesRail.jsx` (a panel, not an aside), `Customize.jsx`, `ntp.css`, `tasks.css`; Delete `DayStrip.jsx`

- Schedule: status line, a scrolling vertical day (56 px per hour), off-hours hatched, a thin actual-time track (focus / distraction), coloured blocks, now-line with a time pill; click empty space to add a block at that time, click a block to edit.
- Right rail sticky to the viewport height: schedule takes the space, Top priority panel sits at the bottom (scrolls if long).
- Left rail: Today (focused / distracted), Sites, other Deadlines (title + days left).
- Today list: taller rows, colour dot, no tag text.

### Task 5: The planner page

**Files:** Modify `src/newtab/Planner.jsx`, `src/newtab/planner.css`

- Sidebar: Home link, New task button, mini month (days with blocks marked), To place, Later.
- Toolbar: Today, ‹ ›, title (month for week, date for day), Day/Week switch (remembered), planned total, Done planning.
- Grid: day headers (today's date filled), hour gutter, hatched off-hours, half-hour lines, now-line with time pill.
- Drag to create, click for an hour, move across days, resize, drop from the sidebar onto any day; quick and detail popovers restyled with colour swatches.

### Task 6: Verification

- `npm test`, `npx vite build`, Playwright `tasks.mjs` rewritten for the new layout (vertical schedule, bottom-right cards, colour saved and drawn, tag colour carried over, week view create / move across days / drop, view remembered, tally still works), `smoke.mjs`; review every screenshot.
