// Palette, pixel passes, sprite slots and pixel drawing.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

// Drawing state shared across the rigs: one art pixel in the current rig's units,
// and where glows and pins are collected while a frame is drawn.
export const G = { one: 1, glowSink: null, pinSink: null }

// ============================================================ basics
const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const E = {
  lin: (t) => t,
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  snap: (t) => 1 - (1 - t) ** 5,
  hold: (t) => (t < 1 ? 0 : 1),
}
function seeded(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ============================================================ palette
// Every pixel on screen comes from these ramps, dark to light.
// Glowing ramps (amber, day, rose, teal) never get a dark outline.
const RAMPS = {
  night: ['#05070e', '#090d1a', '#0e1527', '#141f37', '#1b2a47', '#243858', '#2f4769'],
  far: ['#0c1425', '#111d33', '#172843', '#1f3454', '#2b4467'],
  haze: ['#2e4561', '#41607f', '#5d7d9b', '#86a2bb'],
  stone: ['#08090e', '#10131a', '#191d26', '#252b36', '#353c4a', '#4a5262', '#66718a', '#8d98ae'],
  cloak: ['#07080e', '#0c0f18', '#141826', '#1d2336', '#283049', '#36405f'],
  bronze: ['#16110c', '#2e241a', '#4a3a28', '#6e5535', '#9a7845', '#c9a15a', '#ecd08a'],
  lacq: ['#1a0f11', '#2a1a1c', '#422628'],
  paper: ['#4f4839', '#7d735c', '#b0a483', '#e3d8bf'],
  bone: ['#5d6475', '#8d96a8', '#bcc4d2', '#e6e9f0', '#ffffff'],
  amber: ['#5a2e0c', '#9a5a17', '#d08a2a', '#e9b44c', '#ffd98a', '#fff3d6'],
  day: ['#1a2763', '#334fae', '#5b7dd8', '#9dbdff', '#cfe0ff', '#f4f8ff'],
  rose: ['#3d0c20', '#8a1f40', '#c23a5a', '#ff6b8a', '#ffb0c2', '#fff0f3'],
  teal: ['#123a3e', '#2a7f7a', '#5fc8c0', '#b4efe8'],
  ink: ['#020306'],
}
const EMISSIVE = new Set(['amber', 'day', 'rose', 'teal'])
const PAL = []
const PALI = {}
for (const [name, list] of Object.entries(RAMPS)) {
  list.forEach((hex, step) => {
    const n = parseInt(hex.slice(1), 16)
    PALI[hex] = PAL.length
    PAL.push({ hex, r: n >> 16, g: (n >> 8) & 255, b: n & 255, ramp: name, step, emit: EMISSIVE.has(name) })
  })
}
for (const c of PAL) {
  const list = RAMPS[c.ramp]
  c.up = PALI[list[Math.min(list.length - 1, c.step + 1)]]
  c.dn = PALI[list[Math.max(0, c.step - 1)]]
}
const K = (hex) => PALI[hex]
const R = RAMPS
const INK = K(R.ink[0])
const WHITE = K('#ffffff')

// Named colours used by the drawing code. All of them sit on a ramp.
const P = {
  ink: R.ink[0],
  moon: R.bone[3],
  stone0: R.stone[1], stone1: R.stone[2], stone2: R.stone[3], stone3: R.stone[4], stone4: R.stone[5],
  bronze0: R.bronze[1], bronze1: R.bronze[2], bronze2: R.bronze[3], gold: R.bronze[5],
  amber: R.amber[3], amberHot: R.amber[5],
  teal: R.teal[2],
  cloak0: R.cloak[1], cloak1: R.cloak[3], cloak2: R.cloak[4], legF: R.cloak[2],
  mask: R.bone[3], maskShade: R.bone[2],
  day: R.day[3], dayDeep: R.day[2], dayHot: R.day[5],
  steel: R.bone[2], hilt: R.lacq[1],
  rose: R.rose[3], roseHot: R.rose[5], roseDeep: R.rose[2],
  paper: R.paper[3], paperDim: R.paper[1],
  lacquer: R.lacq[1],
}
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
function rgba(hex, a) {
  const [r, g, b] = rgb(hex)
  return `rgba(${r},${g},${b},${a})`
}
function mixHex(a, b, u) {
  const A = rgb(a)
  const B = rgb(b)
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(u, 0, 1))).toString(16).padStart(2, '0')).join('')
}
// Nearest palette colour, cached in a 6-bit-per-channel table.
const LUT = new Int16Array(1 << 18).fill(-1)
function snap(r, g, b) {
  const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)
  const hit = LUT[key]
  if (hit >= 0) return hit
  let best = 0
  let bd = 1e12
  for (let i = 0; i < PAL.length; i++) {
    const c = PAL[i]
    const dr = c.r - r
    const dg = c.g - g
    const db = c.b - b
    const d = 2 * dr * dr + 4 * dg * dg + 3 * db * db
    if (d < bd) {
      bd = d
      best = i
    }
  }
  LUT[key] = best
  return best
}
const snapHex = (hex) => PAL[snap(...rgb(hex))].hex
// 4×4 ordered dither: the classic checker-and-dot pattern.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)]

