// Rules and fairness of the boss fight. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BOSSES } from './bosses.js'
import { createGame, FLOOR, INTRO, LEFT, RIGHT } from './game.js'

const STEP = 1 / 120
const NONE = {}

// A repeatable random source, so a failure can be replayed.
function seeded(seed = 7) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const make = (o = {}) => createGame({ rng: seeded(o.seed), ...o })

// Steps for `seconds`, calling `each(game)` before every step. Returns every event seen.
function run(game, seconds, input = NONE, each) {
  const seen = []
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    if (each) each(game)
    game.step(STEP, typeof input === 'function' ? input(game) : input)
    for (const e of game.drainEvents()) seen.push({ ...e, at: game.state.time })
  }
  return seen
}

// Past the intro card, with the boss told to stand still.
function ready(o) {
  const game = make(o)
  run(game, INTRO + 0.05)
  game.state.boss.timer = 999
  return game
}

// Puts the player just left of the boss, facing it, and swings once.
function hitBoss(game) {
  const { player: p, boss: b } = game.state
  p.x = b.x - 60
  p.y = FLOOR
  p.face = 1
  p.inv = 5
  game.step(STEP, { attackPressed: true })
  run(game, 0.2)
}

test('intro holds the clock and the boss', () => {
  const game = make()
  run(game, 1.5)
  assert.equal(game.state.t, 0)
  assert.equal(game.state.boss.mode, 'intro')
  const seen = run(game, 0.2)
  assert.ok(game.state.t > 0)
  assert.ok(seen.some((e) => e.type === 'introEnd'))
})

const invulnerable = (g) => (g.state.player.inv = 9)
const tellsIn = (seen) => seen.filter((e) => e.type === 'tell').map((e) => e.attack)

test('the hard boss changes phase at 65% and 30%', () => {
  const game = ready({ boss: 'hard' })
  const b = game.state.boss
  b.hp = Math.floor(0.65 * b.maxHp) + 1
  hitBoss(game)
  assert.equal(b.phase, 2)
  assert.equal(b.mode, 'roar')
  while (b.mode === 'roar') run(game, STEP)
  b.timer = 999
  b.hp = Math.floor(0.3 * b.maxHp) + 1
  hitBoss(game)
  assert.equal(b.phase, 3)
  assert.equal(b.mode, 'roar')
})

test('the roar pushes you back without damage', () => {
  const game = ready()
  const b = game.state.boss
  const p = game.state.player
  b.hp = Math.floor(0.65 * b.maxHp) + 1
  hitBoss(game)
  assert.equal(b.mode, 'roar')
  p.x = b.x
  p.inv = 0
  while (b.mode === 'roar') run(game, STEP)
  assert.equal(p.hp, 3)
  assert.ok(Math.abs(p.x - b.x) >= 60, `only ${Math.abs(p.x - b.x)} away`)
})

test('you cannot be hurt again for 1.1 s after a hit', () => {
  const game = ready()
  const { player: p, boss: b } = game.state
  const pin = () => {
    p.x = b.x
    p.y = FLOOR
  }
  run(game, STEP, NONE, pin)
  assert.equal(p.hp, 2)
  assert.equal(p.inv, 1.1)
  run(game, 1.0, NONE, pin)
  assert.equal(p.hp, 2)
  run(game, 0.3, NONE, pin)
  assert.equal(p.hp, 1)
})

// Where to stand so that each attack, left alone, would hit you.
const DANGER = {
  lunge: (b) => b.x - 220,
  slam: (b) => b.x - 260,
  volley: (b) => b.x - 300,
  sweep: (b) => b.x - 120,
  pillars: (b) => b.x - 330,
  rain: (b) => b.x - 300,
}

for (const [key, boss] of Object.entries(BOSSES)) for (const name of boss.attacks) {
  test(`every attack warns at least 0.35 s, for every boss: ${key} ${name}`, () => {
    const game = ready({ boss: key })
    const { player: p, boss: b } = game.state
    b.phase = Math.min(name === 'rain' ? 3 : name === 'pillars' ? 2 : 1, boss.phases.length + 1)
    p.x = DANGER[name](b)
    p.y = FLOOR
    game.force(name)
    const seen = run(game, 3)
    const tell = seen.find((e) => e.type === 'tell' && e.attack === name)
    const hurt = seen.find((e) => e.type === 'hurt')
    assert.ok(tell, 'no tell event')
    assert.ok(hurt, 'the attack never reached the danger spot')
    assert.ok(hurt.at - tell.at >= 0.35 - 1e-9, `${name} hit ${(hurt.at - tell.at).toFixed(3)} s after its tell`)
  })
}

