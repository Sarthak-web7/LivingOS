// Plays the boss fight with two bots, many times, and prints how often each wins.
// Bots are a proxy for difficulty; the real check is a person playing it.
//
//   node scripts/boss-sim.mjs [runs=300] [firstSeed=1]
//
// clean:    sees the arena 220 ms late (moving things tracked forward by their speed),
//           reads each windup's length off its animation, and answers it cleanly: dash
//           through lunges, leave the slam marker and jump the waves, cut or dash through
//           talismans, jump sweeps, stand in the gaps. Attacks in openings.
// reactive: the same player with a person's spread: 180-300 ms reactions, ~50 ms timing error.
// sloppy:   walks at the boss, mashes attack, jumps at random, never reacts.
// Targets per boss (reactive): easy wins 65-75% in 25-45 s, medium 40-50% in 45-75 s, hard 20-30%
// in 70-110 s; sloppy 2% or less on medium and hard. clean is a reference line: fairness itself is
// pinned by the tests (every attack warns at least 0.35 s, for every boss).
import { pathToFileURL } from 'node:url'
import { BOSSES } from '../src/boss/bosses.js'
import { createGame, FLOOR, LEFT, RIGHT } from '../src/boss/game.js'

const STEP = 1 / 120
const REACTION = 0.22

