// The shrine arena: sky, mountains, pagoda, lanterns, floor, mist.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

import { FLOOR } from '../game.js'
import { E, INK, K, P, PAL, PX, R, TAU, bay, clamp, lerp, newLayer, pbuf, pixDisc, pixLine, pixQuad, pixelize, seeded } from './pixel.js'

// ============================================================ the world
// FLOOR comes from game.js
const M = 48 // spare world units on each side of the static layers, for parallax
function ridge(seed, base, terms) {
  const r = seeded(seed)
  const ph = terms.map(() => r() * TAU)
  const pts = []
  for (let x = -80; x <= 1040; x += 5) {
    let y = base
    terms.forEach(([a, f, ridged], i) => {
      const s = Math.sin(x * f + ph[i])
      y -= ridged ? a * Math.pow(1 - Math.abs(s), 1.6) : a * (0.5 + 0.5 * s)
    })
    pts.push([x, y])
  }
  return pts
}
function ridgeY(pts, x) {
  const i = clamp(Math.floor((x + 80) / 5), 0, pts.length - 2)
  const u = (x + 80 - i * 5) / 5
  return lerp(pts[i][1], pts[i + 1][1], u)
}
function pagoda(ctx, x, base, s, color, wins) {
  let y = base
  let w = 40 * s
  for (let i = 0; i < 5; i++) {
    const h = 9 * s
    const bw = w * 0.58
    ctx.fillStyle = color
    ctx.fillRect(x - bw / 2, y - h, bw, h)
    if (i % 2 === 0) wins.push([x, y - h * 0.55, s])
    const ry = y - h
    ctx.beginPath()
    ctx.moveTo(x - w / 2 - 5 * s, ry - 4 * s)
    ctx.quadraticCurveTo(x - w / 2, ry + 1 * s, x - w / 2 + 6 * s, ry + 0.5 * s)
    ctx.lineTo(x + w / 2 - 6 * s, ry + 0.5 * s)
    ctx.quadraticCurveTo(x + w / 2, ry + 1 * s, x + w / 2 + 5 * s, ry - 4 * s)
    ctx.lineTo(x + w * 0.22, ry - 7 * s)
    ctx.lineTo(x - w * 0.22, ry - 7 * s)
    ctx.closePath()
    ctx.fill()
    y = ry - 7 * s
    w *= 0.82
  }
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1.4 * s, PX * 1.05)
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x, y - 16 * s)
  ctx.stroke()
  return y - 16 * s
}
function lanternBody(g, cxA, cyA, rx, ry, side) {
  // a paper lantern, shaded by hand in four amber steps around a hot spot
  const x0 = Math.floor(cxA - rx - 1)
  const x1 = Math.ceil(cxA + rx + 1)
  const y0 = Math.floor(cyA - ry - 1)
  const y1 = Math.ceil(cyA + ry + 1)
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5 - cxA) / rx
      const ny = (y + 0.5 - cyA) / ry
      const d = nx * nx + ny * ny
      if (d > 1) continue
      const h = Math.hypot(nx + 0.22 * side, ny + 0.25)
      let c = h < 0.32 ? R.amber[5] : h < 0.58 ? R.amber[4] : h < 0.84 ? R.amber[3] : R.amber[2]
      if (d > 0.78) c = R.amber[1]
      if (Math.abs(Math.abs(nx) - 0.52) < 0.5 / rx && Math.abs(ny) < 0.8) c = R.amber[1]
      g.fillStyle = c
      g.fillRect(x, y, 1, 1)
    }
  }
}
function mistDither(L, cy, half, peak, color, hole = null) {
  const b = pbuf(L)
  const k = K(color)
  const y0 = Math.floor((cy - half) / PX)
  const y1 = Math.ceil((cy + half) / PX)
  for (let y = y0; y <= y1; y++) {
    const dens = peak * Math.max(0, 1 - Math.abs((y + 0.5) * PX - cy) / half)
    for (let x = 0; x < L.w; x++) {
      if (hole && Math.hypot((x + 0.5) * PX - M - hole[0], (y + 0.5) * PX - hole[1]) < hole[2]) continue
      if (dens > bay(x, y)) b.set(x, y, k)
    }
  }
  b.put()
}
function tagStamp(F, x, y, sw) {
  // a 3 × 6 paper strip; the bottom half swings a pixel in the wind
  const s = sw > 0.55 ? 1 : sw < -0.55 ? -1 : 0
  F.fillStyle = R.paper[1]
  F.fillRect(x - 1, y, 3, 3)
  F.fillRect(x - 1 + s, y + 3, 3, 3)
  F.fillStyle = R.paper[2]
  F.fillRect(x - 1, y, 2, 3)
  F.fillRect(x - 1 + s, y + 3, 2, 3)
  F.fillStyle = R.bronze[3]
  F.fillRect(x, y + 1, 1, 1)
  F.fillRect(x + s, y + 3, 1, 2)
}

