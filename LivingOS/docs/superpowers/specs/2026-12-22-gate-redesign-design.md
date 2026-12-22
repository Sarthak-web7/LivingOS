# Gate redesign: a moment of choice, a lucky draw, a simple fight

December 22, 2026. Design for replacing the gate's 3-minute wait and pixel-art boss fight. Research behind it: `docs/research/reports/Gate design for distracting sites.md` (notes in `docs/research/research_notes/Gate design for distracting sites/`).

## Intent

The user found both ways in "really brutal": a 3-minute wait that restarts if you leave the tab, or a hard 60–110 s boss fight with 3 tries. What they want, in their words: the person should feel there is a barrier, and that crossing it "isn't worth it", so they choose not to go, and the gate should be interesting rather than punishing.

The research agreed with them and added a sharper point. Long waits and hard fights make the site feel *more* worth reaching: waiting after "I still want in" is a cost already paid, the countdown keeps the site in view, and "Earned." licenses indulgence. What makes people decline is a short moment of choice, a concrete alternative one click away, and their own memory of how the last visits felt.

The user accepted all five research changes, then shaped the fight: luck decides **which boss you get** (easy or hard), skill decides the fight ("luck but not mainly luck"). A pure-luck duel was rejected ("you aren't fighting a boss at that point"). The look goes back to the first version: "a simple fight in a simple room", plain shapes, no Warden, no shrine scenery.

## Goals

- Turning back is the easiest, most rewarding choice on the screen, and it leads straight to the work.
- The gate costs seconds for an honest visit, and a fun but real fight for a break.
- Later breaks in a day cost more thought, not more sitting.
- The person's own verdicts ("Worth it?") come back at the next gate.
- The hard walls (locked blocks, the daily budget, scarce exits) are set by the calm self, ahead of time.

## Non-goals

- Gemini only for the video checks on task passes (below): no AI-written lines on the card, no syllabus questions.
- No new boss art beyond plain shapes; no new music.
- No change to how productive time is counted, except task passes (below).
- No change to which sites are gated or to the budget rule.

## Anti-goals (a failure even if it works)

- A gate that feels like a punishment or a sentence to serve: anything that has you sit and stare at a countdown.
- Copy that shames ("And you came here.", "Not yet.", "Earn it.").
- The fight's difficulty set by the pass length you pick (a bet made at the hottest moment).
- A reward for turning back that banks site minutes.
- Moving or hiding the "Back to <task>" button between visits.

## Constraints

- Chrome extension, Manifest V3, React pages, the existing gate page (`gate.html`, `src/gate/`), redirect rules and passes in `src/background/gate.js`.
- The settings rule stays: stricter applies now, looser waits until tomorrow (`splitChange` in `src/shared/settings.js`).
- The fight logic must keep running in Node without a DOM, so the tests and `scripts/boss-sim.mjs` keep working.
- Every attack keeps at least 0.35 s of warning at any difficulty (the existing fairness test).
- Look rules from earlier rounds: Inter, no all-caps labels, little text, no "·" separators, dark theme, colour for meaning.
- Day records keep their `gate` counters so the Time page's turn-back figures keep working; new counters are added, none renamed.

## Approaches

**The gate as a whole** (from the research, offered to the user, accepted): keep the big "Back" button and make the card specific; replace the wait and the fight with a 10 s pause plus "What for?"; escalate with meaning; ask "Worth it?"; walls set in advance. The alternatives (shorter wait, easier fight) kept the mechanisms that backfire.

**Where the fight goes.** Offered: (A) the way in on break visits, or (B) a reward for finished blocks. The user chose a real fight as the way in, with luck in which boss you draw.

**How many bosses and how different.** Offered: one Warden in three versions; three bosses on the existing skeleton; three fully new bosses. The user cut through it: one simple look like the first version. With plain shapes, three distinct bosses cost little, so there are three.

**How to build the simple fight (my call, stated to the user).** (1) Keep `src/boss/game.js` (the logic, the fairness rule, the tests, the bot) and replace the pixel-art renderer with a flat one. (2) Restore the first engine from commit `6a6594e` (`src/boss/engine.js`), which already looks right but loses the later tuning, the 0.35 s rule, the tests and the bot. Picked 1; the first engine's drawing is the visual reference.

## The design

### The flow

