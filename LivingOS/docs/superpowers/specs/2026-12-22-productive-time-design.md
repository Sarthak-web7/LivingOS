# Productive time, replacing focus mode: design

Date: 2026-12-22. Size: project. Status: approved 2026-12-22. Build plan: [2026-12-22-productive-time.md](../plans/2026-12-22-productive-time.md).

Research behind it: [productive-time-research.md](../../research/productive-time-research.md).

## Why

The user wants LivingOS to tell them how many minutes or hours of their day were productive, and how much went into each task. In their words, "no one goes for focus modes when they are doing something": starting a focus session by hand doesn't fit how they work, so the focus mode goes. Tasks become what productivity is measured against. A web task names the sites it's done on (a Coursera course, for example). Time counts toward it only while they are really working there: in that tab and interacting, or with a lecture actually playing. An open, idle tab doesn't count. Distracted minutes stay as they are.

## Goals

- One honest number for the day: **Productive**. It covers measured minutes on task sites plus minutes you add yourself, with the part added by you shown separately. There is a figure per task and a total.
- Nothing to start for web tasks. Counting happens on its own on a task's sites.
- A small island in the corner of task sites and helper sites shows that it's counting and how far along the task is. It opens into a hub to switch task, pause or mark the task done.
- Short trips to other sites while working count (helper sites). Long ones are asked about.
- A manual timer for offline work. It shows across all of Chrome and on the new tab.
- Counting carries on where the island can't be drawn (Chrome's PDF viewer, chrome:// pages).

## Non-goals

- Changing the Time page beyond renaming Focused to Productive. The user has their own plans for it; ask before touching it.
- Gemini judging whether a page belongs to a task. That comes later.
- Gated (distracting) sites as task sites or helpers. They stay distracted time, even when you arrive from a task (the user's option C, for now).
- Apps outside Chrome.
- Restyling the pass pill.
- Reading links typed in the quick-add title.

## Anti-goals

- **An island that distracts:** ticking seconds on the page, blinking, sounds, notifications, or a prompt mid-sentence. Prompts pulse once, slowly, then sit still. Only one shows at a time.
- **An inflated number:** an idle open tab, autoplay with nobody there, or time added by you mixed invisibly into measured time.
- **Real work lost without a chance to keep it**, such as reading without scrolling or notes on paper. The away question is the safety net.
- **A back door through the gate.**

## Constraints

- Chrome MV3. The background service worker can be stopped at any time, so state lives in storage, not in memory. `chrome.idle` can detect a minimum of 15 s; the app uses 120 s.
- Content scripts don't run on chrome:// pages, the Chrome Web Store, other extensions' pages, or inside Chrome's PDF viewer. The content script is built as a standalone file: Vite emits `content.js` by fixed name, and a classic content script can't load shared chunks. So it can't import from `src/shared/`.
- The user's style rules for anything they read:
  - Inter
  - less text
  - no "·" separators
  - no all-caps labels

## Approaches

**How it counts**

1. **Pages report, the background decides (picked).** The content script that already runs on every page reports whether the page is visible, when you last typed, clicked, scrolled or moved the mouse, and whether a video or audio is playing. It sends a heartbeat every 15 s while visible, and at once when one of those changes. The background is the single place that decides which task each second belongs to. It also runs the helper window, away time and the timer. Where the script can't run, the background falls back to Chrome's own signals.
2. **Background only**, extending today's tracker (active tab plus computer-wide idle plus `tab.audible`). Rejected: it can't tell a paused video from a playing one, or see a muted lecture with captions, which is the case the user cared about most.
3. **Each tab counts its own time.** Rejected: it double-counts with several tabs open, and time is lost when a tab closes before saving.

**Where the island lives**

1. **Drawn in the page by the content script, in a closed shadow root** like today's pass pill, so site styles can't reach it (picked).
2. Chrome's side panel. Rejected: it takes width from every page.
3. Document picture-in-picture. Rejected: it needs a click every time to open.
4. A small separate window. Rejected: it steals focus.

**The island's look** (mockups shown in the browser)

1. **A. Island, like the iPhone's Dynamic Island (the user's pick).** A black capsule with a ring that fills toward the task's planned time, plus the minutes. It opens into a card on arrival or click, then shrinks back.
2. B. Control bar like a recording bar (Fabric, Loom, Wispr Flow), with engagement bars and an always-visible pause. More to look at.
3. C. An always-open live card with the task name, progress and pause. The biggest thing on every page.