export function seeded(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// What a person can know: how long each windup runs (they watch it play out), and how
// fast the lunge and the waves were the last time they saw them (the standard speeds
// before they have seen any).

function snapshot(s) {
  const b = s.boss
  return {
    time: s.time,
    boss: { x: b.x, y: b.y, vy: b.vy, tellDur: b.tellDur, mode: b.mode, attack: b.attack, face: b.face, dir: b.data?.dir ?? b.face },
    shots: s.shots.map((o) => ({ x: o.x, y: o.y, vx: o.vx, vy: o.vy })),
    waves: s.waves.map((w) => ({ x: w.x, dir: w.dir, speed: w.speed, delay: w.delay })),
    pillars: s.pillars.map((q) => ({ x: q.x + q.w / 2, half: q.w / 2 })),
    rain: s.rain.map((r) => ({ x: r.x })),
    marks: s.marks.map((m) => ({ x: m.x })),
  }
}

// clean: exactly 220 ms, every press on time. With rng: a person's spread, a new reaction
// of 180-300 ms for each attack and about 50 ms of error on each timed jump or dash.
export function reactiveBot(rng = null) {
  const history = []
  let swingWait = 0
  let plan = null // { attack, start }
  let lastMode = null
  const off = () => (rng ? (rng() + rng() + rng() - 1.5) * 0.1 : 0)
  let reaction = REACTION
  let err = 0 // this attack's timing error, s
  let waveErr = off()
  let waveSpeed = 430 * 1.1
  let lungeSpeed = 900 * 1.1
  return function think(s) {
    // It sees the arena `reaction` late. It always knows where it is itself.
    history.push(snapshot(s))
    while (history.length > 1 && history[1].time <= s.time - 0.4) history.shift()
    let v = history[0]
    for (const h of history) if (h.time <= s.time - reaction) v = h
    const lag = s.time - v.time
    const p = s.player
    const b = v.boss
    const bulk = BOSSES[s.bossKey].body.w / 2 - 32 // a broad boss is met from further out
    // Moving things are tracked forward by their speed, as a person's eye does.
    const shots = v.shots.map((o) => ({ ...o, x: o.x + o.vx * lag, y: o.y + o.vy * lag }))
    const waves = []
    if (v.waves.length) waveSpeed = v.waves[0].speed
    const prevView = history[history.indexOf(v) - 1]
    if (prevView && b.mode === 'act' && b.attack === 'lunge' && prevView.boss.mode === 'act') {
      const seen = Math.abs(b.x - prevView.boss.x) / (v.time - prevView.time)
      if (seen > 200) lungeSpeed = seen
    }
    for (const w of v.waves) {
      const live = lag - Math.max(0, w.delay) // how long it has been moving, now
      if (live >= 0) waves.push({ ...w, x: w.x + w.dir * w.speed * live, delay: 0 })
    }
    // A falling Warden: read the fall and expect its waves on landing, as a person does.
    if (b.mode === 'act' && b.attack === 'slam' && b.vy > 0) {
      const g = 2200
      const toLand = (-b.vy + Math.sqrt(b.vy * b.vy + 2 * g * (FLOOR - b.y))) / g
      const since = lag - toLand
      if (since >= 0) {
        const at = v.marks[0]?.x ?? b.x // it lands on its marker
        for (const dir of [-1, 1]) waves.push({ x: at + dir * (43 + bulk + waveSpeed * since), dir, speed: waveSpeed, delay: 0 })
      }
    }
    let bx = b.x
    if (b.mode === 'act' && b.attack === 'lunge') bx += b.dir * lungeSpeed * lag

    if (b.mode === 'tell' && lastMode !== 'tell') plan = { attack: b.attack, start: v.time }
    lastMode = b.mode
    if (b.mode !== 'tell' && b.mode !== 'act' && plan) {
      plan = null
      // Between attacks, a person's next reaction and error are a little different.
      if (rng) reaction = 0.18 + 0.12 * rng()
      err = off()
    }

    const input = {}
    const toBoss = bx < p.x ? -1 : 1
    const dist = Math.abs(bx - p.x)
    swingWait -= STEP

    const go = (target, slack = 6) => {
      if (target < p.x - slack) input.left = true
      else if (target > p.x + slack) input.right = true
    }
    const press = (dir) => {
      if (dir > 0) input.right = true
      else input.left = true
    }
    const jump = () => {
      if (p.ground) input.jumpPressed = true
      input.jumpHeld = true
    }
    const swing = () => {
      if (swingWait > 0) return
      if (p.face !== toBoss) return press(toBoss)
      input.attackPressed = true
      swingWait = 0.31
    }
    const dodgeShots = () => {
      for (const o of shots) {
        const dx = o.x - p.x
        const dy = o.y - (p.y - 22)
        const closing = dx * o.vx + dy * o.vy < 0
        if (!closing || Math.hypot(dx, dy) > 80 - 330 * err) continue
        const ready = swingWait <= 0 && p.atkCd <= 0
        if (ready && Math.sign(dx) === p.face && Math.abs(dy) < 34) {
          input.attackPressed = true
          swingWait = 0.31
        } else if (ready && dy < -30 && Math.abs(dx) < 40) {
          input.attackPressed = true
          input.up = true
          swingWait = 0.31
        } else if (p.dashCd <= 0 && p.dash <= 0) {
          // Through the talisman, unless that would end inside the Warden: then away.
          input.dashPressed = true
          press(Math.sign(dx) === toBoss && dist < 190 + bulk ? -toBoss : Math.sign(dx) || 1)
        } else if (p.ground) jump()
        else continue
        return true
      }
      return false
    }
    const jumpWaves = () => {
      for (const w of waves) {
        if (w.delay > 0) continue
        const coming = (p.x - w.x) * w.dir > 0
        // Safe to leave the ground 0.04-0.57 s before the wave reaches you. Jumping late keeps
        // you on the ground for what follows (the Phase III volley), so aim for 0.1 s.
        if (coming && Math.abs(p.x - w.x) - 21 < w.speed * Math.max(0.05, 0.1 - waveErr) && p.ground) {
          jump()
          waveErr = off()
          return true
        }
      }
      if (!p.ground && p.vy < 0) input.jumpHeld = true
      return false
    }
    const gapNear = (xs, half) => {
      // The middle of the nearest gap between columns.
      const sorted = [...xs].sort((a, c) => a - c)
      let best = null
      for (let i = 0; i <= sorted.length; i++) {
        const lo = i === 0 ? -Infinity : sorted[i - 1] + half
        const hi = i === sorted.length ? Infinity : sorted[i] - half
        const mid = Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : Number.isFinite(lo) ? lo + 40 : hi - 40
        if (hi - lo < 34) continue
        if (Math.abs(mid - bx) < 62 + bulk) continue // that gap is the Warden's body
        if (best === null || Math.abs(mid - p.x) < Math.abs(best - p.x)) best = mid
      }
      return best ?? p.x
    }

    if (jumpWaves()) return input
    if (dodgeShots()) return input
    // Pillars or seals still out (warned or up): stand in a gap until they are gone.
    if (v.pillars.length) {
      go(gapNear(v.pillars.map((q) => q.x), v.pillars[0].half + 12), 3)
      return input
    }
    if (v.rain.length) {
      go(gapNear(v.rain.map((r) => r.x), 18 + 12), 3)
      return input
    }

    if (plan) {
      const actAt = plan.start + b.tellDur
      switch (plan.attack) {
        case 'lunge': {
          // Measured safe windows (press time after the lunge starts, standing d away):
          // jump (d-355)/speed +-0.13 s for d up to ~400, else dash (d-185)/speed +-0.065 s.
          if (plan.x0 === undefined) plan.x0 = b.x
          const d0 = Math.abs(plan.x0 - p.x)
          const coming = (p.x - plan.x0) * b.dir > 0
          if (!coming || d0 > 560) return input
          const useJump = d0 <= 400
          const at = actAt + (d0 - (useJump ? 355 : 185)) / lungeSpeed + err
          if (s.time >= at && !plan.done) {
            if (useJump && p.ground) {
              jump()
              plan.done = true
            } else if (!useJump && p.dashCd <= 0 && p.dash <= 0) {
              input.dashPressed = true
              press(toBoss)
              plan.done = true
            }
          }
          if (!p.ground) input.jumpHeld = true
          return input
        }
        case 'slam': {
          // Clear the marker on the side away from the Warden; past a wall, the other side.
          const m = v.marks[0]
          if (m) {
            const away = p.x < bx ? -1 : 1
            const clear = 150 + bulk
            let target = m.x + away * clear
            if (target < LEFT + 18 || target > RIGHT - 18) target = m.x - away * clear
            const blocked = (target - p.x) * (bx - p.x) > 0 && Math.abs(bx - p.x) < 200 + bulk
            if (!blocked) go(target)
            else if (b.mode === 'act' && p.dashCd <= 0 && p.dash <= 0) {
              // Cornered: dash through it (a dash can't be hurt), then run on.
              input.dashPressed = true
              press(Math.sign(target - p.x))
            }
          }
          return input
        }
        case 'sweep': {
          // A jump clears the low arc if it leaves 0.07-0.49 s before the cut: aim for 0.26 s.
          if (s.time >= actAt - 0.26 + err && b.mode !== 'act') jump()
          if (!p.ground) input.jumpHeld = true
          return input
        }
        case 'pillars': {
          if (v.pillars.length) go(gapNear(v.pillars.map((q) => q.x), v.pillars[0].half + 12), 3)
          return input
        }
        case 'rain': {
          if (v.rain.length) go(gapNear(v.rain.map((r) => r.x), 18 + 12), 3)
          return input
        }
        case 'volley':
          return input
      }
    }

    // Openings: recovery, or standing idle within reach. Otherwise keep a fighting distance.
    if (b.mode === 'recover' || b.mode === 'idle' || b.mode === 'roar' || b.mode === 'intro') {
      if (dist > 95 + bulk || dist < 55 + bulk) go(bx - toBoss * (80 + bulk))
      if (dist <= 105 + bulk && (b.mode === 'recover' || b.mode === 'idle')) swing()
    }
    return input
  }
}

export function sloppyBot(rng) {
  return function think(s) {
    const p = s.player
    const b = s.boss
    const input = {}
    if (Math.abs(b.x - p.x) > 70) {
      if (b.x < p.x) input.left = true
      else input.right = true
    }
    if (rng() < 0.3) input.attackPressed = true
    if (rng() < 0.02) {
      input.jumpPressed = true
      input.jumpHeld = true
    }
    return input
  }
}

export function play(makeBot, boss, seed) {
  const rng = seeded(seed)
  const game = createGame({ boss, rng })
  const think = makeBot(seeded(seed * 31 + 7))
  const s = game.state
  for (let i = 0; i < 200 / STEP && !s.over; i++) {
    const events = game.drainEvents()
    game.step(STEP, think(s, events))
  }
  return s.over ?? { won: false, reason: 'stuck', time: s.t, hitsTaken: s.player.hitsTaken }
}

const median = (xs) => {
  if (!xs.length) return NaN
  const a = [...xs].sort((x, y) => x - y)
  return a[Math.floor(a.length / 2)]
}

// Run directly: print the table. Imported (by a trace script): just the bots.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = Number(process.argv[2] ?? 300)
  const firstSeed = Number(process.argv[3] ?? 1)
  const settings = Object.keys(BOSSES).map((key) => [`${key} (${BOSSES[key].name})`, key])
  // reactive is the difficulty target; clean shows the ceiling for flawless timing.
  const bots = [
    ['clean', () => reactiveBot()],
    ['reactive', (rng) => reactiveBot(rng)],
    ['sloppy', (rng) => sloppyBot(rng)],
  ]

  console.log(`${runs} fights each, seeds ${firstSeed}-${firstSeed + runs - 1}\n`)
  for (const [label, d] of settings) {
    for (const [name, make] of bots) {
      const results = Array.from({ length: runs }, (_, i) => play(make, d, firstSeed + i))
      const wins = results.filter((r) => r.won)
      const reasons = {}
      for (const r of results) reasons[r.reason] = (reasons[r.reason] || 0) + 1
      console.log(
        `${label.padEnd(26)} ${name.padEnd(9)} win ${((100 * wins.length) / runs).toFixed(1).padStart(5)}%` +
          `  median win ${median(wins.map((r) => r.time)).toFixed(0).padStart(4)} s` +
          `  median hits taken ${median(results.map((r) => r.hitsTaken))}` +
          `  ends ${JSON.stringify(reasons)}`,
      )
    }
  }
}
