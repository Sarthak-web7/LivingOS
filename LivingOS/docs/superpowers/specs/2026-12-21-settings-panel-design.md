# Settings as a side panel: design

Date: 2026-12-21. Size: small change. Approved by the user 2026-12-21.

## Why

The user wants Settings to look and behave like the Customize side panel, with less text. Today Settings is its own page (section nav on the left, 20 px headings, a sentence under every row), so it feels like a different product from the panel next to it on the top bar.

## Goals

- The gear (and the "Settings" search suggestion) opens Settings as a right-side panel on the new tab, the same frame, width, labels and grouped cards as Customize.
- Far fewer words: no section intros, no note under each row.

## Non-goals

- No change to what the settings are or to the rule behind them (stricter now, looser tomorrow).
- Customize's contents and the Setup page stay as they are.

## Anti-goals

- Making it easier to loosen the gate. Loosening still needs Hold to commit and still waits a day.
- Losing unsaved edits to a stray click.

## Approaches

1. **Shared panel frame (picked by the user).** Pull Customize's frame (header with title and ×, Esc, click outside, backdrop, slide-in) into one component; Customize and Settings both use it. One frame, so the two panels can't drift apart.
2. Copy Customize's frame into a second panel. Faster today, but two copies drift: the inconsistency this change is meant to fix.
3. One panel with Customize and Settings tabs. Saves a top-bar icon, but one tab applies changes at once and the other needs a save bar, so the halves behave differently in one panel.

## Design

**Frame**: `src/ui/Sheet.jsx`: title, × button, Esc to close, click outside to close (can be switched off), backdrop, and an optional footer pinned to the bottom of the panel. Customize moves onto it with no visible change.

**Look**: the panel is vanilla, the same solid dark tone as Customize (`--graphite`), with the same `--ink` cards. No glass, even when a wallpaper is on (the user's call).

**Opening**: The gear becomes a button that opens the panel. `#/settings` (the search suggestion, typed URLs) shows the new tab with Settings open; closing goes back to `#/`. Only one panel is open at a time. The wallpaper stays behind it, as with Customize.

**Contents** (label, then a grouped card; every row note removed unless listed). No "·" separators anywhere in the panel's text (the user's call); use commas or separate lines.

| Label | Rows |
|---|---|
| — | If a loosening is waiting: one small line, "From tomorrow: youtube.com off the list, budget 90 min" |
| Behind the gate | One row per site (icon, name, ×); last row: "Add a site" field + Add |
| Gate | Daily budget (− 60 min +), Pass lengths (chips, on their own line under the label) |
| Getting in | Wait (min), Hold to fight (s), Fights per visit |
| Boss | Standard / Hard / Brutal, full-width segmented control, like Customize's "Above the search" |
| Your day | Starts, Ends (time fields) |
| Google Calendar | Not connected: "Connect" (a sign-in problem shows as the row's note). Connected: status as the note ("Synced 2 min ago"), Sync now, Disconnect |

"Behind the gate" replaces both the "Sites" heading and its explaining sentence.

**Saving**: The save bar becomes the panel's footer, shown only when something changed:
- Stricter or neutral: Save + Discard.
- Loosens anything: "Starts tomorrow" in amber, Hold to commit, Discard.
- After saving: "Saved" (or "Saved. Starts tomorrow."), gone after a couple of seconds.

**Closing with unsaved changes**: × and Esc close and drop them. Clicking outside the panel does nothing while there are unsaved changes.

**Removed**: the Settings page layout and its styles (section nav, big group headings, row descriptions, page banner and floating save bar).

## Left to the builder

Exact spacing inside cards (match Customize), how SiteList fits inside a card (rows separated by the card's lines, not their own borders), the stepper's size in a panel row, and tests.

### Calls made without asking

Label names ("Behind the gate", "Gate", "Getting in", "Boss", "Your day"), "Fights per visit" for "Attempts per visit", which notes are cut, the click-outside rule for unsaved changes, and `#/settings` opening the panel on the new tab.