```
listed site → [Card] ─ Back to <task> → task's site (counted, "Urge passed. 3 today.")
                 │
                 └ I still want in → [Pause 10 s + What for?]
                                        ├ a task → task pass (no fight)
                                        └ Just a break → (2nd break+: one typed line)
                                                         → length → [Draw] → [Fight]
                                                              win → site opens
                                                              loss → back to [Draw] (tries left)
walls: budget spent · locked block · no fights left → Back + emergency exit
pass ends → [Worth it?] → Back to <task>  (link: Another break)
```

### Card (replaces "Do you really need this right now?")

- The centre of the ring shows the **current task** (from `nowAndNext`), not the site's icon. With no task, it shows "Nothing planned right now" and the primary button is "Back to LivingOS".
- Under it, at most three short lines, chosen in this order of preference and rotated between visits so the same three don't always show:
  - the task's next step: the line you typed at an earlier gate today for this task ("Start with the methods paragraph"), if any
  - its deadline: "Lab 3 is due Thursday" (from `task.due`)
  - the next block: "Your 4 pm block starts in 25 min"
  - today's visits and budget: "4th visit today, 42 of 60 min used"
  - past verdicts once there are at least 3: "Last 4 breaks here: 3 not worth it"
- Primary button: **Back to <task>**. It opens the task's first site (`task.sites[0]`) in this tab; a task without sites opens LivingOS home. It logs `back` as now.
- Turning back shows a short acknowledgement before leaving: "Urge passed. 3 today." (count = today's `back`), about 0.6 s, then navigates. Reduced motion: no animation, same text.
- Under the primary button, the quiet link **I still want in**, with "Your call." beneath it in small grey type.
- Logs `visits` once per card shown, as now.
- From the 3rd break of the day (see Escalation), a second white button appears above the link: **Start 2 minutes on <task>**.

### Pause (new)

- A ring fills over **10 seconds** with slow breathing (scale in 4 s, out 6 s). It names neither the site nor a countdown to it. It runs only while the tab is visible and **pauses** (not restarts) when hidden. First time ever, a one-line note: "Runs while you're here."
- During the pause, **What for?** shows chips:
  - on YouTube only (the one listed site with a focus mode): up to 3 of today's open tasks, the current one first
  - **Just a break**
- On every other listed site (Instagram and the rest) there are no task chips: the pause leads straight to the break steps below, since a task pass there would open the full site with nothing stripped.
- The pause and the choice both have to be done before moving on. The chips can be picked during the pause.
- **A task chip** starts a task pass (below). No fight, no length picker.
- **Just a break** shows:
  - from the 2nd break of the day: a text field "When I'm back I'll start with…" (at least 3 words to continue; paste allowed). The line is saved as that task's next step for today and shows on later cards.
  - pass length chips: the lengths in `settings.passLengths` that are no longer than `settings.breakMin`, and from the 3rd break only 5 and 10. The default is `breakMin` (or the longest allowed).
  - **Hold to draw** (the existing HoldButton, `settings.holdSec`).
- "Back to <task>" stays visible on this screen too, same place as on the card.

### Draw and fight

**The draw.** Holding to draw spends a try (as `spendAttempt` does now) and plays a short reveal, about 1.5 s: the three boss shapes side by side, a highlight steps across them and slows to a stop on the drawn one, then the fight starts with its name card. Each try draws again.

**The odds** depend on which break of the day this is (break = passes with method `boss` today, plus one) and the Settings level:

| | Easy | Medium | Hard |
|---|---|---|---|
| 1st break | 60% | 30% | 10% |
| 2nd break | 35% | 45% | 20% |
| 3rd break on | 15% | 45% | 40% |

Level `hard` uses the next row down; `brutal` uses 0 / 40 / 60. The pass length never changes the odds or the boss.

**Each boss's difficulty is fixed.** Square, Column and Diamond always have the same numbers. The level and the break number change only the odds of which one you draw, never how strong a boss is. `difficultyFor` goes; `createGame` takes the boss (`'easy' | 'medium' | 'hard'`) instead of a difficulty number, and the bot targets below are for that fixed fight.

**The bosses.** Each is one plain shape with its own moves, on the existing attack code:

| Boss | Shape | Attacks | Phases | Time limit | Bot target (reactive) |
|---|---|---|---|---|---|
| Easy | a square | lunge, slam | 1 | 75 s | wins 65–75%, wins take 25–45 s |
| Medium | a tall rectangle | lunge, slam, volley, pillars | 2 (at 50%) | 110 s | wins 40–50%, wins take 45–75 s |
| Hard | a diamond (square turned 45°) | all six, Phase III chains | 3 (65%, 30%) | 150 s | wins 20–30%, wins take 70–110 s |

Names are the shape: "Square", "Column", "Diamond". The boss is no longer named after the task, and the taunts (`bossTaunt`) are removed.

**Win.** A brief "Won in 0:42" (about 1 s), then the site opens with the pass. No "Earned.", no pass length as a trophy. Logs `wins`, starts the pass with method `boss`.

**Loss.** "Lost this one. 2 tries left." (neutral, about 1.5 s), then back to the draw screen with Hold to draw and Back. Logs `losses`. Losing never restarts anything else.

**Tries.** `settings.attempts` per visit (3 by default), counted as now (`VISIT_MS`, 20 minutes without a fight starts a new visit). With none left, the draw step is replaced by "No fights left. They're back at 10:42." with Back to <task> and the emergency link. The card, the pause and YouTube's task chips still work, since a task pass never uses a try.

### The simple look

The first engine (`git show 6a6594e:LivingOS/src/boss/engine.js`, its `render` and `draw*` functions) is the reference:

- the room: graphite `#151518` background, a 2 px floor line and two 260 px wall lines in `#26262B`, nothing else
- the player: a small paper `#EDEDED` rectangle with a notch for its face, a short trail when dashing, the slash as a thin arc
- the boss: its shape in paper with an ash outline; during a tell it turns rose `#FF6B8A` and crouches (squashes); a hit flashes it white
- hazards: orbs as circles, pillars as rectangles with a floor mark first, ground waves as small blocks, falling seals as squares with a floor mark first, all in rose with daylight `#9DBDFF` warnings
- HUD: boss name and a thin health bar at the top, three dots for your hits, the fight clock; controls shown on the first fight only
- the world stays 960 × 540, letterboxed and scaled to the window, drawn crisp; no pixel snapping, no parallax, no particles beyond a few small squares on hits
- reduced motion: no screen shake, no flashes

The sound stays as it is (cues, wait music is no longer used, fight music, stings).

### Task passes

- Picking a task at the pause opens the site for that task: the pass lasts until the task's block ends, at least 15 and at most 60 minutes. Pass method `task`, with the task's id.
- On youtube.com a task pass turns on **focus mode** through the content script: the home feed, Shorts (shelves, tab and player), the related/up-next column, end-screen cards and autoplay are hidden or turned off. Search, the player and links work. Other sites open as they are.
- Time on the site under a task pass counts toward that task, not as distraction (see "Calls I made").
- When a task pass ends, the gate shows "Time's up." with Back to <task> and the quiet link Another visit. No "Worth it?" for task passes.
- Task passes don't count as breaks for escalation or odds.
- A task pass skips the budget: `startPass` with method `task` neither refuses when the budget is spent nor cuts the length to the minutes left.

### Video checks on a task pass (added by the user after reading the first draft)

The user: "there will be many checks while they watch videos… that's the point." A task pass on YouTube is for the task only, so every video is checked, nothing plays on its own, and hopping between many videos gets questioned. All of this applies only while a task pass is live on youtube.com.

**Every video is checked before it plays.**

- When a new video opens (`/watch?v=<id>`), the content script holds it paused and covers the player with a small "Checking…" until a verdict comes back. If YouTube resumes it on its own, it is paused again.
- The background asks Gemini (`video:check` message): the task's title, the first ~300 characters of its notes, its next-step line if any, the video's title and channel. Structured output (`responseSchema`): `{ related: boolean, reason: string }`, the reason at most about 12 words. Model alias `gemini-flash-latest`; key `VITE_GEMINI_KEY` from `.env.local`, bundled at build; timeout about 4 s.
- Verdicts are cached per task and video in a new local key `videoChecks` (newest 300, older than 7 days dropped), so a video is checked once.
- **Related:** the cover lifts and the video plays.
- **Unrelated:** the video stays paused and covered: "This doesn't look like part of Lab 3." with Gemini's reason in small grey type, and two buttons, **Back** (the previous page) and **Take a break instead** (ends the task pass and opens the gate's break steps for YouTube, skipping the card). Under them the quiet link **It's for Lab 3** opens a field "Why?" (at least 3 words); sending it plays the video. That override works **once per task pass**, is logged, and is gone for the rest of the pass once used. (The user chose this over a strict block.)
- **Gemini can't answer** (no key, offline, an error, a timeout, a rate limit): the cover asks "Is this for Lab 3?" with Yes (plays) and No (Back). This doesn't use the override.