// The second leg comes only from phase 2 on, so only the bosses that reach it.
for (const key of ['medium', 'hard']) test(`the return lunge re-warns at least 0.35 s: ${key}`, () => {
  const game = ready({ boss: key })
  const { player: p, boss: b } = game.state
  b.phase = 2
  p.x = b.x - 200
  p.inv = 99 // let the first leg pass through
  game.force('lunge')
  let again = null
  let hurt = null
  for (let i = 0; i < 600 && !hurt; i++) {
    for (const e of run(game, STEP)) {
      if (e.type === 'tell' && e.again) {
        // Right in front of it as it turns: the tell is the only warning.
        again = e
        p.inv = 0
        p.x = b.x + b.data.dir * 50
      }
      if (e.type === 'hurt') hurt = e
    }
  }
  assert.ok(again, 'no second leg')
  assert.ok(hurt, 'the second leg never came back through you')
  assert.ok(hurt.at - again.at >= 0.35 - 1e-9, `hit ${(hurt.at - again.at).toFixed(3)} s after the second tell`)
})

test('the boss does not stand idle while you are within reach', () => {
  const game = ready()
  const { player: p, boss: b } = game.state
  b.timer = 0.6
  p.x = b.x - 70
  p.inv = 5
  const seen = run(game, 0.2)
  assert.ok(seen.some((e) => e.type === 'tell'), 'the next attack starts within 0.2 s, not after the 0.6 s gap')

  const far = ready()
  far.state.boss.timer = 0.6
  far.state.player.x = far.state.boss.x - 400
  assert.ok(!run(far, 0.2).some((e) => e.type === 'tell'), 'from far away the gap is kept')
})

test('touching the boss hurts only while it is solid', () => {
  for (const mode of ['intro', 'roar', 'dying']) {
    const game = make()
    if (mode !== 'intro') run(game, INTRO + 0.05)
    const { player: p, boss: b } = game.state
    if (mode !== 'intro') {
      b.mode = mode
      b.timer = 1
    }
    run(game, 0.4, NONE, () => {
      p.x = b.x
      p.y = FLOOR
    })
    assert.equal(p.hp, 3, `hurt during ${mode}`)
  }
})

test('the fight ends at the time limit, and hitstop does not run the clock', () => {
  const game = ready()
  const s = game.state
  s.hitstop = 0.5
  const t0 = s.t
  run(game, 0.25)
  assert.equal(s.t, t0)
  run(game, s.limit + 1, NONE, invulnerable)
  assert.equal(s.over?.reason, 'time')
  assert.equal(s.over.won, false)
})

test('each boss ends at its own time limit', () => {
  for (const [key, limit] of [['easy', 75], ['medium', 110], ['hard', 150]]) {
    const game = ready({ boss: key })
    const s = game.state
    assert.equal(s.limit, limit)
    assert.equal(s.bossKey, key)
    run(game, limit - 1, NONE, invulnerable)
    assert.equal(s.over, null, `${key} ended early`)
    run(game, 1.5, NONE, invulnerable)
    assert.equal(s.over?.reason, 'time', key)
  }
})

test('the easy boss stays in phase 1 and only lunges and slams', () => {
  const game = ready({ boss: 'easy' })
  const b = game.state.boss
  b.hp = 2
  hitBoss(game)
  assert.equal(b.phase, 1)
  assert.notEqual(b.mode, 'roar')
  b.timer = 0.5
  const tells = tellsIn(run(game, 60, NONE, invulnerable))
  assert.ok(tells.length > 10, `only ${tells.length} attacks`)
  assert.ok(tells.every((a) => a === 'lunge' || a === 'slam'), tells.join())
  assert.equal(b.phase, 1)
})