// ============================================================ pixel size
// The world is 960 × 540 units. PX is how many units one art pixel covers.
const PX = 1.5
// One art pixel, in the units of whatever rig is being drawn right now.
// ONE lives in G.one (shared drawing state)

// ============================================================ glows and pins
// Glows are collected while drawing, then painted as hard-edged bands of light.
const glowCache = new Map()
function glowSprite(color) {
  let c = glowCache.get(color)
  if (c) return c
  c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, rgba(color, 1))
  gr.addColorStop(0.18, rgba(color, 0.55))
  gr.addColorStop(0.45, rgba(color, 0.16))
  gr.addColorStop(1, rgba(color, 0))
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  glowCache.set(color, c)
  return c
}
// glowSink lives in G.glowSink (shared drawing state)
function glow(ctx, x, y, r, color, a = 1) {
  if (a <= 0 || r <= 0 || !G.glowSink) return
  const m = ctx.getTransform()
  G.glowSink.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, r: r * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), color, a: Math.min(1, a) })
}
// Pins mark spots that get a hand-placed pixel after the sprite is cleaned up (eyes, gems).
// pinSink lives in G.pinSink (shared drawing state)
function pin(ctx, x, y, kind, c0, c1) {
  if (!G.pinSink) return
  const m = ctx.getTransform()
  G.pinSink.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, kind, c0, c1, dir: m.a < 0 ? -1 : 1 })
}
const STAMPS = {
  eye(g, p) {
    const x = Math.floor(p.x)
    const y = Math.floor(p.y)
    g.fillStyle = R.day[3]
    g.fillRect(x - p.dir, y, 1, 1)
    g.fillStyle = R.day[5]
    g.fillRect(x, y, 1, 1)
  },
  core(g, p) {
    const x = Math.floor(p.x)
    const y = Math.floor(p.y)
    g.fillStyle = p.c0
    g.fillRect(x - 1, y, 3, 1)
    g.fillRect(x, y - 1, 1, 3)
    g.fillStyle = p.c1
    g.fillRect(x, y, 1, 1)
  },
  dot(g, p) {
    g.fillStyle = p.c0
    g.fillRect(Math.floor(p.x), Math.floor(p.y), 1, 1)
  },
  // The Wanderer's mask is set by hand, pixel by pixel, for each pixel size
  // (drawn facing right, mirrored when facing left).
  mask(g, p) {
    const rows = PX >= 3 ? MASKS.small : PX >= 2 ? MASKS.mid : MASKS.big
    const h = rows.length
    const w = rows[0].length
    const x0 = Math.round(p.x - w / 2)
    const y0 = Math.round(p.y - h / 2)
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === '.') return
        g.fillStyle = MASK_COLORS[ch]
        g.fillRect(x0 + (p.dir > 0 ? x : w - 1 - x), y0 + y, 1, 1)
      }),
    )
  },
}
// W lit, L shaded, k the eye slit, E the eye
const MASKS = {
  small: ['.W.', 'LWW', 'kkE', '.LW'],
  mid: ['.WW.', 'LWWW', 'kkkE', 'LWWW', '.LW.'],
  big: ['..WW.', '.LWWW', 'LWWWW', 'kkkkE', 'LWWWW', '.LWW.', '..L..'],
}
const MASK_COLORS = { W: R.bone[3], L: R.bone[1], k: R.cloak[0], E: R.day[3] }

