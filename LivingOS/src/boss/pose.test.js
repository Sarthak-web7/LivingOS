// The fighters' frames: every moment of every fight has one, and its files are there. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { BOSSES } from './bosses.js'
import { createGame, INTRO } from './game.js'
import { bossAlpha, bossPose, frameOf, playerPose } from './pose.js'
import { SHEETS } from './sheets.js'

const STEP = 1 / 120
const shipped = (path) => existsSync(new URL(`../../public${path}`, import.meta.url))

function run(game, seconds, input = {}, each = () => {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    game.step(STEP, typeof input === 'function' ? input(i) : input)
    each(game.state)
  }
}

test('every boss has its sheet, bust and room in the build', () => {
  for (const [key, b] of Object.entries(BOSSES)) {
    assert.ok(SHEETS[b.art], `${key} has a sheet`)
    for (const path of [SHEETS[b.art].src, `/boss/${b.art}-bust.webp`, `/boss/${b.room}.webp`]) assert.ok(shipped(path), path)
  }
  assert.ok(shipped(SHEETS.duelist.src))
})

test('every attack a boss knows has its own frames, warning to recovery', () => {
  for (const [key, b] of Object.entries(BOSSES)) {
    const { clips } = SHEETS[b.art]
    for (const attack of b.attacks) {
      assert.ok(clips[`tell_${attack}`], `${key} tell_${attack}`)
      assert.ok(clips[`recover_${attack}`], `${key} recover_${attack}`)
    }
    if (b.phases.length) assert.ok(clips.roar, `${key} roars between phases`)
    for (const clip of ['idle', 'walk', 'die']) assert.ok(clips[clip], `${key} ${clip}`)
  }
})

test('no moment of a fight asks for a clip that is missing', () => {
  for (const boss of Object.keys(BOSSES)) {
    const sheet = SHEETS[BOSSES[boss].art]
    const game = createGame({ boss })
    const check = (s) => {
      const foe = bossPose(s)
      const you = playerPose(s)
      assert.ok(sheet.clips[foe.clip], `${boss}: ${foe.clip}`)
      assert.ok(SHEETS.duelist.clips[you.clip], you.clip)
      for (const f of [frameOf(sheet, foe), frameOf(SHEETS.duelist, you)]) assert.ok(f.length === 6 && f.every(Number.isFinite), foe.clip)
    }
    run(game, INTRO + 0.1, {}, check)
    for (const attack of BOSSES[boss].attacks) {
      game.state.player.hp = 3
      game.force(attack)
      run(game, 2.5, (i) => ({ right: i % 200 < 90, left: i % 200 > 140, jumpPressed: i % 70 === 0, jumpHeld: true, attackPressed: i % 45 === 0, dashPressed: i % 160 === 0, up: i % 300 > 250, down: i % 300 < 50 }), (s) => {
        s.player.hp = Math.max(s.player.hp, 1)
        s.boss.hp = s.boss.maxHp
        check(s)
      })
    }
  }
})

test('a warning plays through once, reaching its last frame as the attack starts', () => {
  const game = createGame({ boss: 'hard' })
  run(game, INTRO + 0.05)
  game.force('sweep')
  assert.equal(bossPose(game.state).k, 0)
  let last = 0
  while (game.state.boss.mode === 'tell') {
    const { clip, k } = bossPose(game.state)
    assert.equal(clip, 'tell_sweep')
    assert.ok(k >= last)
    last = k
    game.step(STEP, {})
  }
  assert.ok(last > 0.95, `ended at ${last}`)
})

test('frames: loops wrap, one-shots hold their last', () => {
  const sheet = { clips: { idle: { loop: true, frames: ['a', 'b'] }, hit: { loop: false, frames: ['x', 'y', 'z'] } } }
  assert.equal(frameOf(sheet, { clip: 'idle', t: 3.2 }), 'b')
  assert.equal(frameOf(sheet, { clip: 'hit', k: 0 }), 'x')
  assert.equal(frameOf(sheet, { clip: 'hit', k: 1 }), 'z')
  assert.equal(frameOf(sheet, { clip: 'nope', t: 0 }), 'a')
})

test('the boss is gone by the time it has fallen', () => {
  const game = createGame({ boss: 'easy' })
  run(game, INTRO + 0.05)
  assert.equal(bossAlpha(game.state), 1)
  Object.assign(game.state.boss, { mode: 'dying', timer: 0 })
  assert.equal(bossAlpha(game.state), 0)
})

// How far a clip's frames reach from the feet: behind, ahead and up.
function extent(sheet, clip) {
  const all = sheet.clips[clip].frames.map(([, , w, , left, top]) => ({ back: -left, front: left + w / sheet.scale, top: -top }))
  return { back: Math.min(...all.map((f) => f.back)), front: Math.min(...all.map((f) => f.front)), top: Math.min(...all.map((f) => f.top)) }
}

test('no boss can hurt you where it is not drawn', () => {
  for (const [key, b] of Object.entries(BOSSES)) {
    for (const clip of ['idle', 'walk']) {
      const e = extent(SHEETS[b.art], clip)
      const half = b.body.w / 2
      assert.ok(e.back >= half - 4 && e.front >= half - 4 && e.top >= b.body.h - 4, `${key} ${clip} is drawn ${e.back} back, ${e.front} ahead, ${e.top} tall; its body is ${b.body.w} x ${b.body.h}`)
    }
  }
})

test('the bosses tower over you, and Ram is the broadest', () => {
  const you = extent(SHEETS.duelist, 'idle').top
  for (const b of Object.values(BOSSES)) assert.ok(extent(SHEETS[b.art], 'idle').top >= you * 2.9, b.name)
  assert.ok(BOSSES.easy.body.w > BOSSES.medium.body.w && BOSSES.easy.body.w > BOSSES.hard.body.w)
})