## Design

### Words used here

- **Task site:** a link saved on a task, a domain plus an optional path.
- **Helper:** a site you marked as helping a task.
- **Active task:** the task the time is going to right now.
- **Hop:** time on an unknown site after leaving the active task's sites.
- **Added by you:** time counted on your word (the away question, or the manual timer) rather than measured.

### A task's sites

- The task dialog gets an **Online** row with a switch. Turning it on shows a Sites field:
  - Paste a link or type a domain. It's saved as `domain/path`: lowercase, no scheme, no `www.`, no query, hash or trailing slash. For example, `coursera.org/learn/machine-learning`.
  - It shows as a chip with the site's favicon and an ×.
  - A task can have several.
  - Turning the switch off clears them.
- Any domain on the distraction list (`settings.sites`) is refused, with a short note that it's behind the gate. This is option C.
- Helpers the task has collected show under its sites as chips. Removing one there is how you take it back.
- New task fields, both defaulting to `[]` in `withTaskDefaults` and `newTask`:
  - `sites: string[]`
  - `helpers: string[]` (domains only)

**Matching.**
- A page matches an entry when its host is the entry's domain or a subdomain of it, and its path starts with the entry's path at a `/` boundary.
- Specificity is the entry's path length. `coursera.org/learn/ml` beats `coursera.org`.
- Only open tasks (not done) take part, whatever their day.
- An entry whose domain was later added to the distraction list is skipped: it's distracted time now.

### What counts as a productive second

A second counts toward the active task when one page on a matching site is both on screen and engaged.

- **On screen:** the page is visible (`document.visibilityState`), in a window that isn't minimized.
- **Engaged:** either of these:
  - input in the page (keys, clicks, scroll, pointer movement, touch) in the last 2 minutes
  - a `<video>` or `<audio>` in the page actually playing (not paused, ended or stalled), muted included
- **One second, one place.** If two pages qualify at once, the one in the focused window with recent input wins; otherwise it's the one playing.
- **Locked screen** (`chrome.idle` state `locked`) stops counting at once.
- **Frames.** The content script runs in all frames (`all_frames: true`), so a player or editor embedded in an iframe counts. Each frame reports to the background, which combines a tab's frames into one engagement state. Only the top frame draws the island.
- **Fallback where the content script can't run** (the PDF viewer, chrome:// pages, the Web Store): the page counts as engaged when its window is focused and `chrome.idle` says active, or when `tab.audible`. That's today's tracker rule.
  - The background uses it for a tab that matches a task site but has sent no heartbeat for 30 s.
  - The island doesn't show there; counting carries on.
- The per-site stopwatch for the Time page keeps working as today. Every engaged second is also credited to `day.sites[host]`.

### Which task gets the time

- **On a task site,** the most specific match wins. Ties go to:
  1. the task whose block is on now
  2. the task worked on most recently
  3. today's task before tasks on other days
- **Switch** in the hub overrides this for that site until the day ends. It's saved as a pin.
- **Landing on another task's site** makes that task the active one. Any hop in progress settles as counted first, since you're back on task work.
- **The active task** stays active while you're on its sites, its helpers, or in a hop. It ends when:
  - a hop ends without counting
  - you press Done
  - the day ends
- **Paused** means nothing counts and nothing is asked (see Pause).

### Hops and helpers

