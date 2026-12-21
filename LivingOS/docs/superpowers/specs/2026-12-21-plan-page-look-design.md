# Plan your day page in the new tab's look: design

Date: 2026-12-21. Size: small change. Approach picked by the user 2026-12-21.

## Why

The new tab has a wallpaper, Liquid Glass tiles and a top bar, and Settings and Customize now open as side panels on it. The Plan your day page (`#/plan`) still has the old look: plain black, its own "← Home" link, and more words than it needs. Opening it from the calendar icon feels like switching to a different product. The Time page gets the same treatment later; it isn't part of this change.

## Goals

- The planner sits on the same photo and glass as the new tab and follows the Customize sliders (dim, blur, frost, tint, bend).
- The top of the screen stays the same when you move between the new tab and the planner.
- Fewer words, and no "·" anywhere on the page.

## Non-goals

- No change to how planning works: drag to make a block, drag tasks in from the side, move, stretch, the quick block and block popups, the task dialog, Day and Week views, Done planning.
- The Time page, the morning "Plan your day" nudge and the new tab itself stay as they are.

## Anti-goals

- A busy week getting harder to read on a bright or busy photo.
- Dragging or scrolling the grid getting slower because of the glass.

## Approaches

1. **Same look as the new tab (picked by the user).** The photo sits behind the page, the sidebar and the calendar become glass cards, and the new tab's top bar replaces "← Home".
2. Plain, like the Settings panel: solid graphite with no photo, plus the text cleanup and top bar. Simplest and easiest to read, but the screen still jumps from the photo to black.
3. A side panel like Settings. Ruled out: a week grid needs the full width.

## Design

**Layout**
```
[ bookmarks bar, when it's on                    ]
[ ← Home                              ▢ ▥ ≡ ⚙  ]
┌ glass ───────┐ ┌ glass ─────────────────────────┐
│ + New task   │ │ Today ‹ › December 2026        │
│ month        │ │              9h planned  Day|Week  Done planning │
│ To place  2  │ │ Mon Tue Wed …                  │
│ Later     1  │ │ grid                           │
└──────────────┘ └────────────────────────────────┘
```
The page stays full width (the week needs it), up to 1680 px, centred beyond that. The two cards fill the height below the top bar, with the same corner radius as the new tab's tiles. The sidebar and the grid scroll inside their cards. The day names and dates sit above the grid's scroller rather than scrolling with it, so they never need a solid band over the blocks.

**Photo**: the same wallpaper as the new tab, from the first frame (`public/wall-boot.js` also covers `/plan`). With no wallpaper, the layout stays the same and both cards take the sidebar's current solid colour with a thin line around them. The new tab has no cards without a photo, so there's no tile colour to borrow.

**Glass**: the same as the new tab's tiles: tint, frost, rim and shadow, plus bend when it's on. Inside the calendar card the grid sits on an extra dark layer, so hour lines, labels and blocks read on any photo. Grid lines become faint white instead of solid grey, so they sit on the glass. Block colours stay at the Muted level. Popups and the task dialog stay solid, as dialogs are on the new tab.

**Top bar**: "← Home" goes where the date sits on the new tab (the calendar card already names the day or month). On the right are the same four icons, with the calendar marked as the current page. Customize and Settings open as their side panels over the planner, one at a time as on the new tab. The chart icon goes to the Time page.

**Bookmarks bar**: shown on the planner too when it's on, the same strip as on the new tab.

**Fewer words**
| Now | After |
|---|---|
| "Drag a task onto a day, or drag on the grid to make a new block." | removed |
| "Everything for this day has a time." | "Nothing left to place" |
| "6 blocks · 9h planned" | "9h planned" |
| Block: "2h · 4 days left" | "2h" (only the length, as on the new tab's schedule) |
| Popup: "Today · 09:00 – 11:00 · 2h" | "Today, 09:00 – 11:00, 2h" |
| Popup: "Due Thu 24 Dec · 3 days left" | "Due Thu 24 Dec, 3 days left" |
| Tooltips: "Title · 09:00–11:00", "Drag onto a day · click to edit" | commas instead of "·" |
| Tab title "LivingOS · Plan" | "Plan" |

## Left to the builder

Exact spacing, how dark the grid layer is (tuned with the contrast check against every built-in photo), how the class names that the glass and bookmarks styles hang off (`.ntp`, `.walled`) are shared with the planner, and tests. If bend makes dragging or scrolling stutter, the planner skips bend.

### Calls made without asking

"← Home" in the top bar instead of the date; Customize and Settings opening over the planner; the bookmarks bar shown on the planner; the same layout with no wallpaper, cards in the sidebar's solid colour; full width up to 1680 px (the top bar's icons sit further right than on the new tab's centred column); the day names above the scroller; the darker grid layer; dropping days left from blocks; the shortened texts above.