// ============================================================ layers and passes
function newLayer(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, w)
  c.height = Math.max(1, h)
  const g = c.getContext('2d', { willReadFrequently: true })
  g.imageSmoothingEnabled = false
  return { c, g, w: c.width, h: c.height }
}
// Notes on the layer whether anything has painted on it (L.inked), so a pass over an
// empty layer can be skipped. Whoever clears the layer sets L.inked back to false.
const PAINTS = ['fill', 'fillRect', 'fillText', 'stroke', 'strokeRect', 'strokeText', 'drawImage', 'putImageData']
function trackInk(L) {
  const g = L.g
  for (const name of PAINTS) {
    const paint = g[name]
    if (typeof paint !== 'function') continue
    g[name] = function (...args) {
      L.inked = true
      return paint.apply(g, args)
    }
  }
  L.inked = false
  return L
}
// Direct pixel writes, by palette index.
function pbuf(L) {
  const img = L.g.getImageData(0, 0, L.w, L.h)
  const d = img.data
  const w = L.w
  const h = L.h
  return {
    w,
    h,
    set(x, y, k) {
      if (x < 0 || y < 0 || x >= w || y >= h || k == null || k < 0) return
      const i = (y * w + x) * 4
      const c = PAL[k]
      d[i] = c.r
      d[i + 1] = c.g
      d[i + 2] = c.b
      d[i + 3] = 255
    },
    put() {
      L.g.putImageData(img, 0, 0)
    },
  }
}
// Turn a smooth drawing into pixel art.
//   snap:   every pixel to its nearest palette colour
//   cut:    hard edges (half-covered pixels are in or out), then snap
//   dither: see-through becomes a dot pattern, then snap
//   glow:   light falls off in a few hard bands
const GLOW_STEPS = [0, 30, 62, 105, 160]
function pixelize(g, w, h, mode) {
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const a = d[i + 3]
      if (a === 0) continue
      if (mode === 'glow') {
        // a few steps of light, with the step edges broken up by the dot pattern
        const q = Math.min(4, Math.floor((a / 255) * 7 + bay(x, y) - 0.4))
        d[i + 3] = q <= 0 ? 0 : GLOW_STEPS[q]
        continue
      }
      if ((mode === 'cut' && a < 120) || (mode === 'dither' && a / 255 <= bay(x, y))) {
        d[i + 3] = 0
        continue
      }
      const c = PAL[snap(d[i], d[i + 1], d[i + 2])]
      d[i] = c.r
      d[i + 1] = c.g
      d[i + 2] = c.b
      d[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
}
// Characters: hard edges, palette colours, a lighter top edge where the moon catches it,
// a darker underside, and a one-pixel dark outline.
function processSprite(g, w, h, o) {
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  const n = w * h
  const id = new Int16Array(n).fill(-1)
  const alpha = o.alpha ?? 1
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    if (d[i + 3] < 110) continue
    if (alpha < 1 && alpha <= bay(p % w, (p / w) | 0)) continue
    id[p] = o.flash ? WHITE : snap(d[i], d[i + 1], d[i + 2])
  }
  const out = id.slice()
  if (!o.flash && o.rim !== false) {
    const side = o.rimSide || 0
    for (let p = 0; p < n; p++) {
      const k = id[p]
      if (k < 0 || PAL[k].emit) continue
      const x = p % w
      if (p < w || id[p - w] < 0) out[p] = PAL[PAL[k].up].up
      else if (side && x + side >= 0 && x + side < w && id[p + side] < 0) out[p] = PAL[k].up
      else if (p + w < n && id[p + w] < 0) out[p] = PAL[k].dn
    }
  }
  if (o.outline !== false && alpha >= 1) {
    const solid = (q) => q >= 0 && !PAL[q].emit
    for (let p = 0; p < n; p++) {
      if (id[p] >= 0) continue
      const x = p % w
      if ((x > 0 && solid(id[p - 1])) || (x < w - 1 && solid(id[p + 1])) || (p >= w && solid(id[p - w])) || (p + w < n && solid(id[p + w]))) out[p] = INK
    }
  }
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const k = out[p]
    if (k < 0) {
      d[i + 3] = 0
      continue
    }
    const c = PAL[k]
    d[i] = c.r
    d[i + 1] = c.g
    d[i + 2] = c.b
    d[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
}
// A sprite slot holds one character's current drawing. It is redrawn only when its frame
// key changes (a dozen times a second), so poses hold and then jump, like drawn frames.
function slot(it, name, ww, wh, axw, ayw) {
  let s = it.slots.get(name)
  if (!s) {
    s = newLayer(Math.ceil(ww / PX) + 4, Math.ceil(wh / PX) + 4)
    s.ax = Math.round(axw / PX) + 2
    s.ay = Math.round(ayw / PX) + 2
    s.key = null
    s.glows = []
    s.pins = []
    it.slots.set(name, s)
  }
  return s
}
function renderSlot(sl, key, draw, o = {}) {
  if (sl.key === key) return
  sl.key = key
  const g = sl.g
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  g.clearRect(0, 0, sl.w, sl.h)
  g.setTransform(1 / PX, 0, 0, 1 / PX, sl.ax, sl.ay)
  const prevG = G.glowSink
  const prevP = G.pinSink
  sl.glows = []
  sl.pins = []
  G.glowSink = o.flash ? [] : sl.glows
  G.pinSink = sl.pins
  g.save()
  draw(g)
  g.restore()
  G.glowSink = prevG
  G.pinSink = prevP
  g.setTransform(1, 0, 0, 1, 0, 0)
  processSprite(g, sl.w, sl.h, o)
  const alpha = o.alpha ?? 1
  if (!o.flash && alpha >= 1) for (const p of sl.pins) STAMPS[p.kind](g, p)
  if (alpha < 1) for (const q of sl.glows) q.a *= alpha
}
function blit(it, sl, wx, wy) {
  const ox = Math.round(wx / PX) - sl.ax
  const oy = Math.round(wy / PX) - sl.ay
  it.F.drawImage(sl.c, ox, oy)
  for (const q of sl.glows) it.G.push({ x: q.x + ox, y: q.y + oy, r: q.r, color: q.color, a: q.a })
}

// ============================================================ pixel drawing (art-pixel coordinates)
function pixLine(g, x0, y0, x1, y1, c) {
  g.fillStyle = c
  x0 = Math.round(x0)
  y0 = Math.round(y0)
  x1 = Math.round(x1)
  y1 = Math.round(y1)
  const dx = Math.abs(x1 - x0)
  const sx = x0 < x1 ? 1 : -1
  const dy = -Math.abs(y1 - y0)
  const sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  for (let n = 0; n < 4096; n++) {
    g.fillRect(x0, y0, 1, 1)
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x0 += sx
    }
    if (e2 <= dx) {
      err += dx
      y0 += sy
    }
  }
}
function pixQuad(g, ax, ay, cx, cy, bx, by, c) {
  const n = Math.max(6, Math.ceil(Math.hypot(bx - ax, by - ay) / 3))
  let lx = ax
  let ly = ay
  for (let i = 1; i <= n; i++) {
    const u = i / n
    const x = (1 - u) ** 2 * ax + 2 * (1 - u) * u * cx + u * u * bx
    const y = (1 - u) ** 2 * ay + 2 * (1 - u) * u * cy + u * u * by
    pixLine(g, lx, ly, x, y, c)
    lx = x
    ly = y
  }
}
function pixDisc(g, cx, cy, r, c) {
  g.fillStyle = c
  cx = Math.round(cx)
  cy = Math.round(cy)
  const n = Math.ceil(r)
  for (let dy = -n; dy <= n; dy++) {
    const h = r * r - dy * dy
    if (h < 0) continue
    const w = Math.floor(Math.sqrt(h) + 0.35)
    g.fillRect(cx - w, cy + dy, 2 * w + 1, 1)
  }
}
function diamond(g, cx, cy, r, c) {
  g.fillStyle = c
  for (let dy = -r; dy <= r; dy++) {
    const w = r - Math.abs(dy)
    g.fillRect(cx - w, cy + dy, 2 * w + 1, 1)
  }
}
// World-unit helpers for layers that are drawn at 1/PX.
function artLine(g, x0, y0, x1, y1, c) {
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  pixLine(g, x0 / PX, y0 / PX, x1 / PX, y1 / PX, c)
  g.restore()
}
function artDot(g, x, y, c, s = 1) {
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = c
  g.fillRect(Math.floor(x / PX), Math.floor(y / PX), s, s)
  g.restore()
}

export { TAU, clamp, lerp, E, seeded, RAMPS, EMISSIVE, PAL, PALI, K, R, INK, WHITE, P, rgb, rgba, mixHex, LUT, snap, snapHex, BAYER, bay, PX, glowCache, glowSprite, glow, pin, STAMPS, MASKS, MASK_COLORS, newLayer, trackInk, pbuf, GLOW_STEPS, pixelize, processSprite, slot, renderSlot, blit, pixLine, pixQuad, pixDisc, diamond, artLine, artDot }
