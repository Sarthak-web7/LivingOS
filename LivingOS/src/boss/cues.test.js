// Game events become sounds. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, W } from './game.js'
import { playCues, readSoundPref } from './cues.js'

function fakeEngine() {
  const e = { played: [], music: [], phases: [] }
  e.play = (name, o = {}) => e.played.push([name, o])
  e.setMusic = (mode, phase) => e.music.push([mode, phase])
  e.setPhase = (ph) => e.phases.push(ph)
  return e
}

test('events map to their sounds, panned by where they happen', () => {
  const engine = fakeEngine()
  const { state } = createGame({ rng: () => 0.5 })
  playCues(engine, [{ type: 'slash', dir: 'up', x: W / 2 }, { type: 'tell', attack: 'pillars', x: W }, { type: 'tell', attack: 'lunge', x: 0 }], state)
  assert.deepEqual(engine.played.map(([n]) => n), ['slashUp', 'pillarCharge', 'lungeTell'])
  assert.equal(engine.played[0][1].pan, 0)
  assert.ok(Math.abs(engine.played[1][1].pan - 0.7) < 1e-9)
  assert.ok(Math.abs(engine.played[2][1].pan + 0.7) < 1e-9)
})

test("the fight's turning points drive the music", () => {
  const engine = fakeEngine()
  const { state } = createGame({ rng: () => 0.5 })
  playCues(engine, [{ type: 'phase', phase: 2 }, { type: 'win', x: 300 }], state)
  assert.deepEqual(engine.phases, [2])
  assert.ok(engine.played.some(([n]) => n === 'shatter'))
  assert.deepEqual(engine.music, [['win', undefined]])
})

test('footsteps follow the run cycle', () => {
  const engine = fakeEngine()
  const { state } = createGame({ rng: () => 0.5 })
  for (const runT of [0.05, 0.2, 0.26, 0.4, 0.51]) {
    state.player.runT = runT
    playCues(engine, [], state)
  }
  assert.equal(engine.played.filter(([n]) => n === 'step').length, 3)
})

test('sound is on by default outside the extension', async () => {
  assert.equal(await readSoundPref(), true)
})
