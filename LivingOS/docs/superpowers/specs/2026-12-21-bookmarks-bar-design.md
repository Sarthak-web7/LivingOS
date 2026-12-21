# Bookmarks bar, and removing an uploaded wallpaper (2026-12-21)

## Why
Chrome's own bookmarks bar doesn't show on the LivingOS new tab, so the user has lost quick access to their saved sites. They want a bar across the top of the new tab that works like Chrome's, still looks like LivingOS, and shows folders better than Chrome's plain menus do.

Separately, the user wants a way to delete their uploaded wallpaper. Today it can only be replaced, never removed.

## Goals
- A bookmarks bar at the top of the new tab, showing the user's real Chrome bookmarks bar folder. It stays in sync both ways: a change made here shows in Chrome, and a change made in Chrome shows here at once.
- Folders open as one panel that looks like Chrome's bookmark menu. Clicking a subfolder opens it inside the same panel, with a way back. Nothing cascades sideways.
- The bar works like Chrome's:
  - Click opens the bookmark. Ctrl-click or middle-click opens it in a new tab, and Shift-click in a new window.
  - A » button holds what doesn't fit.
  - Other bookmarks sits at the right end.
  - Right-click to edit or delete, and drag to reorder.
- An on/off switch in Customize.
- A remove button on the "Your photo" tile in Customize → Background.

## Non-goals
- No bar on Planner, Time, Settings, the popup or the gate. It shows only on the new tab's home view, which is where Chrome would show its own.
- Not a full bookmark manager. There's no search over all bookmarks, no folder-tree picker and no import/export. The right-click menu links to Chrome's manager (`chrome://bookmarks`) for those.
- No Ctrl+Shift+B. Chrome takes that shortcut before the page sees it, and an extension can't read Chrome's "Show bookmarks bar" setting.
- No "bookmark this page". A new tab has no page to bookmark. You add a bookmark by typing a name and URL, or by dragging a link onto the bar.
- No more than one wallpaper upload. A new upload still replaces the old one.

## Anti-goals (a failure even if it works)
- The page shifts when the bookmarks arrive, or new tabs open noticeably slower.
- A bookmark gets moved or deleted without the user meaning to: a stray drag, or a delete with no way back.
- Bar text that's hard to read on any built-in wallpaper photo.
- A bar that looks pasted in from Chrome and not part of LivingOS: different font, colours or radii.

## Approaches considered (folder panels)
1. **One glass list that opens in place.** Subfolders replace the list inside the same panel, with a back row. This was my pick. **Chosen by the user**, with one addition: present it like Chrome's own bookmark menu (compact rows, favicons, a › on subfolders), but clicking a subfolder drills in rather than flying out sideways.
2. **Tile grid, like a phone folder.** Looks good with a few bookmarks, but long titles get cut off and big folders become a wall of icons. The user has already had tiles taken off this page twice.
3. **Exact Chrome copy, with sideways cascading menus.** Familiar, but fiddly to aim at, and it's the plain presentation the user asked to improve on.

**Dropdown width.** Three options were considered:
- **A. Slot width, never under 180 px.** Chosen by the user.
- **B. Equal fixed-width slots for every item.** Fewer bookmarks fit, and names get cut off sooner.
- **C. Exactly the slot width, however narrow.** A short folder name leaves room for little more than a favicon.

## Design

### Where the bar sits: a glass island
- **The user's ask:** "see through glass with a strip like panel at the top with rounded corners just like apple's dynamic island, … attach it completely to the top."
- **Shape:** a strip joined to the window's top edge, with no gap above it. The top corners are square against the edge, and the bottom corners are rounded (about 16 px).
- **Width:** it's centred and hugs its bookmarks, so a few bookmarks make a short island and many make a long one. It's capped at the dashboard column's width, and anything past that goes into ».
- **Below it:** today's date-and-icons row stays where it is, just under the island. *(My call.)*
- **Height:** about 36 px. It's reserved from the first frame, so nothing moves when the bookmarks load. The page under it (still `height: 100vh` on wide windows) gets that much shorter, and so does the schedule.
- **Glass:** the same as the dashboard panels. That means the frosted blur, tint, bright top rim and soft shadow from `wallpaper.css`, driven by the same Frost and Tint settings. On the plain dark page (no wallpaper) it uses the search field's look: `#18181b` with the hairline border.
- **Hover pills:** `rgba(255,255,255,0.1)`, like the top icons.
- **Contrast:** every label on the island, and in its dropdowns, must pass the existing check (`wall-tune.mjs`) on all six photos at the default look.
- It shows on the home view only. At narrow widths it stays one row, and more bookmarks move into ».

