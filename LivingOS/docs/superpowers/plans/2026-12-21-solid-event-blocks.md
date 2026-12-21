# Solid Event Blocks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Task blocks everywhere become muted solid fills that show their length (or what's left), with an always-visible tick on the new tab, a shaded running block and outlined done blocks.

**Architecture:** One shared look in `src/ui/events.css` (`.evt`), computed in CSS from each block's `--c`. Two small pure helpers in `src/shared/plan.js` give the text and the running share; `Schedule.jsx` and `Planner.jsx` use them. Layout code is untouched.

**Tech Stack:** React 19, plain CSS (relative colour syntax), `node --test`.

**Spec:** `LivingOS/docs/superpowers/specs/2026-12-21-solid-event-blocks-design.md`

## Global Constraints

- No change to block positions, sizes, the hour rail, the now-line, the glass panel or `TASK_COLORS`.
- Fill (Muted): `linear-gradient(to bottom, oklch(from var(--c) calc(l * 0.5) calc(c * 0.72) h), oklch(from var(--c) calc(l * 0.42) calc(c * 0.72) h))`; rim `inset 0 0 0 1px oklch(from var(--c) l c h / .2)`; top light `inset 0 1px 0 rgba(255,255,255,.13)`; drop `0 2px 8px rgba(0,0,0,.18)`; text `#f2f2f2`; length text `oklch(from var(--c) calc(l * 1.08) calc(c * 0.55) h / .85)`.
- Running: ring `outline: 1.5px solid rgba(255,255,255,.7); outline-offset: 1px`; shade `rgba(0,0,0,.2)` over the top `var(--p)` of the block.
- Done: no fill, `inset 0 0 0 1px oklch(from var(--c) l c h / .45)`, text `rgba(237,237,237,.6)`, title struck through, length `rgba(237,237,237,.45)`.
- Fallback goes in `@supports not (color: oklch(from red l c h))` — a fallback declared before a `var()` declaration does not work (invalid at computed-value time).
- No start–end times on any block; tooltips keep them. Google events stay hatched grey.
- Fonts: Inter, no all-caps, as little text as possible.

## Review Focus

- A block that is running and done at once (ticked early): shows its length and the done outline, no shade, no ring.
- A running block in the last seconds: "1m left", never "0m left".
- A task with no colour (`--c` falls back to `#8a8a93`): a muted grey, still readable.
- Overlapping blocks in narrow columns (Planner week view, 2–3 columns): the length line stays on one line and ellipsizes with the title.
- Browser without relative colour: blocks still get a solid fill from the fallback, not a transparent one.

---

### Task 1: Length and running-share helpers

**Files:**
- Modify: `LivingOS/src/shared/plan.js`
- Test: `LivingOS/src/shared/plan.test.js`

**Interfaces:**
- Consumes: `estimate(min)` from `src/shared/format.js` ('1h 30m', '45m').
- Produces: `blockLength(start: number, end: number, liveAt?: number) => string` and `elapsed(start: number, end: number, nowMin: number) => number` (0–1).

- [ ] **Step 1: Write the failing tests** in `plan.test.js`

```js
test('blockLength: the length, or what is left while it runs', () => {
  assert.equal(blockLength(540, 600), '1h')
  assert.equal(blockLength(660, 750), '1h 30m')
  assert.equal(blockLength(540, 570), '30m')
  assert.equal(blockLength(570, 630, 605), '25m left')
  assert.equal(blockLength(570, 630, 629.5), '1m left')
  assert.equal(blockLength(570, 630, 650), '1h') // liveAt past the end: just the length
  assert.equal(blockLength(570, 630, 560), '1h') // before it starts
})

test('elapsed: share of a block already gone, clamped', () => {
  assert.equal(elapsed(570, 630, 600), 0.5)
  assert.equal(elapsed(570, 630, 500), 0)
  assert.equal(elapsed(570, 630, 700), 1)
})
```

- [ ] **Step 2: Run** `npm test` in `LivingOS/` — expected FAIL: `blockLength` is not exported.
- [ ] **Step 3: Implement both in `plan.js`.** `blockLength` returns `` `${estimate(Math.max(1, Math.ceil(end - liveAt)))} left` `` when `start <= liveAt < end`, else `estimate(end - start)`.
- [ ] **Step 4: Run** `npm test` — expected: all pass.