- Leaving the active task's sites for a site that isn't a task site, a helper or on the distraction list starts a **hop**. Its engaged seconds are held aside as pending: they're shown in the island's number but not yet written to the day.
- **Back within 7 minutes** to the task's sites or helpers: the hop counts.
- **Still in the hop at 7 minutes:** the island asks "Helping with *Week 3 lecture*?" with Yes and No, on whichever site you're on then. Moving between unknown sites doesn't restart the 7 minutes. If a video is playing, the question waits for the next pause or end.
  - **Yes** counts the whole hop and adds the current site's domain to the task's helpers. From then on it counts without asking, but only while that task is active. A helper alone never starts counting.
  - **No** drops the hop. The active task ends, and that site isn't asked about again for that task today.
  - **Unanswered when you leave the site** counts as No, and nothing is remembered.
- **Distracting sites** never count. Time there is distracted. It doesn't end the hop's 7 minutes early, but it doesn't add to them either.
- Settled hop seconds are written to the day with the times they happened, as `f` (counted) or `n` (not counted). So segments can be written after later ones.

### Away time

- You were on the active task's site. Then you came back to it after 5 minutes to 2 hours with no engagement anywhere in Chrome. A locked screen counts as away too. In that case the island asks "Away *14m*. Count it?" with Count it and Skip.
- Time engaged on other sites in between is a hop, not away time.
- **Count it** writes the gap as `m` (added by you).
- Not asked after Pause, after a gap under 5 minutes or over 2 hours, or when you come back somewhere other than the task's sites.

### Still watching

- After 20 minutes of a video playing with no input, the island asks "Still watching?" with Yes. Time from that moment is pending.
- **Yes, or any input on the page,** counts it and restarts the 20 minutes.
- **The video ending or pausing with no answer** drops the pending time.

### Pause

- **Pause** (in the hub) stops counting at once and suppresses the away question.
- Counting comes back by itself at the first activity on a task site after at least 2 minutes with no input anywhere, so a pause you forget never loses a day. Clicking the island resumes at once.
- The timer has its own pause (see below).

### The manual timer

- For offline work.
- **Started from:**
  - the play button beside the day's numbers on the new tab
  - a task's popover in the Plan page
  - a task row in search
  - the popup