test('the medium boss changes phase at 50% and never sweeps or rains', () => {
  const game = ready({ boss: 'medium' })
  const b = game.state.boss
  b.hp = Math.floor(0.6 * b.maxHp)
  hitBoss(game)
  assert.equal(b.phase, 1, 'no change at 60%')
  run(game, 0.5) // past the swing's cooldown
  b.hp = Math.floor(0.5 * b.maxHp) + 1
  hitBoss(game)
  assert.equal(b.phase, 2)
  assert.equal(b.mode, 'roar')
  while (b.mode === 'roar') run(game, STEP)
  b.timer = 999
  b.hp = Math.floor(0.2 * b.maxHp)
  hitBoss(game)
  assert.equal(b.phase, 2, 'no third phase')
  b.timer = 0.5
  const tells = tellsIn(run(game, 60, NONE, invulnerable))
  assert.ok(!tells.some((a) => a === 'sweep' || a === 'rain'), tells.join())
  assert.ok(tells.includes('pillars'), tells.join())
})

test('a phase 1 medium boss keeps to lunge, slam and volley', () => {
  const game = ready({ boss: 'medium' })
  game.state.boss.timer = 0.5
  const tells = tellsIn(run(game, 40, NONE, invulnerable))
  assert.ok(tells.every((a) => ['lunge', 'slam', 'volley'].includes(a)), tells.join())
})

test('the final blow wins even if a hazard reaches you on the same frame', () => {
  const game = ready()
  const s = game.state
  s.boss.hp = 1
  s.player.hp = 1
  const p = s.player
  p.x = s.boss.x - 60
  p.y = FLOOR
  p.face = 1
  p.inv = 0
  s.shots.push({ x: p.x, y: p.y - 20, vx: 0, vy: 0, r: 9, spin: 0 })
  game.step(STEP, { attackPressed: true })
  run(game, 3)
  assert.equal(s.over?.won, true)
  assert.equal(p.hp, 1)
})

// Each boss hurts and is hurt as wide as its own body, not one size for all.
for (const [key, { body }] of Object.entries(BOSSES)) {
  const beside = (gap) => {
    const game = ready({ boss: key })
    const { player: p, boss: b } = game.state
    run(game, STEP * 3, NONE, () => {
      p.x = b.x - body.w / 2 - p.w / 2 - gap
      p.y = FLOOR
      b.mode = 'recover'
      b.attack = 'slam'
      b.timer = 9
    })
    return game
  }

  test(`touching ${key} hurts at the edge of its body, and not beyond`, () => {
    assert.equal(beside(-3).state.player.hp, 2)
    assert.equal(beside(3).state.player.hp, 3)
  })

  test(`a slash reaches ${key} from outside its body`, () => {
    const game = beside(45)
    const before = game.state.boss.hp
    game.state.player.face = 1
    game.step(STEP, { attackPressed: true })
    run(game, 0.1)
    assert.equal(game.state.boss.hp, before - 1)
    assert.equal(game.state.player.hp, 3)
  })

  test(`the leap's marker covers everywhere ${key} comes down`, () => {
    const game = ready({ boss: key })
    game.force('slam')
    const m = game.state.marks[0]
    assert.ok(m.w >= body.w + game.state.player.w, `${m.w} wide for a ${body.w} wide body`)
  })

  test(`${key} stays inside the walls`, () => {
    const game = ready({ boss: key })
    const { player: p, boss: b } = game.state
    for (const side of [LEFT + 12, RIGHT - 12]) {
      for (const attack of ['lunge', 'slam']) {
        p.x = side
        game.force(attack)
        run(game, 2, NONE, () => {
          p.inv = 9
          assert.ok(b.x - body.w / 2 >= LEFT && b.x + body.w / 2 <= RIGHT, `${attack}: ${b.x}`)
        })
      }
    }
  })

  // Every attack has an answer; the charge has two. Both leave a person room to be a little off.
  for (const [move, room] of [['jump', 0.25], ['dash', 0.12]]) {
    test(`a ${move} clears ${key}'s charge with time to spare`, () => {
      let clear = 0
      for (let k = -50; k < 60; k++) {
        const game = ready({ boss: key })
        const { player: p, boss: b } = game.state
        p.x = b.x - 300
        p.face = 1
        game.force('lunge')
        const press = Math.round(b.tellDur / STEP) + k // steps from the warning's start
        for (let i = 0; b.mode === 'tell' || b.mode === 'act'; i++) {
          game.step(STEP, move === 'jump' ? { jumpPressed: i === press, jumpHeld: i >= press } : { dashPressed: i === press, right: i === press })
        }
        if (p.hp === 3) clear += STEP
      }
      assert.ok(clear >= room, `only ${(clear * 1000).toFixed(0)} ms to get it right`)
    })
  }
}
