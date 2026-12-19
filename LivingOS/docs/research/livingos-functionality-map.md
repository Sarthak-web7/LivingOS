# LivingOS: functionality map

December 19, 2026. Status: **brainstorm, not a design yet.** This maps every feature and how the features work together, so we can decide what goes in. Items marked **(you)** come from your messages; everything else is my proposal for you to keep, change or cut.

Builds on [student-focus-extension-research.md](student-focus-extension-research.md).

---

## What LivingOS is

- **Your whole-day operating system, living in the browser.** (you) A day planner and productivity hub, not a study tool and not a blocker. The blocker is one part of it.
- **Everything in one place, so it becomes part of your system.** (you) Single-purpose tools (lock in, LivingOS v0) got dropped because they sat outside your day.
- **Really, really customizable.** (you) This has to be right.
- **Personal.** (you) Built for one person, so it can assume one user, one Chrome profile and your own Gemini key, with no accounts and no store listing.
- **A web extension first.** (you) Its dashboard opens as a full browser tab, which feels like an app without being a separate program.
- **Google Calendar is your calendar.** (you) LivingOS reads it and writes schedule blocks into it.
- **Enjoyable, but it has to feel hard, and everything fits into the system.** (you) This is the design rule for every part: the boss is fun and punishing, the hand-in teacher is strict, the wraps are a treat you earn, and each part feeds the others.

---

## How it all fits together

The whole system is one loop that runs every day. Each part feeds the next:

```
                 ┌──────────────── Google Calendar ────────────────┐
                 │  events in                    time blocks out  │
                 ▼                                                │
  MORNING CHECK-IN ──► TODAY'S PLAN ─────────────────────────────┘
  (goals, deadlines,    (tasks in order, time blocks,
   checkboxes, pick      what's left, what's next)
   today's tasks)              │
                               ▼
        NEW TAB DASHBOARD ◄─── shows plan, time, deadlines, budget
                               │
     you browse ──► TRACKER ───┤  every minute filed under a site,
                               │  a category, and the task it belongs to
                               │  (Coursera time → "Coursera ML" task)
                               ▼
     you open YouTube ──► GATE ──► boss fight / timer / questions
                               │     → a pass for the time YOU chose
                               ▼
     you finish a task ─► HAND-IN ─► screenshot proof, checked by Gemini
                               │     against the task AND the tracked time
                               │     (accepted / more proof / "complete the work")
                               ▼
                       EVENING WRAP-UP ──► done vs left, time spent,
                               │           leftovers → tomorrow
                               ▼
                       WEEKLY & MONTHLY WRAPS (Spotify Wrapped-style)
```

The connections are the point:
- The **morning check-in** produces the plan the **dashboard** shows all day.
- The **tracker** knows which task you're on, so time spent counts toward that task.
- The **gate** knows your plan: it can say "2 tasks left, 'Physics lab' due tomorrow" before offering a fight, and it can stay shut until you've checked in for the day.
- The **evening wrap-up** turns tracker data and checked boxes into tomorrow's starting point.

---

## The modules

### 1. Plan: goals, tasks, deadlines, checkboxes

- **Goals** (you), the long-range things, each with an optional deadline.
- **Tasks** under goals (or loose), with due date, time estimate, priority and tags.
- **Deadlines you have to acknowledge.** (you) "I have to check a box for the deadline." Upcoming deadlines need a tick each morning, so you can't avoid looking at them.
- **Daily checkboxes** (you) "so I know the days are going on": a daily check-in tick, plus any recurring things you want to tick (habits, routines).
- **Recurring tasks** (every Monday, every day).
- **Sites linked to a task.** (you) When you add a task like "Finish week 3 of the Coursera ML course" or "CS50 problem set 4", Gemini reads it and suggests the sites to track for it (coursera.org/learn/…, or cs50.harvard.edu + edx.org + cs50.dev). You accept or edit. From then on, time on those sites counts toward that task automatically, and those sites are never gated, since they're work.
- **Proof required** (you): a task can require a hand-in before it counts as done (section 14). You choose per task, with a default per goal.
- **Quick capture** from anywhere: a keyboard shortcut or the toolbar button adds a task without opening the dashboard.

### 2. Morning check-in (the ritual)

Asked first thing every morning (you), the first time you open a tab after a set hour. About 5 minutes, modeled on Sunsama's guided planning (which takes 10 to 15):

