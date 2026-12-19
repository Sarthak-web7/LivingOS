# Boss fight: pixel art, sound and real difficulty — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the rectangle boss fight with the approved pixel-art Warden fight: three phases, seven attacks, full synthesized sound, and difficulty tuned by bots.

**Architecture:** Pure logic in `src/boss/game.js` (Node-runnable, emits events). Pixel art ported from the approved mockup into `src/boss/art/`, driven by `renderer.js` from the game state. Sound ported from the mockup into `src/boss/sound.js`, driven by game events through `src/boss/cues.js`. `BossFight.jsx` runs the fixed-step loop and wires the three.

**Tech Stack:** React 19, Vite 8, Canvas 2D, Web Audio, `node:test` (Node 24, no new dependencies).

**Spec:** `docs/superpowers/specs/2026-12-19-boss-fight-look-and-difficulty-design.md`

**Mockup source (port from here):** `C:\Users\user\AppData\Local\Temp\claude\s\313862840951\scratchpad\mockup\v2\` — `part1.html` (palette, pixel passes, slots, pixel drawing), `part2.html` (poses, chain, particles, Wanderer, Warden, hazards), `part3.html` (world, pixel font, HUD, intro), `part3b-audio.html` (sound), `part4.html` (how a frame is composed; each attack's animation script).

## Global Constraints

- Everything made in code: no image or sound files, no network requests.
- World 960 × 540 units; art 640 × 360 pixels (`PX = 1.5`). Logic step fixed at 1/120 s, separate from drawing.
- `game.js` imports nothing that touches the DOM; `node --test src/boss/` runs it.
- `window.__livingosBoss` exists only when `import.meta.env.MODE === 'test'`.
- `difficultyFor({ minutes, passNo, level })` keeps its signature and values; it stays the one place that sets difficulty.
- Player: 3 hits, no healing, invulnerable 1.1 s after a hit. Time limit 150 s. Boss health about 30 slashes at standard.
- Phases: I at 100–65% health, II at 65–30%, III below 30%.
- Fairness: every attack has its own tell pose and sound; nothing damages with less than 0.35 s of warning at any difficulty; nothing from off screen; contact damage only while the boss is solid (not intro, roar or dying); the roar pushes back with no damage.
- Feel: hitstop 45 ms on landing a hit, 90 ms when hurt; final blow 400 ms hitstop plus 0.6 s slow motion. Reduced motion: no shake, no zoom, fewer particles. No flash over 30% of the screen, at most 3 a second.
- Rose (#FF6B8A ramp) is used only for danger.

## Review Focus

1. A window resized mid-fight: the canvas keeps whole-number pixel scaling where it fills ≥ 80% of the window, and never stretches unevenly. (Task 6 test: resize to 1440×900 and 1920×1080, read the canvas CSS size.)
2. Audio blocked or failing (no AudioContext, autoplay refused): the fight and the wait still work silently. (Task 5 test: `createSoundEngine` with a throwing `AudioContext` returns a no-op engine.)
3. Leaving the tab mid-fight ends the attempt and stops the music; coming back doesn't resume a dead fight. (Task 6: browser test hides the page, expects the verdict screen.)
4. Very long boss names (5-word task titles): the intro card and HUD fit in 640 art pixels. (Task 4: screenshot with "The Physics Lab Report Final Draft, Tenth of Its Name".)
5. Hitstop and slow motion never freeze the clock past the time limit, and a hit landing on the same frame as the player's death resolves to a loss, not both. (Task 1 tests.)

---

### Task 1: Game logic (`game.js`)

**Files:**
- Create: `src/boss/game.js`, `src/boss/game.test.js`
- Modify: `package.json` (add `"test": "node --test src/boss/"`)
- Delete (in Task 6, once nothing imports it): `src/boss/engine.js`

**Interfaces:**
- Produces:
  - `export const W = 960, H = 540, FLOOR = 470, LEFT = 52, RIGHT = 908, TIME_LIMIT = 150, INTRO = 1.6`
  - `export function createGame({ difficulty = 1, reducedMotion = false, rng = Math.random } = {}) → { step(dt, input), drainEvents(), state }`
  - `input`: `{ left, right, up, down, jumpHeld, jumpPressed, attackPressed, dashPressed }` (booleans), unchanged from today.
  - `state`: `t` (fight clock, starts after the intro), `time` (all elapsed), `over` (`{ won, reason: 'win'|'dead'|'time', time, hitsTaken }` or null), `ending`, `hitstop`, `slowmo`, `player`, `boss`, `shots`, `waves`, `pillars`, `marks`, `rain`.
  - `state.player`: `x, y, vx, vy, w: 20, h: 44, face, ground, hp, inv, dash, atk, atkT, atkDir: 'side'|'up'|'down', hitsTaken, landT, runT, trail`.
  - `state.boss`: `x, y, face, hp, maxHp, phase: 1|2|3, artPhase, mode: 'intro'|'idle'|'tell'|'act'|'recover'|'roar'|'dying', attack: 'lunge'|'slam'|'volley'|'sweep'|'pillars'|'rain'|null, timer, tellDur, modeT, prevMode, flash, walking, data`.
  - Events (`drainEvents()` returns and clears them; capped at 300): `{ type, x?, y?, dir?, n?, attack?, phase? }` with `type` in `jump, land, dash, slash, pogo, hitBoss, cut, hurt, tell, act, impact, wave, volley, pillarsUp, rainFall, rainHit, bossStep, recover, roar, phase, finalBlow, bossDown, win, dead, timeUp, introEnd`.
  - `export function difficultyFor({ minutes, passNo, level })`, unchanged.

Attack table (base values at difficulty 1; tells scale by `1 / (0.7 + 0.3d)` and are floored at 0.35 s; speeds scale by `pace = 0.85 + 0.25d`):

| Attack | Phases | Tell | Act | Recover | Answer |
|---|---|---|---|---|---|
| lunge | I+ | 0.62 | drive forward 900·min(pace,1.4) u/s up to 420 u or the wall; body plus a low glaive band (front 80 u, FLOOR−70 to FLOOR−20) | 0.75 | dash through, or jump at the apex |
| return lunge | II+ | after the first leg, 0.38 re-tell | lunge back | 0.75 | same |
| slam | I+ | 0.5, marker (w 110) on the player's x | arc of 0.78/min(pace,1.35) s; lands; a wave each way 430·min(pace,1.5) u/s, box 22 × 30 (II+: a second wave 0.42 s later) | 0.62 | leave the marker, jump the waves |
| volley | I+ | 0.52 | 3 talismans (5 in II+) aimed at the player, spread 0.2 rad, 330·min(pace,1.5) u/s, r 9, cuttable | 0.55 | cut, jump or dash |
| sweep | I+, player within 170 u | 0.55 | 0.14 s low arc, x from −60 to +200 in front, FLOOR−46 to FLOOR | 0.8 | jump |
| pillars | II+ | warn 0.85 | columns every 150 u, w 54, lined up on the player, up for 0.45 s, 200 u tall | 0.5 | stand in a gap |
| rain | III | warn 0.9 | 5 columns w 36 (one on the player, gaps ≥ 70 u), seals fall in 0.5 s | 0.5 | stand in a gap |

Phase III chains with no idle: lunge → sweep, slam → volley; each chain ends in a recovery. Idle gaps: `rand(0.35, 0.75) / pace`, × 0.8 in II, × 0.6 in III. Boss health: `round(30 · (0.8 + 0.2d))`. Player movement numbers stay as in `engine.js` (run 290, jump 770, gravity 2200, dash 0.17 s at 760 with a 0.48 s cooldown, swing 0.12 s with a 0.3 s cooldown, coyote 0.09, buffer 0.12).

- [ ] **Step 1: Write the failing tests** in `src/boss/game.test.js` (`node:test`, `assert/strict`), with a seeded `rng` and a helper `run(game, seconds, input)`:
  - `intro holds the clock and the boss`: after 1.5 s, `state.t === 0`, `boss.mode === 'intro'`; after 1.7 s, `state.t > 0` and an `introEnd` event was emitted.
  - `phases change at 65% and 30%`: set `boss.hp` to `ceil(0.65 · maxHp) + 1`, land one hit → `phase === 2`, `mode === 'roar'`; same at 30% → `phase === 3`.
  - `roar pushes back without damage`: player touching the boss when the roar starts keeps `hp === 3` through the roar, and ends ≥ 60 u farther away.
  - `invulnerable for 1.1 s`: after a hit, `inv === 1.1`; a second overlap at 1.0 s does nothing; at 1.15 s it hurts.
  - `every attack warns at least 0.35 s at the hardest difficulty`: at `difficulty: 2.2`, force each attack (`game.force(name)`, test-only export on the returned object) with the player standing in its danger zone; record the time from the `tell` event to the first `hurt` event; assert ≥ 0.35.
  - `contact damage only while solid`: overlap during `intro`, `roar` and `dying` → no `hurt`.
  - `time limit`: after 150 s of fight clock with no damage either way → `over.reason === 'time'`; hitstop does not advance `t`.
  - `death wins over a same-frame boss kill`: boss at 1 hp, player at 1 hp, both hits land in one step → `over.won === false`.
  - `difficultyFor unchanged`: `{5,1,'standard'} → 1`, `{30,1,'hard'} → 1.49`, `{10,3,'standard'} → 1.2`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, `game.js` not found.
- [ ] **Step 3: Implement `createGame` and `difficultyFor` in `src/boss/game.js`** from the table above. Keep `engine.js`'s player physics; replace its boss and hazards. Attack geometry lives in one `ATTACKS` object with `{ phases, tell, recover, start(b, p), update(b, dt) → done }`, as today.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(boss): three-phase Warden logic with events and fairness tests`.

