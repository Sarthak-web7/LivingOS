# Boss fight: Metroidvania look and real difficulty

Date: 2026-12-19. Status: approved. The user said "implement the boss fight improvements you made and make it final" after seeing the pixel-art and sound mockup (2026-12-19).
Scope: the gate's boss fight (screen G4 in `docs/design/livingos-screen-plan.md`). The card before the fight, the attempt rules and the verdict screens stay as they are.

## Why

When you open a distracting site, the gate offers two ways in: wait 3 minutes, or hold a button and fight a boss. The fight works, but it is drawn as rectangles and a simple scripted player beats it 27% of the time. The user wants it to look and feel like a real modern 2D Metroidvania, and to be hard enough that waiting is usually the smarter choice. Beating it should be possible and should feel earned, in the Hollow Knight and Dark Souls spirit.

## Decided by the user

- Everything is made in code. No image files, no AI-generated art, no asset packs.
- The look is a stylized 2D Metroidvania: "not extremely realistic but appealing to the eye". The characters animate like Hollow Knight. The environment takes its mood from Nine Sols: an ancient temple fused with old machines.
- The combat is dodge and hit, as in Hollow Knight. There is no deflect or parry. (While asking for sound the user mentioned "the parrying"; asked whether to add one, they answered "Ok then implement", so it stays out. Cutting a talisman out of the air makes a bright metallic "ting", which is the closest thing.)
- Pixel art that looks hand-made, at the **Fine** size: the 960 × 540 world is drawn as 640 × 360 art pixels (one art pixel = 1.5 world units). The user picked Fine from Chunky, Medium and Fine.
- Full sound design: background music, slashes, hits, every attack's warning, and the shrine's ambience. All of it is synthesized in code (my call: Web Audio, no files).
- It is hard. You can beat it, but most of the time it is better to wait the 3 minutes or go back to work.

## Goals