1. **Good morning.** Yesterday's unfinished tasks: carry each over, reschedule or drop.
2. **Today's calendar.** Events pulled from Google Calendar, showing your free hours.
3. **Deadlines.** Each one in the next N days, with a box to tick: "seen it".
4. **Pick today's tasks** and estimate each. If the estimates exceed your free hours, it warns you that you've overcommitted.
5. **Daily checkboxes**: your check-in tick plus your habits.
6. **Schedule it, with suggestions.** (you) As you lay out the day, Gemini points out what's missing or worth considering: "The lab report is due tomorrow and has no time block", "Nothing on the Coursera goal for 5 days", "No break between 2 and 7 pm". It suggests; you add or dismiss. It doesn't rearrange your day on its own. You confirm, and LivingOS writes the blocks to Google Calendar.
7. **Commit.** The day starts, and the dashboard switches to "today" mode.

Customizable: which steps appear, in what order, the start hour, and whether it's required.

**Proposal:** distracting sites stay behind the gate until the check-in is done. It's the strongest link between planning and blocking, and it makes the ritual hard to skip.

### 3. The dashboard (new tab page)

Replaces Chrome's new tab, so you see it every time you open one. A grid of widgets you arrange:

| Widget | Shows |
|---|---|
| **Now / Next** | The task you should be on right now and what follows it, with a Start button for a focus timer |
| **Today** | Today's tasks with checkboxes, and what's left |
| **Timeline** | Today's calendar and time blocks as a vertical strip with a "now" line |
| **Deadlines** | Countdowns ("Physics lab: 1 day") |
| **Time today** | Time by category and top sites, distraction minutes vs your budget |
| **Gate status** | Passes used, the next boss, the active pass countdown |
| **Checkboxes** | Daily check-in and habits, with streaks |
| **Goals** | Progress per goal |
| **Capture** | Type a task or note |
| **Ask LivingOS** | Ask Gemini about your own data ("what should I do tonight?", "where did my afternoon go?") |
| **Trophy room** | Bosses beaten |
| **Note / Links / Countdown / Quote** | Simple personal widgets |