function createWorld() {
  const r = seeded(21)
  const stars = Array.from({ length: 110 }, () => ({ x: r() * 960, y: r() * 330, s: r() * 1.1 + 0.3, p: r() * TAU }))
  const ridgeA = ridge(4, 330, [[70, 0.0042, false], [55, 0.009, true], [18, 0.024, true], [5, 0.07, false]])
  const ridgeB = ridge(9, 392, [[40, 0.0055, false], [36, 0.012, true], [10, 0.035, true], [3, 0.09, false]])
  const embers = Array.from({ length: 52 }, () => ({ x: r() * 960, y: r() * 560, s: r() * 1.2 + 0.5, sp: r() * 16 + 8, ph: r() * TAU, sw: r() * 14 + 4 }))
  const mist = Array.from({ length: 9 }, () => ({ x: r() * 1300 - 100, y: 330 + r() * 110, w: 260 + r() * 300, h: 22 + r() * 26, sp: 5 + r() * 9, a: 0.05 + r() * 0.05 }))
  const tagsL = Array.from({ length: 9 }, (_, i) => ({ u: 0.08 + i * 0.105, ph: r() * TAU }))
  const tagsR = Array.from({ length: 9 }, (_, i) => ({ u: 0.08 + i * 0.105, ph: r() * TAU }))
  const ropeLines = [
    { a: [455, 116], c: [240, 210], b: [36, 120], tags: tagsL },
    { a: [505, 116], c: [720, 210], b: [924, 120], tags: tagsR },
  ]
  const pagodaX = 168
  let cache = null
  const ax = (wx) => (wx + M) / PX // world x to a static layer's pixel x

  function fillRidge(g, pts, color) {
    g.beginPath()
    g.moveTo(pts[0][0], 560)
    for (const [x, y] of pts) g.lineTo(x, y)
    g.lineTo(pts[pts.length - 1][0], 560)
    g.closePath()
    g.fillStyle = color
    g.fill()
  }
  function rimAndHatch(g, W, pts, rim, shade, lit) {
    // moonlight along the ridge line, and a few hand-drawn ridgelines down from the peaks
    g.fillStyle = rim
    for (let x = 0; x < W; x++) {
      const y = Math.floor(ridgeY(pts, (x + 0.5) * PX - M) / PX + 0.5)
      g.fillRect(x, y, 1, 1)
    }
    for (let i = 6; i < pts.length - 6; i++) {
      const [px_, py_] = pts[i]
      let peak = true
      for (let j = 1; j <= 6; j++) if (pts[i - j][1] < py_ || pts[i + j][1] < py_) peak = false
      if (!peak) continue
      const dir = px_ < 480 ? -1 : 1
      const len = 30 + ((i * 53) % 30)
      pixLine(g, ax(px_), py_ / PX + 1, ax(px_ + dir * len * 0.55), (py_ + len) / PX, shade)
      pixLine(g, ax(px_) - dir, py_ / PX + 2, ax(px_ - dir * len * 0.35), (py_ + len * 0.7) / PX, lit)
    }
  }

  function build() {
    const W = Math.ceil((960 + 2 * M) / PX)
    const H = Math.ceil(540 / PX)
    const far = newLayer(W, H)
    const mid = newLayer(W, H)
    const near = newLayer(W, H)
    const fr = newLayer(W, H)
    const wins = []
    const wheelLights = []

    // ---- far: sky, moon, two mountain ranges, two bands of mist
    let b = pbuf(far)
    for (let y = 0; y < H; y++) {
      const f = clamp(Math.pow(((y + 0.5) * PX) / 470, 1.3) * 6, 0, 6)
      const base = Math.floor(f)
      const fr_ = f - base
      for (let x = 0; x < W; x++) b.set(x, y, K(R.night[base < 6 && fr_ > 0.74 && (fr_ - 0.74) / 0.26 > bay(x, y) ? base + 1 : base]))
    }
    for (const s of stars) {
      const x = Math.floor(ax(s.x))
      const y = Math.floor(s.y / PX)
      b.set(x, y, K(s.s > 1.05 ? R.bone[2] : R.haze[3]))
      if (s.s > 1.32) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.set(x + dx, y + dy, K(R.haze[1]))
    }
    const mx = 480
    const my = 268
    const MR = 42
    const craters = [[-12, -8, 9], [10, 6, 6], [-4, 14, 5], [14, -14, 4]]
    for (let y = Math.floor((my - MR - 48) / PX); y <= Math.ceil((my + MR + 48) / PX); y++) {
      for (let x = Math.floor(ax(mx - MR - 48)); x <= Math.ceil(ax(mx + MR + 48)); x++) {
        const wx = (x + 0.5) * PX - M - mx
        const wy = (y + 0.5) * PX - my
        const d = Math.hypot(wx, wy)
        const q = bay(x, y)
        if (d <= MR) {
          let k = K(R.bone[3])
          if (craters.some(([cx, cy, cr]) => Math.hypot(wx - cx, wy - cy) < cr)) k = K(R.bone[2])
          if (d > MR - PX * 1.2) k = wx + wy > 0 ? K(R.bone[2]) : K(R.bone[4])
          b.set(x, y, k)
        } else if (d <= MR + 7) {
          if (q < 0.5) b.set(x, y, K(R.haze[2]))
        } else if (d <= MR + 22) {
          if (q < 0.25) b.set(x, y, K(R.haze[1]))
        } else if (d <= MR + 46) {
          if (q < 0.125) b.set(x, y, K(R.haze[0]))
        }
      }
    }
    b.put()
    let g = far.g
    g.setTransform(1 / PX, 0, 0, 1 / PX, M / PX, 0)
    fillRidge(g, ridgeA, R.far[1])
    const top = pagoda(g, pagodaX, ridgeY(ridgeA, pagodaX) + 4, 1, R.far[1], wins)
    pagoda(g, 852, ridgeY(ridgeA, 852) + 6, 0.55, R.far[1], wins)
    g.setTransform(1, 0, 0, 1, 0, 0)
    pixelize(g, W, H, 'snap')
    rimAndHatch(g, W, ridgeA, R.far[3], R.far[0], R.far[2])
    for (const [wx, wy] of wins) {
      g.fillStyle = R.amber[3]
      g.fillRect(Math.floor(ax(wx)), Math.floor(wy / PX) - 1, 1, 2)
    }
    pixQuad(g, ax(pagodaX), (top + 4) / PX, ax(560), 210 / PX, ax(1000), 120 / PX, R.far[3])
    pixQuad(g, ax(pagodaX), (top + 4) / PX, ax(60), 150 / PX, ax(-40), 175 / PX, R.far[3])
    mistDither(far, 300, 60, 0.3, R.haze[0], [480, 268, 50])
    g.setTransform(1 / PX, 0, 0, 1 / PX, M / PX, 0)
    fillRidge(g, ridgeB, R.far[0])
    const wx = 770
    const wy = ridgeY(ridgeB, wx) + 46
    g.strokeStyle = R.far[2]
    g.lineWidth = 9
    g.beginPath()
    g.arc(wx, wy, 78, Math.PI * 1.05, Math.PI * 1.95)
    g.stroke()
    g.setTransform(1, 0, 0, 1, 0, 0)
    pixelize(g, W, H, 'snap')
    rimAndHatch(g, W, ridgeB, R.far[2], R.night[0], R.far[1])
    for (let i = 1; i < 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI
      pixLine(g, ax(wx + Math.cos(a) * 18), (wy + Math.sin(a) * 18) / PX, ax(wx + Math.cos(a) * 74), (wy + Math.sin(a) * 74) / PX, R.far[2])
    }
    wheelLights.push([wx - 52, wy - 54], [wx + 30, wy - 70], [wx - 8, wy - 77])
    mistDither(far, 362, 46, 0.32, R.haze[0])

    // ---- mid: the terrace railing behind the arena
    g = mid.g
    const T = 414
    const row = (wy_) => Math.round(wy_ / PX)
    const sp = Math.max(4, Math.round(15 / PX))
    const bw = Math.max(2, Math.round(5 / PX))
    g.fillStyle = R.stone[1]
    g.fillRect(0, row(T + 10), W, row(T + 70) - row(T + 10))
    for (let x = 0; x < W; x += sp) {
      g.fillStyle = R.stone[2]
      g.fillRect(x, row(T + 10), bw, row(T + 50) - row(T + 10))
      g.fillStyle = R.stone[3]
      g.fillRect(x, row(T + 10), 1, row(T + 50) - row(T + 10))
    }
    g.fillStyle = R.stone[3]
    g.fillRect(0, row(T), W, Math.max(2, row(T + 8) - row(T)))
    g.fillStyle = R.stone[5]
    g.fillRect(0, row(T), W, 1)
    g.fillStyle = R.stone[2]
    g.fillRect(0, row(T + 48), W, Math.max(2, row(T + 54) - row(T + 48)))
    for (let wx_ = 60; wx_ < 1000; wx_ += 120) {
      const x0 = Math.round(ax(wx_ - 7))
      const pw = Math.max(3, Math.round(14 / PX))
      g.fillStyle = R.stone[3]
      g.fillRect(x0, row(T - 12), pw, row(T + 58) - row(T - 12))
      g.fillStyle = R.stone[4]
      g.fillRect(x0, row(T - 12), 1, row(T + 58) - row(T - 12))
      const cw = Math.max(4, Math.round(18 / PX))
      const cx0 = Math.round(ax(wx_) - cw / 2)
      g.fillStyle = R.stone[4]
      g.fillRect(cx0, row(T - 16), cw, Math.max(2, row(T - 10) - row(T - 16)))
      g.fillStyle = R.stone[6]
      g.fillRect(cx0, row(T - 16), cw, 1)
      g.fillStyle = R.bronze[4]
      g.fillRect(Math.round(ax(wx_)) - (PX < 2 ? 1 : 0), row(T - 22), PX < 2 ? 2 : 1, Math.max(2, row(T - 16) - row(T - 22)))
    }

    // ---- near: the two pillars with their lanterns, and the floor
    g = near.g
    const FY = row(FLOOR)
    for (let x = 0; x < W; x++) {
      const wx_ = (x + 0.5) * PX - M
      const e = wx_ < 480 ? wx_ : 960 - wx_
      if (e < -4 || e >= 34) continue
      const c = e < 10 ? R.night[0] : e < 14 ? R.stone[1] : e < 16 ? R.stone[0] : e < 28 ? R.stone[2] : e < 32 ? R.stone[3] : R.stone[4]
      g.fillStyle = c
      g.fillRect(x, 0, 1, FY)
      for (const by of [90, 300, 430]) {
        g.fillStyle = R.bronze[2]
        g.fillRect(x, row(by), 1, Math.max(2, row(by + 8) - row(by)))
        g.fillStyle = R.bronze[5]
        g.fillRect(x, row(by), 1, 1)
        g.fillStyle = R.bronze[0]
        g.fillRect(x, row(by + 8) - 1, 1, 1)
      }
    }
    for (const side of [-1, 1]) {
      const X = (v) => ax(side < 0 ? v : 960 - v)
      pixQuad(g, X(34), 214 / PX, X(52), 206 / PX, X(62), 214 / PX, R.bronze[3])
      pixQuad(g, X(34), 214 / PX + 1, X(52), 206 / PX + 1, X(62), 214 / PX + 1, R.bronze[1])
      pixLine(g, X(62), 214 / PX, X(62), 226 / PX, R.bronze[3])
      const lx = Math.round(X(62))
      const ly = Math.round(240 / PX)
      g.fillStyle = R.bronze[1]
      g.fillRect(lx - Math.round(6 / PX), row(226), Math.round(12 / PX) + 1, Math.max(1, Math.round(3 / PX)))
      g.fillRect(lx - Math.round(5 / PX), row(251), Math.round(10 / PX) + 1, Math.max(1, Math.round(3 / PX)))
      lanternBody(g, lx + 0.5, ly + 0.5, 9 / PX, 12 / PX, side)
      pixLine(g, lx, row(254), lx, row(266), R.amber[2])
    }
    // the floor: a lit lip, then stone in dithered steps, a gold inlay, seams and a carved key pattern
    b = pbuf(near)
    for (let y = FY; y < H; y++) {
      const wy_ = (y + 0.5) * PX
      for (let x = 0; x < W; x++) {
        let k
        if (y === FY) k = K(R.stone[6])
        else if (wy_ < FLOOR + 4) k = K(R.stone[4])
        else {
          const f = ((wy_ - FLOOR - 4) / 66) * 2
          const base = Math.min(2, Math.floor(f))
          const fr_ = f - base
          k = K(R.stone[3 - (base < 2 && fr_ > 0.55 && (fr_ - 0.55) / 0.45 > bay(x, y) ? base + 1 : base)])
        }
        b.set(x, y, k)
      }
    }
    const iy = row(FLOOR + 8)
    for (let x = 0; x < W; x++) b.set(x, iy, K(R.bronze[3]))
    b.put()
    for (let wx_ = -M, i = 0; wx_ < 960 + M; wx_ += 128, i++) pixLine(g, ax(wx_ + (i % 2) * 40), row(FLOOR + 4) + 1, ax(wx_ + (i % 2) * 40), H, R.stone[0])
    for (let wx_ = -M; wx_ < 960 + M; wx_ += 24) {
      const y = FLOOR + 22
      const pts = [[0, 10], [0, 0], [16, 0], [16, 7], [6, 7], [6, 3]]
      for (let i = 1; i < pts.length; i++) pixLine(g, ax(wx_ + pts[i - 1][0]), (y + pts[i - 1][1]) / PX, ax(wx_ + pts[i][0]), (y + pts[i][1]) / PX, R.stone[1])
    }

    // ---- front: eaves in the top corners
    g = fr.g
    g.setTransform(1 / PX, 0, 0, 1 / PX, M / PX, 0)
    for (const side of [-1, 1]) {
      g.save()
      if (side === 1) {
        g.translate(960, 0)
        g.scale(-1, 1)
      }
      g.fillStyle = R.ink[0]
      g.beginPath()
      g.moveTo(-10, -10)
      g.lineTo(236, -10)
      g.quadraticCurveTo(242, 0, 232, 4)
      g.quadraticCurveTo(130, 30, -10, 62)
      g.closePath()
      g.fill()
      g.restore()
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
    pixelize(g, W, H, 'cut')
    for (const side of [-1, 1]) {
      const X = (v) => ax(side < 0 ? v : 960 - v)
      for (let i = 0; i < 9; i++) {
        const u = i / 9
        g.fillStyle = R.night[2]
        g.fillRect(Math.round(X(lerp(10, 210, u))) - (side < 0 ? 0 : 2), Math.round((lerp(56, 10, u) - 2) / PX), Math.max(2, Math.round(5 / PX)), Math.max(2, Math.round(6 / PX)))
      }
      pixQuad(g, X(232), 4 / PX, X(130), 30 / PX, X(-10), 62 / PX, R.stone[3])
    }

    // ---- vignettes: dark dither creeping in from the corners
    const vig = (strength) => {
      const aw = Math.round(960 / PX)
      const ah = Math.round(540 / PX)
      const L = newLayer(aw, ah)
      const vb = pbuf(L)
      for (let y = 0; y < ah; y++) {
        for (let x = 0; x < aw; x++) {
          let v = clamp((Math.hypot((x + 0.5) * PX - 480, (y + 0.5) * PX - 290) - 280) / 380, 0, 1)
          v = v * v * (3 - 2 * v) * strength
          if (v > bay(x, y)) vb.set(x, y, INK)
        }
      }
      vb.put()
      return L
    }
    return { px: PX, W, H, far, mid, near, front: fr, vig1: vig(0.42), vig3: vig(0.58), wins, wheelLights, ringL: null, mistL: null }
  }

  function ring(it, t, ph, cam) {
    const cx = 480
    const cy = 300
    const bx0 = Math.floor((cx - 192) / PX)
    const by0 = Math.floor((cy - 206) / PX)
    const w = Math.ceil(384 / PX) + 2
    const h = Math.ceil(400 / PX) + 2
    if (!cache.ringL) {
      cache.ringL = newLayer(w, h)
      cache.ringImg = cache.ringL.g.createImageData(w, h)
    }
    const L = cache.ringL
    const img = cache.ringImg
    const d = img.data
    d.fill(0)
    const speed = ph === 1 ? 1 : ph === 2 ? 1.8 : 2.8
    // the machine ring clicks round a notch at a time
    const tick = t * 0.9 * speed
    const rot = (Math.floor(tick) + E.out(clamp((tick % 1) * 3, 0, 1))) * (TAU / 120)
    const gs = t * 8 * speed
    const glyphK = K(ph === 1 ? R.bronze[4] : R.bronze[5])
    for (let y = 0; y < h; y++) {
      const wy = (by0 + y + 0.5) * PX - cy
      for (let x = 0; x < w; x++) {
        const wx = (bx0 + x + 0.5) * PX - cx
        const rr = Math.sqrt(wx * wx + wy * wy)
        if (rr < 88 || rr >= 185 + PX) continue
        let k = -1
        if (rr < 147) {
          if (Math.abs(rr - 118) < PX * 0.5 || Math.abs(rr - 92) < PX * 0.5) {
            const s = Math.atan2(wy, wx) * rr + t * 6 * (rr > 105 ? 1 : -1) * speed
            if ((((s % 12) + 12) % 12) < 3.5) k = K(R.teal[1])
          } else if (rr > 137 && ((rr - 137) / 10) * 0.22 > bay(x, y)) k = K(R.teal[0])
        } else if (rr < 147 + PX) k = K(R.haze[3])
        else if (rr < 158) {
          const s = (((Math.atan2(wy, wx) * 153 - gs) % 22) + 22) % 22
          k = rr > 150.5 && rr < 155.5 && (s < 9 || (s > 13 && s < 15)) ? glyphK : K(R.stone[2])
        } else if (rr < 164) k = K(R.stone[3])
        else if (rr < 178) {
          let a = Math.atan2(wy, wx) - rot
          a = ((a % TAU) + TAU) % TAU
          const seg = a / (TAU / 20)
          const i = Math.floor(seg)
          const f = seg - i
          const arc = ((TAU / 20) * rr) / PX
          if (Math.min(f, 1 - f) * arc < 0.9) k = K(R.stone[0])
          else if (Math.abs(f - 0.5) * arc < 0.55 && rr > 167 && rr < 175) {
            const lit = 0.25 + 0.2 * (ph - 1) + 0.15 * Math.sin(t * 1.5 + i)
            k = K(lit < 0.3 ? R.bronze[4] : lit < 0.5 ? R.bronze[5] : R.amber[4])
          } else {
            k = K(i % 2 ? R.bronze[2] : R.bronze[1])
            if (rr < 164 + PX) k = PAL[k].up
            else if (rr >= 178 - PX) k = PAL[k].dn
          }
        } else if (rr < 185) k = K(wy > 60 ? R.stone[2] : R.stone[3])
        else k = K(R.stone[4])
        if (k < 0) continue
        const c = PAL[k]
        const i4 = (y * w + x) * 4
        d[i4] = c.r
        d[i4 + 1] = c.g
        d[i4 + 2] = c.b
        d[i4 + 3] = 255
      }
    }
    const g = L.g
    g.putImageData(img, 0, 0)
    // four bolts
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2
      const X = Math.round((cx + Math.cos(a) * 166) / PX - bx0)
      const Y = Math.round((cy + Math.sin(a) * 166) / PX - by0)
      const br = 9 / PX
      pixDisc(g, X, Y, br + 0.6, R.bronze[0])
      pixDisc(g, X, Y, br - 0.4, R.bronze[2])
      g.fillStyle = R.bronze[4]
      g.fillRect(X - Math.max(1, Math.round(br * 0.5)), Y - Math.max(1, Math.round(br * 0.5)), 1, 1)
      g.fillStyle = R.bronze[5]
      g.fillRect(X, Y, 1, 1)
    }
    // the crest at the top, with an amber gem
    const ya = Math.round((cy - 202) / PX)
    const yb = Math.round((cy - 178) / PX)
    for (let y = ya; y < yb; y++) {
      const half = lerp(16, 26, ((y + 0.5) * PX - (cy - 202)) / 24)
      const xa = Math.round((cx - half) / PX) - bx0
      const xb = Math.round((cx + half) / PX) - bx0
      g.fillStyle = y === ya ? R.stone[5] : y === yb - 1 ? R.stone[2] : R.stone[3]
      g.fillRect(xa, y - by0, xb - xa, 1)
    }
    const gx = Math.round(cx / PX) - bx0
    const gy = Math.round((cy - 190) / PX) - by0
    pixDisc(g, gx, gy, Math.max(1, 3.2 / PX), R.amber[3])
    g.fillStyle = R.amber[5]
    g.fillRect(gx, gy, 1, 1)
    const off = Math.round((cam * 16) / PX)
    it.G.push({ x: gx + bx0 - off + 0.5, y: gy + by0 + 0.5, r: 26 / PX + 2, color: P.amber, a: 0.5 })
    it.F.drawImage(L.c, bx0 - off, by0)
  }
  function ropes(it, t, cam) {
    const F = it.F
    const o = -cam * 16
    for (const L of ropeLines) {
      pixQuad(F, (L.a[0] + o) / PX, L.a[1] / PX, (L.c[0] + o) / PX, L.c[1] / PX, (L.b[0] + o) / PX, L.b[1] / PX, R.bronze[2])
      for (const tag of L.tags) {
        const u = tag.u
        const x = (1 - u) ** 2 * L.a[0] + 2 * (1 - u) * u * L.c[0] + u * u * L.b[0] + o
        const y = (1 - u) ** 2 * L.a[1] + 2 * (1 - u) * u * L.c[1] + u * u * L.b[1]
        tagStamp(F, Math.round(x / PX), Math.round(y / PX) + 1, Math.sin(t * 1.4 + tag.ph))
      }
    }
  }
  function mistPass(it, t, ph) {
    const y0 = Math.floor(300 / PX)
    const y1 = Math.ceil(FLOOR / PX)
    const w = it.aw
    const h = y1 - y0
    if (!cache.mistL || cache.mistL.w !== w) {
      cache.mistL = newLayer(w, h)
      cache.mistImg = cache.mistL.g.createImageData(w, h)
    }
    const d = cache.mistImg.data
    d.fill(0)
    const kA = K(R.haze[0])
    const kB = K(R.haze[1])
    const mul = ph === 3 ? 1.5 : 1
    const ms = mist.map((m) => ({ x: ((m.x + t * m.sp) % 1400) - 200, y: m.y, rx: m.w / 2, ry: m.h / 2, a: m.a * mul }))
    for (let y = 0; y < h; y++) {
      const wy = (y0 + y + 0.5) * PX
      const base = wy > 380 ? 0.22 * ((wy - 380) / 90) : 0
      const rowM = ms.filter((m) => Math.abs(wy - m.y) < m.ry)
      for (let x = 0; x < w; x++) {
        const wx = (x + 0.5) * PX
        let dens = base
        for (const m of rowM) {
          const dx = (wx - m.x) / m.rx
          const dy = (wy - m.y) / m.ry
          const q = dx * dx + dy * dy
          if (q < 1) dens += m.a * (1 - Math.sqrt(q))
        }
        dens *= 1.5
        const bb = bay(x, y0 + y)
        if (dens <= bb) continue
        const c = PAL[dens > bb + 0.35 ? kB : kA]
        const i4 = (y * w + x) * 4
        d[i4] = c.r
        d[i4 + 1] = c.g
        d[i4 + 2] = c.b
        d[i4 + 3] = 255
      }
    }
    cache.mistL.g.putImageData(cache.mistImg, 0, 0)
    it.F.drawImage(cache.mistL.c, 0, y0)
  }

  function back(it, t, o) {
    if (!cache || cache.px !== PX) cache = build()
    const F = it.F
    const ph = o.phase
    const cam = o.cam || 0
    const ox = (k) => Math.round((-M - cam * k) / PX)
    F.drawImage(cache.far.c, ox(8), 0)
    // a few stars twinkle
    for (let i = 0; i < stars.length; i += 9) {
      const s = stars[i]
      if (Math.sin(t * 1.3 + s.p) > 0.45) {
        F.fillStyle = R.bone[4]
        F.fillRect(Math.floor((s.x - cam * 8) / PX), Math.floor(s.y / PX), 1, 1)
      }
    }
    for (const [wx, wy, s] of cache.wins) it.G.push({ x: (wx - cam * 8) / PX + 0.5, y: wy / PX, r: (12 * s) / PX + 2, color: P.amber, a: 0.4 + 0.15 * Math.sin(t * 2 + wx) })
    for (const [lx, ly] of cache.wheelLights) {
      const on = Math.sin(t * 1.7 + lx) > -0.2
      const x = Math.floor((lx - cam * 8) / PX)
      const y = Math.floor(ly / PX)
      F.fillStyle = on ? R.teal[3] : R.teal[1]
      F.fillRect(x, y, 1, 1)
      if (on) it.G.push({ x: x + 0.5, y: y + 0.5, r: 10 / PX + 1.5, color: P.teal, a: 0.6 })
    }
    ring(it, t, ph, cam)
    ropes(it, t, cam)
    F.drawImage(cache.mid.c, ox(22), 0)
    mistPass(it, t, ph)
    F.drawImage(cache.near.c, ox(0), 0)
    for (const side of [-1, 1]) {
      const lx = side < 0 ? 62 : 898
      const flick = 0.85 + 0.15 * Math.sin(t * 9 + side) * Math.sin(t * 5.3)
      it.G.push({ x: lx / PX + 0.5, y: 240 / PX + 0.5, r: (90 * flick) / PX, color: P.amber, a: 0.38 })
      it.G.push({ x: lx / PX + 0.5, y: (FLOOR - 4) / PX, r: 120 / PX, color: P.amber, a: 0.12 * flick })
      F.fillStyle = flick > 0.9 ? R.amber[5] : R.amber[4]
      F.fillRect(Math.round(lx / PX) - (side < 0 ? 1 : -1), Math.round(237 / PX), 1, 1)
    }
  }
  function front(it, t, o) {
    const F = it.F
    const ph = o.phase
    const n = ph === 1 ? 30 : ph === 2 ? 42 : 52
    for (let i = 0; i < n; i++) {
      const e = embers[i]
      const y = 560 - ((t * e.sp + e.ph * 90) % 600)
      const x = e.x + Math.sin(t * 0.8 + e.ph) * e.sw
      const a = 0.35 + 0.35 * Math.sin(t * 3 + e.ph)
      if (a < 0.15) continue
      F.fillStyle = a > 0.55 ? R.amber[5] : a > 0.35 ? R.amber[4] : R.amber[2]
      F.fillRect(Math.floor(x / PX), Math.floor(y / PX), 1, 1)
      if (a > 0.45) it.G.push({ x: Math.floor(x / PX) + 0.5, y: Math.floor(y / PX) + 0.5, r: (e.s * 6) / PX + 1.5, color: P.amber, a: a * 0.4 })
    }
    F.drawImage(cache.front.c, Math.round(-M / PX), 0)
    // grass along the front edge
    for (const side of [-1, 1]) {
      for (let i = 0; i < 26; i++) {
        const X = (v) => (side < 0 ? v : 960 - v) / PX
        const wx0 = i * 5.5
        const hh = 14 + ((i * 37) % 19) + Math.sin(t * 1.2 + i) * 1.5
        const tip = 4 + Math.sin(t + i) * 2
        pixLine(F, X(wx0), 539 / PX, X(wx0 + tip), (541 - hh) / PX, R.ink[0])
        pixLine(F, X(wx0) + side, 539 / PX, X(wx0 + tip * 0.6), (541 - hh * 0.55) / PX, R.ink[0])
      }
    }
  }
  function vignette(it, ph) {
    it.F.drawImage(ph === 3 ? cache.vig3.c : cache.vig1.c, 0, 0)
  }
  return { back, front, vignette, reset: () => (cache = null) }
}

export { M, ridge, ridgeY, pagoda, lanternBody, mistDither, tagStamp, createWorld }