### Task 2: Bots and tuning (`scripts/boss-sim.mjs`)

**Files:** Create `scripts/boss-sim.mjs`. Modify `src/boss/game.js` numbers only.

**Interfaces:** Consumes `createGame`, `difficultyFor`, `FLOOR`, `LEFT`, `RIGHT`. Produces `node scripts/boss-sim.mjs [runs=300]` printing, per bot and difficulty (standard first pass `difficultyFor({minutes:10,passNo:1,level:'standard'})`, and `hard`): win rate, median win time, median hits taken.

- [ ] **Step 1: Write the bots.** *Reactive*: sees a tell 220 ms after it starts, then executes the table's answer cleanly (dash through lunges as the boss arrives, leave the marker and jump waves, dash or cut talismans, jump sweeps, move to the nearest gap for pillars and rain); attacks during recover and when the boss is idle within reach. *Sloppy*: walks at the boss, mashes attack, jumps at random, never reacts.
- [ ] **Step 2: Run** `node scripts/boss-sim.mjs 300`. Targets: reactive at standard 20–40%, lower at hard; sloppy ≤ 2%; reactive wins take 60–110 s.
- [ ] **Step 3: Tune** only the numbers in `game.js` (health, pace, idle gaps, speeds) until the targets hold on two consecutive runs. Re-run `npm test`.
- [ ] **Step 4: Commit** `feat(boss): bot simulation and difficulty tuning`.

