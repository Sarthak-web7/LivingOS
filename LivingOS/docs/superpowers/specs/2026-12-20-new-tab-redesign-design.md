# New tab redesign, round 3 (2026-12-20)

## What the user asked for
- Search more prominent; focused and distracted minutes to its right.
- The schedule under the search, in the place the Today list held.
- No direct "add a task": tasks are added through the schedule, Google Calendar style.
- "One option at the end of the schedule, like Google Calendar": they chose **connecting Google Calendar through its API, two-way** (plan in Google and it shows here; plan in LivingOS and it shows in Google). That is the next project, not this one.
- Top priority on the right of the schedule.
- No "double tiles" (box inside a box, stacked bordered cards).
- Replace the fonts ("use the industry standard fonts"), less text, no all-caps labels.

## What was built
- **Type:** Inter Variable with optical sizes (`@fontsource-variable/inter/opsz.css`), bundled for offline use; Geist and Geist Mono removed. The monospace number style is gone: `.mono`/`--mono` became `.num`/`--num`, which is Inter with even-width (tabular) digits. Tight letter-spacing tuned for Geist was loosened for Inter's display cut.
- **Labels:** `.label`, `.sheet-label`, `.ring-label`, the planner's weekday heads and the schedule tag are normal case, not tracked capitals. Applies on every screen (new tab, planner, Time, Settings, setup, popup, lock screen).
- **Layout** (`Home.jsx`, `ntp.css`): two columns. Top row: the search (56 px tall, 17 px text) and `DayStats` (focused, distracted with a budget meter, a focus button). Bottom row: `Schedule` filling the window's height, and `TopPriority` + `DeadlineList` beside it. Below 1000 px it stacks.
- **Schedule:** no frame; hour lines fade out at the top and bottom edges. An "Any time" row at the top holds today's tasks without a time (open ones show; done ones and any past five fold into a "+N" chip). Each block has a round tick to mark it done (on hover, or always once done). Clicking an empty hour still opens the task dialog at that time. The now-line runs behind blocks so it never crosses a title.
- **Top priority:** plain rows split by hairlines: days left in large type ("days", "today", "over"), the title with its colour dot, the due day, the tally. Other deadlines follow as one line each.
- **Removed:** the Today list and its "Add a task" row, the search box's "+" quick-add and its hint, the left column. The sites list now lives only on the Time page (both numbers link there). The Customize panel lost "Today's tasks"; the other toggles were renamed to match the new places.

## Calls made without asking (check these)
- Sites list moved off the new tab (Time page has it).
- Untimed tasks shown as an "Any time" row, like a calendar's all-day row.
- Focus starts from the button beside the minutes (was in the Today list header).
- Greeting kept above the search; Customize can switch it to the clock or nothing.
- The popup's quick-add box was left as it is (the request was about the new tab).

## Later change: every task has a time (2026-12-22)

The user: "remove the option for non-timed tasks, it shouldn't be a thing". So:

- A task made without a time goes to the first free slot of its length on its day: from now on today, from the start of your day on other days (`suggestStart` in plan.js). The task dialog shows that time before you save, and the popup's quick add says where the task went ("Added “Essay outline” at 16:45.").
- No way to take a time off: the dialog's × on the time and the Plan page card's "Remove time" are gone, and so is the length picker that only timeless tasks used.
- The "Any time" row no longer holds tasks: it is the "All day" row, for Google Calendar's all-day events only. Those stay calendar entries and don't become tasks; a task made from one earlier goes, as if deleted in Google, unless it's done or edited here.
- A block missed on its day isn't carried into today without its time: it waits in the Plan page's "To place" list (`toPlace` in tasks.js), with tasks saved without a time before this change, and the plan-your-day prompt and notification say how many need a time.

## Next: two-way Google Calendar sync (decided, not designed)
- Direction: both ways.
- Needs a one-time Google Cloud setup by the user (project, Calendar API, OAuth consent, a Chrome-extension client ID) and a fixed extension ID (`key` in the manifest).
- Open for its design: which calendar LivingOS writes to (its own "LivingOS" calendar vs the main one), whether Google events become full LivingOS tasks, how priority/deadline/tally ride along (event `extendedProperties.private`), conflict rule, polling interval (no push without a server), and where the "Connect Google Calendar" option sits at the end of the schedule.
