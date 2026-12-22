# Onboarding, rebuilt

Asked for on 2026-12-23: "update the onboarding process completely… make it better, more personal, and more useful", with additions to the app for what it learns left to me. No questions were asked back, so every choice here is mine and can be changed.

## What was wrong with the old one

Six text screens written before most of the app existed. It said nothing about the overlay, task sites, reminders, the evening review, Google Calendar, wallpapers or the greeting's name. It asked for pass lengths, which nobody can judge on day one, and it knew nothing about the person. Closing the tab lost every answer.

## The idea

Questions on the left, one per screen. On the right, one browser window that stays put and fills in as you answer: your name in the greeting, your photo behind it, your limit counting down on the site you picked, your goal on the gate, your first task on the schedule. The new tab in that window is the app's own components (Greeting, DayStats, Schedule, TopPriority) and the gate and overlay take their words from the same functions the real ones do, so it can't drift out of date.

## Steps

| Step | Asks | Used for |
|---|---|---|
| name | First name | The greeting |
| look | A photo, applied to the page at once | The new tab |
| goal | One thing you're working toward, and by when (optional) | First line on the gate, the morning plan, a ready-made first task |
| sites | What pulls you away, sorted by how often you opened each in the last 7 days | The daily limit |
| limit | Roughly how long a day now, then the limit (half of it, suggested) | The limit; the guess is compared with real numbers on the Time page |
| past | Boss level, what to do instead, and a practice fight | The odds; the line on the gate's 10-second pause |
| day | Start, end, which reminders | Planner hours, reminders |
| today | First tasks in quick-add form, where you'll do each, Google Calendar | Real tasks on the real schedule |
| reach | The overlay's three states, pinning (it notices when you've done it) | |
| ready | Everything on one page, each line editable, and what leaves the computer | |

Every step has a working default, so Enter gets you through. "Skip to the end" goes to the last page. Name, photo and tasks are saved as you go; the rules only at the end.

## Rules

- History is read on this computer only, and only for sites on two built-in lists (distracting, study and work). Anything else you visit is never shown, so nothing private turns up on screen.
- "Opened 23 times": visits to a site less than 10 minutes apart count as one.
- A site is preselected if you opened it on 2 or more days, or 5 or more times. With no history, YouTube and Instagram, as before.
- First run keeps a draft (`setupDraft`), so a closed tab carries on where it was.
- Running it again (Settings, "Run setup again") starts from your current settings. A looser rule still waits until tomorrow and has to be held to commit, as in Settings.
- Less than an hour of the day left: the task step plans tomorrow.
- The morning "plan your day" prompt doesn't fire right after setup.

## New settings

`goal`, `goalDue`, `instead`, `baselineMin`. All editable in Settings under Your goal, except the guess.

## References

Opal and Jomo (one question a screen, "how much time do you spend" turned into a number), Fireflies (answers on the left, live preview on the right), Evernote (first real tasks and calendar inside setup), all on Mobbin. If-then plans ("when X, I'll Y") have a medium to large effect on reaching goals across 94 studies (Gollwitzer and Sheeran 2006), which is why "instead" is asked and shown at the moment of temptation. Tours that explain features tend not to get finished, so there isn't one.

## Left out

A dashboard checklist after setup (clutter), pass lengths, hold time and tries (Settings has them), asking for a Gemini key (it's built in).
