# Solid event blocks: design

Date: 2026-12-21 · Size: small change

## Intent

The blocks on the schedule (a tinted fill with a 3px bar bent by the rounded corner, title, then "09:15 – 10:15")
read as murky and repeat what the hour rail already says. Give them solid colour that sits with the Liquid Glass
panels, say only what the grid doesn't (how long, how much is left), and make the same look the system's: every
place a task is drawn as a block.

References from Mobbin: Amie (iOS dark: deep fills, length in the block), Motion and Todoist (the tick in the title
row), Structured (length, the circle always showing), Superhuman (other calendars outlined or hatched).

## Goals

- Solid fills, muted: the task's colour darkened and desaturated, a faint rim in the colour, a soft light catch
  along the top. Chosen from three levels in the mockups: "Muted", not "Softer", not the brighter "Deep glass".
- Each block shows its length under the title ("30m", "1h", "1h 30m"); the running block shows what's left
  ("25m left"). No start–end times on the block; the tooltip keeps them.
- Half-hour blocks (under 44px) stay one line: tick, title, length at the end.
- The tick sits in the title row before the title and always shows (today it appears on hover, top right).
- The running block shades the part already gone, and has a soft white ring (about 70% white).
- Done blocks lose their fill: an outline in their colour, title struck through, text dimmed.
- Past blocks not done keep dimming as today.
- Google Calendar events stay hatched grey; they show their length the same way.

## Non-goals

- No change to where blocks sit, their size, the hour rail, the now-line, the glass panel, or the colour palette.
- No light theme.

## Approaches

1. **Everywhere blocks appear (picked).** The shared block style in `src/ui/events.css` changes, so the new tab
   schedule, the Planner's week view and the coloured "Any time" chips all match. Two components change markup.
2. **New tab only.** Scope the look to `.sched`; the Planner keeps the tint and bar. Less work, but one task would
   look two ways.

Picked 1: the ask was to make it part of the system, not a one-off.

## Decided

- Everywhere: new tab schedule, Planner week view, "Any time" chips with a colour.
- Planner blocks: same fill, length and states; the due note stays after the length ("1h · 3 days left").
  No clickable tick there (the block is a drag handle); done blocks show the outline and the check icon they
  already have. The drag state keeps its lift and white ring, without the old left bar.
- "Any time" chips with a colour get the muted solid fill instead of tint and bar; chips without a colour,
  done chips and Google all-day events stay as they are.

## Left to the builder (Claude's calls)

- Colour maths in CSS from the task's `--c` with relative colour syntax, roughly: fill
  `oklch(from var(--c) calc(l*0.5) calc(c*0.72) h)` to `calc(l*0.42)` top to bottom, rim at 20% of the colour, top
  highlight at 13% white; a `color-mix` fallback declared first for browsers without relative colour.
- One small shared length formatter ("45m", "1h", "1h 30m"; "N m left" rounds up, at least 1).
- On the new tab the tick stays a separate button beside the block's button (a button can't hold a button),
  placed in the title row; the block's left padding makes room for it.
- The running block's shade comes from a `--p` percentage set on the block; it moves as the clock re-renders.
