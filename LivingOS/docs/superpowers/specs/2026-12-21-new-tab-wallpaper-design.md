# New tab wallpaper — short design (2026-12-21)

## Why
The user wants to set their own picture behind the new tab, the way Chrome's "Change background" works, to give LivingOS a personal touch. The dashboard (search, focus time, schedule, top priority, deadlines) must stay readable and work exactly as it does now. They asked for the see-through levels to be worked out by testing, and for the panels to look like Apple's glass.

## Goals
- Pick a wallpaper: upload your own, choose one of six built-in photos, or none (today's plain dark page).
- The dashboard sits on Apple Liquid Glass–style panels while a wallpaper is on, and stays readable on bright and dark photos alike.
- Look controls in Customize (Dim, Blur, Frost, Tint, Bend edges), applied at once like the other new-tab options.

## Non-goals
- No daily-changing photos and no online photo service.
- No wallpaper on Planner, Time, Settings, the popup or the gate. Those stay plain dark.
- No light theme. Text stays light, and the dimming keeps photos dark enough for it.

## Anti-goals (a failure even if it works)
- Any text or control that's hard to read on one of the built-in photos.
- New tabs opening noticeably slower, or the old dark page flashing before the photo appears.
- With no wallpaper set, the page looks any different from today.

## Approaches considered
- **A. Darkening layer plus frosted glass panels.** Chosen by the user, who asked for Apple-style glass. Readable on any photo while still showing most of it.
- **B. Darkening layer only.** Keeps the frameless look, but bright photos would need heavy dimming and would mostly disappear.
- **C. Fade to black behind the schedule.** Very readable, but hides the bottom half of the photo.

## Design

**Picker (Customize panel, new "Background" section at the top).** A grid of 16:9 tiles: None, Upload, the six built-ins, and your upload once you have one. The chosen tile gets a ring.

**Look controls.** These were added at approval, when the user asked for options like glass intensity. They replace the Clear / Tinted switch. They show only while a wallpaper is on, and they apply at once, so you can watch the page change behind the panel.

Photo:
- Dim, 0 to 80%. Darkens the photo.
- Blur, 0 to 20 px. Softens the photo itself.

Glass:
- Frost, 0 to 40 px. This is the glass intensity: how much the glass blurs what's behind it.
- Tint, 0 to 70%. How dark the glass is; 0 is Apple's Clear look.
- Bend edges, on or off. The edge refraction.

"Reset look" puts these five back to their defaults and keeps the photo. All defaults come from the tuning below. "Reset to default" at the bottom of Customize also turns the wallpaper off.

**Built-in photos.** All are under the free Unsplash License. Revised 2026-12-21: Joshua Tree, Foggy beach and Monument Valley were dropped, and 30 were added, for 33 in three groups. They're mostly dark and misty, kept in the look of the three that stayed (Sintra forest, Moon over a wave, Ocean wave), with a lean toward green misty forest:
- Nature (14): misty and green forests, a mountain in haze, dark seas and shores.
- City (10): foggy towers, night streets and streetlights in fog, rain on glass.
- Abstract (9): dark 3D curves, fluid paint, grain gradients, smoke.

`WALLPAPERS` in `src/shared/wallpaper.js` lists each one with its photographer and Unsplash page. The picker shows a small label over each group. A saved choice of a dropped photo falls back to no wallpaper.

Each ships in `public/wallpapers/` as an AVIF 2560 px wide (quality 80; 86 for smooth renders), plus a 320 × 180 thumbnail. AVIF keeps the texture in dark shadows and smooth gradients that WebP smears or bands at the same size, and it decodes faster. The photographer's name shows in the tile's tooltip. A bright foggy-forest photo (Ryota Nomura) is used for testing only and doesn't ship.

**Uploads.** The upload accepts any image. Anything wider than 2560 px is shrunk in the browser before it's saved. Only one upload is kept, and a new upload replaces it. It's stored in the extension's IndexedDB on this computer, not in `chrome.storage`, so the live data reads that every page relies on don't carry a multi-MB image. The choice itself (`wallpaper`, `dim`, `blur`, `frost`, `tint`, `bend`) lives in the existing `ntp` prefs.

**Look.**
- The photo fills the window behind everything (`cover`, centred) with the dim layer over it.
- The photo fades in once it has loaded, so the page goes from dark to photo with no flash.
- With a wallpaper on, these get the glass:
  - the search box
  - the focus-time block
  - the schedule
  - the side column (top priority and deadlines)
- The glass blurs and lifts the colours behind it, has a soft tint, a thin bright rim along the top edge, and a soft shadow.
- Edges bend the photo slightly, through an SVG displacement filter, which works because this is Chromium-only. This is the Bend edges switch. If that makes scrolling the schedule stutter, the switch defaults to off.
- The search suggestions and all dialogs stay solid enough to read easily.
- Grey secondary text and the hour lines get slightly brighter on glass so they don't sink into the photo.
- The greeting and clock sit straight on the dimmed photo with a faint text shadow.

**Tuning.** Take screenshots of the new tab on every built-in photo, plus the bright test photo. Shoot it at the defaults, and also with Tint at 0 to check the Clear look. Adjust the defaults until all text passes a contrast check on every photo. The sliders can go past the readable range; that's the user's choice.

## Left to the builder
- Exact blur, tint and rim values.
- The SVG filter details.
- The tile grid sizing.
- How the upload is shrunk (canvas or `createImageBitmap`).
- The IndexedDB wrapper.
- Test scripts.
