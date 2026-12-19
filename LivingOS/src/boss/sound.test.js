// Sound must never stop the fight or the wait. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('with audio failing, every sound call is a quiet no-op', async () => {
  globalThis.AudioContext = class {
    constructor() {
      throw new Error('audio is blocked')
    }
  }
  const { getSound } = await import('./sound.js')
  const engine = getSound()
  assert.equal(getSound(), engine, 'one engine per page')
  await engine.turnOn()
  assert.equal(engine.on, false)
  engine.setMusic('wait')
  engine.setMusic('fight', 2)
  engine.setPhase(3)
  engine.intro()
  engine.play('slash', { pan: 0.2 })
  engine.play('no such sound')
  engine.volume(0.5)
  engine.setMusic('lose')
  engine.turnOff()
  assert.equal(engine.on, false)
  delete globalThis.AudioContext
})
