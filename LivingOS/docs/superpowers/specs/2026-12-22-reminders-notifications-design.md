# Reminders and notifications: design

Date: 2026-12-22. Research: [notifications-research.md](../../research/notifications-research.md).

## Why

The user's words: wherever they are in Chrome, the island (the HUD) should be where reminders and notifications show up. When the day finishes it should ask about the tasks that weren't marked done ("How about the tasks, and what are the things that I've been doing?"). If they've been browsing other things for a long time (45 minutes, an hour), the island should ask what happened. The dashboard should have notifications too. They asked for the research first, then the build, and handed the design calls over ("make the design and implementation plan") without answering the open question, so the calls below marked **(my call)** are mine.

## Goals

- One notification system with three levels: **ask** (a question that waits for an answer), **heads-up** (shown for a few seconds, then folds away), **inbox** (waits in the list, no interruption).
- The island shows asks and heads-ups on web pages. The dashboard gets a bell with a list of today's notifications and anything that needs an answer.
- Four new things to say: a block is about to start, a block started without you, a long stretch off your tasks ("What happened?"), and the end-of-day review of open tasks with what you did. Plus two inbox notices: distraction budget nearly used, a deadline today or tomorrow.
- The two existing nudges (Plan your day, Cross out today) move onto the same system.
- Windows notifications only when Chrome isn't in front.

## Non-goals

- No notifications about other people, email or Google Calendar invites.
- No sounds.
- No change to the existing island questions (helper, away, still watching, Done with X?): they keep their rules. Done with X? also shows on the dashboard's list (it's already in storage as `doneAsk`).
- No Gemini wording. No Time page changes.

## Anti-goals (would make it a failure even if it works)

- A steady drip of interruptions. The research is clear that people stop reading alerts that come often, and that pushy nudges get extensions uninstalled.
- Guilt. "What happened?" asks; it never says "you wasted".
- A bell whose count is always lit.
- Covering the page or taking keyboard focus.

## Constraints

- Everything the island draws is worked out in the background (`src/shared/island.js`) and sent ready to draw; the content script can't import shared code (`src/content/*` only).
- Island DOM: createElementNS + CSSOM in a closed shadow root, no innerHTML, no style attributes.
- The worker can stop at any moment: every bit of state is in storage and survives JSON.
- The island only shows where it can: web pages, not gated sites (YouTube excepted), not chrome:// pages, the new tab, or fullscreen. Notices that couldn't show wait.
- Look: dark frosted glass like the island today, Inter, no "·", no all-caps, less text.
- Settings saved through `saveSettings`; the new keys are flat (shallow defaults), and none of them is a gate loosening.
- No commit steps: the user commits their own work.

## Approaches considered

1. **One inbox in storage, worked out in the background (chosen).** A pure module decides what's due; the worker writes it to one `inbox` list; the island and the dashboard both read from it. One source of truth, unit-testable, and the island keeps its "background decides, page draws" rule.
2. **Each surface decides for itself.** The dashboard computes its own reminders from tasks, the island its own. Less plumbing, but the two disagree (a reminder read on the island still shows as new on the dashboard) and nothing can cap interruptions across both.
3. **Windows notifications for everything.** Least code (`nudge.js` already does it), reaches you outside Chrome, but Windows hides them in fullscreen and Focus, they can't take an answer with several choices, and the user asked for the island to be the place.

## The notifications

