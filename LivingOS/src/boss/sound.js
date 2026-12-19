// Short synthesized cues so tells can be heard as well as seen. Quiet by design.
export function createSound() {
  let ctx
  try {
    ctx = new AudioContext()
  } catch {
    return { close() {} }
  }
  const master = ctx.createGain()
  master.gain.value = 0.06
  master.connect(ctx.destination)

  function tone(freq, dur, type = 'sine', slide = 1) {
    if (ctx.state === 'suspended') ctx.resume()
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur)
    g.gain.setValueAtTime(1, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    osc.connect(g).connect(master)
    osc.start(t)
    osc.stop(t + dur)
  }

  return {
    tell: () => tone(220, 0.18, 'square', 1.5),
    slash: () => tone(900, 0.06, 'triangle', 0.6),
    hit: () => tone(320, 0.08, 'square', 0.5),
    hurt: () => tone(140, 0.25, 'sawtooth', 0.4),
    land: () => tone(90, 0.2, 'sine', 0.5),
    roar: () => tone(110, 0.9, 'sawtooth', 0.6),
    win: () => tone(440, 0.6, 'triangle', 2),
    close: () => ctx.close().catch(() => {}),
  }
}