Mobbin references: [Asana "Customize home"](https://mobbin.com/screens/9bc01e2b-e170-46e8-9396-514a237d1655?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (a side drawer of widgets to drag in), [Evernote "Customize your Home"](https://mobbin.com/screens/9519e19e-dcb4-4998-8b19-8198e6794d2f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (widget sizes, colors, background), [Xero dashboard edit mode](https://mobbin.com/screens/5aa3b544-a1e0-4931-8f75-989ba1272488?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) ("Add widget", remove buttons, "Done"), [Jira layout picker](https://mobbin.com/screens/cd388882-e8d7-4976-bc18-a2e31085a015?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (choose the column layout), [Todoist Today](https://mobbin.com/flows/59747de3-f023-47ca-b01d-cb070cf0969e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (overdue section with "Reschedule", plus a total time estimate for the day).

### 4. Google Calendar

- **Read:** events for today and the week, shown on the timeline and used to find free time.
- **Write:** task time blocks go into a separate **"LivingOS" calendar** inside your Google account, so you can hide or wipe them in one click without touching your real events.
- **Both directions:** moving a block in Google Calendar updates the task's planned time in LivingOS.
- **Works without it:** if the connection drops, planning still works locally and syncs later.
- **Sign-in:** `chrome.identity` (Chrome's own Google sign-in) with a Calendar permission. **Risk to test early:** Google expires authorization after 7 days for apps left in "Testing" mode with Calendar access. A personal app may need re-consent weekly unless set up differently. Test this before building on it.

### 5. Time tracking (everything, not just distractions)

You (you) want to know how much time went on what: YouTube, Google, everything.

- **Every site** gets timed, using the v0 stopwatch model (credit time on each tab or window switch, with a checkpoint alarm).
- **Categories you control:** Work, Study, Communication, Social, Entertainment, Utilities, Neutral. You assign sites (or rules, like "any youtube.com/watch") to categories. **Gemini suggests a category** for sites it hasn't seen, and you confirm.
- **Idle detection:** `chrome.idle` stops the clock when you walk away. Video playback counts as active.
- **Time per task**, two ways: (a) time on a task's **linked sites** counts automatically (Coursera → "Coursera ML"), and (b) while a focus timer runs on a task, all non-distracting browsing counts toward it. This answers "how long did the lab report actually take?"
- **Evidence for hand-ins:** the tracked time is what the hand-in check compares your proof against.
- **The distraction budget** (e.g. 60 min/day) is just the total for categories you mark as distracting. The gate reads it.
- **Limit:** an extension sees only the browser. Time in desktop apps (games, VS Code, Discord app) is invisible. Covering that would need a small desktop companion program later; it's not in the first version.

Mobbin references: [Toggl Track report](https://mobbin.com/screens/a934aa38-4926-435a-8b35-8d62ff59821d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (duration by day + share by project), [Copilot Money categories](https://mobbin.com/screens/041828be-f0e2-47bf-81b2-5d45c14d37aa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (spent vs budget bars per category, which maps neatly onto "minutes vs budget").

### 6. The gate (the hurdle)

When you open a site on your distracting list:

- **The list is yours to edit** (you). By default it holds YouTube and Instagram; you add or remove any site. YouTube is only an example everywhere else in this document.
- **Rules per site or category** (customizable): allowed / gated / blocked during focus sessions / gated only in certain hours.
- **Two ways in, on the same screen** (you, decided December 19): **hold a button** for a few seconds to start the boss fight (section 7), **or wait 3 minutes** on that screen. Switching tabs isn't allowed: leaving the tab restarts the wait. This replaces the earlier idea of plug-in hurdles (questions, typing your intent). Details and screens are in [livingos-screen-plan.md](../design/livingos-screen-plan.md), screen G3.
- **You choose the pass length** (you): 5, 10, 15, 30 min or custom. Longer passes mean a harder boss.
- **Escalation:** the first pass of the day is cheap; each later one costs more. Resets each morning.
- **Context on the gate:** what's left today, the nearest deadline, distraction minutes vs budget. The big button is "Back to [current task]"; the fight is the secondary path.
- **Time's up:** a countdown overlay in the final minute, then back to the gate.
- **Self-binding:** loosening a rule takes effect tomorrow; tightening takes effect now.
- **Emergency exit:** type a long sentence exactly. Logged.

### 7. The boss fight

What you asked for (you): an enjoyable, hard, small 2D game in the Metroidvania / Dark Souls spirit, where beating a boss means you've earned it.

**Format: one arena, one boss, about 60 to 120 seconds.**
- **You:** move, jump, dash (brief invulnerability), attack. You die in three hits.
- **The boss:** every attack follows anticipation → attack → recovery, with a clear tell (a wind-up pose, a flash, a sound). Each attack has a counter you can learn, and a dodged attack does zero damage. That's what makes it hard but fair.
- **Phases:** at half health the boss gains *new* attacks rather than just more health or damage. Variations keep it from being memorized by rote.
- **Roster:** a handful of original bosses, each with its own moveset. A new one unlocks every few wins.
- **Difficulty dial:** a longer pass means a faster or meaner variant; more passes today means harder bosses.
- **Gemini flavor:** bosses can be named after what you're avoiding ("The Lab Report, Third of Its Name"), with a line of taunt drawn from your plan.
- **Trophy room** on the dashboard: bosses beaten, fastest kills, no-hit wins.
- **Built from scratch** as an original game inspired by the genre, not a copy of any existing game's bosses or art.

**The tension to design around:** the earlier research warned that a *fun* gate can become a reward, and "I'll just fight one more boss" is its own distraction. You've chosen fun on purpose, so the guards matter:
- The game is reachable **only** from the gate. There's no free-play menu.
- **Every attempt starts with holding the button again** (you), which slows down "one more try". This replaces the cooldown proposed earlier.
- **Limited attempts per gate visit**, after which only the 3-minute wait is left.
- Winning gives the pass and nothing else: no unlocks that make you *want* to keep playing beyond the next boss.

### 8. Evening wrap-up

At a time you set (you: "what things are left to complete"):
- Done vs planned today, with the checkboxes.
- Time breakdown: by category, by task, and on distractions vs budget.
- Each unfinished task: move to tomorrow, reschedule or drop.
- One line of reflection (optional), plus a two-line Gemini summary from your real data ("Most distraction came between 4 and 6 pm, right after the physics block").

### 9. Wraps: daily, weekly, monthly

(you) "Like Spotify Wrapped": weekly and monthly wraps, plus the daily dashboard.

- **Daily:** the dashboard during the day and the evening wrap-up at night.
- **Weekly Wrap** (Sunday evening) and **Monthly Wrap** (the 1st): full-screen story cards you tap through, like Wrapped:
  - "You focused for **31 hours** this week, your best week in a month."
  - **Top tasks and goals by time**, the way Wrapped shows top artists.
  - **Top distraction:** "You tried YouTube 84 times. You turned back at the gate 30 times."
  - **Hand-ins:** accepted, sent back, and the one the teacher made you redo three times.
  - **Bosses beaten**, fastest kill, deaths.
  - **Best day and worst day** (Opal-style), and your most dangerous hour.
  - **Your type:** Gemini names your week's pattern ("Night-owl sprinter: 70% of your focus happened after 9 pm").
  - **A summary card** to save as an image.
- **Why Wrapped works:** you're the main character, raw numbers are framed as comparisons ("best in a month", "top 3 days"), and it arrives as a surprise on a fixed day rather than being viewable any time. To keep it a treat, the wrap opens only on its day.
- **Hard, too:** the wrap shows the bad numbers as plainly as the good ones.

Mobbin references: [Spotify Wrapped story flow](https://mobbin.com/flows/12ddff8c-766e-4762-bceb-6edd93ba57a2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (one big stat per card with a comparison line, a summary card at the end with Share / Replay), [Spotify Wrapped hub](https://mobbin.com/flows/9e11b05b-c477-4942-98cd-6e2c74bcdd25?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

### 10. What Gemini does (each one optional)

| Job | When |
|---|---|
| Draft today's schedule around your calendar | Morning check-in |
| Suggest categories for new sites | Tracker, in the background |
| Name and taunt bosses from your plan | Gate |
| Make questions from your material | When you add material |
| Evening and weekly summaries | Wrap-up, review |
| "Ask LivingOS" | Dashboard widget, any time |
| Break a big task into steps | When you add a task |

No call ever sits between you and the gate: anything the gate needs is prepared ahead of time, so the gate works offline.

### 11. Reminders

In-browser first: the new tab, the gate, and an optional side panel. System notifications only for things you started (a focus timer ending, a time block starting), since Windows hides them during full-screen video.

### 12. Customization: the layers

"Really customizable" can mean several things. A possible split:

| Layer | What you change | Examples |
|---|---|---|
| **1. Settings** | Every number, list and rule | Sites and categories, budgets, pass lengths, hold and wait lengths, ritual steps and times, escalation |
| **2. Layout and look** | What you see and where | Drag, resize and hide widgets; several dashboards (morning / work / evening); themes, colors, fonts, backgrounds |
| **3. Building blocks** | Make new things from parts | Your own trackers (checkbox, counter, timer), your own widgets (countdown, note, links), your own rules ("if fewer than 2 tasks are done by 3 pm, YouTube costs a boss fight") |
| **4. Code** | Since it's yours, edit the source | Add a new boss, a new widget type, a new hurdle |

### 13. Data

- **Local-first:** everything lives in the browser (IndexedDB for the bulk, `chrome.storage` for settings). There's no server and no account.
- **Backup:** one-click export and import of everything as a JSON file.
- `chrome.storage.sync` is too small (about 100 KB) to hold real data across computers; syncing across devices would need a backend later.

### 14. Hand-in: proof of work

(you) Like handing in on Google Classroom: to finish a task, you hand in a screenshot of the work, and Gemini checks it rigorously, like a teacher with no mercy.

**Flow:**
1. You tick a proof-required task. Instead of completing, it opens **Hand in**.
2. You paste screenshots (Win+Shift+S, then Ctrl+V) or drop files, plus an optional note.
3. **Gemini checks** the screenshots against:
   - **The task:** does this show the work described, and finished? ("Week 3 of the ML course" should show week 3 complete, not the course home page.)
   - **Your tracked time:** "You claim the Coursera module is done, but you spent 4 minutes on coursera.org today." Time on linked sites, focus sessions and time blocks all count as evidence.
   - **Your history:** a fingerprint of every screenshot is kept, so handing in the same image twice is caught.
4. **Verdict:**
   - **Accepted:** the task is done and the proof is stored.
   - **More proof needed:** a *specific* demand ("Show the quiz score page", "Scroll to the end of the document so I can see the last section").
   - **After 3 tries:** "Complete the work." The task stays open, and the attempt is logged (and shows up in your wrap).
5. **Teacher persona:** strict, short and specific, never encouraging fluff. The strictness level is a setting, defaulting to no mercy.

**Fits the system:** a rejected hand-in can make the gate stricter for the rest of the day (e.g. no passes until it's accepted). Accepted proofs form a gallery of finished work that the wraps draw on.

**Honest limits:** Gemini judges whether proof is *believable*; it can't prove a screenshot is genuine. Google's own detectors describe AI-image detection as probabilistic, and Forfeit, an app built on photo proof, admits its checks have holes. The goal is that faking proof takes more effort than doing the work. Cross-checking with tracked time is what makes that true, since a fake screenshot doesn't come with 40 minutes on coursera.org.

---

## Open decisions

1. **What "really customizable" means to you** (section 12). This shapes the whole architecture.
2. **"Extension, or both?"** Extension only, extension plus a small backend (sync across devices, phone access later), or extension plus a desktop companion (tracks time outside the browser).
3. **Calendar write access:** a separate "LivingOS" calendar (proposed) or your main one.
4. **Gate before check-in:** should distracting sites stay gated until the morning check-in is done (proposed)?
5. **Boss-fight guards:** decided December 19: hold to fight or wait 3 minutes, no tab switching. Still open: attempts per visit (proposed 3) and hold length (proposed 5 s).
6. **"Minealien" and "Crayon":** I couldn't identify these two games. A link would help me see what kind of fun you mean.
7. **Rejected hand-in consequences:** does a rejected hand-in tighten the gate for the day (proposed)?
8. **"Better not analyze, track accordingly":** my reading is that Gemini shouldn't judge everything you do; it should set up the right tracking for each task and let the numbers speak. Needs confirming.

---

## Sources

- [Sunsama daily planning (help docs)](https://help.sunsama.com/docs/daily-planning) · [Sunsama daily shutdown (changelog)](https://roadmap.sunsama.com/changelog/daily-shutdown) · [Sunsama evening planning](https://help.sunsama.com/docs/evening-daily-planning) · [Sunsama review (Asian Efficiency)](https://www.asianefficiency.com/schedule-management/sunsama-review/)
- [Google Cloud: Manage app audience (7-day testing expiry)](https://support.google.com/cloud/answer/15549945?hl=en) · [Using OAuth 2.0 to access Google APIs](https://developers.google.com/identity/protocols/oauth2) · [OAuth tokens expiring every 7 days (DEV)](https://dev.to/just_a_side_project/my-oauth-tokens-kept-expiring-every-7-days-and-the-reason-was-a-dropdown-labeled-testing-47ni)
- [ActivityWatch: comparing time trackers](https://activitywatch.net/blog/comparing-time-trackers/) · [Rize vs RescueTime](https://www.rize.io/blog/rize-vs-rescuetime)
- [Anatomy of an enemy attack in Dark Souls 3 (Game Developer)](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3) · [Designing for difficulty readability in ARPGs](https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs) · [Enemy attacks and telegraphing](https://gamedeveloper.com/design/enemy-attacks-and-telegraphing) · [Boss phases: readable, learnable, beatable](https://molbv.github.io/blog/2025-07-08-boss-phases.html) · [Crafting boss battles (Wayline)](https://www.wayline.io/blog/crafting-legendary-boss-battles)
- [Forfeit: Habit Contracts (App Store)](https://apps.apple.com/us/app/id1633125787) · [Forfeit co-founder on verification gaps (Beeminder forum)](https://forum.beeminder.com/t/agi-delayed-my-recent-experience-with-forfeit/11762) · [Google: AI content detection is probabilistic](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/ai-content-detection) · [Verify AI-generated images (Gemini help)](https://support.google.com/gemini/answer/16722517?hl=en)
- [Why Spotify Wrapped works (Fortune)](https://fortune.com/2025/12/03/why-spotify-wrapped-marketing-genius-individuality-uniqueness-belonging-psychology/) · [Why is Spotify Wrapped so popular? (UX Collective)](https://uxdesign.cc/why-is-spotify-wrapped-so-popular-5c503e79a3ee) · [Behavioral science of Wrapped (The Decision Lab)](https://thedecisionlab.com/insights/consumer-insights/the-behavioral-science-behind-spotify-wrappeds-viral-success)
- [Chrome extension CSP (no unsafe-eval; sandboxed pages)](https://developer.chrome.com/docs/extensions/mv3/manifest/content_security_policy/) · [Improving security in Manifest V3](https://developer.chrome.com/docs/extensions/develop/migrate/improve-security)
- Mobbin references are linked inline.
