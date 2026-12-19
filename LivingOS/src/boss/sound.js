// The fight's music and sound effects, all synthesized with Web Audio: no sound files.
// Ported from the approved boss-fight mockup. getSound() gives the one engine for the page.
//
//   engine.turnOn() → Promise   starts audio (call from a click: browsers need a gesture)
//   engine.turnOff()            stops the ambience and music, then suspends
//   engine.play(name, { pan })  one sound effect; unknown names are ignored
//   engine.setMusic(mode, phase) 'wait' | 'fight' | 'win' | 'lose' | 'off'
//   engine.setPhase(phase)      the fight music moves to the phase at its next bar
//   engine.intro()              the intro card's sting; the fight music waits for it
//   engine.volume(v)            0..1
//   engine.on                   whether sound is on
const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

function createSoundEngine() {
  const midi = (m) => 440 * 2 ** ((m - 69) / 12)
  const rnd = (a, b) => a + Math.random() * (b - a)
  const vary = (v, amt = 0.04) => v * (1 + (Math.random() * 2 - 1) * amt)
  const BLADE = [1, 1.47, 2.09, 2.56, 3.37]
  const PLATE = [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.5]
  const BELL = [0.5, 1, 1.19, 1.5, 2, 2.52, 2.66, 3.01]
  const BELL_AMP = [0.5, 1, 0.6, 0.35, 0.5, 0.25, 0.2, 0.15]
  const GONG = [1, 1.47, 1.98, 2.44, 2.95, 3.62, 4.41, 5.14]
  const MUSIC_LV = { fight: 0.2, wait: 0.4 }

  // ---------------------------------------------------------- raw material
  function noiseBuffer(ctx, kind, sec = 2) {
    const sr = ctx.sampleRate
    const n = Math.floor(sr * sec)
    const b = ctx.createBuffer(2, n, sr)
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch)
      let b0 = 0
      let b1 = 0
      let b2 = 0
      let br = 0
      let pop = 0
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1
        if (kind === 'white') d[i] = w
        else if (kind === 'pink') {
          b0 = 0.99765 * b0 + w * 0.099046
          b1 = 0.963 * b1 + w * 0.2965164
          b2 = 0.57 * b2 + w * 1.0526913
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2
        } else if (kind === 'brown') {
          br = (br + 0.02 * w) / 1.02
          d[i] = br * 3.5
        } else if (kind === 'crackle') {
          // sparse pops with quick decays: fire, grit, debris, sparks
          if (Math.random() < 240 / sr) pop = 0.35 + Math.random() * 0.65
          pop *= 0.993
          d[i] = w * pop
        } else {
          // paper flapping: noise chopped by an uneven 20 to 30 Hz flap
          const ph = (i / sr) * 24 + Math.sin((i / sr) * 7.3 + ch) * 0.8
          d[i] = w * (0.12 + 0.88 * Math.max(0, Math.sin(TAU * ph)) ** 3)
        }
      }
    }
    return b
  }
  // A stone hall: a few early echoes off the pillars, then a tail that darkens as it fades.
  function hallImpulse(ctx, sec = 2.8) {
    const sr = ctx.sampleRate
    const n = Math.floor(sr * sec)
    const b = ctx.createBuffer(2, n, sr)
    const taps = [0.011, 0.019, 0.027, 0.041, 0.053, 0.067]
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < n; i++) {
        const k = i / n
        lp += (0.85 - 0.72 * k) * (Math.random() * 2 - 1 - lp)
        d[i] = lp * (1 - k) ** 3.2 * Math.min(1, i / (sr * 0.012)) * 0.6
      }
      for (const tp of taps) d[Math.floor(sr * (tp + (ch ? 0.003 : 0)))] += (Math.random() < 0.5 ? -1 : 1) * 0.5 * (1 - tp * 8)
    }
    return b
  }

  // ---------------------------------------------------------- the mixer
  // sfx, music, ambience and stings each have a bus. Music ducks under big hits, and can be
  // muffled when you get hurt. A compressor glues the mix; a limiter stops any clipping.
  function buildGraph(ctx) {
    const A = { ctx, ks: new Map(), curves: {}, noise: {} }
    for (const k of ['white', 'pink', 'brown', 'crackle', 'flutter']) A.noise[k] = noiseBuffer(ctx, k)
    const gain = (v, to) => {
      const g = ctx.createGain()
      g.gain.value = v
      if (to) g.connect(to)
      return g
    }
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.knee.value = 12
    comp.ratio.value = 3.5
    comp.attack.value = 0.004
    comp.release.value = 0.22
    const lim = ctx.createDynamicsCompressor()
    lim.threshold.value = -3
    lim.knee.value = 0
    lim.ratio.value = 20
    lim.attack.value = 0.001
    lim.release.value = 0.08
    comp.connect(lim)
    lim.connect(ctx.destination)
    A.meter = ctx.createAnalyser()
    A.meter.fftSize = 2048
    lim.connect(A.meter)
    A.master = gain(0.7, comp)
    const verb = ctx.createConvolver()
    verb.buffer = hallImpulse(ctx)
    const verbHP = filt(A, 'highpass', 200, 0.7)
    A.verbIn = gain(1)
    A.verbIn.connect(verbHP)
    verbHP.connect(verb)
    verb.connect(gain(0.5, A.master))
    A.duck = gain(1, A.master)
    A.musicLP = filt(A, 'lowpass', 20000, 0.5)
    A.musicLP.connect(A.duck)
    A.music = gain(MUSIC_LV.fight, A.musicLP)
    A.musicVerb = gain(1, A.verbIn)
    A.sfx = gain(0.9, A.master)
    A.amb = gain(0.3, A.master)
    A.sting = gain(0.8, A.master)
    A.ch = {
      drum: voice(A, A.music, 0, 0.22),
      pluck: voice(A, A.music, -0.25, 0.3),
      pluckW: voice(A, A.music, -0.15, 0.6),
      erhu: voice(A, A.music, 0.22, 0.38),
      bass: voice(A, A.music, 0, 0.04),
      tick: voice(A, A.music, 0.35, 0.2),
      gong: voice(A, A.music, 0, 0.5),
      drone: voice(A, A.music, 0, 0.3),
    }
    return A
  }
  // One output for one sound: a gain, a stereo position and a send to the hall.
  function voice(A, bus, pan = 0, send = 0.15) {
    const g = A.ctx.createGain()
    const p = A.ctx.createStereoPanner()
    p.pan.value = clamp(pan || 0, -1, 1)
    g.connect(p)
    p.connect(bus)
    if (send > 0) {
      const s = A.ctx.createGain()
      s.gain.value = send
      p.connect(s)
      s.connect(bus === A.music ? A.musicVerb : A.verbIn)
    }
    g.pan = p.pan
    return g
  }

  // ---------------------------------------------------------- building blocks
  function env(p, t, a, peak, d) {
    p.setValueAtTime(0, t)
    p.linearRampToValueAtTime(peak, t + Math.max(0.0005, a))
    p.exponentialRampToValueAtTime(peak * 0.001 + 1e-6, t + Math.max(0.0005, a) + d)
  }
  function envHold(p, t, a, peak, hold, r) {
    p.setValueAtTime(0, t)
    p.linearRampToValueAtTime(peak, t + a)
    p.setValueAtTime(peak, t + a + hold)
    p.exponentialRampToValueAtTime(peak * 0.001 + 1e-6, t + a + hold + r)
  }
  function filt(A, type, f, q = 0.7, gainDb = 0) {
    const b = A.ctx.createBiquadFilter()
    b.type = type
    b.frequency.value = f
    b.Q.value = q
    b.gain.value = gainDb
    return b
  }
  function sweep(param, t, pts) {
    param.setValueAtTime(pts[0][1], t + pts[0][0])
    for (let i = 1; i < pts.length; i++) param.exponentialRampToValueAtTime(pts[i][1], t + pts[i][0])
  }
  function src(A, t, dur, kind = 'white') {
    const s = A.ctx.createBufferSource()
    s.buffer = A.noise[kind]
    s.loop = true
    s.start(t, Math.random() * 1.9)
    s.stop(t + dur + 0.05)
    return s
  }
  // Filtered noise with an envelope: hiss, grit, crackle, paper.
  function hiss(A, out, t, o) {
    const a = o.a ?? 0.003
    const d = o.d ?? 0.2
    const hold = o.hold ?? 0
    const len = a + hold + d
    const s = src(A, t, len, o.kind || 'white')
    const f = filt(A, o.type || 'bandpass', o.f0, o.q ?? 1)
    if (o.f2) sweep(f.frequency, t, [[0, o.f0], [len * 0.4, o.f1], [len, o.f2]])
    else if (o.f1) sweep(f.frequency, t, [[0, o.f0], [a + hold + d * 0.7, o.f1]])
    const g = A.ctx.createGain()
    if (hold) envHold(g.gain, t, a, o.g, hold, d)
    else env(g.gain, t, a, o.g, d)
    s.connect(f)
    f.connect(g)
    g.connect(out)
  }
  // An oscillator with a pitch glide and an envelope.
  function tone(A, out, t, o) {
    const a = o.a ?? 0.003
    const d = o.d ?? 0.2
    const hold = o.hold ?? 0
    const end = a + hold + d
    const s = A.ctx.createOscillator()
    s.type = o.type || 'sine'
    s.frequency.setValueAtTime(o.f0, t)
    if (o.f1) s.frequency.exponentialRampToValueAtTime(o.f1, t + (o.gl ?? end))
    const g = A.ctx.createGain()
    if (hold) envHold(g.gain, t, a, o.g, hold, d)
    else env(g.gain, t, a, o.g, d)
    let node = s
    if (o.lp) {
      const f = filt(A, 'lowpass', o.lp, o.q ?? 0.7)
      s.connect(f)
      node = f
    }
    node.connect(g)
    g.connect(out)
    s.start(t)
    s.stop(t + end + 0.05)
  }
  // Struck metal: a handful of out-of-tune partials, the higher ones dying first.
  function metal(A, out, t, o) {
    const r = o.ratios || PLATE
    r.forEach((k, i) => {
      const f = o.f * k * vary(1, 0.004)
      if (f > 17000) return
      tone(A, out, t, { f0: f, a: o.a ?? 0.001, d: (o.d ?? 0.5) / (1 + i * 0.35), g: o.g / (1 + i * 0.6) })
    })
  }
  const thump = (A, out, t, o) => tone(A, out, t, { f0: o.f0, f1: o.f1, gl: o.gl ?? Math.min(0.12, o.d * 0.4), a: 0.002, d: o.d, g: o.g })
  // Air moved by something swinging: band of noise that sweeps up and back down.
  function whoosh(A, out, t, o) {
    const dur = o.dur
    const pk = o.peak ?? 0.45
    const s = src(A, t, dur, o.kind || 'white')
    const f = filt(A, 'bandpass', o.f0, o.q ?? 1)
    sweep(f.frequency, t, [[0, o.f0], [dur * pk, o.f1], [dur, o.f2 ?? o.f1]])
    const g = A.ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(o.g, t + dur * pk)
    g.gain.exponentialRampToValueAtTime(o.g * 0.001 + 1e-6, t + dur)
    s.connect(f)
    f.connect(g)
    g.connect(out)
  }
  function shaper(A, k) {
    if (!A.curves[k]) {
      const n = 2048
      const c = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1
        c[i] = Math.tanh(k * x) / Math.tanh(k)
      }
      A.curves[k] = c
    }
    const w = A.ctx.createWaveShaper()
    w.curve = A.curves[k]
    w.oversample = '2x'
    return w
  }
  function click(A, out, t, o = {}) {
    const f = o.f ?? 3000
    const g = o.g ?? 0.1
    hiss(A, out, t, { f0: f, q: 6, a: 0.0005, g: g * 2, d: 0.025 })
    tone(A, out, t, { type: 'triangle', f0: f * 0.37, f1: f * 0.3, a: 0.0005, d: 0.03, g: g * 0.6 })
  }
  function duck(A, t, depth = 0.5, hold = 0.12) {
    const p = A.duck.gain
    p.cancelScheduledValues(t)
    p.setTargetAtTime(depth, t, 0.01)
    p.setTargetAtTime(1, t + hold, 0.22)
  }
  function muffle(A, t, f = 700, hold = 0.35) {
    const p = A.musicLP.frequency
    p.cancelScheduledValues(t)
    p.setTargetAtTime(f, t, 0.01)
    p.setTargetAtTime(20000, t + hold, 0.35)
  }

  // ---------------------------------------------------------- instruments
  // Plucked strings by the Karplus-Strong method: a burst of noise circulating in a short
  // delay line that smooths itself into a tone. Rendered once per note, then reused.
  const KS_SR = 22050
  function ksBuf(A, m, inst) {
    const key = inst + m
    const hit = A.ks.get(key)
    if (hit) return hit
    const P = inst === 'pipa' ? { bright: 0.9, T60: 1.3, dur: 1.5, s: 0.3, pos: 0.13 } : { bright: 0.5, T60: 2.8, dur: 3, s: 0.5, pos: 0.21 }
    const sr = KS_SR
    const f = midi(m)
    const N = Math.max(2, Math.round(sr / f + P.s))
    const n = Math.floor(sr * P.dur)
    const buf = A.ctx.createBuffer(1, n, sr)
    const d = buf.getChannelData(0)
    const line = new Float32Array(N)
    let lp = 0
    for (let i = 0; i < N; i++) {
      lp += P.bright * (Math.random() * 2 - 1 - lp)
      line[i] = lp
    }
    // where along the string it is plucked shapes the tone
    const pd = Math.max(1, Math.round(N * P.pos))
    const ex = Float32Array.from(line)
    let mean = 0
    for (let i = 0; i < N; i++) {
      line[i] = ex[i] - 0.9 * ex[(i + N - pd) % N]
      mean += line[i]
    }
    mean /= N
    for (let i = 0; i < N; i++) line[i] -= mean
    const loss = Math.pow(0.001, 1 / (f * P.T60))
    let idx = 0
    let peak = 1e-6
    for (let i = 0; i < n; i++) {
      const a = line[idx]
      const b = line[(idx + 1) % N]
      d[i] = a
      if (Math.abs(a) > peak) peak = Math.abs(a)
      line[idx] = loss * ((1 - P.s) * a + P.s * b)
      idx = (idx + 1) % N
    }
    if (inst === 'pipa') {
      biquadJS(d, sr, 'peaking', 1200, 1.1, 3)
      biquadJS(d, sr, 'lowpass', 7000, 0.707)
    } else {
      biquadJS(d, sr, 'peaking', 240, 1.1, 4)
      biquadJS(d, sr, 'lowpass', 2400, 0.75)
    }
    peak = 1e-6
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]))
    const fade = Math.floor(sr * 0.05)
    for (let i = 0; i < n; i++) d[i] /= peak
    for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade
    const e = { buf, rate: (f * (N - P.s)) / sr }
    A.ks.set(key, e)
    return e
  }
  // A biquad filter in plain JavaScript, for shaping the pluck buffers once.
  function biquadJS(d, sr, type, f, q, gainDb = 0) {
    const w0 = (TAU * f) / sr
    const cw = Math.cos(w0)
    const al = Math.sin(w0) / (2 * q)
    let b0, b1, b2, a0, a1, a2
    if (type === 'lowpass') {
      b0 = (1 - cw) / 2
      b1 = 1 - cw
      b2 = b0
      a0 = 1 + al
      a1 = -2 * cw
      a2 = 1 - al
    } else {
      const Ag = 10 ** (gainDb / 40)
      b0 = 1 + al * Ag
      b1 = -2 * cw
      b2 = 1 - al * Ag
      a0 = 1 + al / Ag
      a1 = -2 * cw
      a2 = 1 - al / Ag
    }
    let x1 = 0
    let x2 = 0
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < d.length; i++) {
      const x = d[i]
      const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      d[i] = y
    }
  }
  function pluck(A, out, t, m, o = {}) {
    const inst = o.inst || 'guqin'
    const { buf, rate } = ksBuf(A, m, inst)
    const s = A.ctx.createBufferSource()
    s.buffer = buf
    const pr = s.playbackRate
    if (o.from) {
      pr.setValueAtTime((rate * midi(o.from)) / midi(m), t)
      pr.exponentialRampToValueAtTime(rate, t + (o.slide ?? 0.1))
    } else pr.setValueAtTime(rate, t)
    if (o.bend) {
      pr.setValueAtTime(rate, t + o.bend[0])
      pr.exponentialRampToValueAtTime((rate * midi(o.bend[1])) / midi(m), t + o.bend[0] + 0.35)
    }
    if (o.vib) {
      // the guqin's slow finger vibrato
      const l = A.ctx.createOscillator()
      l.frequency.value = 4.5
      const lg = A.ctx.createGain()
      lg.gain.setValueAtTime(0, t)
      lg.gain.linearRampToValueAtTime(rate * 0.012, t + 0.6)
      l.connect(lg)
      lg.connect(pr)
      l.start(t)
      l.stop(t + 3)
    }
    const g = A.ctx.createGain()
    const gv = o.g ?? 0.4
    g.gain.setValueAtTime(gv, t)
    let end = t + buf.duration / rate + 0.05
    if (o.dur) {
      g.gain.setValueAtTime(gv, t + o.dur)
      g.gain.exponentialRampToValueAtTime(gv * 0.001, t + o.dur + 0.15)
      end = Math.min(end, t + o.dur + 0.2)
    }
    s.connect(g)
    g.connect(out)
    s.start(t)
    s.stop(end)
  }
  function taiko(A, out, t, o = {}) {
    const f = o.f ?? 62
    const g = o.g ?? 0.8
    const size = o.size ?? 1
    const s = A.ctx.createOscillator()
    s.frequency.setValueAtTime(f * 2.3, t)
    s.frequency.exponentialRampToValueAtTime(f, t + 0.03 * size + 0.01)
    s.frequency.exponentialRampToValueAtTime(f * 0.86, t + 0.7 * size)
    const sg = A.ctx.createGain()
    env(sg.gain, t, 0.002, g, 0.8 * size)
    s.connect(sg)
    sg.connect(out)
    s.start(t)
    s.stop(t + 0.85 * size + 0.05)
    tone(A, out, t, { f0: f * 1.59, f1: f * 1.45, a: 0.002, d: 0.22 * size, g: g * 0.25 })
    // the stick on the skin
    hiss(A, out, t, { f0: o.small ? 3200 : 1500, f1: o.small ? 1400 : 600, q: 0.8, a: 0.001, g: g * (o.small ? 0.55 : 0.35), d: o.small ? 0.05 : 0.08 })
    // the shell and the room
    if (!o.small) hiss(A, out, t, { kind: 'brown', type: 'lowpass', f0: 220, q: 0.6, a: 0.002, g: g * 0.9, d: 0.45 * size })
  }
  function gong(A, out, t, o = {}) {
    const f = o.f ?? 82
    const g = o.g ?? 0.4
    const d = o.d ?? 4
    GONG.forEach((k, i) => {
      const s = A.ctx.createOscillator()
      s.frequency.setValueAtTime(f * k * vary(1, 0.003), t)
      // a gong's pitch drifts as it rings
      s.frequency.exponentialRampToValueAtTime(f * k * (i ? 1.004 : 0.985), t + d)
      const vg = A.ctx.createGain()
      // the higher partials bloom a moment after the strike
      const a = 0.004 + i * 0.03
      env(vg.gain, t, a, g / (1 + i * 0.45), d / (1 + i * 0.25))
      s.connect(vg)
      vg.connect(out)
      s.start(t)
      s.stop(t + a + d + 0.1)
    })
    thump(A, out, t, { f0: f * 1.6, f1: f * 0.8, g: g * 0.8, d: 0.3 })
    hiss(A, out, t, { kind: 'pink', type: 'lowpass', f0: 1500, a: 0.002, g: g * 0.3, d: 0.25 })
  }
  function bell(A, out, t, o = {}) {
    const f = o.f ?? 440
    const g = o.g ?? 0.2
    const d = o.d ?? 3.5
    BELL.forEach((k, i) => {
      if (f * k > 16000) return
      tone(A, out, t, { f0: f * k, a: 0.002, d: i < 2 ? d : (d * 0.6) / (i * 0.4), g: g * BELL_AMP[i] })
      // a twin a hair sharp makes it beat, like cast metal
      if (i < 3) tone(A, out, t, { f0: f * k * 1.0025, a: 0.002, d: d * 0.8, g: g * BELL_AMP[i] * 0.3 })
    })
  }
  function bassNote(A, out, t, m, dur, g, style) {
    const f = midi(m)
    const soft = style === 'soft'
    const lpf = filt(A, 'lowpass', soft ? 260 : 900, soft ? 0.5 : 4)
    if (!soft) sweep(lpf.frequency, t, [[0, 900], [0.18, 240]])
    const vg = A.ctx.createGain()
    envHold(vg.gain, t, soft ? 0.15 : 0.005, g, Math.max(0.01, dur - 0.2), 0.2)
    for (const [type, amp] of [['sawtooth', 0.5], ['sine', 0.9]]) {
      const s = A.ctx.createOscillator()
      s.type = type
      s.frequency.value = f
      const ag = A.ctx.createGain()
      ag.gain.value = amp
      s.connect(ag)
      ag.connect(lpf)
      s.start(t)
      s.stop(t + dur + 0.3)
    }
    lpf.connect(vg)
    vg.connect(out)
  }
  // A bowed two-string fiddle: detuned saws through a nasal body, bow noise, slides between
  // notes and a vibrato that only grows in once the note has settled.
  function erhu(A, out, t, m, dur, o = {}) {
    const f = midi(m)
    const g = o.g ?? 0.15
    const mix = A.ctx.createGain()
    mix.gain.value = 0.5
    const oscs = []
    for (const det of [-4, 5]) {
      const s = A.ctx.createOscillator()
      s.type = 'sawtooth'
      s.detune.value = det
      if (o.from && o.from !== m) {
        s.frequency.setValueAtTime(midi(o.from), t)
        s.frequency.exponentialRampToValueAtTime(f, t + 0.09)
      } else s.frequency.setValueAtTime(f, t)
      s.connect(mix)
      oscs.push(s)
    }
    const lfo = A.ctx.createOscillator()
    lfo.frequency.value = rnd(5.2, 6)
    const depth = A.ctx.createGain()
    depth.gain.setValueAtTime(0, t)
    depth.gain.setValueAtTime(0, t + Math.min(0.25, dur * 0.3))
    depth.gain.linearRampToValueAtTime(f * 0.011, t + Math.min(0.6, dur * 0.7))
    lfo.connect(depth)
    for (const s of oscs) depth.connect(s.frequency)
    const hp = filt(A, 'highpass', 280, 0.7)
    const f1 = filt(A, 'peaking', 1050, 1.4, 7)
    const f2 = filt(A, 'peaking', 2700, 2, 4)
    const lpf = filt(A, 'lowpass', 3600, 0.6)
    mix.connect(hp)
    hp.connect(f1)
    f1.connect(f2)
    f2.connect(lpf)
    const bn = src(A, t, dur + 0.3, 'pink')
    const bf = filt(A, 'bandpass', 2400, 1.5)
    const bg = A.ctx.createGain()
    bg.gain.value = 0.06
    bn.connect(bf)
    bf.connect(bg)
    bg.connect(lpf)
    const vg = A.ctx.createGain()
    vg.gain.setValueAtTime(0, t)
    vg.gain.linearRampToValueAtTime(g * 0.8, t + 0.1)
    vg.gain.linearRampToValueAtTime(g, t + Math.max(0.12, dur * 0.6))
    vg.gain.linearRampToValueAtTime(g * 0.85, t + Math.max(0.14, dur))
    vg.gain.exponentialRampToValueAtTime(g * 0.001, t + Math.max(0.14, dur) + 0.18)
    lpf.connect(vg)
    vg.connect(out)
    const end = t + dur + 0.25
    for (const s of oscs) {
      s.start(t)
      s.stop(end)
    }
    lfo.start(t)
    lfo.stop(end)
  }
  function riser(A, out, t, dur) {
    const s = src(A, t, dur, 'white')
    const f = filt(A, 'bandpass', 800, 2)
    sweep(f.frequency, t, [[0, 800], [dur, 7000]])
    const g = A.ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.12, t + dur * 0.97)
    g.gain.linearRampToValueAtTime(0, t + dur)
    s.connect(f)
    f.connect(g)
    g.connect(out)
  }

  // ---------------------------------------------------------- sound effects
  let slashN = 0
  const SFX = {
    // ---------------- you
    step(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.06)
      const g = o.g ?? 1
      hiss(A, out, t, { f0: vary(2400, 0.2), q: 1.3, a: 0.001, g: 0.2 * g, d: 0.04 })
      thump(A, out, t, { f0: vary(220, 0.1), f1: 110, g: 0.28 * g, d: 0.06 })
    },
    skid(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.06)
      hiss(A, out, t, { kind: 'crackle', f0: 2200, q: 0.9, a: 0.005, g: 0.35, d: 0.18 })
      hiss(A, out, t, { f0: 1400, f1: 700, q: 0.8, a: 0.003, g: 0.14, d: 0.16 })
      thump(A, out, t, { f0: 180, f1: 100, g: 0.2, d: 0.06 })
    },
    jump(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.08)
      whoosh(A, out, t, { kind: 'pink', f0: 420, f1: 1700, f2: 1100, dur: 0.2, g: 0.45, q: 0.9, peak: 0.35 })
      SFX.step(A, t, { pan: o.pan, g: 0.7 })
    },
    land(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.08)
      thump(A, out, t, { f0: 170, f1: 70, g: 0.5, d: 0.13 })
      hiss(A, out, t, { f0: 1900, q: 0.8, a: 0.001, g: 0.2, d: 0.07 })
      hiss(A, out, t + 0.01, { kind: 'pink', f0: 850, q: 0.9, a: 0.01, g: 0.12, d: 0.13 })
    },
    dash(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.18)
      whoosh(A, out, t, { f0: 650, f1: 3400, f2: 1600, dur: 0.26, g: 0.42, q: 1.3, peak: 0.3 })
      tone(A, out, t, { f0: 1250, f1: 2500, gl: 0.16, a: 0.01, d: 0.22, g: 0.045 })
      tone(A, out, t + 0.02, { f0: 1870, f1: 3740, gl: 0.16, a: 0.01, d: 0.2, g: 0.03 })
      hiss(A, out, t, { type: 'highpass', f0: 6000, a: 0.02, g: 0.06, d: 0.2 })
    },
    slash(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.12)
      const p = [1, 1.13, 0.91][slashN++ % 3] * vary(1, 0.03)
      whoosh(A, out, t, { f0: 900 * p, f1: 4300 * p, f2: 1900 * p, dur: 0.14, g: 0.7, q: 1.1, peak: 0.28 })
      metal(A, out, t + 0.012, { f: 2650 * p, ratios: BLADE, g: 0.08, d: 0.35 })
      hiss(A, out, t, { type: 'highpass', f0: 6500, a: 0.002, g: 0.09, d: 0.06 })
    },
    slashUp(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.12)
      const p = vary(1, 0.03)
      whoosh(A, out, t, { f0: 700 * p, f1: 3800 * p, f2: 2700 * p, dur: 0.15, g: 0.65, q: 1.1, peak: 0.3 })
      metal(A, out, t + 0.012, { f: 2900 * p, ratios: BLADE, g: 0.06, d: 0.35 })
    },
    slashDown(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.12)
      const p = vary(1, 0.03)
      whoosh(A, out, t, { f0: 3600 * p, f1: 1300 * p, f2: 800 * p, dur: 0.15, g: 0.65, q: 1.1, peak: 0.25 })
      metal(A, out, t + 0.012, { f: 2400 * p, ratios: BLADE, g: 0.06, d: 0.35 })
    },
    // a down slash that lands on something: a ring and a spring back up
    pogo(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.15)
      metal(A, out, t, { f: vary(980, 0.04), ratios: PLATE, g: 0.16, d: 0.45 })
      tone(A, out, t, { f0: 380, f1: 820, gl: 0.05, a: 0.002, d: 0.07, g: 0.07 })
      hiss(A, out, t, { kind: 'crackle', type: 'highpass', f0: 5000, a: 0.002, g: 0.12, d: 0.15 })
      thump(A, out, t, { f0: 260, f1: 130, g: 0.2, d: 0.05 })
    },
    // your blade lands on the Warden: a heavy thud, a crunch, the armour ringing, sparks
    hitBoss(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.2)
      thump(A, out, t, { f0: 150, f1: 55, g: 0.75, d: 0.22 })
      hiss(A, out, t, { f0: 1800, f1: 700, q: 0.8, a: 0.001, g: 0.45, d: 0.09 })
      metal(A, out, t + 0.003, { f: vary(410, 0.05), ratios: PLATE, g: 0.22, d: 0.7 })
      hiss(A, out, t + 0.01, { kind: 'crackle', type: 'highpass', f0: 5500, a: 0.001, g: 0.16, d: 0.18 })
      duck(A, t, 0.55, 0.1)
    },
    // cutting a talisman out of the air: a bright ting, paper tearing, a spit of sparks
    cut(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.22)
      metal(A, out, t, { f: vary(1320, 0.04), ratios: BLADE, g: 0.22, d: 0.9 })
      tone(A, out, t, { f0: 2640, a: 0.001, d: 0.6, g: 0.05 })
      hiss(A, out, t, { kind: 'flutter', f0: 2600, q: 1, a: 0.002, g: 0.3, d: 0.14 })
      hiss(A, out, t, { kind: 'crackle', type: 'highpass', f0: 4000, a: 0.002, g: 0.14, d: 0.22 })
      thump(A, out, t, { f0: 320, f1: 160, g: 0.18, d: 0.05 })
      duck(A, t, 0.7, 0.06)
    },
    hurt(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.15)
      thump(A, out, t, { f0: 210, f1: 60, g: 0.8, d: 0.26 })
      const s = src(A, t, 0.22)
      const bp = filt(A, 'bandpass', 1400, 0.7)
      const sh = shaper(A, 4)
      const g = A.ctx.createGain()
      env(g.gain, t, 0.001, 0.32, 0.16)
      s.connect(bp)
      bp.connect(sh)
      sh.connect(g)
      g.connect(out)
      tone(A, out, t, { type: 'square', f0: 640, f1: 170, gl: 0.16, lp: 2200, a: 0.001, d: 0.18, g: 0.06 })
      muffle(A, t, 650, 0.4)
      duck(A, t, 0.5, 0.3)
    },
    heartbeat(A, t, o) {
      const out = voice(A, A.sfx, 0, 0.05)
      const g = o.g ?? 1
      thump(A, out, t, { f0: 82, f1: 52, g: 0.5 * g, d: 0.16 })
      thump(A, out, t + 0.2, { f0: 72, f1: 48, g: 0.36 * g, d: 0.2 })
    },
    fall(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.12)
      thump(A, out, t + 0.2, { f0: 150, f1: 60, g: 0.45, d: 0.18 })
      hiss(A, out, t + 0.2, { kind: 'pink', f0: 900, a: 0.002, g: 0.12, d: 0.14 })
      metal(A, out, t + 0.42, { f: 1700, ratios: BLADE, g: 0.04, d: 0.5 })
    },
    dissolve(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.5)
      hiss(A, out, t, { type: 'highpass', f0: 2500, f1: 6000, a: 0.3, hold: 0.2, d: 0.6, g: 0.07 })
      const notes = [74, 77, 79, 81, 84, 86, 89, 91]
      for (let i = 0; i < 16; i++) {
        const f = midi(notes[Math.floor(Math.random() * notes.length)])
        tone(A, out, t + i * 0.04 + rnd(0, 0.02), { f0: f, f1: f * 1.02, a: 0.005, d: rnd(0.2, 0.5), g: 0.03 })
      }
      bell(A, out, t + 0.5, { f: midi(86), g: 0.04, d: 2 })
    },
    // the victory blade flick, then the blade rings
    flick(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.3)
      whoosh(A, out, t, { f0: 1300, f1: 3900, f2: 2400, dur: 0.1, g: 0.3, peak: 0.3 })
      metal(A, out, t + 0.14, { f: 1980, ratios: BLADE, g: 0.09, d: 1.3 })
      click(A, out, t + 0.15, { f: 3500, g: 0.05 })
    },

    // ---------------- the Warden
    bossStep(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.12)
      const g = o.g ?? 1
      thump(A, out, t, { f0: 95, f1: 42, g: 0.85 * g, d: 0.36 })
      hiss(A, out, t, { kind: 'brown', type: 'lowpass', f0: 650, a: 0.002, g: 0.5 * g, d: 0.22 })
      metal(A, out, t + 0.01, { f: vary(640, 0.06), ratios: PLATE, g: 0.045 * g, d: 0.28 })
      hiss(A, out, t, { kind: 'crackle', f0: 1800, q: 0.7, a: 0.001, g: 0.12 * g, d: 0.1 })
    },
    // a slow mechanical breath: air drawn in, vented out, a hum underneath
    breath(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.2)
      const g = o.g ?? 1
      hiss(A, out, t, { kind: 'pink', f0: 340, f1: 560, q: 1.6, a: 0.8, hold: 0.15, d: 0.3, g: 0.16 * g })
      hiss(A, out, t + 1.25, { kind: 'pink', f0: 560, f1: 280, q: 1.4, a: 0.12, hold: 0.3, d: 0.6, g: 0.13 * g })
      tone(A, out, t, { type: 'sawtooth', f0: 55, lp: 180, a: 0.6, hold: 0.8, d: 0.8, g: 0.05 * g })
      tone(A, out, t, { f0: 110, a: 0.6, hold: 0.8, d: 0.6, g: 0.03 * g })
    },
    // each attack has its own warning, so you can fight by ear
    lungeTell(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.2)
      hiss(A, out, t, { kind: 'crackle', f0: 2600, f1: 3800, q: 3, a: 0.05, hold: 0.35, d: 0.2, g: 0.45 })
      tone(A, out, t, { type: 'sawtooth', f0: 260, f1: 820, gl: 0.55, lp: 1800, a: 0.05, hold: 0.35, d: 0.2, g: 0.05 })
      tone(A, out, t, { f0: 110, f1: 220, gl: 0.55, a: 0.1, hold: 0.3, d: 0.2, g: 0.12 })
      metal(A, out, t, { f: 520, ratios: PLATE, g: 0.06, d: 0.6 })
    },
    lunge(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.15)
      whoosh(A, out, t, { kind: 'pink', f0: 240, f1: 1100, f2: 420, dur: 0.34, g: 0.85, q: 0.8, peak: 0.35 })
      metal(A, out, t, { f: 1400, ratios: BLADE, g: 0.07, d: 0.45 })
      hiss(A, out, t, { kind: 'brown', type: 'lowpass', f0: 900, a: 0.01, g: 0.35, d: 0.35 })
      SFX.bossStep(A, t, { pan: o.pan, g: 0.7 })
      duck(A, t, 0.6, 0.2)
    },
    slamTell(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.2)
      hiss(A, out, t, { kind: 'crackle', f0: 520, q: 4, a: 0.12, hold: 0.2, d: 0.25, g: 0.3 })
      tone(A, out, t, { type: 'sawtooth', f0: 70, f1: 60, lp: 300, a: 0.1, hold: 0.25, d: 0.2, g: 0.06 })
      thump(A, out, t, { f0: 90, f1: 50, g: 0.35, d: 0.2 })
      SFX.markerPulse(A, t + 0.1, { pan: o.pan2 ?? o.pan })
    },
    leap(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.15)
      whoosh(A, out, t, { kind: 'pink', f0: 160, f1: 1300, f2: 900, dur: 0.5, g: 0.65, q: 0.8, peak: 0.5 })
      hiss(A, out, t, { kind: 'pink', f0: 700, a: 0.05, d: 0.3, g: 0.1 })
      thump(A, out, t, { f0: 120, f1: 50, g: 0.5, d: 0.2 })
    },
    slam(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.3)
      thump(A, out, t, { f0: 115, f1: 32, gl: 0.25, g: 1, d: 1.1 })
      hiss(A, out, t, { kind: 'brown', type: 'lowpass', f0: 900, f1: 180, a: 0.002, g: 0.9, d: 0.7 })
      hiss(A, out, t, { f0: 1300, f1: 420, q: 0.6, a: 0.001, g: 0.45, d: 0.25 })
      hiss(A, out, t, { kind: 'crackle', f0: 2400, q: 0.8, a: 0.03, hold: 0.15, d: 0.5, g: 0.3 })
      metal(A, out, t, { f: 240, ratios: PLATE, g: 0.14, d: 1 })
      duck(A, t, 0.35, 0.3)
    },
    // the ground wave: a crackling rumble that travels across the floor
    wave(A, t, o) {
      const dur = o.dur ?? 0.9
      const g = o.g ?? 1
      const out = voice(A, A.sfx, o.pan ?? 0, 0.12)
      if (o.pan2 != null) {
        out.pan.setValueAtTime(clamp(o.pan, -1, 1), t)
        out.pan.linearRampToValueAtTime(clamp(o.pan2, -1, 1), t + dur)
      }
      const hold = Math.max(0.05, dur - 0.3)
      hiss(A, out, t, { kind: 'crackle', f0: 1100, q: 0.7, a: 0.04, hold, d: 0.25, g: 0.4 * g })
      hiss(A, out, t, { kind: 'brown', type: 'lowpass', f0: 320, a: 0.04, hold, d: 0.25, g: 0.45 * g })
      tone(A, out, t, { type: 'sawtooth', f0: 52, lp: 220, a: 0.04, hold, d: 0.25, g: 0.05 * g })
      hiss(A, out, t, { kind: 'pink', f0: 2400, q: 2, a: 0.02, hold, d: 0.2, g: 0.05 * g })
    },
    markerPulse(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.25)
      tone(A, out, t, { f0: 392, a: 0.01, d: 0.28, g: 0.18 })
      tone(A, out, t, { f0: 784, a: 0.01, d: 0.16, g: 0.06 })
      tone(A, out, t + 0.09, { f0: 587, a: 0.01, d: 0.2, g: 0.1 })
    },
    volleyTell(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.25)
      hiss(A, out, t, { kind: 'flutter', f0: 2400, q: 0.8, a: 0.2, hold: 0.25, d: 0.15, g: 0.3 })
      const lpf = filt(A, 'lowpass', 300, 2)
      sweep(lpf.frequency, t, [[0, 300], [0.55, 2600]])
      const vg = A.ctx.createGain()
      envHold(vg.gain, t, 0.45, 0.1, 0.1, 0.08)
      for (const f of [110, 110.7]) {
        const s = A.ctx.createOscillator()
        s.type = 'sawtooth'
        s.frequency.value = f
        s.connect(lpf)
        s.start(t)
        s.stop(t + 0.7)
      }
      lpf.connect(vg)
      vg.connect(out)
      tone(A, out, t, { f0: 440, f1: 880, gl: 0.55, a: 0.3, hold: 0.2, d: 0.08, g: 0.04 })
    },
    whistle(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.15)
      if (o.pan2 != null) {
        out.pan.setValueAtTime(clamp(o.pan, -1, 1), t)
        out.pan.linearRampToValueAtTime(clamp(o.pan2, -1, 1), t + (o.dur ?? 0.4))
      }
      const g = o.g ?? 1
      tone(A, out, t, { type: 'triangle', f0: vary(1500, 0.08), f1: vary(650, 0.05), gl: 0.35, a: 0.005, d: 0.35, g: 0.12 * g })
      whoosh(A, out, t, { f0: 2200, f1: 900, dur: 0.3, g: 0.26 * g, q: 1.2, peak: 0.2 })
    },
    volleyLaunch(A, t, o) {
      const n = o.n || 3
      for (let i = 0; i < n; i++) {
        const ti = t + i * 0.04
        SFX.whistle(A, ti, { pan: o.pan, pan2: o.pan2, dur: 0.4 })
        hiss(A, voice(A, A.sfx, o.pan, 0.1), ti, { kind: 'flutter', f0: 2600, a: 0.002, d: 0.08, g: 0.25 })
      }
    },
    sweepTell(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.25)
      metal(A, out, t, { f: 520, ratios: PLATE, g: 0.14, d: 1.1, a: 0.02 })
      hiss(A, out, t, { kind: 'crackle', f0: 600, q: 4, a: 0.1, hold: 0.2, d: 0.2, g: 0.4 })
      tone(A, out, t, { type: 'sawtooth', f0: 190, f1: 600, gl: 0.5, lp: 1500, a: 0.1, hold: 0.3, d: 0.12, g: 0.08 })
    },
    sweep(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.18)
      whoosh(A, out, t, { kind: 'pink', f0: 150, f1: 1500, f2: 320, dur: 0.32, g: 1, q: 0.7, peak: 0.4 })
      metal(A, out, t, { f: 1150, ratios: BLADE, g: 0.09, d: 0.55 })
      hiss(A, out, t, { type: 'highpass', f0: 5000, a: 0.02, g: 0.08, d: 0.2 })
      duck(A, t, 0.55, 0.2)
    },
    // the glaive is planted, then the floor seals hum louder and faster until they erupt
    pillarCharge(A, t, o) {
      const dur = o.dur ?? 0.9
      const out = voice(A, A.sfx, o.pan, 0.3)
      metal(A, out, t, { f: 300, ratios: PLATE, g: 0.2, d: 0.6 })
      thump(A, out, t, { f0: 110, f1: 50, g: 0.4, d: 0.22 })
      const trem = A.ctx.createGain()
      trem.gain.value = 0.6
      const lfo = A.ctx.createOscillator()
      lfo.frequency.setValueAtTime(4, t)
      lfo.frequency.linearRampToValueAtTime(16, t + dur)
      const lg = A.ctx.createGain()
      lg.gain.value = 0.4
      lfo.connect(lg)
      lg.connect(trem.gain)
      const vg = A.ctx.createGain()
      vg.gain.setValueAtTime(0, t)
      vg.gain.linearRampToValueAtTime(0.05, t + dur)
      vg.gain.linearRampToValueAtTime(0, t + dur + 0.04)
      for (const m of [62, 69, 74]) {
        const s = A.ctx.createOscillator()
        s.frequency.value = midi(m)
        s.connect(trem)
        s.start(t)
        s.stop(t + dur + 0.08)
      }
      trem.connect(vg)
      vg.connect(out)
      lfo.start(t)
      lfo.stop(t + dur + 0.08)
      for (const k of [0.33, 0.66, 0.92]) click(A, out, t + dur * k, { f: 2400, g: 0.07 })
    },
    pillarErupt(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.3)
      hiss(A, out, t, { type: 'highpass', f0: 800, f1: 3200, a: 0.002, g: 0.45, d: 0.3 })
      const bp = filt(A, 'bandpass', 900, 1.5)
      const vg = A.ctx.createGain()
      envHold(vg.gain, t, 0.02, 0.09, 0.35, 0.3)
      for (const f of [220, 330.6, 441]) {
        const s = A.ctx.createOscillator()
        s.type = 'sawtooth'
        s.frequency.value = f
        s.connect(bp)
        s.start(t)
        s.stop(t + 0.75)
      }
      bp.connect(vg)
      vg.connect(out)
      tone(A, out, t, { f0: 180, f1: 950, gl: 0.14, a: 0.002, d: 0.2, g: 0.18 })
      thump(A, out, t, { f0: 85, f1: 35, g: 0.6, d: 0.45 })
      hiss(A, out, t, { kind: 'crackle', type: 'highpass', f0: 2500, a: 0.02, hold: 0.3, d: 0.4, g: 0.18 })
      duck(A, t, 0.5, 0.25)
    },
    rainWarn(A, t, o) {
      const pans = o.pans || [-0.5, 0.1, 0.5]
      pans.forEach((p, j) => {
        const out = voice(A, A.sfx, p, 0.2)
        for (let i = 0; i < 3; i++) click(A, out, t + i * 0.28 + j * 0.02, { f: 2200, g: 0.22 })
      })
      tone(A, voice(A, A.sfx, 0, 0.3), t, { f0: 1760, a: 0.5, hold: 0.2, d: 0.2, g: 0.035 })
    },
    rainFall(A, t, o) {
      for (const p of o.pans || [-0.5, 0.1, 0.5]) {
        const out = voice(A, A.sfx, p, 0.15)
        tone(A, out, t, { type: 'triangle', f0: 2300, f1: 520, gl: 0.5, a: 0.01, d: 0.5, g: 0.08 })
        whoosh(A, out, t, { f0: 2600, f1: 800, dur: 0.45, g: 0.18, peak: 0.7 })
      }
    },
    rainHit(A, t, o) {
      ;(o.pans || [-0.5, 0.1, 0.5]).forEach((p, j) => {
        const out = voice(A, A.sfx, p, 0.15)
        const tj = t + j * 0.015
        thump(A, out, tj, { f0: 170, f1: 70, g: 0.35, d: 0.14 })
        hiss(A, out, tj, { kind: 'flutter', f0: 2000, a: 0.002, g: 0.22, d: 0.15 })
        hiss(A, out, tj, { kind: 'crackle', type: 'highpass', f0: 3500, a: 0.005, g: 0.12, d: 0.3 })
      })
      duck(A, t, 0.6, 0.15)
    },
    steam(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.15)
      hiss(A, out, t, { type: 'highpass', f0: 2600, a: 0.03, g: 0.22, d: 0.8 })
      hiss(A, out, t, { f0: 5200, q: 2, a: 0.02, g: 0.08, d: 0.5 })
      for (let i = 0; i < 3; i++) click(A, out, t + rnd(0.2, 1.2), { f: rnd(3000, 4600), g: 0.025 })
    },
    // phase change: a mechanical roar, the halo rings like a gong, a shockwave
    roar(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.35)
      const mix = A.ctx.createGain()
      mix.gain.value = 0.3
      for (const f of [55, 58.3, 82.6]) {
        const s = A.ctx.createOscillator()
        s.type = 'sawtooth'
        s.frequency.setValueAtTime(f, t)
        s.frequency.linearRampToValueAtTime(f * 1.08, t + 0.35)
        s.frequency.linearRampToValueAtTime(f * 0.85, t + 1.5)
        const l = A.ctx.createOscillator()
        l.frequency.value = rnd(6.5, 7.5)
        const lg = A.ctx.createGain()
        lg.gain.value = 3
        l.connect(lg)
        lg.connect(s.frequency)
        s.connect(mix)
        s.start(t)
        s.stop(t + 1.75)
        l.start(t)
        l.stop(t + 1.75)
      }
      const sh = shaper(A, 5)
      const bp = filt(A, 'bandpass', 300, 1.4)
      sweep(bp.frequency, t, [[0, 300], [0.35, 1100], [1.5, 550]])
      const trem = A.ctx.createGain()
      trem.gain.value = 0.7
      const tl = A.ctx.createOscillator()
      tl.type = 'square'
      tl.frequency.value = 21
      const tlg = A.ctx.createGain()
      tlg.gain.value = 0.3
      tl.connect(tlg)
      tlg.connect(trem.gain)
      tl.start(t)
      tl.stop(t + 1.75)
      const vg = A.ctx.createGain()
      envHold(vg.gain, t, 0.18, 0.4, 0.9, 0.5)
      mix.connect(sh)
      sh.connect(bp)
      bp.connect(trem)
      trem.connect(vg)
      vg.connect(out)
      hiss(A, out, t, { kind: 'pink', f0: 700, f1: 1500, f2: 900, q: 0.8, a: 0.2, hold: 0.8, d: 0.5, g: 0.18 })
      gong(A, out, t + 0.25, { f: 82, g: 0.35, d: 4 })
      SFX.shockwave(A, t + 0.25, { pan: o.pan })
      duck(A, t, 0.3, 1.2)
    },
    shockwave(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.25)
      thump(A, out, t, { f0: 100, f1: 32, g: 0.85, d: 0.65 })
      hiss(A, out, t, { kind: 'brown', type: 'lowpass', f0: 700, f1: 120, a: 0.005, g: 0.7, d: 0.6 })
      whoosh(A, out, t, { f0: 380, f1: 2100, f2: 1200, dur: 0.3, g: 0.22, peak: 0.25 })
    },
    // armour cracking off between phases
    crack(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.22)
      hiss(A, out, t, { f0: 3200, q: 0.7, a: 0.0005, g: 0.5, d: 0.05 })
      hiss(A, out, t, { kind: 'crackle', f0: 1700, q: 0.8, a: 0.003, g: 0.35, d: 0.45 })
      metal(A, out, t, { f: 520, ratios: PLATE, g: 0.14, d: 0.55 })
      thump(A, out, t, { f0: 150, f1: 60, g: 0.32, d: 0.2 })
      if (o.big) gong(A, out, t, { f: 110, g: 0.15, d: 2 })
    },
    kneel(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.25)
      thump(A, out, t, { f0: 92, f1: 34, g: 1, d: 0.65 })
      metal(A, out, t, { f: 270, ratios: PLATE, g: 0.2, d: 0.9 })
      tone(A, out, t, { type: 'sawtooth', f0: 74, f1: 44, gl: 1.3, lp: 380, a: 0.25, hold: 0.7, d: 0.5, g: 0.12 })
      hiss(A, out, t, { kind: 'crackle', type: 'highpass', f0: 3000, a: 0.4, hold: 0.6, d: 0.4, g: 0.1 })
      duck(A, t, 0.5, 0.6)
    },
    shatter(A, t, o) {
      const out = voice(A, A.sfx, o.pan, 0.35)
      thump(A, out, t, { f0: 75, f1: 28, g: 1, d: 1.2 })
      hiss(A, out, t, { f0: 2600, f1: 800, q: 0.6, a: 0.001, g: 0.55, d: 0.4 })
      for (let i = 0; i < 22; i++) metal(A, out, t + rnd(0, 0.7) ** 2, { f: rnd(1800, 5200), ratios: BLADE, g: 0.025, d: rnd(0.15, 0.5) })
      hiss(A, out, t, { kind: 'crackle', f0: 2000, a: 0.01, hold: 0.3, d: 0.8, g: 0.3 })
      bell(A, out, t + 0.35, { f: midi(74), g: 0.12, d: 3.5 })
      bell(A, out, t + 0.5, { f: midi(81), g: 0.08, d: 3 })
      duck(A, t, 0.3, 0.6)
    },
    // the gate ring's machinery turning one notch
    ratchet(A, t, o) {
      const out = voice(A, A.amb, 0, 0.3)
      const g = o.g ?? 1
      click(A, out, t, { f: 2600, g: 0.2 * g })
      thump(A, out, t, { f0: 180, f1: 120, g: 0.18 * g, d: 0.06 })
      metal(A, out, t + 0.005, { f: 1500, ratios: PLATE, g: 0.02 * g, d: 0.15 })
    },
  }

  // ---------------------------------------------------------- stingers
  const STINGS = {
    intro(A, t) {
      const out = voice(A, A.sting, 0, 0.45)
      // a swell that draws in, then the hit lands on the title
      const s = src(A, t, 1, 'pink')
      const f = filt(A, 'bandpass', 180, 1)
      sweep(f.frequency, t, [[0, 180], [0.95, 2200]])
      const g = A.ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.28, t + 0.93)
      g.gain.linearRampToValueAtTime(0, t + 0.96)
      s.connect(f)
      f.connect(g)
      g.connect(out)
      taiko(A, out, t + 0.95, { f: 52, g: 1.1, size: 1.6 })
      gong(A, out, t + 0.95, { f: 73.4, g: 0.5, d: 6 })
      for (const m of [38, 45, 50]) tone(A, out, t + 0.95, { type: 'sawtooth', f0: midi(m), lp: 500, a: 0.6, hold: 1.2, d: 1.8, g: 0.05 })
      pluck(A, out, t + 1.7, 50, { g: 0.35 })
      pluck(A, out, t + 2.15, 57, { g: 0.3, from: 55, slide: 0.14 })
      pluck(A, out, t + 2.6, 62, { g: 0.28, vib: 1 })
    },
    win(A, t) {
      const out = voice(A, A.sting, 0, 0.45)
      taiko(A, out, t, { f: 58, g: 1, size: 1.4 })
      gong(A, out, t, { f: 98, g: 0.4, d: 5 })
      ;[62, 66, 69, 74].forEach((m, i) => bell(A, out, t + 0.25 + i * 0.18, { f: midi(m), g: 0.1, d: 4 }))
      ;[50, 57, 62, 66, 69, 74].forEach((m, i) => pluck(A, out, t + 0.7 + i * 0.11, m, { g: 0.22 }))
      for (const m of [50, 57, 66]) tone(A, out, t + 0.4, { f0: midi(m), a: 0.8, hold: 1.4, d: 2.2, g: 0.035 })
    },
    lose(A, t) {
      const out = voice(A, A.sting, 0, 0.5)
      gong(A, out, t + 0.2, { f: 55, g: 0.55, d: 6 })
      SFX.heartbeat(A, t + 0.6, { g: 0.8 })
      SFX.heartbeat(A, t + 1.5, { g: 0.6 })
      ;[57, 55, 53, 50].forEach((m, i) => pluck(A, out, t + 1.2 + i * 0.55, m, { g: 0.25, from: i ? m + 2 : 0, slide: 0.15, bend: i === 3 ? [0.6, 49] : null }))
      tone(A, out, t, { f0: midi(38), a: 1, hold: 1, d: 3, g: 0.05 })
    },
  }

  // ---------------------------------------------------------- music
  // Fight music in D, built from the five-note scale D F G A C. A four-bar loop over the
  // roots D, B flat, C, A. Phase I: drums, a guqin figure, clockwork ticks. Phase II: faster,
  // a pipa takes the figure, a driving bass and an erhu counter-line. Phase III: faster
  // again, pipa tremolo, the erhu melody, gongs. A phase change lands on the next bar with
  // a drum fill. The waiting room is only wind, a drone and a few slow guqin notes.
  const BPM = { 1: 92, 2: 100, 3: 112 }
  const ROOTS = [38, 34, 36, 33]
  const ARP = {
    38: [50, 57, 62, 65, 60, 62, 57, 62],
    34: [46, 53, 58, 62, 60, 58, 53, 58],
    36: [48, 55, 60, 62, 67, 62, 60, 55],
    33: [45, 52, 57, 60, 64, 60, 57, 52],
  }
  const TREM = { 38: [62, 65, 69, 67], 34: [62, 65, 70, 69], 36: [64, 67, 72, 67], 33: [64, 60, 57, 64] }
  const COUNTER = [62, 65, 67, 64]
  const LEAD = [
    [0, 2, 69], [2, 1, 72], [3, 1, 74], [4, 1.5, 74], [5.5, 0.5, 72], [6, 2, 65], [8, 1, 67], [9, 1, 69], [10, 2, 72], [12, 3, 69], [15, 1, 67],
    [16, 1, 69], [17, 1, 72], [18, 1, 74], [19, 1, 77], [20, 2, 79], [22, 1, 77], [23, 1, 74], [24, 1.5, 72], [25.5, 0.5, 74], [26, 2, 72], [28, 4, 69],
  ]
  const TAIKO = {
    1: [1, 0, 0, 0, 0, 0, 0.45, 0, 0.8, 0, 0, 0, 0, 0, 0, 0],
    2: [1, 0, 0, 0.35, 0, 0, 0.55, 0, 0.85, 0, 0, 0.35, 0, 0, 0.55, 0],
    3: [1, 0, 0.35, 0.45, 0, 0.35, 0.65, 0, 1, 0, 0.35, 0.45, 0.55, 0.35, 0.7, 0.5],
  }
  const SHIME = {
    1: [0, 0, 0, 0, 0.3, 0, 0, 0, 0, 0, 0, 0, 0.3, 0, 0, 0],
    2: [0, 0, 0, 0, 0.35, 0, 0, 0.15, 0, 0, 0, 0, 0.35, 0, 0.15, 0],
    3: [0, 0, 0, 0, 0.4, 0, 0, 0.2, 0, 0, 0, 0, 0.4, 0.15, 0.2, 0.25],
  }
  function fightStep(A, t0, ms) {
    const ph = ms.phase
    const s = ms.step
    const bar = ms.bar
    const s16 = 60 / BPM[ph] / 4
    const t = Math.max(t0 + rnd(-0.004, 0.004), A.ctx.currentTime)
    const root = ROOTS[bar % 4]
    const C = A.ch
    const on = (k) => !ms.skip || !ms.skip.includes(k)
    const tv = TAIKO[ph][s]
    if (tv && !(ph === 1 && s === 6 && bar % 2 === 1)) hit(A, C.drum, t, 'taiko', tv * rnd(0.85, 1))
    const sv = SHIME[ph][s]
    if (sv) hit(A, C.drum, t, 'shime', sv * rnd(0.8, 1))
    if (ph > 1 || s % 4 === 2) hit(A, C.tick, t, s % 4 === 2 ? 'tickA' : 'tickB', (s % 4 === 2 ? 0.07 : 0.03) * rnd(0.7, 1))
    if (ph < 3 && s % 2 === 0) pluck(A, C.pluck, t, ARP[root][s / 2], { inst: ph === 1 ? 'guqin' : 'pipa', g: (s === 0 ? 0.3 : 0.2) * rnd(0.8, 1.05), dur: ph === 1 ? 1.6 : 0.9 })
    if (ph === 2 && s === 0) pluck(A, C.pluck, t, root + 12, { inst: 'guqin', g: 0.3 })
    if (ph === 3 && on('trem')) {
      const m = TREM[root][s >> 2]
      pluck(A, C.pluck, t, m, { inst: 'pipa', g: (s % 4 === 0 ? 0.15 : 0.08) * rnd(0.8, 1), dur: 0.22 })
      pluck(A, C.pluck, t + s16 / 2, m, { inst: 'pipa', g: 0.07 * rnd(0.8, 1), dur: 0.18 })
    }
    if (ph === 1 && s === 0) bassNote(A, C.bass, t, root, s16 * 15, 0.2, 'soft')
    if (ph > 1 && s % 2 === 0) hit(A, C.bass, t, 'bass' + (root + (s === 6 || s === 14 ? 12 : 0)), 0.16)
    if (ph === 2 && s === 0) {
      const m = COUNTER[bar % 4]
      erhu(A, C.erhu, t, m, s16 * 15, { from: ms.lastErhu, g: 0.12 })
      ms.lastErhu = m
    }
    if (ph === 3 && on('erhu')) {
      const beat = (bar % 8) * 4 + s / 4
      for (const [b, len, m] of LEAD) {
        if (b !== beat) continue
        erhu(A, C.erhu, t, m, len * 4 * s16 * 0.97, { from: ms.lastErhu, g: 0.15 })
        ms.lastErhu = m
      }
    }
    if (ph > 1 && s === 0 && bar % 4 === 0 && on('gong')) gong(A, C.gong, t, { f: 82.4, g: ph === 3 ? 0.3 : 0.2, d: 4 })
    if (ph === 3 && bar % 8 === 7 && s === 8) riser(A, C.gong, t, s16 * 8)
    if (ms.pending && s >= 12) {
      hit(A, C.drum, t, 'taiko', 0.4 + (s - 12) * 0.15, 64 / 60)
      hit(A, C.drum, t + s16 / 2, 'shime', 0.25, 300 / 290)
    }
  }
  // The hits the music repeats most (drums, ticks, bass) are synthesized once into
  // buffers when sound turns on, a few variations each, then replayed. Same sound, a
  // fraction of the work, so the music never crackles on a slower laptop.
  const BAKE = {
    taiko: [3, 1, (B, out) => taiko(B, out, 0, { f: 60, g: 1 })],
    shime: [3, 0.3, (B, out) => taiko(B, out, 0, { f: 290, g: 1, size: 0.22, small: true })],
    tickA: [2, 0.1, (B, out) => click(B, out, 0, { f: 2900, g: 1 })],
    tickB: [2, 0.1, (B, out) => click(B, out, 0, { f: 3600, g: 1 })],
  }
  for (const m of [33, 34, 36, 38, 45, 46, 48, 50]) BAKE['bass' + m] = [1, 0.5, (B, out) => bassNote(B, out, 0, m, 0.25, 1, 'pluck')]
  async function bake(A) {
    if (A.baked) return
    const sr = A.ctx.sampleRate
    const baked = {}
    await Promise.all(
      Object.entries(BAKE).map(async ([name, [n, sec, fn]]) => {
        baked[name] = []
        for (let i = 0; i < n; i++) {
          const off = new OfflineAudioContext(1, Math.ceil(sr * sec), sr)
          fn({ ctx: off, noise: A.noise, curves: {}, ks: A.ks }, off.destination)
          baked[name].push(await off.startRendering())
        }
      }),
    )
    A.baked = baked
  }
  function hit(A, out, t, name, g, rate = 1) {
    const list = A.baked && A.baked[name]
    if (!list) return
    const s = A.ctx.createBufferSource()
    s.buffer = list[Math.floor(Math.random() * list.length)]
    s.playbackRate.value = rate * vary(1, 0.01)
    const gg = A.ctx.createGain()
    gg.gain.value = g
    s.connect(gg)
    gg.connect(out)
    s.start(t)
  }
  function arrival(A, t) {
    taiko(A, A.ch.drum, t, { f: 55, g: 1.1, size: 1.4 })
    gong(A, A.ch.gong, t, { f: 73.4, g: 0.45, d: 5 })
  }
  function droneOn(A, t, mode, ph) {
    const out = A.ctx.createGain()
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(1, t + 2.5)
    out.connect(A.ch.drone)
    const wait = mode === 'wait'
    const lpf = filt(A, 'lowpass', wait ? 520 : 200 + ph * 110, wait ? 0.4 : 1.2)
    const lfo = A.ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lg = A.ctx.createGain()
    lg.gain.value = 70
    lfo.connect(lg)
    lg.connect(lpf.frequency)
    const level = A.ctx.createGain()
    level.gain.value = wait ? 0.06 : 0.05
    lpf.connect(level)
    level.connect(out)
    const srcs = [lfo]
    const set = wait ? [[38, 'sine', 0.5], [45, 'triangle', 0.35], [50, 'sine', 0.2]] : [[38, 'sawtooth', 0.4], [45, 'sawtooth', 0.25], [38, 'sine', 0.6]]
    for (const [m, type, amp] of set) {
      const s = A.ctx.createOscillator()
      s.type = type
      s.frequency.value = midi(m) * vary(1, 0.002)
      const ag = A.ctx.createGain()
      ag.gain.value = amp
      s.connect(ag)
      ag.connect(lpf)
      srcs.push(s)
    }
    for (const s of srcs) s.start(t)
    return {
      stop(t2) {
        out.gain.cancelScheduledValues(t2)
        out.gain.setTargetAtTime(0, t2, 0.4)
        for (const s of srcs) s.stop(t2 + 2.5)
      },
    }
  }
  function guqinPhrase(A, t) {
    const scale = [50, 53, 55, 57, 60, 62, 65, 67, 69]
    let i = 3 + Math.floor(Math.random() * 4)
    const n = 2 + Math.floor(Math.random() * 4)
    let tt = t
    for (let k = 0; k < n; k++) {
      const m = scale[i]
      const slide = Math.random() < 0.35 && i > 0 ? scale[i - 1] : 0
      pluck(A, A.ch.pluckW, tt, m, { g: rnd(0.14, 0.2), from: slide, slide: 0.12, vib: k === n - 1 })
      tt += rnd(0.35, 0.9)
      i = clamp(i + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2)), 0, scale.length - 1)
    }
  }

  // ---------------------------------------------------------- ambience
  // Wind over the mountain, a thin whistle through the eaves, lanterns crackling, the rope
  // talismans fluttering, and now and then a temple bell far off.
  function ambOn(A, t) {
    const out = voice(A, A.amb, 0, 0.2)
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(1, t + 2)
    const ctx = A.ctx
    const lfo = (f, depth, param) => {
      const l = ctx.createOscillator()
      l.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = depth
      l.connect(g)
      g.connect(param)
      return l
    }
    const w = ctx.createBufferSource()
    w.buffer = A.noise.brown
    w.loop = true
    const wf = filt(A, 'bandpass', 380, 0.5)
    const wg = ctx.createGain()
    wg.gain.value = 0.55
    w.connect(wf)
    wf.connect(wg)
    wg.connect(out)
    const h = ctx.createBufferSource()
    h.buffer = A.noise.pink
    h.loop = true
    const hf = filt(A, 'bandpass', 1400, 14)
    const hg = ctx.createGain()
    hg.gain.value = 0.08
    h.connect(hf)
    hf.connect(hg)
    hg.connect(out)
    const srcs = [w, h, lfo(0.06, 160, wf.frequency), lfo(0.045, 0.25, wg.gain), lfo(0.09, 450, hf.frequency), lfo(0.07, 0.06, hg.gain)]
    for (const s of srcs) s.start(t)
    return {
      stop(t2) {
        out.gain.cancelScheduledValues(t2)
        out.gain.setTargetAtTime(0, t2, 0.3)
        for (const s of srcs) s.stop(t2 + 1.5)
      },
    }
  }
  function ambEvents(A, now, nx) {
    if (now > nx.lantern) {
      const out = voice(A, A.amb, Math.random() < 0.5 ? -0.8 : 0.8, 0.1)
      hiss(A, out, now + 0.1, { kind: 'crackle', type: 'highpass', f0: 2500, a: 0.05, hold: rnd(0.2, 0.6), d: 0.2, g: 0.18 })
      nx.lantern = now + rnd(2.5, 6)
    }
    if (now > nx.flutter) {
      hiss(A, voice(A, A.amb, rnd(-0.6, 0.6), 0.2), now + 0.1, { kind: 'flutter', f0: 2600, q: 0.9, a: 0.15, hold: rnd(0.2, 0.5), d: 0.3, g: 0.1 })
      nx.flutter = now + rnd(5, 10)
    }
    if (now > nx.bell) {
      bell(A, voice(A, A.amb, rnd(-0.4, 0.4), 0.8), now + 0.1, { f: midi(57), g: 0.06, d: 6 })
      nx.bell = now + rnd(14, 24)
    }
  }

  // ---------------------------------------------------------- the live player
  const S = { A: null, on: false, music: 'off', phase: 1, vol: 0.7, amb: null, drone: null, nx: null }
  const MUS = { mode: 'off', phase: 1, pending: 0, step: 0, bar: 0, next: 0, nextPhrase: 0, stopAt: 0, lastErhu: 0 }
  function restoreBus(A, now, mode) {
    for (const [p, v] of [[A.music.gain, MUSIC_LV[mode] ?? MUSIC_LV.fight], [A.musicVerb.gain, 1], [A.musicLP.frequency, 20000]]) {
      p.cancelScheduledValues(now)
      p.setValueAtTime(v, now)
    }
  }
  function droneSwap(A, t, mode, ph) {
    if (S.drone) S.drone.stop(t)
    S.drone = mode === 'off' ? null : droneOn(A, t, mode, ph)
  }
  function setMusic(mode, phase = S.phase) {
    S.music = mode
    S.phase = phase
    const A = S.A
    if (!A || !S.on) return
    const now = A.ctx.currentTime
    if (mode === 'win' || mode === 'lose') {
      const lose = mode === 'lose'
      const fade = lose ? 1.6 : 0.12
      if (MUS.mode === 'fight') MUS.stopAt = now + fade
      else MUS.mode = 'off'
      A.music.gain.setTargetAtTime(0, now, fade / 3)
      A.musicVerb.gain.setTargetAtTime(0, now, fade / 2)
      if (lose) {
        const p = A.musicLP.frequency
        p.cancelScheduledValues(now)
        p.setValueAtTime(p.value, now)
        p.exponentialRampToValueAtTime(220, now + fade)
      }
      droneSwap(A, now, 'off')
      STINGS[mode](A, now + (lose ? 0.05 : 0.1))
      return
    }
    restoreBus(A, now, mode)
    MUS.stopAt = 0
    if (mode === 'off') {
      MUS.mode = 'off'
      droneSwap(A, now, 'off')
      return
    }
    Object.assign(MUS, { mode, phase, pending: 0, step: 0, bar: 0, next: now + 0.12, nextPhrase: now + 0.8, lastErhu: 0 })
    droneSwap(A, now, mode, MUS.phase)
    A.amb.gain.setTargetAtTime(mode === 'wait' ? 0.42 : 0.25, now, 0.5)
  }
  function setPhase(ph) {
    S.phase = ph
    if (MUS.mode === 'fight' && ph !== MUS.phase) MUS.pending = ph
    else if (MUS.mode === 'fight') MUS.pending = 0
  }
  function intro() {
    const A = S.A
    if (!A || !S.on) return
    const now = A.ctx.currentTime
    STINGS.intro(A, now + 0.05)
    if (MUS.mode === 'fight') Object.assign(MUS, { phase: MUS.phase, pending: 0, step: 0, bar: 0, next: now + 3.1 })
  }
  function tick() {
    const A = S.A
    if (!A || !S.on || A.ctx.state !== 'running') return
    const now = A.ctx.currentTime
    if (MUS.stopAt && now >= MUS.stopAt) {
      MUS.mode = 'off'
      MUS.stopAt = 0
    }
    if (MUS.mode === 'fight') {
      // after a hidden tab or a pause, pick up the beat from now instead of catching up
      if (MUS.next < now - 0.1) MUS.next = now + 0.05
      while (MUS.next < now + 0.2) {
        if (MUS.step === 0 && MUS.pending) {
          MUS.phase = MUS.pending
          MUS.pending = 0
          MUS.bar = 0
          arrival(A, MUS.next)
          droneSwap(A, MUS.next, 'fight', MUS.phase)
        }
        fightStep(A, MUS.next, MUS)
        MUS.next += 60 / BPM[MUS.phase] / 4
        if (++MUS.step === 16) {
          MUS.step = 0
          MUS.bar++
        }
      }
    } else if (MUS.mode === 'wait' && now + 0.3 > MUS.nextPhrase) {
      guqinPhrase(A, Math.max(now + 0.05, MUS.nextPhrase))
      MUS.nextPhrase = now + rnd(7, 12)
    }
    // until the drum hits are ready, sound is on but the ambience has not started yet
    if (S.nx) ambEvents(A, now, S.nx)
  }
  let ticking = null

  // Audio missing, blocked or failing leaves the engine silent; nothing else changes.
  function turnOn() {
    if (!S.A) {
      try {
        const ctx = new AudioContext({ latencyHint: 'interactive' })
        S.A = buildGraph(ctx)
      } catch {
        S.A = null
        return Promise.resolve()
      }
    }
    const A = S.A
    S.on = true
    if (!ticking) ticking = setInterval(tick, 40)
    A.master.gain.value = S.vol
    return A.ctx
      .resume()
      .then(() => bake(A))
      .then(() => {
        if (!S.on) return
        const now = A.ctx.currentTime
        if (!S.amb) S.amb = ambOn(A, now + 0.05)
        S.nx = { lantern: now + 1.5, flutter: now + 3, bell: now + 6 }
        setMusic(S.music, S.phase)
      })
      .catch(() => {})
  }
  function turnOff() {
    S.on = false
    if (!S.A) return
    S.nx = null
    if (S.amb) S.amb.stop(S.A.ctx.currentTime)
    S.amb = null
    droneSwap(S.A, S.A.ctx.currentTime, 'off')
    MUS.mode = 'off'
    setTimeout(() => !S.on && S.A.ctx.suspend().catch(() => {}), 600)
  }
  function play(name, o = {}) {
    if (!S.on || !S.A || S.A.ctx.state !== 'running' || !SFX[name]) return
    try {
      SFX[name](S.A, S.A.ctx.currentTime + 0.004, o)
    } catch {
      // a sound that fails must never stop the fight
    }
  }
  function volume(v) {
    S.vol = v
    if (S.A) S.A.master.gain.setTargetAtTime(v, S.A.ctx.currentTime, 0.05)
  }

  return {
    turnOn,
    turnOff,
    play,
    setMusic,
    setPhase,
    intro,
    volume,
    get on() {
      return S.on
    },
  }
}

let engine = null
export function getSound() {
  if (!engine) engine = createSoundEngine()
  return engine
}
