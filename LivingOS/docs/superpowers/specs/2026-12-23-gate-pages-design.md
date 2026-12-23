# Blocked-site pages, simpler: design

Date: 2026-12-23 · Size: medium

## Intent

The user doesn't like the pages shown when a listed site is shut: "there is a lot of text and there is a lot of
confusion", and the steps should change completely. The first page had nine pieces of text with the task's name three
times, the ring meant the daily limit on one page and a 10-second timer on the next, and "Hold to draw" didn't say
that a fight comes next.

## Decided with the user

- One card with two buttons: go back, or fight a boss for a break.
- The new tab's look: your photo with one glass card. (Turned down: the arena as a title screen, which makes fighting
  more tempting than working; plain black with huge type, too close to the old page.)
- Fewer steps: the card, a 10-second countdown, the fight. The fields and pickers in between go.
- The bosses' pictures stay as they are.

## How it behaves

- **The card.** The site's icon, "YouTube is done for today", Back to <task>, Fight for 10 min. The arrow on the fight
  button changes the length, when there is more than one.
- **The countdown.** The three bosses, "Fight starts in 8", and one line of your own: your goal, what you'd do instead,
  or how the last breaks here felt, taking turns from visit to visit. Back stays exactly where it was. It counts only
  while the tab is showing. Then the draw lights up one boss, whose name takes the headline, and the fight starts.
- **After a loss** the same card: "Lost this one", "2 fights left", Fight again, which draws at once.
- **No fights left:** the fight button turns into "Next fight at 21:35", and becomes a fight again at 21:35 by itself.
- **After a break** the same card: "Time's up. Worth it?" with Yes, Meh, No.
- **YouTube for a task:** a link, "I need it for a task". Pick the task, wait the same 10 seconds, no fight.
- **Locked block:** "Locked until 16:00" and Back. The emergency exit shows here and when no fights are left.

## Gone, and what went with it

- The ring, the lines about today, "Your call.", "Urge passed", Start 2 minutes, and the line typed from the second
  break on. Later breaks still draw harder bosses.
- Hold to draw, so its setting too: the countdown is the wait now.

## My calls

- Buttons ignore clicks for a moment after a loss: clicking is also how you attack.
- A break that can't start after a win offers Try again instead of costing another fight.