### Task 3: Pixel-art port (`src/boss/art/`)

**Files:** Create `pixel.js` (part1), `rig.js` (part2: `anim`, `poseAt`, `mixPose`, chain, `drawRibbon`, `makeFx`, `FXDRAW`), `wanderer.js` (part2: `WB`, `WA`, `drawWanderer`, `wanderNeckWorld`, `drawSmear`, `slashSmear`), `warden.js` (part2: `BB`, `BA`, `B_POSE`, `drawWarden`, `drawTag`), `hazards.js` (part2: `drawWave`, `drawPillar`, `drawMarker`, `drawRainWarn`), `world.js` (part3: `createWorld`), `font.js` (part3: `drawText`, `textWidth`), `hud.js` (part3: `drawHud`, `drawIntro`, `ditherLayer`).

**Interfaces:** Shared mutable drawing state lives in one exported object from `pixel.js`: `export const G = { one: 1, glowSink: null, pinSink: null }`; mockup references to `ONE`, `glowSink`, `pinSink` become `G.one`, `G.glowSink`, `G.pinSink`. Everything else keeps its mockup name and signature. `FLOOR` comes from `game.js`.

- [ ] **Step 1: Port** the code verbatim into the modules above with `import`/`export` added; no behaviour changes. Drop the mockup's page code (cells, sound bar, `IntersectionObserver`).
- [ ] **Step 2: Verify** with `npm run build` (no unresolved names: Vite/Rollup fails on missing exports) and an ESLint-free sanity check: `node -e "import('./src/boss/art/rig.js')"` loads without DOM access at import time for `rig.js`; DOM-needing modules create canvases lazily, not at import.
- [ ] **Step 3: Commit** `feat(boss): port pixel-art drawing from the approved mockup`.

### Task 4: Renderer (`src/boss/art/renderer.js`)

**Files:** Create `src/boss/art/renderer.js`.

**Interfaces:**
- Consumes: Task 1 `state` and events; Task 3 modules.
- Produces: `export function createRenderer(canvas, { reducedMotion }) → { draw(state, events, dt, { name }), sizeTo(width, height, dpr) }`. The canvas backing store is 640 × 360.

