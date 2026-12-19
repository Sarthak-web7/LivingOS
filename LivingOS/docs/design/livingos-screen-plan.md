# LivingOS: screen plan

December 19, 2026. Status: **proposal for review.** This lists every screen LivingOS needs, grouped by the phase of the day it belongs to, with what goes on each one and the Mobbin screens it borrows from. Features come from [livingos-functionality-map.md](../research/livingos-functionality-map.md). Nothing here is built yet.

The look you asked for: professional, really minimal, not distracting, at the standard of apps like Opal.

---

## 1. What we take from Opal, and what we leave

I went through Opal's onboarding, home, rules, block screens and weekly reports on Mobbin. Its calm comes from a few repeatable decisions, not from its decoration.

**Take:**
- **A near-black canvas with white type.** Secondary text is grey. Nothing competes with the one thing on screen.
- **One primary action per screen**: a full-width white pill with black text. The alternative is a plain text link under it ([Opal onboarding](https://mobbin.com/flows/91394aa7-8b77-461f-b95a-ad3f177e98f3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- **The important number is huge and its label is tiny**: "6 Hours", "04:57", "81" ([blocked timer](https://mobbin.com/screens/24ea6194-b80c-4e36-8d53-80802f03c64d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Opal Score](https://mobbin.com/screens/bad32255-2039-4c36-adb1-23ba96c7a709?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- **One question per screen** in setup, with a segmented progress bar at the top.
- **Color only when it means something**: green for productive, pink for distracting ([Opal Screen Time](https://mobbin.com/flows/f2949fcc-d424-4e71-a8c1-d28e665451c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- **Settings rows grouped in rounded containers**, with the value on the right ([rule editor](https://mobbin.com/screens/54f175d5-f90e-4376-9d8a-b5a7fe26f3e8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- **"Hold to commit"** for anything you're binding yourself to (same screen).
- **Reports as story cards** with a segmented bar, one fact per card ([focus report](https://mobbin.com/flows/610ddc8d-e01a-47d4-bd55-6ae402c9ec85?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [best and worst day](https://mobbin.com/screens/ea59c327-1787-47dc-b850-15708c5e337d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- **Honest empty states**: "Your journey starts with your first full week. Check back in 4 days" ([screen](https://mobbin.com/screens/8305b14b-b451-4351-9b38-f1b2ed465463?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Leave:**
- **The glowing gems, gradient glows and frosted glass.** They're decoration, and blur is slow on a page that opens a hundred times a day.
- **Peer comparison and invite cards** ("19% lower than your peers", "Share invite"). LivingOS is for one person.
- **Loud wins.** Most "challenge complete" screens on Mobbin use confetti, mascots and XP ([Duolingo](https://mobbin.com/screens/cdc6c47f-f54a-4ac8-838f-cd25e99b2988?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Greenlight](https://mobbin.com/screens/2b0ba3b6-c40d-4f63-bd84-8ff8910d7479?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). A boss win here should feel earned, not like a slot machine. The closest in tone are [Any Distance](https://mobbin.com/screens/57b3e10b-d54d-4d63-9bb3-785c4f34cd41?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (dark, one medal, two buttons) and [Imprint](https://mobbin.com/screens/5a651cb2-4531-4971-86da-bd48199c0701?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

---

## 2. Visual language (proposal)

### The signature: the Day Line

One thin horizontal line represents your day, from check-in hour to wrap-up hour. It appears on every main surface, so you can always see where you are in the day:

```
08:00 ━━━━━━━━━━━━━━━━━━━━━━●━ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ 22:00
      ▔▔▔▔▔▔▔▔  ▔▔▔▔▔▔ ╵ ╵  ▲ now 11:42      ┆planned┆        ┆planned┆
      focus     focus  distraction
```

- **Solid segments** are focused time. **Small pink ticks** are distraction. **Dashed outlines** are planned blocks still ahead. The **dot** is now.
- **Home** shows it at the top. **The gate** shows it under the question, so you see where your day stands before you spend it. **The toolbar popup** shows a short version.
- **Wraps** stack seven of them, one per day, into a single picture of your week.

Everything else stays quiet so this one element carries the identity. It works because it shows something real, how much of your day has gone and where, rather than decorating.

### Color: meaning only

| Name | Hex | Used for |
|---|---|---|
| Ink | `#0B0B0C` | Background |
| Graphite | `#151518` | Cards, rows, sheets |
| Line | `#26262B` | Borders, the empty part of the Day Line |
| Paper | `#EDEDED` | Main text, primary button fill |
| Ash | `#8A8A93` | Secondary text, labels |
| Daylight | `#9DBDFF` | Focused time, the active task, progress |
| Rose | `#FF6B8A` | Distraction: minutes, sites, the budget once it's over half spent |
| Amber | `#E9B44C` | Deadlines within 48 hours, and nothing else |

No other color appears in the interface. The only exception is the boss fight, and even it stays inside this palette so it doesn't feel like a different app. **LivingOS is dark only** (your choice), and no light theme is planned.

### Type

- **Geist** for all text, in weights 400, 500 and 600 only.
- **Geist Mono** for every number that changes: timers, durations, counts. Its fixed-width digits stop timers from jittering, and it gives readouts an instrument-panel feel that fits the "OS" in the name.
- Both fonts are free (SIL Open Font License) and get bundled into the extension, so nothing loads from the web.
- Scale: 12 / 13 / 15 / 20 / 28 / 48 / 96 px. 96 is used only for a timer or a wrap's headline number.

### Shape, space and motion

- **Spacing** on a 4 px grid: 4, 8, 12, 16, 24, 32, 48, 64.
- **Radius**: 10 for rows and inputs, 16 for cards and sheets, full for pills.
- **Icons**: Lucide, 1.5 px stroke, 16 and 20 px.
- **Motion**: 150 to 200 ms ease-out fades and slides. Nothing bounces.
- **The new tab and the gate appear instantly, with no entrance animation.** The gate is friction, not a show.
- Reduced-motion settings are respected everywhere.

### Rules that keep it from being distracting

1. One primary action per screen.
2. Home shows three things by default: Now, Today and the Day Line. Every other widget is opt-in.
3. No badges or red dots. The only alert color is amber on a deadline within 48 hours.
4. Big numbers, small labels, short sentences. No emoji and no exclamation marks in the interface.
5. Only two voices have personality: the **boss** (taunts) and the **teacher** (verdicts). Everything else speaks plainly.
6. Keyboard first: Enter continues every ritual step, Esc closes, Ctrl+Shift+K adds a task from anywhere.

---

## 3. The surfaces

A Chrome extension shows screens in a few places, each with its own limits:

| Surface | Size | What lives there | Limit that shapes the design |
|---|---|---|---|
| **New tab** | Full window | Home, plus the morning check-in when it's due | Must appear instantly from locally stored data: no loading spinner, ever |
| **App tab** | Full window | Plan, Time, Wraps, Settings, Hand-in, Focus | The same app as the new tab, on a different page |
| **Gate** | Full window | The gate, the hurdles, the boss fight | The site is swapped for this page before it loads, so the site never flashes on screen |
| **Toolbar popup** | 360 × ~520 | Now, pass status, quick add | Closes the moment you click away, so no multi-step flows inside it |
| **On-page pill** | ~240 × 44 | Countdown while a pass is running | Sits on top of the site in its own sealed layer, so the site's styles can't break it |
| **Notifications** | System | Focus ended, a block starting | Only for things you started. Windows hides them during full-screen video anyway |

A side panel (your Today list docked next to any site) is a possible later addition and isn't planned here.

---

## 4. The screens, phase by phase

The phases follow your day. IDs like **G1** are for referring to screens in conversation.

```
 SETUP (once) ─► MORNING ─► THE DAY ◄──► THE GATE
                              │  ▲
                              ▼  │
                           HAND-IN
                              │
                              ▼
                           EVENING ─► WRAPS (Sunday, the 1st)

 SETTINGS: reachable any time
```

### Phase 0: Setup (first run, about 3 minutes)

Opens in a tab when the extension is installed. One question per screen, in Opal's style: centered, a segmented bar at the top, a white pill at the bottom, and Enter to continue.

| ID | Screen | What's on it | Borrowed from |
|---|---|---|---|
| S1 | Welcome | "LivingOS runs your day." One line under it on what happens next. **Start** | [Opal onboarding](https://mobbin.com/flows/91394aa7-8b77-461f-b95a-ad3f177e98f3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| S2 | What pulls you away | A grid of site icons. **YouTube and Instagram are already selected**, and Reddit, X, Netflix and Twitch are there to tap. "Add a site" takes any address. You can change this list any time in C2 | [Life Reset: select apps to block](https://mobbin.com/screens/43c36ee0-7d09-4b98-9c70-5b636eb497f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| S3 | Your day | When the day starts (check-in time), when it ends (wrap-up time), and your daily distraction budget, set with a big number and − / + buttons | Opal's "How much time…" stepper, in the same flow |
| S4 | How you get in | One line states the deal: "To open a site on your list, hold to fight a boss, or wait 3 minutes without leaving the tab." Below it, the pass lengths on offer (5 / 10 / 15 / 30 min) | [Opal rule editor](https://mobbin.com/screens/54f175d5-f90e-4376-9d8a-b5a7fe26f3e8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| S5 | Connect Google Calendar | Connect, then choose which calendars to read. **Skip** is allowed | [SavvyCal](https://mobbin.com/screens/d0a1cfc3-f7c4-425e-ab42-d9257735b412?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| S6 | Gemini key | Paste the key and run a test. Plus a short "what Gemini sees and doesn't see" panel, like Opal's privacy sheet | Opal privacy sheet, in the onboarding flow |
| S7 | Pin LivingOS | A picture of the toolbar showing where to pin the icon | [Arcade extension steps](https://mobbin.com/screens/a460f97f-5faf-49f8-be34-91a3b864b0db?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Matter](https://mobbin.com/screens/489aab37-ce31-49e3-ad2b-7658c306822d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| S8 | Ready | "Tomorrow at 08:00 we plan your day." **Plan today now** / Later | — |

### Phase 1: Morning check-in (daily, about 5 minutes)

It takes over the new tab the first time you open one after your start hour, and it keeps showing until you finish it. Same frame as setup: a segmented bar at the top, one step per screen, Enter to continue, and the Day Line along the bottom edge.

| ID | Screen | What's on it | Borrowed from |
|---|---|---|---|
| M1 | Good morning | Date, then one line: "3 carried over · 2 deadlines this week · 4h 30m free" | Opal's single-statement screens |
| M2 | Yesterday's leftovers | Each unfinished task with **Today** / **Reschedule** / **Drop** | [Todoist Today: overdue + Reschedule](https://mobbin.com/flows/59747de3-f023-47ca-b01d-cb070cf0969e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| M3 | Deadlines | Each deadline in the next N days with a **Seen** checkbox. Continue stays disabled until every box is ticked | — (your rule) |
| M4 | Pick today's tasks | Your backlog by goal on the left, Today on the right with estimates, and a bar showing planned hours against free hours. It turns rose when you overcommit | [Motion: what are you working on](https://mobbin.com/screens/24214b3f-f26f-477a-b891-f9c03c2c23c2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Amie duration picker](https://mobbin.com/screens/0425c4c2-a329-4a49-910d-751409f30258?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| M5 | Daily checkboxes | The check-in tick plus your habits, with streak counts | — |
| M6 | Schedule | A vertical day timeline: calendar events in grey, and your tasks dragged in as blocks. Gemini's suggestions sit in a quiet column on the right, each with **Add** / **Dismiss** | [ClickUp Planner](https://mobbin.com/screens/98725157-dec0-46de-a5d8-3e929a80e05e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Structured timeline](https://mobbin.com/screens/26fae4e6-2163-4d93-8c47-5bd9839cb369?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| M7 | Commit | A summary: "5 tasks · 6h 15m planned · first block 09:30 Physics lab". **Hold to commit**. This writes the blocks to Google Calendar, and then Home opens | [Opal Hold to Commit](https://mobbin.com/screens/54f175d5-f90e-4376-9d8a-b5a7fe26f3e8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |

```
 ━━━━━ ━━━━━ ━━━━━ ━━━━━ ───── ───── ─────
 Pick today's tasks                                   4h 30m free

 BACKLOG                                  TODAY
 Physics
   Lab report                 1h 30m  →   CS50 problem set 4        1h 10m
   Read chapter 7               30m   →   Physics lab report        1h 30m
 Coursera ML                              Coursera ML, week 3         45m
   Week 3                       45m   →
                                          ███████████████░░░░  3h 25m of 4h 30m

                                [        Continue        ]   ↵
 08:00 ●─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ 22:00
```

### Phase 2: The day

| ID | Screen | Surface | What's on it | Borrowed from |
|---|---|---|---|---|
| H1 | **Home** | New tab | The Day Line across the top. **Now**: the current task, its block, **Start focus** and **Hand in**. **Next**: what follows. **Today**: tasks with checkboxes and estimates. A footer line with focus time and distraction minutes against your budget | [Superlist Today](https://mobbin.com/screens/dac73c81-3946-4efa-83f6-c15ca204c7ff?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Opal home](https://mobbin.com/screens/30c475b4-40dc-466b-b504-b2ac3ca3bfa2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H2 | Home: arrange | New tab | Edit mode. Widgets get outlines and a remove button, a side drawer lists widgets to add, and each has a size choice. **Done** | [Asana customize home](https://mobbin.com/screens/9bc01e2b-e170-46e8-9396-514a237d1655?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Xero edit mode](https://mobbin.com/screens/5aa3b544-a1e0-4931-8f75-989ba1272488?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H3 | Focus | App tab | The task name, a 96 px Geist Mono timer, "09:30 → 11:00", and chips for the sites counting toward this task. **Pause** / End | [Open timer](https://mobbin.com/screens/1c76614e-d60e-4e2f-a515-d2c62d2a186a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Tiimo focus](https://mobbin.com/screens/ffeedfca-2932-4798-9f5a-fccdaff4f095?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H4 | Task detail | Side sheet | Title, goal, due date, estimate, time tracked so far, and linked sites (Gemini's suggestions as chips with ✓ / ✕). Plus the "proof required" switch and subtasks | [Todoist task menu](https://mobbin.com/screens/52758ad6-7145-46d7-826b-2469b17f2ee0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H5 | Quick add | Overlay, anywhere | One line. Typing "tomorrow", "45m" or "#physics" turns each into a chip as you type. Enter saves it | [Todoist quick add](https://mobbin.com/screens/5f547870-4be5-4053-a5b7-d87ed2ceea45?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Height](https://mobbin.com/screens/dcf4ecc3-ff0a-4f7c-a8cd-6572dff50b0b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H6 | Plan | App tab | Goals with progress, the tasks under each goal, and deadlines. The longer view behind Today | [Evernote tasks grouped by date](https://mobbin.com/screens/7490b881-151e-4aed-abb8-718c04986d1c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H7 | Time | App tab | A Today / Week switch and the total in big numbers. An hour-by-hour bar chart (Daylight for focused time, Rose for distracted), then sites with category pills, then time per task | [Opal Screen Time](https://mobbin.com/flows/f2949fcc-d424-4e71-a8c1-d28e665451c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Toggl report](https://mobbin.com/screens/a934aa38-4926-435a-8b35-8d62ff59821d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H8 | Toolbar popup | Popup | Now plus **Start focus**, the budget bar, the active pass with its countdown and **End**, "Add a task…", and Open LivingOS | [Opal unblocked sheet](https://mobbin.com/screens/f8792486-21e2-406f-8c52-86caf194e740?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| H9 | Ask LivingOS | Overlay, Ctrl+K | Ask a question about your own day ("Where did my afternoon go?"). The answer is short, with links to the tasks or sites it mentions | [Tana "Ask or Capture"](https://mobbin.com/screens/7d1c37e3-0c74-4a95-a310-fa08401b9510?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |

```
 H1 · HOME (new tab, 1440 wide)
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ Thursday 19 December                                              ⌘K    ⚙    │
 │ 08:00 ━━━━━━━━━━━━━━╵━━━━━━━●─ ─ ─ ─ ┆Coursera┆ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ 22:00 │
 │                                                                              │
 │  NOW                                         TODAY               2 of 5 done │
 │  Physics lab report                          ✓  CS50 problem set 4    1h 10m │
 │  11:30 – 13:00 · 12m in                      ✓  Morning check-in             │
 │                                              ○  Physics lab report    1h 30m │
 │  [     Start focus     ]   Hand in           ○  Coursera ML, week 3     45m  │
 │                                              ○  Read chapter 7          30m  │
 │  NEXT   13:30  Coursera ML, week 3           +  Add a task                   │
 │                                                                              │
 │  ──────────────────────────────────────────────────────────────────────────  │
 │  Focused 2h 40m          Distracted 22 / 60 min         Physics lab · 1 day  │
 └──────────────────────────────────────────────────────────────────────────────┘
```

```
 H8 · TOOLBAR POPUP (360 wide)
 ┌────────────────────────────────┐
 │ NOW                      11:42 │
 │ Physics lab report             │
 │ 12m in · ends 13:00            │
 │ [       Start focus       ]    │
 │────────────────────────────────│
 │ Distracted    22 / 60 min  ▓▓░ │
 │ YouTube pass  4:17 left    End │
 │────────────────────────────────│
 │ +  Add a task…          ⌃⇧K    │
 │    Open LivingOS          ↗    │
 └────────────────────────────────┘
```

### Phase 3: The gate

**The gate covers every site on your distracting list, not only YouTube.** By default the list is **YouTube and Instagram**. You add or remove sites during setup (S2) and in Settings (C2). The sketches use one site as an example.

Opening a site on the list loads this page instead, on the same black canvas. The first screen asks whether you need the site. The second is where you earn a pass, and it offers exactly two ways in:
- **Hold a button for 5 seconds** to start a boss fight.
- **Wait 3 minutes on that same screen** without switching tabs.

The first screen's structure comes from [bless.](https://mobbin.com/screens/28965346-661e-4468-9b43-8acc526e07d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): one question, the good choice as the white pill, and the way in as a quiet link under it. LivingOS adds your actual day underneath the question.

| ID | Screen | What's on it | Borrowed from |
|---|---|---|---|
| G1 | **Gate** | The site's icon and name, then "Do you really need this right now?" and one context line: "3 tasks left · Physics lab due tomorrow · 22 of 60 min". Below that, the Day Line. **Back to Physics lab** (white pill), with "I still want in" under it. In the corner: "Pass 3 today · harder boss" | [bless.](https://mobbin.com/screens/28965346-661e-4468-9b43-8acc526e07d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Opal "7 of 7 left today"](https://mobbin.com/screens/9a9094c8-e1ef-4d85-95e3-af37fde9bec0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| G2 | Gate: locked | Variants with no way in, each saying what would open it: "Plan your day first" (**Start check-in**), "Budget spent. Opens tomorrow at 08:00", "Passes paused until your hand-in is accepted" | — |
| G3 | **Earn your pass** | Pass length (5 / 10 / 15 / 30 min) and today's boss for that length: its name and one taunt line. **Hold to fight** is a white pill that fills over 5 seconds while you hold it, and empties if you let go early. Under it, "or wait 3:00", already counting down. **Switching tabs, minimizing the window or leaving the page restarts the wait at 3:00.** At 0:00 the pill turns into **Open instagram.com · 10 min**. "Back to Physics lab" stays as a link at the bottom | [Opal Hold to Commit](https://mobbin.com/screens/54f175d5-f90e-4376-9d8a-b5a7fe26f3e8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Opal blocked timer](https://mobbin.com/screens/24ea6194-b80c-4e36-8d53-80802f03c64d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| G4 | **Boss fight** | Starts the moment the hold completes, and the game fills the page. The HUD is minimal: three pips for your health, a thin boss bar at the top, and a phase marker. The controls show for the first 3 seconds. Switching tabs ends the attempt | — (original) |
| G5 | Defeat | "Not yet." and "2 attempts left". After 3 seconds it returns to G3, with the wait restarted at 3:00, and holding again starts the next attempt. Once the attempts run out, the hold button disappears and only the wait is left | — |
| G6 | Pass earned | "Earned." then "10 minutes" in big type, and one small stat line (time to win, no-hit). It goes on to the site after 3 s. No confetti | [Any Distance](https://mobbin.com/screens/57b3e10b-d54d-4d63-9bb3-785c4f34cd41?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Imprint](https://mobbin.com/screens/5a651cb2-4531-4971-86da-bd48199c0701?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| G7 | Pass pill | A small pill in the bottom-right of the site: "Instagram · 9:42". In the last minute it grows to show "1 minute left" and **End now** | [Opal live activity](https://mobbin.com/screens/38e77c0b-de00-47c6-b433-d15de331ebf2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| G8 | Time's up | The page is covered: "Time's up." **Back to Physics lab** / "Another pass", which leads back to G1 | — |
| G9 | Emergency exit | Reached from a small link on G2. You type a long sentence exactly, and the entry is logged | — |

```
 G1 · GATE (replaces any site on your list)
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │                                                                              │
 │                              ◉  instagram.com                                │
 │                                                                              │
 │                    Do you really need this right now?                        │
 │                                                                              │
 │             3 tasks left · Physics lab due tomorrow · 22 of 60 min           │
 │     08:00 ━━━━━━━━━━━━╵━━━━━━━━●─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ 22:00     │
 │                                                                              │
 │                    [        Back to Physics lab        ]                     │
 │                               I still want in                                │
 │                                                                              │
 │                                                   Pass 3 today · harder boss │
 └──────────────────────────────────────────────────────────────────────────────┘
```

```
 G3 · EARN YOUR PASS (same tab, the wait starts as soon as it opens)
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │                              ◉  instagram.com                                │
 │                                                                              │
 │                   How long?    5m   [ 10m ]   15m   30m                      │
 │                                                                              │
 │                  The Lab Report, Third of Its Name                           │
 │            "Two days to the deadline and you came here."                     │
 │                                                                              │
 │                 [ ████████████░░░░░░░░  Hold to fight  ]                     │
 │                                                                              │
 │                              or wait 2:41                                    │
 │                 Leaving this tab restarts the wait at 3:00                   │
 │                                                                              │
 │                           Back to Physics lab                                │
 └──────────────────────────────────────────────────────────────────────────────┘
```

### Phase 4: Hand-in

| ID | Screen | What's on it | Borrowed from |
|---|---|---|---|
| D1 | **Hand in** | The task and "what counts as proof" (Gemini writes it from the task, e.g. "the week 3 quiz result page"). A drop zone where you paste with Ctrl+V or drop files, thumbnails of what you've added, and an optional note. An **evidence** column shows "coursera.org today: 42m · focus on this task: 1h 05m". **Hand in** | [Perplexity upload](https://mobbin.com/screens/f4b937cc-674a-409b-b948-14f1af5feb53?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Navattic](https://mobbin.com/screens/8ce8904e-3a10-467b-bb38-2bf5be93101e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| D2 | Checking | "The teacher is reading your work." A thin progress line and nothing else | Opal "Preparing report…", in the onboarding flow |
| D3 | Accepted | "Accepted." One line on why. The task ticks itself off | — |
| D4 | More proof | "More proof needed." The teacher's exact demand in quotes, three pips for attempts ●●○, and **Add proof** | — |
| D5 | Complete the work | After three tries: "Complete the work." in large type and nothing softer. The task stays open, plus a note if this tightens the gate for the rest of the day | — |

```
 D4 · MORE PROOF
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ Hand in · Coursera ML, week 3                                                │
 │ ┌──────────────┐ ┌──────────────┐                 EVIDENCE                   │
 │ │  screenshot  │ │  screenshot  │                 coursera.org today     4m  │
 │ └──────────────┘ └──────────────┘                 focus on this task     0m  │
 │ ──────────────────────────────────────────────────────────────────────────── │
 │ More proof needed.                                       ● ● ○  try 2 of 3   │
 │ "This is the course home page. Show the week 3 quiz result page."            │
 │                                                                              │
 │ [        Add proof        ]                                                  │
 └──────────────────────────────────────────────────────────────────────────────┘
```

### Phase 5: Evening wrap-up

It appears as a card on Home at your wrap-up time, and opens into three steps in the same frame as the check-in.

| ID | Screen | What's on it | Borrowed from |
|---|---|---|---|
| E1 | Your day | "4 of 6 done" in big type, then focused time, distraction against budget, and the full Day Line. Under it, Gemini's two-line summary | [Opal "Today" vs average](https://mobbin.com/screens/b662feae-1b4c-4bf1-84bf-65c660f8dcf4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [How We Feel summary](https://mobbin.com/screens/4f9428d2-baba-4e4e-8c72-a5807083f471?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| E2 | Leftovers | Same component as M2: **Tomorrow** / **Reschedule** / **Drop** | Todoist |
| E3 | Close the day | An optional one-line reflection. **Close the day**. Home then switches to a dimmed "day closed" state showing tomorrow's first block | [Play daily review](https://mobbin.com/screens/da35f1ea-4350-4b6e-90eb-7ac1c176c091?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |

### Phase 6: Wraps

| ID | Screen | What's on it | Borrowed from |
|---|---|---|---|
| W1 | Wrap ready | A card on Home on Sunday evening and on the 1st: "Week 51 · Open". Before then it says when it opens | [Opal Focus Reports card](https://mobbin.com/flows/610ddc8d-e01a-47d4-bd55-6ae402c9ec85?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| W2 | **Story cards** | Full screen with a segmented bar on top, moved through with ← → or clicks. One fact per card: hours focused (with a comparison line), top tasks, top distraction ("You tried YouTube 84 times. You turned back 30 times."), hand-ins, bosses beaten, best and worst day, "your type", and your week as seven stacked Day Lines | [Opal best/worst day](https://mobbin.com/screens/ea59c327-1787-47dc-b850-15708c5e337d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Opal focus report](https://mobbin.com/flows/104bc5c4-7f36-4556-b7f6-d5dd5bc82020?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Spotify Wrapped](https://mobbin.com/flows/12ddff8c-766e-4762-bceb-6edd93ba57a2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) |
| W3 | Summary card | One card with everything on it. **Save image** / Replay | Spotify Wrapped summary |
| W4 | Past wraps | A list of earlier wraps. Ones not yet due show a lock and their date | — |

### Settings (any time)

One page in [Linear's](https://mobbin.com/screens/c968b3b2-82a5-4044-8e4a-0bec5683dec5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) layout: section list on the left, one centered column, and rows with a label, a one-line description, and the control on the right. Gate rules borrow Opal's rule editor and its **Hold to commit**.

| ID | Section | What you set |
|---|---|---|
| C1 | General | Start and wrap-up times, first day of the week |
| C2 | Sites & categories | A table of each site, its category pill, whether it's gated, and the task it's linked to. Gemini's category suggestions appear here for you to confirm |
| C3 | Gate rules | Per site or category: allowed, gated, blocked during focus, or gated during set hours. Plus budget, pass lengths and escalation. Loosening a rule shows "Takes effect tomorrow" and needs **Hold to commit** |
| C4 | Getting in | Hold length (default 5 s), wait length (default 3 min), boss attempts per visit (default 3), boss difficulty. Loosening any of these follows the same "takes effect tomorrow" rule as C3 |
| C5 | Rituals | Check-in and wrap-up steps: on or off, their order, and whether they're required |
| C6 | Hand-in | Strictness (default: no mercy), and whether proof is required per goal |
| C7 | Calendar | Connection, which calendars to read, the separate "LivingOS" calendar |
| C8 | Gemini | The key, and a switch for each job Gemini does |
| C9 | Appearance | Home widgets, density |
| C10 | Data | Export, import, reset |

### States every screen needs

- **Empty:** a sentence that says what to do next, never an illustration. "No tasks today. Press Ctrl+Shift+K to add one." "Your first wrap opens Sunday."
- **Offline or Gemini unavailable:** the gate, timers and tracking keep working. Anything that depends on Gemini says "Suggestions are off until Gemini is reachable" in place of the suggestion.
- **Calendar disconnected:** a one-line banner on Home with **Reconnect**. This will come up: Google may expire access every 7 days (see the functionality map, section 4).
- **Loading:** Home and the gate never show one, because they read from data stored on your computer. Other pages show a placeholder shape for under 300 ms.

---

## 5. Count and build order

**55 screens, plus the shared states above**: 8 in setup, 7 in the check-in, 9 in the day, 9 at the gate, 5 for hand-in, 3 in the evening, 4 for wraps, and 10 settings sections. Most share four frames:

1. **Ritual frame**: segmented bar, one step, pill button (setup, check-in, wrap-up, wraps).
2. **Workspace frame**: Home, Plan, Time and Settings.
3. **Gate frame**: centered on black (the gate, hurdles, verdicts).
4. **Small frame**: popup, pill, quick add.

**Proposed build order**, so there's something usable at each step:

| Release | Screens | What you can do after it |
|---|---|---|
| 1 | S1–S4, S7–S8, H1, H3, H5, H7, H8, G1–G2, G3 (the 3-minute wait only), G7–G9, C2–C3 | Plan a simple Today, focus on a task, track time, and hit a working gate on YouTube, Instagram or any site you add |
| 2 | M1–M7, E1–E3, S5–S6, H4, C5, C7–C8 | The daily loop: morning check-in with Gemini suggestions, Calendar, evening wrap-up |
| 3 | G3 (hold to fight), G4–G6, C4 | The boss fight |
| 4 | D1–D5, C6 | Hand-ins |
| 5 | W1–W4, H2, H6, H9, C1, C9–C10 | Wraps, the arrangeable Home, the Plan page, Ask LivingOS |

---

## 6. Decisions

**Yours:**
- **Dark only.**
- **The gate covers every site on your distracting list**, which you can edit. YouTube and Instagram are on it by default.
- **Getting in means one of two things, on the same screen:** hold a button to start a boss fight, or wait 3 minutes without switching tabs.

**Mine, for you to check:**
- **The hold takes 5 seconds**, and letting go early empties it.
- **Leaving the tab restarts the wait at 3:00.** That covers switching tabs, minimizing the window, or navigating away. Switching tabs during a fight ends that attempt.
- **The wait stays at 3 minutes whatever pass length you pick.** That makes waiting the cheap way to a 30-minute pass. If you want the wait to grow with the pass, say so.
- **Dropped from the earlier map:** the "type your reason" hurdle and the 45-second cooldown after dying. With fight-or-wait as the only two ways in, the reason screen had no place. Having to hold again already slows down retries.
- **Home shows three things by default** (Day Line, Now, Today). Everything else is opt-in, because "not distracting" matters more on the page you see most.
- **On the gate and after "time's up", the good choice is the white pill**, and the way in is a quiet text link. Once you've said "I still want in", the hold button takes the center of G3.
- **The boss and the teacher are the only parts with personality.** Wins are restrained: no confetti, no XP.
- **The check-in takes over the new tab** until it's done, and the gate stays shut until then (open decision 4 in the functionality map).
- **The Day Line is the one signature element**, and the brand is otherwise quiet.
- **Fonts and colors** above are a starting point to judge in mockups, not final.