- **Mechanics:** these are today's focus session, renamed.
  - `timer: { taskId, startedAt, accMs, runningSince, lastSeen }` replaces `focus`.
  - It has pause, resume and stop.
  - If the computer slept or Chrome closed, it stops at the last sighting plus 30 s (today's checkpoint rule).
- **What counts:** wall-clock time, written as `m` (added by you). Seconds while a distracting site is on screen are distracted instead and don't count toward the timer.
- **While it runs, automatic counting is off.** The timer has the time.
- **The island on every site:**
  - It shows the timer, with an amber ring (`--amber`) and a stopwatch icon in the ring.
  - The ring fills toward the task's planned length: its estimate, or its block length, or no fill without either.
  - When the ring is full it pulses once and keeps counting until stopped.
  - Its card has Pause or Resume, Stop and Done.
- **On the new tab:** the play button becomes the running timer (task colour dot, elapsed time). Clicking it opens a small popover with the task, elapsed against planned, Pause or Resume, Stop and Done.

### The island

The look is as approved in the mockups (`.superpowers/brainstorm/…/pill-look-v2.html`, option A, and `island-moments.html`). Values:

- **Capsule:**
  - 38 px high, radius 19, background `#000`, shadow `0 10px 28px rgba(0,0,0,.28)`
  - bottom-right, 16 px from the edges
  - on the left, a 24 px ring: progress in the task's colour (`colorHex(task.color)`, else `--daylight`) on a `#2b2b31` track, with a 7 px dot in the middle
  - 26 px gap, then today's minutes for the task, 14 px semibold, tabular numbers, `--paper`
- **States:**
  - **Counting:** as above.
  - **Not counting** (idle): grey ring, hollow centre, minutes in `--ash`.
  - **Paused:** a pause glyph in the centre, grey.
  - **Helper or hop:** a link icon in the centre, in the task's colour.
  - **Timer:** amber ring, stopwatch icon.
- **Card:** opens on click, and for 4 s when you arrive (you land on the task's sites after more than 7 minutes off them).
  - Width 286, radius 26, padding 16.
  - Contents, top to bottom:
    - a small ring with "Counting" (or the state), and an × button
    - the task title, 15 px semibold
    - minutes, 30 px semibold, with "of 1h 30m planned" in `--ash` (no "planned" part without an estimate or block)
    - a 4 px progress bar
    - buttons: Pause, Done (light) and Switch (quiet)
- **Switch:** the card turns into the list of open tasks matching this page, today's first, then a "Later this week" group, each with its minutes today. Picking one pins it.
- **Questions:** a wider capsule, at least 44 px high, radius 22.
  - The ring is on the left, then a 12.5 px question, then a light button (Yes, Count it) and a dark one (No, Skip).
  - It arrives with one 2.4 s glow (`--daylight` at 35%) and then stays still. There's no glow with `prefers-reduced-motion`.
  - Only one question at a time, in this order: away, helper, still watching.
- **Numbers on the page change once a minute.** No seconds anywhere on sites.
- **Where it shows:**
  - task sites and helpers of the active task, and hop pages
  - every page while the timer runs
  - never on LivingOS's own pages
  - on a page holding a pass, it sits above the pass pill with a 10 px gap
- **×** hides it on that tab until something new happens: a new arrival, a question, or the timer starting. Counting carries on.
- **Hidden in fullscreen** (`document.fullscreenElement`).
- **Draggable.** It snaps to the nearest corner, remembered per domain (`islandSpots`).
- **Settings switch.** A **Productive time** group in the Settings panel has one switch, "Show the island" (`settings.island`, default on). It isn't a gate rule, so it applies on Save without waiting a day. When it's off, no island and no questions: helper hops past 7 minutes aren't counted, and away time isn't asked about.
- **Accessibility:**
  - The capsule is a button with a label like "Week 3 lecture, 42 minutes today, counting".
  - Questions never take keyboard focus from the page.
  - Esc closes the card.
- **Styles** go in a constructable stylesheet (`adoptedStyleSheets`), so page CSP can't block them. Font: `Inter, system-ui, …`; no web font is loaded into pages.
- **Messaging:**
  - The content script only renders. It gets its state from the background: it asks once on load, then the background pushes changes to the tab.
  - It sends back heartbeats and button presses: pause, resume, done, switch, yes, no, count, skip, dismiss, drag position.
  - Done marks the task done through the background's queue. The card shows a tick for a moment, then the island moves to the next matching open task or goes away.

### Storage

- **`day:` records:**
  - Segment kinds become:
    - `f` productive, measured (past Focused minutes stay `f`, so they read as Productive)
    - `m` productive, added by you
    - `d` distracted
    - `n` other
  - `day.tasks[id]` is productive seconds (both kinds); new `day.byYou[id]` is the added-by-you part.
  - Productive is the sum of `f` and `m`.
- **`taskTime[id]`** stays the all-time total. Add a last-worked time per task for the tie rule.
- **`timer`** replaces `focus`.
- **`track`** (local) holds what must survive the worker stopping:
  - the active task
  - the hop and its pending spans
  - the pause
  - today's pins and "asked, said No" marks
  - the open question
  - the away start
- **Per-tab engagement** from heartbeats goes in `chrome.storage.session`.
- **`settings.island`, `islandSpots`.**

### The new tab and other pages

- **DayStats:**
  - "Focused" becomes **Productive** (`f` + `m` seconds today, including the running timer).
  - Its hover title gives the split, for example "40m added by you".
  - The play button starts the timer, or shows the running timer (see above).
- **Removed:** the Focus page (`#/focus`, `Focus.jsx`) and its styles; the `focus:*` messages (replaced by `timer:*`); `focusElapsed` and `focusedSeconds` (replaced by a productive helper).
- **Gate:** the "Back to …" button goes to `#/`.
- **Plan page popover:** "Focus" becomes "Start timer".
- **Search:** a task row starts the timer and stays on the new tab.
- **Popup:** "Start focus" becomes "Start timer"; "Focused today" becomes "Productive today".
- **Schedule, DayLine and Time:**
  - They draw `m` like `f`.
  - The Time page renames Focused to Productive, with "*40m* added by you" under it.
  - Its Tasks list's empty text becomes "No productive time yet. Add a site to a task, or start its timer."
- **Customize:** the "Focus time" toggle becomes "Productive time", with the note "Productive and distracted minutes, beside the search."
- **`nowAndNext`:** takes the running timer instead of `focus`.
- **Manifest description:** "a focus timer" becomes "productive time per task". `content_scripts` gets `all_frames: true`.
- **PRIVACY.md:**
  - Add that LivingOS notes whether you're typing, scrolling or playing a video on a page, and when, to count productive time, never what you type or watch. It stays in the browser.
  - Change "focus sessions" to "timers".

### Upgrading from focus mode

On update, a running focus session is ended and written as before, and the `focus` key is removed. Past `f` minutes need no change.

## Left to the builder

- Module layout:
  - Suggested: the pure decision logic (matching, who gets a second, hops, away, still-watching) in `src/shared/` with `node --test` tests, and a background module that replaces `tracker.js` and `focus.js` and feeds it.
  - The island as vanilla DOM in `src/content/`.
- Message names.
- Heartbeat details: which events, throttling, capture-phase media listeners.
- Exact `track` shape.
- Writing settled spans into the right day when they cross midnight.
- Formatting minutes (reuse `duration`).
- Drag feel.
- The new-tab timer popover's layout. Match the Plan page's popovers.

### Shown in the approved mockups

The user saw these and said they look fine:
- the 4 s arrival card
- Switch listing only matching tasks, today's first
- the helper question at 7 minutes, with Yes adding the site
- the away question, marked "added by you"
- "Still watching?" at 20 minutes, which stops counting from the moment it asked when unanswered
- the timer's amber ring that pulses once when full
- one slow pulse instead of blinking

### Calls made without asking

1. The other thresholds:
   - 2-minute input grace, fixed (sizing it to the words on screen is for later)
   - away asked between 5 minutes and 2 hours
2. Distracting domains can't be saved as task sites (follows from option C).
3. Helpers count only while their task is active; they never start counting alone.
4. An unanswered helper question counts as No when you leave the site.
5. The timer takes all the time while it runs, and its minutes are "added by you".
6. Pause resumes by itself at the first activity after 2 minutes quiet.
7. Switch pins a task to a site for the rest of the day.
8. Pending hop time shows in the island's number before it's written to the day.
9. A Settings switch turns the island off, and with it the questions.
10. Landing on another task's site makes that task active and counts the hop that led there.
11. A locked screen counts as away, so its time can be added on return.
12. Things left out of the first version, kept from earlier ideas: the "Left off" line, longest stretch, "Hide on this site" and a keyboard shortcut. They weren't in the approved mockups.

## Changes after use (2026-12-22, second round)

The user's feedback after using the island, and what was built:

- **No Done in any timer.** Done in the timer marked the whole task done, so the island (timer card and site card) and the new tab's timer card lose Done, and the island loses Not done. The island still shows a tick on a done task.
- **A task marks itself done once its planned time is in** (today's seconds for it reach its estimate, or the 1 h default for a block). Its sites keep counting that day, and a running timer keeps running; Stop ends it.
- **The schedule's tick shows once the block is over.** Done is for after the time you meant to work (work 10 to 11, tick after 11), and the same tick takes a done task back. Before the end, a task that marked itself done shows its tick without the press. Tasks with no time keep the tick all day. The Plan page's block card follows the same rule.
- **No island on gated sites, except YouTube.** Reddit or X behind the gate get none; YouTube keeps it, since tutorials and lectures live there. Ungated sites keep it whatever they are.
- **Glass, not black.** The island, its card and question, and the pass pill use the new tab's frosted glass: dark enough that grey text holds on a white page, with a thin bright rim so it stays in sight on a dark one. The quiet island is no longer dimmed: on YouTube's dark theme the dimmed black capsule had all but disappeared. The new tab's timer card is the tiles' glass while a wallpaper is up.
- **The new tab's timer reads as a third number** beside Productive and Distracted: a live amber dot (pause bars when paused), the clock in the same type, the task under it, and an amber line toward its planned time. With no timer: a round glass play button and the task on now.

## Changes after use (2026-12-22, third round)

- **Undo after ×.** Hiding the island leaves a small "Hidden" capsule with Undo for 5 seconds; Undo brings it back in that tab.
- **Site time finishes a task at any hour; timer time asks.** A task marks itself done only when time on its own sites (today's seconds minus the part added by you) reaches its planned time, whenever in the day that happens: a Coursera block planned for 13:00 to 14:00 done from 10:00 to 11:00 is done at 11:00. When the planned time is in only with the timer (or time counted after the away question), nothing is marked: the island asks once, "Done with Read chapter 3?" (Done, Not yet), on whatever site you're on, and Done marks it and stops its timer. The new tab's schedule and the Plan page highlight that block in amber with its tick live at once, until it's done or the day ends. Its tick then works both ways straight away, so a misclick can be taken back; a task its sites marked keeps its tick fixed until its block is over.
- **Done early looks different.** A task done before its block is over, by itself or by you, shows "Early" on its block in place of its length, with a solid outline in its colour instead of the dashed one.
- **A task's time stacks through the day.** Site time, timer sessions and counted time all add to the task's total for today, and every clock shows that total: 10 minutes this morning, and a new timer starts at 10:00 with 50 left (the new tab's timer, its card, the popup; the island already did). Each day starts its plan again from zero.
- **The timer's task is always picked.** Both play buttons (the new tab's and the quiet island's) open a list of today's open tasks, with nothing preselected; a book has no site, so the timer can't guess. The other ways to start one (the Plan page's block card, search, the popup) already name a task.

Builder's calls: the question is asked once per task per day and kept as `doneAsk` ({ day, open, asked }) in local storage; it shows on every tab's island, after a tab's own question, and even where × was pressed before it was asked.

## Motion (2026-12-22, fourth round)

The user asked for the island to move like Apple's Dynamic Island: the shape expands when a notification comes and contracts after, text comes in rather than popping, "fluid animations, bouncy animations". The look stays as it is (the translucent frosted glass). They approved the proposal with "build it the way you say".

- **One glass shape.** The glass moved off each shape (capsule, card, question, heads-up, Undo) onto one shell that stays on the page; the script sets its size and springs it to the size of what it shows. What it shows sits in a face pinned to the island's corner, so a new shape grows out of that corner.
- **Springs.** Growing: bounce 0.32 (about 5% overshoot). Folding back: bounce 0.2, since a bounce sized to a tall card squashed the 38 px capsule to 32 px. New numbers on the same shape: no bounce. Springs are CSS `linear()` easings worked out in `src/content/motion.js` (SwiftUI's model: perceptual duration and bounce).
- **Text.** The old face blurs and shrinks away over the new one (170 ms). The new face's lines each come in out of a 6 px blur, rising a little, 32 ms apart, starting a beat after the glass starts to grow.
- **Minutes.** A new minute on the same shape rolls only the characters that changed, lined up from the right (9m to 10m keeps the m), up and out with a slight blur. No bounce, so the once-a-minute change stays quiet.
- **Arriving and leaving.** The island grows out of an 18 px dot in its corner when a page gets it, and shrinks back into the dot when it goes (Undo running out included; the Undo capsule's own fade is gone).
- **Moving.** After a drag, and when the pass pill pushes it up, the island glides into its corner with a small bounce instead of jumping.
- **Reduced motion** (Windows animation effects off): no springs, no glide, no roll; the glass snaps to size and faces fade.

Builder's calls: what counts as a new thing to morph to (`islandForm`): the shape, task, mode, question, heads-up or the review card opening; anything else (minutes, progress, the review list shrinking) updates in place. An update that lands while a face is still fading in morphs instead, so nothing pops. The question and heads-up glow (and the timer's amber "full" glow) moved onto the glass. The capsule's focus ring is drawn on the glass, since the glass clips its contents.

## Later

- Gemini deciding whether a page (including a gated one) belongs to a task.
- Grace sized to the words on screen.
- "Left off" line.
- Longest stretch.
- Estimate accuracy per task.
- The Time page changes the user has in mind.