- Animated player and boss with real animation principles: anticipation, follow-through, squash and stretch, secondary motion in cloth.
- A layered arena with depth, light and atmosphere that reads as a place, not a stage.
- Hit feel on par with the genre: hitstop, shake, sparks, knockback and slash smears.
- Difficulty a skilled player can beat after learning the patterns, but not reliably.
- The fight still belongs to LivingOS: the player glows Daylight (#9DBDFF) and danger is always Rose (#FF6B8A).

## Non-goals

- Deflect, parry, healing, items or a skill tree.
- More than one boss, or any exploration or levels.
- Touch or controller support. Keyboard and mouse only, as now.
- Changing the gate flow: the 3 attempts per visit, the wait reset after a loss, and the verdict screens are unchanged.

## Anti-goals: it fails even if it works when...

- Damage feels cheap: an attack with no readable warning, a hit from off screen, a hazard spawning on top of you, or input lag.
- The scenery hides the danger: a background element is mistaken for a hazard or covers one.
- It reads as a copy of Nine Sols or Hollow Knight: their characters, places or art.
- It becomes a distraction itself: long fights or endless retries.
- Dropped frames. A hard game at 40 fps feels unfair.

## Constraints

- It is a Chrome extension page with a Canvas 2D element inside React. There are no network requests.
- The logic step stays fixed at 1/120 s and separate from drawing. The game logic must still run in Node with no DOM, so the simulation and the tests keep working.
- The fight takes the whole window and is letterboxed to a 960×540 world, as now.
- The reduced-motion setting is respected: no shake, no zoom, fewer particles.
- There are no full-screen flashes over about 30% opacity, and no more than 3 flashes a second.
- `window.__livingosBoss` exists only in test builds (`vite build --mode test`), as now.
- `difficultyFor({ minutes, passNo, level })` stays the one place that sets difficulty. Longer passes, later passes in the day and the Settings level all make the boss harder.

## Approaches

1. **Live skeleton (picked, my call; the user handed over the how).** Each character is built from parts on a skeleton. An animation is a set of key poses, and the code moves the parts between them every frame with snappy timing. Cloth swings with movement. This is smooth, small and easy to tune. The risk is that it looks like a puppet. That is handled with strong key poses, held anticipation and smear shapes on fast moves.
2. **Sprite sheets drawn once at load.** This uses the same skeleton, but each frame is drawn once and then flipped through. It gives a stepped, hand-animated look, but loses the cloth physics and the smooth blending, and a large boss takes a lot of memory.
3. **Pixel-art grids.** First dropped because neither reference game is pixel art; then the user asked for pixel art that looks hand-made. The final approach combines 1 and 3: the live skeleton is drawn smooth into a small offscreen canvas, then turned into pixel art (palette snap, hard edges, 1-pixel dark outline, moonlit top edge) and redrawn only about 8 to 24 times a second, so poses hold and jump like drawn frames. Drawing every frame by hand would look slightly more hand-made but would make tuning attacks slow.

Either way, the still parts of the scenery are drawn once into offscreen canvases at load, and the moving parts are drawn live.

## The design (all my calls unless marked above)

### The world: the Gate Shrine

A mountaintop shrine courtyard at night, guarded by an old machine-temple. It is an original place. The layers, from back to front:

1. **Sky.** A deep indigo-to-teal gradient, a large pale moon with a soft halo, and a few stars.
2. **Far range.** Two mountain silhouettes fading into mist, a distant pagoda tower with a few lit windows, and thin cables strung across the sky.
3. **Temple wall.** A giant round moon gate centered behind the arena. Its rim is carved with machine rings that turn slowly. Chains and paper talismans hang and sway, and there are two tall banners.
4. **Arena.** A flagstone floor with carved seams and faint gold inlay that pulses briefly when something heavy lands. The side walls are carved stone pillars, each with a lantern that throws a warm, flickering pool of amber light.
5. **Foreground framing.** Near-black silhouettes: roof-eave corners at the top and grass and roots below the floor line. They never enter the play box, which runs from y 70 to the floor.
6. **Atmosphere.** Drifting bands of mist, rising embers, one shaft of moonlight and a vignette.

**Depth.** The background layers shift slightly with the player's x position (far layers about 2%, middle about 6%) and drift slowly.

**Palette (fight only).**

| Element | Colour |
|---|---|
| Night sky | indigo #0E1220 to #16233A |
| Mist | teal-grey #5E7A8A at low opacity |
| Stone | #2A2F3A and #3A404C |
| Inlay | dim gold #C9A15A |
| Lanterns | LivingOS amber #E9B44C |
| Player | Daylight #9DBDFF with a white core |
| Hazards and boss danger states | Rose, which nothing else in the scene uses |

The background is darker and less saturated than the play plane, so the player, the boss and the hazards always stand out.

**Phase changes.** Each phase changes the world slightly: the moon gate rings speed up and the mist thickens. The world never turns red.

### The player: the Wanderer

A small hooded figure about 43 art pixels (64 world units) tall:

- a dark cloak
- a pale mask with one Daylight-blue eye
- a long scarf tinted Daylight that trails behind as a physics chain
- a slim straight blade

The silhouette must be readable at that size, with the facing direction clear from the mask and scarf. The hitbox is about 20 × 44 world units: the body without the hood's tip or the cloak's flare, smaller than the art, as is usual in the genre.

| Animation | What it shows |
|---|---|
| idle | breathing loop (about 1.6 s), scarf ripples |
| run | 6-pose cycle (about 0.5 s), forward lean, dust at each foot plant |
| jump | rise (tucked), apex (spread), fall (legs down, scarf lifting). Take-off is instant: responsiveness beats anticipation here. |
| land | squash for about 0.08 s, dust puff |
| dash | stretched pose, 3–5 Daylight afterimages, speed lines |
| slash side / up / down | anticipation folded into the first frames, so the hitbox timing doesn't change; a filled crescent smear; follow-through |
| hurt | recoil, a brief white flash, then blinking through the invulnerable time |
| death | knocked down, then breaks into blue motes |
| win | straightens and flicks the blade |

### The boss: the Warden

A temple guardian automaton about 120 art pixels (180 world units) tall including its halo. Its name still comes from your task ("The Lab Report, First of Its Name"); the art is the same for every task. It has:

- a broad bronze-and-stone body with an armored, robe-like skirt
- a slit mask
- a slowly turning halo of talismans behind its head
- two long arms and a glaive
- a core in its chest that glows amber when calm and Rose when attacking

**How it changes by phase.**
- Phase II: armor plates crack off and the halo breaks into orbiting shards.
- Phase III: the core is bare and flaring, the cloth is tattered, embers stream off it, and its movements get sharper.

**Animations.**
- idle: bob and halo spin
- walk: heavy steps
- a distinct tell pose for each attack, an act pose, and a recovery pose. In recovery the glaive is stuck in the floor, the body slumps, the core is open and steam vents. That is the "hit me now" signal.
- hurt: a white overlay and a small recoil
- roar, at each phase change
- death: it staggers, cracks spread with light behind them, and it breaks apart in slow motion

### Combat and difficulty

**Player.** Movement, jump, dash and the three slashes keep their current feel and numbers, and controls are unchanged. The player has 3 hits and no healing. You can hit the boss at any time, not only during openings. Down-slashes bounce off the boss and off talismans.

**Three phases.**
- **I** (100–65% health). Lunge: a glaive thrust across the arena; jump it or dash through. Leap slam: a landing marker, then two ground waves. Volley: 3 aimed talismans that can be cut. Sweep: a low close-range arc that is only used when you're near.
- **II** (65–30%). Adds seal pillars (rows from the floor with safe gaps) and a return lunge (lunge, turn, lunge). The slam sends two waves on each side and the volley throws 5.
- **III** (30–0%). Adds talisman rain: columns marked from the top with safe gaps. Attacks start chaining with no idle between them (lunge into sweep, slam into volley), and idle gaps get shorter. Every chain still ends in a recovery.

**Fairness rules.** These are hard requirements.
- Every attack has its own tell pose and sound.
- Nothing appears on the player with less than 0.35 s of warning, even at the highest difficulty.
- Nothing hits from off screen.
- Every attack and every chain has at least one safe answer (jump, dash through, or stand in a gap).
- Contact damage applies only while the boss is solid, so not while it roars or dies.
- After a hit, the player is invulnerable for 1.1 s.
- The roar pushes the player back but does no damage.

**Numbers.** Boss health is about 40 slashes at standard difficulty and scales with difficulty (raised from 30 in tuning, so that wins take 60–110 s while you can hit at any time). The time limit stays at 150 s. Within reach, the Warden doesn't stand idle: its next attack comes sooner.

**Tuning targets.** Bots are a proxy; the user's playtest is the real check.
- A *reactive bot* sees the arena 220 ms late and answers each attack with the known answer. It attacks in openings. With a person's spread (a reaction of 180–300 ms per attack and about 50 ms of error on each timed jump or dash) it should win 20–40% at standard on the first pass of the day, and less on hard. The same bot with flawless timing is printed as a reference line; fairness is pinned by the tests (every attack warns at least 0.35 s).
- The current *sloppy bot* should win 2% or less.
- The reactive bot's wins should take 60–110 s.

### Feel and effects

- **Hitstop:** 35–50 ms when the player lands a hit, 90 ms when the player is hurt. The final blow gets 400 ms plus 0.6 s of slow motion.
- **Camera:** small directional screen shake, and a zoom punch at phase changes and the final blow. Both are off under reduced motion.
- **Particles:** sparks along the slash direction on hit, dust, embers, paper scraps when talismans are cut, stone debris on slams, and floor cracks that fade.
- **Glow:** made from pre-drawn radial glow images with additive blending. No `shadowBlur`, which is slow.
- **Hazards share one look:** Rose with a white-hot core and a soft glow.
  - ground waves: red energy crescents along the floor
  - volley: spinning paper talismans with a red seal glow
  - pillars: vertical seal beams
  - rain: falling seals with column warnings
- **Shockwaves:** expanding rings.

### HUD and framing

- **Intro card:** for the first 1.6 s, the boss's name is shown large in the lower third with a thin rule, in Hollow Knight style. The boss doesn't attack and the clock doesn't run until the card fades. The player can move.
- **During the fight:**
  - top left: the player's 3 health pips in Daylight
  - top: the boss name, the phase and a thin health bar
  - top right: the time left
  - the controls hint for the first few seconds, as now

### Pixel art (approved in the mockup)

- **Resolution.** Everything is drawn at 640 × 360 art pixels and blown up with no smoothing. The canvas is scaled by a whole number when that fills at least 80% of the window, so every art pixel is the same size; otherwise it fits the window.
- **Palette.** About 70 fixed colours in ramps (night, far range, haze, stone, cloak, bronze, lacquer, paper, bone, and the glowing amber, Daylight, Rose and teal). Every pixel snaps to the nearest one. Glowing ramps never get a dark outline.
- **Characters.** Each character is drawn smooth into its own small canvas, then cleaned up: hard edges, palette colours, a lighter top edge where the moon catches it, a darker underside and a 1-pixel dark outline. The Wanderer's mask, eyes and the Warden's core are placed by hand after that. Sizes: the Wanderer is about 43 art pixels tall, the Warden about 120.
- **Drawn-frame timing.** A character's drawing is redone only when its frame key changes: idle at about 8 a second, actions at 12, fast moves (slash, lunge, sweep) at 20 to 24. Between those it holds, like hand-drawn frames.
- **Effects.** Soft effects (dust, steam, rings) dissolve in a 4 × 4 ordered-dither pattern instead of turning see-through. Hard effects (sparks, debris) keep crisp edges. Light is added last in a few hard bands.
- **Text.** The HUD and the intro card use a hand-set 5 × 7 pixel font.

### Sound (approved in the mockup)

- **Music.** Fight music in Chinese-style instruments: guqin and pipa plucks, an erhu-like bowed lead, taiko and gongs, plus clockwork ticks from the gate machine. Phase I is drums and a plucked figure (92 BPM); Phase II adds a bass line and the erhu (100 BPM); Phase III is the full melody, fast tremolo and gongs (112 BPM). A phase change lands on the next bar with a drum fill.
- **Other music.** A quiet waiting-room version plays during the 3-minute wait. Short stings play for the intro card, a win and a loss. A loss muffles the music as it fades.
- **Effects.** Your moves (steps, jump, land, dash, three alternating slash sounds, a heavy hit, cutting a talisman, hurt with a short music muffle, defeat) and the boss's (steps, breath, a distinct warning sound for every attack, each attack's impact, roar, armour cracking, defeat). Sounds are panned by their x position in the arena.
- **Ambience.** Wind, crackling lanterns, fluttering talismans, a distant bell and a click each time the gate ring turns a notch.
- **Levels.** Nothing clips. Music sits under the effects; warning sounds are louder than the music.
- **Control.** Sound is on by default. The wait screen has a quiet on/off control, and M toggles it in the fight. The choice is remembered. Audio starts only after a click or key press, as browsers require; on the gate that's the "I still want in" click.

