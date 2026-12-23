# Tell LivingOS (chat in the overlay): design

Date: 2026-12-23 · Size: medium

## Intent

When the day slips ("too sleepy, I'll do this later"), changing the plan means opening the planner and dragging
blocks. Instead you tell the overlay in your own words and it changes the plan.

## Decided with the user

- It lives in the overlay, not the dashboard: that's what's in front of you when you get tired.
- "Later" with no time moves the task to the next free time today and says where, with Undo.
- "Untimed" is the other way to put something off (added the same day): the time comes off and it stays on your day
  until you mark it done.
- When you say not to move it, the task stays where it is. LivingOS notes you'll do it later and stops reminding you.
- It can change tasks (move, shorten, add, tomorrow) and the timer. It can't change the daily limit, the listed sites
  or a locked block that's running.
- It uses the Gemini key the YouTube checks already use.

## How it behaves

- Every open card ends with a "Tell LivingOS" row; it opens a small chat in the same glass. Enter sends, Escape or a
  click outside folds it. A draft is kept. Turns from the last 30 minutes show again on any page.
- Gemini only turns the message into actions. The code decides whether each is allowed, does it, and writes the
  confirmation from what really changed. Gemini's own words show only when nothing was changed (a question, a "can't").
- **later**: the first free stretch of the task's length that ends before your day does, at least an hour after now
  and after its old start. Google Calendar's busy time counts as taken. None left: it's kept where it is (below) and
  tomorrow or untimed is offered.
- **keep** ("don't move it"): the block says "Later", doesn't dim or count as missed, and gets no heads-ups. The
  evening review still asks. Moving the block anywhere takes the mark back.
- **untimed**: `start` becomes null. The task shows in the Untimed row on the dashboard and the Plan page, from its day
  on, each day until it's done, and its tick works at any hour. No heads-ups, never missed, not in the evening review,
  and left open it counts against no day; done, it counts on the day it was done. A repeated task is untimed for that
  day only. In the task dialog it's the Untimed button. In Google Calendar a linked one is an all-day event, which the
  sync knows by the task id on it. Give it a time (chat, dialog, or drag it onto the day) and it's a block again.
- All three stop the timer if it's on that task, and quiet "What happened?" for 30 minutes, as Taking a break does.
- **done** follows the schedule's rule: only once the block is over, or the timer has put its time in.
- Undo puts back only the fields the message changed, and removes tasks it added.
- It doesn't delete tasks: a misread message shouldn't be able to.

## Approaches

1. **Gemini picks from a fixed list of actions (picked).** Understands loose wording; can only do what the code allows.
2. **Pattern matching, no AI.** Private and instant, but "ugh I'm dying, chess can wait" gets nowhere.
3. **Gemini writes the new task list.** Flexible, but one bad answer could wreck the day.

## Privacy

Your message, the last few turns and your task titles with their times go to Gemini. Not notes, sites or the page
you're on. PRIVACY.md says so.
