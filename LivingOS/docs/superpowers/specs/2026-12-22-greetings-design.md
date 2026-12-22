# Greetings like Claude's

Approved 2026-12-22 ("It's fine. I didn't mean the serif look").

## Why

The line above the search on the new tab is one of three fixed words by the hour ("Good morning", "Good afternoon", "Good evening"). The user finds it flat and wants it to feel like the greeting on Claude's home screen: warm, different from visit to visit, aware of the time and the day, and using their name.

## Goals

- A small pool of lines for each part of the day, plus lines that fit any time and a "Happy Friday" for the weekday.
- Their name in the line when they've given one; lines that read fine without it when they haven't.
- A fresh pick for each new tab, not the line they saw last; it stays put while the tab is open.
- A "Your name" field in Customize, under the Greeting choice.

## Non-goals

- The look stays as it is: Inter, 28 px, 600, same place. No serif face, no spark icon (the user said they didn't mean the serif look).
- No talk of tasks, deadlines or time tracked ("3 left today"). Claude's greetings don't do it, and the schedule right under the search already shows the day.
- No name from the Google account (that would need a new OAuth scope and a fresh consent).

## Approaches

1. **Pool picked at random per tab (chosen).** Lines grouped by part of day, any-time and weekday lines mixed in, one picked when the tab opens. This is how Claude's home screen behaves.
2. **One line per part of day, fixed.** What exists now plus a name. Rejected: the sameness is what the user dislikes.
3. **Lines that talk about the day's plan.** Rejected: not how Claude's greetings work, and it would repeat the schedule below.

## The design

Parts of the day, by the local hour:

| Part | Hours | Sample lines (with a name) |
|------|-------|-----------------------------|
| night | 22:00–05:00 | Hello, night owl. Up late, Sarthak? Burning the midnight oil, Sarthak? |
| early | 05:00–08:00 | Early start, Sarthak. Good morning, Sarthak. |
| morning | 08:00–12:00 | Good morning, Sarthak. Morning, Sarthak. Ready for today, Sarthak? |
| afternoon | 12:00–17:00 | Good afternoon, Sarthak. Afternoon, Sarthak. Back at it, Sarthak. |
| evening | 17:00–22:00 | Good evening, Sarthak. Evening, Sarthak. How was your day, Sarthak? |

Mixed into every part except night: Welcome back, Sarthak. Hey there, Sarthak. Sarthak returns! Mixed into early, morning and afternoon: Happy Friday, Sarthak (today's weekday).

Without a name, the name part drops out ("Up late?", "Morning", "Happy Friday"); lines that are only the name ("Sarthak returns!") leave the pool.

Picking: uniform over the pool for the current part of day, skipping the line shown last (kept in `localStorage['livingos.greeting']`). The tab keeps its line while open; it picks again only if the part of day changes, or if the name is cleared and the line needs it. Typing a name shows it in the line straight away.

## Calls made without asking

- The name lives in the new tab prefs as `ntp.name` (it's about the new tab's look), saved as they type, trimmed when shown, up to 24 characters. The field shows only while "Greeting" is chosen, right under that choice, with no visible label: placeholder "Your first name", accessible name "Your name".
- "Reset to default" in Customize keeps the name: it's not a look.
- The exact wording of the lines above is mine; the builder may polish it, keeping it short, plain and warm, with no "·".
- The pick logic lives in a new pure module `src/shared/greeting.js` with tests; `greeting()` leaves `src/shared/ntp.js`.