**Nothing plays on its own.** Autoplay is off and the end screen is hidden (focus mode already); when a video ends, nothing follows. Every **20 minutes of playing** during the pass, the video pauses and the cover asks "Still on Lab 3?" with Yes (plays on) and End it (ends the pass; the gate shows "Time's up."). The island's own "Still watching?" question doesn't also fire on a task pass.

**Hopping is questioned.** Each different video opened during the pass counts once. On the **5th**, before its check, the cover shows the titles opened so far in this pass and asks "Still on Lab 3, or scrolling?": **Still on Lab 3** goes on to the check (asked again on the 10th, 15th…); **Scrolling** ends the task pass and opens the break steps, as Take a break instead does.

**The cover** is the island's frosted glass, drawn in a closed shadow root over the player (`#movie_player`), built the way the island is (no innerHTML, no style attributes), so the page can't restyle or block it. Search, channel and playlist pages are not checked; only videos are.

**Counters.** `day.gate` also gains `checked`, `blocked`, `overrides`, `askedYou` (the fallback question) and `scrolling` (passes ended by Scrolling).

**Privacy.** Video titles, channel names and task titles and notes go to Google's Gemini API. `PRIVACY.md` gets a line saying so.

### Worth it?

- When a break pass ends (method `boss`, or `emergency`), the "Time's up." screen asks **Worth it?** with three buttons: Yes, Meh, No. Answering or not, Back to <task> is the primary button and Another break the quiet link.
- Answers are kept in a new storage key `worth`: a list of `{ at, domain, answer }`, the newest 50.
- The card's verdict line reads the last up to 5 answers for this domain.