Frame order (from `part4.html`): `world.back` (camera parallax from the player's x) → soft hazards (waves, markers, pillars, rain warnings, lunge streaks) → `flushFx` → shadows → Warden slot → Wanderer slot (+ dash ghosts) → talismans and falling seals and the sweep smear (hard layer) → particles → `flushFx` → `world.front` → `flushGlow` → `world.vignette` → composed frame blitted with shake / zoom punch → HUD or intro card unshaken on top.

Pose mapping reuses the mockup's attack scripts (`part4.html` warden cells): tell → `mix(idle, <attack>Tell, out(k·2.5))`; act per attack; recover → `mix(act, recover, out(k·3))` plus steam; first 0.35 s of idle after recover blends back; roar; hurt flash; dying → kneel then break apart. Player: death, win, hurt (flash 0.07 s, blink at 14 Hz), dash with 3 ghosts, slash by direction with smear, rise/apex/fall from `vy`, land squash 0.12 s, run, idle. Events → particles as in the mockup (sparks on hit, paper on cut, debris and ring on slam, rings on roar, motes on death). Under reduced motion: no shake, no zoom, particles ÷ 2.

- [ ] **Step 1: Implement** `createRenderer`.
- [ ] **Step 2: Verify** with a test build and a Playwright script that forces each state through `window.__livingosBoss` and saves screenshots: intro card (long name), each attack's tell and act, phases II and III, hurt, win, loss. Review by eye: nothing blank, danger always Rose, HUD legible.
- [ ] **Step 3: Commit** `feat(boss): renderer from game state to pixel-art frames`.

### Task 5: Sound (`src/boss/sound.js`, `src/boss/cues.js`)

**Files:** Create `src/boss/sound.js` (port of `part3b-audio.html`), `src/boss/cues.js`. Delete the old body of `src/boss/sound.js`.

**Interfaces:**
- `export function getSound() → engine` (one per page) with `engine.on`, `turnOn() → Promise`, `turnOff()`, `play(name, opts)`, `setMusic(mode: 'wait'|'fight'|'win'|'lose'|'off', phase = 1)`, `setPhase(phase)`, `intro()`, `volume(v)`. If `AudioContext` is missing or throws, every method is a no-op.
- `export async function readSoundPref() → boolean` and `writeSoundPref(on)` in `cues.js`, stored as `chrome.storage.local.sound` (default true).
- `export function playCues(engine, events, state)` maps events to sounds with pan `(x / 960 − 0.5) · 1.4`: `slash` → `slash|slashUp|slashDown`, `hitBoss`, `cut`, `hurt`, `jump`, `land`, `dash`, `pogo`, `tell` → `<attack>Tell` (`pillars` → `pillarCharge`, `rain` → `rainWarn`), `act` → `lunge|leap|sweep|volleyLaunch|pillarErupt|rainFall`, `impact` → `slam`, `wave`, `rainHit`, `bossStep`, `recover` → `steam`, `roar` → `roar` + `shockwave` + `crack`, `phase` → `setPhase`, `bossDown` → `kneel`, `win` → `shatter` + `setMusic('win')`, `dead` → `fall` + `dissolve` + `setMusic('lose')`, `timeUp` → `setMusic('lose')`. Player footsteps come from the run cycle (`state.player.runT` crossing each 0.25 s).

- [ ] **Step 1: Write the failing test** `src/boss/sound.test.js`: with `globalThis.AudioContext` set to a class whose constructor throws, `getSound()` methods all return without throwing and `engine.on === false`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Port** the engine: module-level state as in the mockup; start the 40 ms `tick` interval on the first `turnOn`; replace `sceneState.phase` with the `phase` argument; remove `CUR`; keep the offline `render` checks out of the bundle (drop them).
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(boss): synthesized music and sound effects`.

### Task 6: Wiring (`BossFight.jsx`, `BossSlot.jsx`, `Gate.jsx`)

**Files:** Modify `src/boss/BossFight.jsx`, `src/gate/BossSlot.jsx`, `src/gate/Gate.jsx`, `src/gate/gate.css`. Delete `src/boss/engine.js`.

- [ ] **Step 1: BossFight.** Fixed-step loop as today, `renderer.draw` once per frame, `playCues` with the drained events. Canvas CSS size: largest whole-number multiple of 640 × 360 (in device pixels) that fits; if that fills < 80% of the window's height or width, fit exactly instead; centred on ink. `image-rendering: pixelated`. M toggles sound and saves it. Finish when `state.ending` passes 1.2 s (win) or 1.4 s (loss). Test hook unchanged.
- [ ] **Step 2: Gate.** On mounting the earn screen, if the sound pref is on, `turnOn()` then `setMusic('wait')`; a quiet "Sound on/off" text toggle under the wait line; fight start → `setMusic('fight', 1)` and `intro()`; back to the earn screen after a loss → `setMusic('wait')`; page hidden → music off; leaving → `turnOff()`.
- [ ] **Step 3: Verify.** `npm test`; `npm run build` and `grep -c __livingosBoss dist/assets/*.js` → 0; `vite build --mode test` into the scratchpad; rerun the gate flow script (hold starts the fight, a loss spends an attempt and resets the wait, a win opens the site); hide the page mid-fight → verdict "You left the fight."; resize checks from Review Focus 1; frame-time sample (average draw ≤ 6 ms at 1920 × 1080).
- [ ] **Step 4: Commit** `feat(boss): wire pixel-art fight and sound into the gate`.