### Items on the bar
- **Bookmark:** a 16 px favicon from Chrome's favicon cache, then its title in Inter 13 px, cut off with an ellipsis past about 160 px. A bookmark with an empty title shows only its favicon, as in Chrome. The tooltip shows the title and URL.
- **Folder:** a folder icon (lucide, 1.5 stroke, like the rest of the app) and its name. It has no count and no arrow.
- **Hover and focus:** a rounded pill behind the item, the same as `.icon-btn`. The radius and colours come from the existing tokens.
- **» button:** at the island's right end, shown only when something overflows. It opens a dropdown listing the hidden items in bar order, with folders drillable like anywhere else.
- **Right end, inside the island:** a thin divider, then **Other bookmarks** (Chrome's folder `2`), shown only when it has something in it. Mobile bookmarks (folder `3`) sits beside it under the same rule.
- **Empty bar:** a muted "+ Add bookmark" button at the left, which opens the add dialog.
- **Bookmarklets** (`javascript:` URLs): listed, but greyed out, with the tooltip "Runs on a web page". They can't do anything on the new tab.

### Folder dropdown
- **The user's ask:** it "opens like a drop down menu but doesn't expand width wise, it drops down covering the specific area dedicated for the specific bookmark."
- **Where:** it hangs straight down from its folder, directly under the island's bottom edge. Its left edge lines up with the folder's slot. It has rounded bottom corners.
- **Width:** exactly the folder slot's width, but never narrower than 180 px. The user picked option A, which reaches past the slot only for short names like "Uni". Near the window's right edge it shifts left to stay on screen.
- **Height:** at most about 70 % of the window. The list scrolls.
- **Look:** see-through glass, like the island. Because it lies over the greeting and search box, its tint is a step darker than the island's, so rows stay readable over busy content. The builder tunes this with the contrast check.
- **Contents:** both folders and single bookmarks, in Chrome's order.
- The » button and Other bookmarks open the same kind of dropdown, at least 180 px wide, under their own slots.
- **Rows** look like Chrome's bookmark menu: about 32 px tall, a 16 px favicon and the title on one line.
  - Subfolder rows show a folder icon, the name, and a muted › on the right.
  - An empty folder shows one muted "Empty" row.
- **Clicking a subfolder** replaces the list inside the same panel, with no sideways flyout. The panel keeps its position.
  - A back row at the top, "‹ Folder name", returns one level.
  - The panel's top level, the folder that was clicked on the bar, has no back row.
- **Switching folders:** while a panel is open, hovering another folder on the bar (or the » button) switches to that folder's panel, like Chrome's menus. Clicking the open folder again closes its panel.
- **Keyboard:**
  - Up and Down move between rows, and Enter opens.
  - Right or Enter on a folder drills in. Left or Backspace goes back.
  - Esc closes the panel and puts focus back on the bar button.
- While a panel or menu is open, typing on the page doesn't jump to the search box. Count these as "busy", like dialogs.

### Opening bookmarks
- **Click:** opens in this tab. Use `location.assign` for http(s) and `chrome.tabs.update` for anything else (such as `chrome://` and `file://`), the same way the search box does. The Customize setting "Open in a new tab" is for search results only, and bookmarks ignore it, as Chrome's bar always opens in place.
- **Ctrl-click, Cmd-click or middle-click:** opens a new tab in the background (`active: false`), and the panel stays open, as in Chrome.
- **Shift-click:** opens in a new window.
- **Gated sites** such as YouTube go through the gate like any other visit. Nothing extra is needed.

### Right-click menu
A small menu at the pointer, built on `Popover` with a `DOMRect` anchor. It opens on right-click, Shift+F10 or the context-menu key.

| On | Items |
|---|---|
| A bookmark | Open in new tab · Open in new window · Edit… · Copy link · Delete · Add bookmark… · Add folder… |
| A folder | Open all (n) · Open all in new window · Rename… · Delete · Add bookmark… · Add folder… |
| Empty space on the bar or in a panel | Add bookmark… · Add folder… · Bookmark manager |

- "Open all" covers only the folder's own bookmarks, not its subfolders. Past 15 bookmarks, it asks first: "Open 23 tabs?".
- "Add…" puts the new item right after the one that was clicked. From empty space, it goes at the end of the bar, or at the end of the open panel's folder.
- "Bookmark manager" opens `chrome://bookmarks` in a new tab.

### Edit, add and delete
- **Edit and add** use the shared `Dialog`:
  - A bookmark has Name and URL. A URL without a scheme gets `https://`, and Save stays disabled until the URL parses.
  - A folder has just Name.
  - The footer has Cancel and Save.
  - There's no folder picker. Moving things between folders is done by dragging.
- **Delete** happens at once, with no confirm. A small toast at the bottom centre says "Deleted ‘Uni’ · Undo" for about 6 seconds. Undo rebuilds the bookmark or the whole folder in the same place. Its IDs change, which is fine. This is the safety net for the "deleted by accident" anti-goal. The app has no toast yet, so this adds a small one.

### Drag and drop
- This uses native HTML5 drag and drop, which has a built-in movement threshold, so a click never moves anything.
- **Reordering:** dragging a bar item shows a thin insertion line between items, and dropping moves the bookmark there (`chrome.bookmarks.move`).
- **Dropping onto a folder:** the middle half of a folder button means "into this folder, at the end". The outer quarters mean "before" or "after" it. Holding over a folder for about 500 ms opens its panel, so you can drop at an exact spot inside.
- **Inside an open panel**, rows reorder the same way, and they can be dragged out onto the bar.
- **Dropping a link** from a web page or Chrome's address bar (`text/uri-list`) onto the bar creates a bookmark at that spot, titled with the dropped text or the host.

### Staying in sync
- Read the tree with `chrome.bookmarks.getTree()` when the bar mounts.
- Read it again on `onCreated`, `onRemoved`, `onChanged`, `onMoved`, `onChildrenReordered` and `onImportEnded`. Bookmarks don't go through `chrome.storage`, so they stay out of `useData`.
- Use the IDs `1`, `2` and `3` for the bar, Other and Mobile folders. These are Chrome's fixed IDs.

### Customize
- In "On the page", add a first toggle: **Bookmarks bar**, with the note "Your Chrome bookmarks, across the top."
- New pref `ntp.bookmarks`, default `true`. "Reset to default" turns it back on.

### Removing an uploaded wallpaper
- The "Your photo" tile gets a small round × in its top-right corner. It shows on hover and on keyboard focus, and its label is "Remove your photo".
- It's a sibling button laid over the tile, not inside it, because a button can't contain a button.
- Clicking it:
  - deletes the image from IndexedDB, through a new `removeUpload()` in `src/ui/wallStore.js`
  - saves `uploadedAt: Date.now()`, so the open page and other new tabs notice
  - sets `wallpaper: 'none'` if the upload was the current background
- The tile then disappears. `WallpaperPicker` has to clear its tile when no image is stored; today it only ever sets one.
- No confirm, because the original file is still on the user's computer.

## Testing
Use the existing Playwright harness (Chromium with `dist` loaded) and fill in bookmarks through `chrome.bookmarks` from the extension page. Check:
- The bar matches folder `1`, and Other and Mobile appear only when they have something in them.
- Overflow moves the right items into » as the window narrows.
- Drill in and back works with both the mouse and the keyboard.
- Click, Ctrl-click and Shift-click each open where they should.
- Edit, add, delete and undo show up in `chrome.bookmarks`.
- A drag reorders, and dropping onto a folder moves the item inside.
- A change made through the API while the page is open shows up live.
- The Customize toggle hides the bar.
- There's no layout shift on load.
- Bar contrast passes on every photo.
- The upload remove works when the upload is the current background and when it isn't.

## Left to the builder
- Exact spacing, colours and radii, within the existing tokens.
- How overflow is measured. `ResizeObserver` plus measuring item widths is fine.
- Toast placement details and the exact undo duration.
- The drag hit-zone details beyond the halves and quarters above.
- How the favicon is fetched for a full page URL. `faviconUrl` takes a domain today, so add a variant that takes the bookmark's URL.
- Which files the code goes into, and the test scripts.