### Escalation

Break number today = passes with method `boss` today, plus one.

| Break | Extra step | Lengths | Odds row |
|---|---|---|---|
| 1st | none | up to `breakMin` | 1st |
| 2nd | one typed line | up to `breakMin` | 2nd |
| 3rd on | one typed line; "Start 2 minutes on <task>" on the card | 5 and 10 only | 3rd |

**Start 2 minutes on <task>** starts that task's timer (the existing manual timer, `counter.timer('start', id)`) and opens the task's first site, or LivingOS home if it has none. After 2 minutes the island asks "2 minutes in. Keep going?" with Keep going (nothing changes) and Take a break (stops the timer). The site stays behind the gate either way.

### Locked blocks

- The task dialog gets a switch **Lock my sites** for a timed task (new task field `locked`, default false).
- During a locked task's block today, every gated site shows: "Locked until 11:00" (the block's end) with Back to <task> and the emergency link. No pause, no draw, no breaks. The one exception is on YouTube: the locked task's own chip (only that task) still opens a task pass in focus mode, so a block whose work is a lecture can be locked.
- **Live passes.** When a locked block starts, or a lock is turned on during its block, live break and emergency passes end and their tabs go to the gate (the locked wall); a task pass for the locked task keeps running. A new break pass is cut so it ends when the next locked block today starts.
- **Done doesn't lift it.** The lock holds until the block's end even if the task is marked done (by the tick, the automatic mark or "Done with it?"; marking done stays allowed). The wall's Back button then goes to the next open task, or LivingOS home.
- **No undoing it mid-block.** Turning a lock on applies at once. Once a locked block that is today has started, turning the lock off, moving, shortening or deleting it is refused until the block ends, everywhere it can happen: the task dialog, the Plan page's drag, resize and delete, and the move-to-tomorrow action in `notify.js`. One shared check (for example `lockHolds(task, now)` in `src/shared/`) is used by all of them; the dialog and the Plan page say why. A change made in Google Calendar to such a block is ignored until the block ends, then synced as usual. Before the block starts, all of it is allowed.
- Repeated blocks (`series`) carry the lock per copy, set together when the series is made.

### Walls and the emergency exit

The emergency exit (type the sentence exactly, 5 min, logged) shows on the three walls: budget spent, locked block, no fights left. An emergency pass gets the Worth it? question at its end.

