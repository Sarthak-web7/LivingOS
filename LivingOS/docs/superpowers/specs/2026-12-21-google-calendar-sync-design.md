# Two-way Google Calendar sync

Built 2026-12-21. The user asked for it directly ("do the actual thing directly"), after a short design talk.

## What it is for
The user adds events in Google Calendar from their phone. Those should arrive in LivingOS as real tasks (tick, focus, time tracking, priority, tally). Blocks planned in LivingOS should show up in Google, and so on their phone.

## Rules (agreed)
- Events on the **main** calendar that the user **made themselves** (`creator.self`, or LivingOS's own `extendedProperties.private.livingos`) and that are ordinary events (`eventType` default) become tasks.
- Everything else shows as **busy time**: invites, birthdays, Gmail-made events, out-of-office and focus time, and every other calendar the user shows in Google Calendar (`selected`). Declined invites are left out.
- Open tasks with a time, from today on, go onto the main calendar. A linked task stays linked: losing its time makes it an all-day event, losing its day deletes the event.

## Calls made without asking (check these)
- **Window:** the main calendar is read from today to 28 days ahead. Past events are never imported (they'd land as overdue tasks).
- **Hidden fields:** priority, deadline and tag ride along in `extendedProperties.private`. Done, tally marks and notes about time spent stay in LivingOS. Ticking a task done changes nothing in Google.
- **Colours:** LivingOS's 8 colours map to the nearest of Google's 11. Graphite and the calendar's default read as no colour.
- **Conflicts:** when both sides changed since the last sync, the newer edit wins (the edit time here vs the event's `updated`).
- **Deleted in Google:** the task goes too, unless it's done or has edits not yet sent. Then it stays, unlinked.
- **Deleted here:** the event is deleted in Google (one occurrence, for a repeating event). Deletes are remembered even while disconnected, so reconnecting doesn't bring tasks back.
- **Repeating events** become one task per occurrence in the window.
- **Reminders:** events LivingOS creates use the calendar's default reminders, like any event made in Google.
- **Timing:** every 5 minutes (alarm `gcal`), when a new tab opens (at most once a minute), and 1.5 s after a task edit (push only). Without a server there is no instant push from Google.
- **Sign-in:** `chrome.identity.getAuthToken` (Chrome's signed-in Google account), full `calendar` scope. The project is External, published, unverified. Disconnect revokes the token. Tasks keep their links.
- **Where it shows:** busy time in grey hatching on the new tab's schedule and in the planner. All-day busy events appear on the schedule's "Any time" row (not yet in the planner). "Connect Google Calendar" sits at the end of the schedule and disappears once connected; it comes back as "Reconnect" if Google signs out. Settings has a Google Calendar section (status, Sync now, Disconnect).

## Pieces
- `src/shared/gcal.js` (+ `gcal.test.js`): mapping, merge, busy time. No network.
- `src/background/calendar.js`: Calendar API calls on its own queue, so slow calls never hold up tracking or the gate.
- `src/ui/gcal.js`: connect from a page, status text.
- `src/shared/plan.js`: `layoutDay()` lays out tasks and busy time side by side.
- Storage: `gcal` {connected, lastSync, error}, `gcalBusy` {items}, `gcalDirty` {taskId: ms}, `gcalDeletes` [eventId]. A linked task carries `gcal` {id, etag, sig}.
- Setup: Google Cloud project "LivingOS", OAuth client type Chrome Extension, item ID `fdobanjdkibiokolldpbknglfbgjmpjn`. That is the unpacked ID of `LivingOS/dist`, worked out from its folder path, so load the extension from that folder. Privacy policy: `PRIVACY.md` at the repo root.