### Task 2: The shared block look, and the new tab schedule

**Files:**
- Modify: `LivingOS/src/ui/events.css` (`.evt` … `.evt.busy`)
- Modify: `LivingOS/src/newtab/tasks.css` (`.evt-check`, `.evt-slot > .evt`, `.evt-slot > .evt-check`)
- Modify: `LivingOS/src/newtab/Schedule.jsx` (blocks map, `BusyEvent`)

**Interfaces:**
- Consumes: `blockLength`, `elapsed` (Task 1).
- Produces: classes `.evt`, `.is-now` (with `--p`), `.is-past`, `.is-done`, `.short`, `.busy`; `.evt-title` and `.evt-time` (now holds the length) keep their names. Task 3 relies on these.

- [ ] **Step 1: Restyle `.evt` in `events.css`** with the Global Constraints values: remove the `inset 3px 0 0 var(--c)` bar and the colour tint; padding `6px 9px`; `.evt-title, .evt-time { position: relative }` so they sit above the shade; hover `filter: brightness(1.1)`; `.is-now` ring plus `::before` shade (`top: 0; left: 0; right: 0; height: var(--p, 0)`); `.is-done` outline (opacity back to 1); `.is-past` keeps `opacity: .55`; `.busy` unchanged apart from not inheriting the ring or shade. Add the `@supports not` fallback: `background: color-mix(in srgb, var(--c) 30%, #141418)`.
- [ ] **Step 2: Move the tick into the title row in `tasks.css`.** `.evt-check` 14px, ring `rgba(255,255,255,.55)`, on = `oklch(from var(--c) calc(l * .85) calc(c * .8) h)` with `#141416` check; `.evt-slot > .evt-check` at `top: 7px; left: 9px`, always visible (drop the hover opacity rules), short slots centred; `.evt-slot > .evt:not(.busy)` gets `padding-left: 30px; padding-right: 9px`. The slot passes `--c` so the tick can use it.
- [ ] **Step 3: Update `Schedule.jsx`.** The block's `.evt-time` shows `blockLength(b.start, b.end, state === 'is-now' ? nowMin : undefined)` for tall and short blocks alike; `is-now` blocks get `'--p': \`${elapsed(b.start, b.end, nowMin) * 100}%\``; `--c` moves from the button to the `.evt-slot`. `BusyEvent` shows `blockLength(start, end)`; its `title` keeps the times.
- [ ] **Step 4: Verify** `npm test` and `npm run build` pass in `LivingOS/`, then load the built extension: a running block shows "Nm left" with its top shaded down to the now-line; a ticked block is an outline; a 30-minute block is one line; hovering shows the times.

### Task 3: The Planner and the "Any time" chips

**Files:**
- Modify: `LivingOS/src/newtab/Planner.jsx` (`Block`)
- Modify: `LivingOS/src/newtab/planner.css` (`.plan-block.dragging`)
- Modify: `LivingOS/src/newtab/tasks.css` (`.any.has-color`)

**Interfaces:**
- Consumes: `blockLength`, `elapsed` (Task 1); the `.evt` states (Task 2).

- [ ] **Step 1: Update `Block` in `Planner.jsx`.** `.evt-time` shows `blockLength(start, end, isToday && state === 'is-now' ? nowMin : undefined)`, then the due note as today (tall blocks only); `is-now` gets `--p` as in Task 2; the done `Check` icon stays. Add a `title` of `` `${b.task.title} · ${minLabel(start)}–${minLabel(end)}` `` (the Planner block has none today).
- [ ] **Step 2: `.plan-block.dragging`** drops the `inset 3px 0 0 var(--c)` bar and keeps `inset 0 0 0 1px var(--paper), 0 12px 30px rgba(0, 0, 0, 0.55)`.
- [ ] **Step 3: `.any.has-color`** takes the same muted fill, rim, top light and text colour as `.evt` (and the same `@supports` fallback); no left bar; `padding-left: 8px`. Done, plain and Google all-day chips are unchanged.
- [ ] **Step 4: Verify** `npm test` and `npm run build` pass, then in the Planner: blocks match the new tab, dragging shows the white ring without a bar, overlapping blocks ellipsize cleanly; the "Any time" row's coloured chips match the blocks.