Which screen shows, checked in this order:

1. A locked block now → the locked wall (YouTube: plus the locked task's chip).
2. Budget spent → the budget wall, but on YouTube the card stays and only "Just a break" is gone, so a task pass is still possible; elsewhere the wall replaces the gate as now.
3. Otherwise the card, then the pause; within the break steps, no tries left → the no-fights wall in place of Hold to draw.

### Settings

- Remove the wait (`waitSec`) from Settings, Setup and `splitChange`. Stored values are ignored.
- Add **Break length** (`breakMin`, default 10, one of `passLengths`). Raising it is a loosening (tomorrow); lowering applies now.
- Boss level stays and now shifts the odds.
- Hold and fights (`holdSec`, `attempts`) stay.
- Setup's gate sentence changes to describe the new way in, in one line.

### Storage and counters

- `day.gate` gains `taskPasses`, `starts` (2-minute starts), `worthYes`, `worthMeh`, `worthNo`, `locked` (wall shown), `drawn: { easy, medium, hard }`. Existing counters keep their meaning; `passes` counts every pass as now.
- New local key `worth` (above). Next-step lines live in a new local key `nextSteps`: `{ day, byTask: { taskId: text } }`, cleared on a new day.
- Pass objects gain `taskId` for method `task`.

### What goes away

- The 3-minute wait (`useWait`, the waiting-room music cue, "Stay on this tab").
- The pixel-art renderer and its parts: `src/boss/art/` (renderer, warden, wanderer, world, pixel, rig, compose, hazards, hud, font) and their tests.
- `bossName` by task and `bossTaunt`.
- "Earned.", "Not yet.", "Pass N today · harder boss".
- `difficultyFor` (each boss's numbers are fixed).

### Starting point

Build on the working tree as it is, including the uncommitted island motion (`src/content/island.js`, `island-css.js`, `motion.js`, `motion.test.js`). Nothing is committed as part of this work; the user commits their own.

## Left to the builder

- Exact copy beyond the lines quoted here, keeping it short.
- The breathing ring's drawing, the reveal's easing, the shape sizes and spacing.
- Which YouTube selectors and settings achieve focus mode, and how it copes with YouTube's page changes; it is best-effort and may be imperfect.
- How each boss's numbers (health, pace, tell scale) hit the bot targets, and how `boss-sim.mjs` reports per boss.
- How task-pass seconds enter the counting (`classify` in `src/shared/productive.js` sees a gated host with a live task pass as that task's page).
- Whether the first engine's code is reused for drawing or rewritten in the same style.
- Tests: pure logic (odds, escalation, task-pass length, lock edits, worth list, settings split) gets unit tests like the rest of `src/shared/`; the screens get a scratch Chromium check.

## Calls I made (not decided by the user)

1. A task chip skips the fight and **its time counts toward the task, not the distraction budget**. This changes the earlier rule that gated sites never count as task time; the user may want to keep that rule.
2. Each try draws a new boss, rather than one draw per visit.
3. The odds table and the level shifts.
4. Each boss's attacks, phases, time limits and bot targets.
5. Names by shape; task-named bosses and taunts removed.
6. The pause pauses (not restarts) when the tab is hidden.
7. The typed line becomes the task's next step on later cards.
8. Lock edits are refused once the block has started.
9. The emergency exit also shows on the locked and no-fights walls.
10. Sound kept as is.
11. Focus mode and task chips only on YouTube; on other listed sites the pause goes straight to the break.
12. Task pass length: until the block ends, 15–60 min.
13. Task passes skip the budget and still work when it's spent (YouTube only).
14. Each boss's numbers are fixed; level and break change only the odds.
15. A lock ends live break passes when it starts, and cuts new ones to end before it.
16. Marking a locked task done doesn't lift the lock.
17. The lock is enforced in the dialog, the Plan page, move-to-tomorrow and Google sync (Google changes wait until the block ends).
18. During a locked block, YouTube still offers the locked task's own chip.
19. What Gemini is shown (task title, notes, next step, video title and channel) and that it answers related or not with a short reason.
20. When Gemini can't answer, the cover asks you instead of blocking or letting it through.
21. The 5-video question repeats every 5 videos; the 20-minute question counts playing time only.
22. "Take a break instead" and "Scrolling" skip the card and go straight to the break steps.
23. Only videos are checked, not searches or channel pages.