| Kind | When | Level | Island | Dashboard | Windows |
|---|---|---|---|---|---|
| `soon` | 5 min before a block starts (a task with a time, today, open) | heads-up, time sensitive | "Physics lab in 5 min" + **Open** (its site) or **Start timer** (no site) | list | if Chrome isn't in front |
| `late` | 10 min into a block you haven't touched (not the active task, not on the timer, nothing worked on it since the block started) | heads-up | "Physics lab started 10 min ago" + Open / Start timer | list | no |
| `drift` | a stretch off your tasks reaches the drift length (default 45 min) | ask | the drift card (below) | Needs you, with the answers | no |
| `review` | 30 min before the day ends, while a task planned today is still open | ask | "Day's ending. 3 open" + **Review** | Needs you + the evening dialog opens by itself | if Chrome isn't in front |
| `plan` | as today (day start until the tally opens, not planned yet) | heads-up | "Plan your day" + **Plan** | list (the dialog still opens by itself) | if Chrome isn't in front |
| `tally` | as today (2 h before the day ends, a deadline to mark) | heads-up | "Cross out today" + **Open** | list (the dialog still opens by itself) | if Chrome isn't in front |
| `budget` | distracted time passes 80% of the budget, then 100% | inbox | none | list | no |
| `deadline` | at day start, for each open deadline due today or tomorrow | inbox | none | list | no |

**(my call)** 5 minutes ahead: the research found reminders a minute before didn't help, and ones that name the task and the action did. `late` exists because a heads-up can be missed; it fires once per block.

### The drift check

- **The clock.** Time counts toward a stretch only while you're using Chrome and nothing is going to a task: not on a task's sites or a helper, no running timer, and not within the 7 minutes after leaving a task's sites (that's the helper question's window). Distracted time on gated sites counts. Time away from Chrome doesn't count and doesn't reset; 20 minutes or more with nothing in Chrome is a break and resets the stretch **(my call)**. Being on a task resets it. Counting paused with Pause doesn't count.
- **When it asks.** The stretch reaches `driftMin` (30 / 45 / 60, or off; default 45), inside the day's hours, while at least one task planned today is still open, the island is on, not after "Not today", not inside a Break's 30 minutes.
- **The card** (on every tab with an island, until answered; held back while a video plays on the page in use, shown at the next pause or tab switch):

  ```
  ( ● 45m off your tasks              × )
    What happened?
    [ Taking a break       ]
    [ Something came up    ]
    [ Back to Physics lab  ]
    Not today
  ```