### Rendering and performance

- The canvas is 640 × 360, so the drawing cost doesn't grow with the screen size.
- Static layers are drawn into offscreen canvases at load. Particles are capped at about 400.
- Target: an average draw of 6 ms or less at 1920×1080 in Chromium on this machine.
- The logic records events (hit, land, hurt, roar and so on) in the game state. The renderer and the sound turn them into effects. Logic never depends on drawing, so the simulation runs without a canvas.

### Code layout

- `src/boss/game.js` holds the pure logic: state, player, boss AI, attacks, hazards, events and `difficultyFor`. It replaces `engine.js`.
- `src/boss/art/` holds the pixel art, ported from the mockup:
  - `pixel.js`: palette, pixel passes, sprite slots and pixel drawing
  - `rig.js`: poses, easing, the scarf chain and particles
  - `wanderer.js`, `warden.js`, `hazards.js`
  - `world.js`, `font.js`, `hud.js`
  - `renderer.js`, which turns the game state into a frame
- `src/boss/sound.js` holds the sound engine, ported from the mockup, used by both the fight and the wait screen.
- `BossFight.jsx` wires logic, renderer and sound. `BossSlot.jsx` updates only its import of `difficultyFor`.
- `scripts/boss-sim.mjs` runs both bots and prints win rates and fight lengths (`node scripts/boss-sim.mjs`). It is kept in the repo for later tuning.

### Verification

- `npm run build` passes, and the production bundle has no test hook.
- The simulation meets the tuning targets.
- Screenshots from the test build are reviewed by eye: the intro card, each attack's tell and act, each phase, hurt, win and loss.
- A frame-time sample is taken in Chromium. It's approximate, because headless graphics differ.
- The existing gate flow test still passes: the hold starts the fight, a loss spends an attempt and resets the wait, and a win opens the site.
- The user playtests for feel and difficulty.

## Left to the builder

- Exact shapes and proportions.
- Exact colours, within the palette and readability rules.
- Animation timings and numbers, within the targets above.
- Particle counts and sound tweaks.