- **Answers (my call, the user didn't answer this one):** Taking a break: quiet for 30 minutes, stretch reset. Something came up: stretch reset, kept as the reason. Back to <task>: the task is the one `nowAndNext` picks (the block on now, else the first open one today); opens its first site in a new tab, or starts its timer if it has no site. Not today: no more drift checks today. × closes it without an answer, the stretch resets. Going back to a task on your own also closes it ("Went back").
- Every stretch that was asked about is logged with its length and answer, for the evening review.

### The end-of-day review

- **Opens** 30 minutes before Day ends (Settings), never before the day starts, and stays open until midnight or until every task is settled **(my call: "when the day finishes" leaves time to act)**. Only tasks planned today and not done; a task that marked itself done isn't asked about.
- **Per task:** Done, or Tomorrow (same start time tomorrow if free, else the first free slot; a repeated task's session has no Tomorrow, its next session is planned). **All to tomorrow** settles the rest. **Later** hides it for 30 minutes (island) or closes the dialog.
- **What you did:** productive time, distracted time against the budget, "4 of 6 done", the top three tasks by time, and the drift log ("Off your tasks: 45m, a break").
- **Island:** a capsule "Day's ending. 3 open" with **Review**, which opens a card: one line of the day's numbers, then the open tasks with Done and Tomorrow, then All to tomorrow and Later.
- **Dashboard:** an Evening review dialog that opens by itself on the new tab once a day (like the tally), and from the list.

```
 Tuesday, 22 December                                   ×
 Day's ending
 3h 10m productive   42 of 60m distracted   4 of 6 done

 Still open
  ● Physics lab           2h      [ Done ] [ Tomorrow ]
  ● Read chapter 3        45m     [ Done ] [ Tomorrow ]

 What you did
  Week 3 lecture     1h 20m
  Essay              55m
  Off your tasks     45m, a break

                         [ Later ]  [ All to tomorrow ]
```

## Where it shows

### The island

- **Heads-up:** the capsule widens for 8 seconds with the message and one action, glows once, then folds back (hovering holds it open, × folds it at once). Shown only on the page in use. One that couldn't show (no web page in use) waits for one while it still makes sense: `soon` until the block starts, `late` until it ends, `plan` until the tally opens, `tally` until midnight.
- **Asks:** shown on every tab with an island until answered, after that tab's own question (helper, away, still watching) and after Done with X?. Order: review, then drift.
- **Breakpoints:** asks and heads-ups other than `soon` don't arrive while a video plays on the page in use; they wait for a pause, a tab switch or a page load.
- **Cap:** at most one new interruption (a heads-up or a first showing of an ask) every 10 minutes. `soon` is exempt (time sensitive). The existing questions are untouched.
- With the island off in Settings, nothing shows on pages: notices go to the list, and Windows notifications still follow their rule.

### The dashboard

- A bell in the top bar (new tab, Plan, Time), left of the planner icon. A count shows the open asks plus items not yet seen, as a small number (9+ above nine); nothing when zero.
- Clicking opens a panel under it (a popover, ~340 px, glass on the photo like the other tiles): **Needs you** (drift with its answers, the review with Review, Done with X? with Done / Not yet), then **Today** and **Earlier** (the last 7 days), newest first, each row: a small icon, one line, the time, and its action. Opening the panel marks everything in it seen.
- Actions: soon/late Open or Start timer; plan opens the planner; tally opens the tally dialog; review opens the evening dialog; budget opens Time; deadline opens the task.
- Empty: "Nothing yet today."

### Windows notifications

- Only for `soon`, `review`, `plan` and `tally`, only when no Chrome window is in front, and only with "Windows notifications" on. A click opens the same thing the list's action does.
- **Change from today:** Plan your day and Cross out today no longer pop up in Windows while you're in Chrome; they show on the island instead.

## Settings

A new "Reminders" section in the Settings panel, above "Your day":

- Block reminders (toggle, on): `soon` and `late`.
- Check in when off tasks: Off / 30 / 45 / 60 min (chips, default 45).
- Evening review (toggle, on).
- Budget and deadline notices (toggle, on).
- Windows notifications (toggle, on): "When Chrome isn't in front".

Keys: `remindBlocks`, `driftMin` (0 = off), `remindReview`, `remindNotices`, `systemNotify`.

## Storage

- `inbox` (local; the dashboard reads it): `{ items, lastInterrupt }`. An item: `{ id, kind, day, at, taskId?, text, strong?, open?, answer?, seen, shownAt?, data? }`. Ids are stable per day (`soon:<taskId>:<day>`), so an item is added once. Items older than 7 days are dropped.
- `driftClock` (local, not read by pages, written every tick): `{ day, at, offMs, quietUntil, notToday }`.
- `doneAsk` added to the keys the dashboard reads, for Needs you.

## Pieces

- `src/shared/notices.js` (new, pure): kind table, due notices from tasks/settings/day/now, the drift clock step, the review list and "move to tomorrow", what to present on a page (asks first, then a fresh heads-up, under the cap and breakpoints), inbox add/prune/answer/seen, the badge count.
- `src/background/notify.js` (new, replaces `nudge.js`): runs inside `counter.tick` after the step, writes `inbox` and `driftClock`, fires Windows notifications, handles their clicks and the island's answers (drift, review, heads-up actions).
- `src/shared/island.js`: the view gains `note` (heads-up) and the `drift` and `review` question kinds.
- `src/content/island.js` + `island-css.js`: the heads-up shape, the drift card, the review capsule and card.
- `src/newtab/Inbox.jsx` (new): the bell and its panel. `src/newtab/Review.jsx` (new): the evening dialog. `TopNav` gets the bell; `Home` opens the review by itself and on `#/?review=1`.
- `src/newtab/Settings.jsx`: the Reminders section. `src/shared/settings.js`: the new defaults.

## Left to the builder

- Exact wording beyond the lines above, kept short.
- Icons for the list rows (lucide, 14 px).
- How the island card lays out on very narrow windows.
- Test layout: pure logic gets node tests; the island and dashboard get scratch-script checks in headless Chromium like earlier rounds.

## Calls made while building

Where the build settled something the sections above leave open or say differently:

- **Storage.** An item's line is `before`, `strong` (bold) and `after` rather than one `text`. Items also carry `until` (when a heads-up stops making sense), `shownAt`, `sysAt` (sent to Windows), `laterUntil` (the review's Later on the island) and `answeredAt`. `driftClock` also keeps `lastUse`, the last moment Chrome was in use, for the 20-minute reset.
- **A day that ends after midnight** (Day ends at or before Day starts) runs to 24:00 for every "inside the day" check: the review, the budget notice and the drift check.
- **Tomorrow** keeps the same time when it's free, else takes the first free slot after that time, else the first free slot from the start of the day.
- **Back to <task>** is the task named when the check opened; if that task has since been deleted or done, the one on now.
- **Several heads-ups waiting:** a block about to start goes first; the rest show one at a time, newest first.
- **A hidden island** (× on a tab) comes back for a new heads-up or a new ask.
- **The open review's line** keeps its count current ("2 open" after one is settled).
- **Clicking a Windows notification** also brings the Chrome window it opened in to the front.
- **The island's review card** puts Done and Tomorrow under each task's title, so titles aren't cut short.
- **The list:** rows that were new when it opened keep a small dot while it stays open. Rows from earlier days have no action, except a deadline (opens the task). The deadline action on Plan and Time opens the new tab at `#/?task=<id>`.
- **The evening dialog:** its numbers include the running timer. All to tomorrow is greyed out when only repeated sessions are left.

After the final review:

- **A heads-up over a question:** a heads-up shows over an open question (the drift check, the review) for its 8 seconds; the question then comes back as it was.
- **Notices wait** in fullscreen and on pages where LivingOS can't draw (the Web Store, a PDF), and show on the next page that can.
- **The minutes in a heads-up** are worked out when it shows ("in 1 min", not the "in 5 min" it was made with), on the island and in Windows.
- **A late heads-up** is dropped once you start on its task (its site, its timer). A heads-up is also dropped when its block moves to another day.
- **20 minutes without Chrome** starts the drift stretch over, also when Chrome was closed or the computer slept.
- **Time on LivingOS's own pages** (the dashboard, Plan, Time) holds the drift clock: planning isn't "off your tasks".
- **Turning a reminder off** in Settings also takes away what it already put up: an open check or review closes, heads-ups and list items waiting are marked seen.
- **The review** doesn't go to Windows once you've seen it on the dashboard.
- **A Windows notification for a block with no site** opens the dashboard rather than starting the timer: a click from outside Chrome shouldn't start counting before you're back.

## Manual checks (real Chrome, real Windows)

1. **A block reminder outside Chrome.** Plan a task with a site to start in 7 minutes, then switch to another app. About 5 minutes before the start, a Windows notification "Physics lab in 5 min" appears. Clicking it opens the task's site in Chrome, in front.
2. **The same reminder inside Chrome.** Repeat with Chrome in front on any website. There's no Windows notification; the island widens with "Physics lab in 5 min" and Open for about 8 seconds, glows once, then folds back.
3. **The drift check.** With a task planned today and still open, browse non-task sites for 45 minutes (Settings → Reminders → Check in when off tasks: 30m shortens the wait). The island shows "45m off your tasks / What happened?". Taking a break closes it, and no check comes back for 30 minutes.
4. **A break resets it.** Leave Chrome for 20 minutes or more partway through a stretch (another app, Chrome closed, or the laptop asleep); the count starts over.
5. **The evening review.** With tasks still open, 30 minutes before Day ends the island shows "Day's ending. N open" with Review. The next new tab opens the Evening review once. Tomorrow moves a task to tomorrow.
6. **Fullscreen and video.** Nothing appears over fullscreen YouTube; a block reminder that came up meanwhile shows once you leave fullscreen. With a video playing (not fullscreen), only a block reminder shows; the drift check waits until the video pauses or you switch tabs.
7. **The bell.** The new tab's bell shows a count while something is new or needs an answer. Opening it clears the count, except for questions still waiting.
