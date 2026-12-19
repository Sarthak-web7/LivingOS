// The Wanderer (the player): rig, poses and slash smears.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

import { E, G, P, PX, R, TAU, clamp, glow, lerp, pin } from './pixel.js'
import { anim } from './rig.js'

// ============================================================ the Wanderer
const WB = { px: 0, py: 0, hip: 17, lean: 0.06, sx: 1, sy: 1, t1: 0.14, s1: 0.04, t2: -0.16, s2: -0.08, ua: 0.22, fa: 0.5, ba: 0.62, hd: 0, cf: 0.25 }
const HIPK = 0.76
function wNeck(p) {
  const c = Math.cos(p.lean)
  const s = Math.sin(p.lean)
  const lx = -2
  const ly = -18
  return [lx * c - ly * s, -p.hip * HIPK + lx * s + ly * c]
}
function wanderNeckWorld(x, y, face, p, S) {
  const [nx, ny] = wNeck(p)
  return [x + face * S * p.sx * nx, y + S * p.sy * ny]
}
function drawWanderer(ctx, x, y, face, p, o = {}) {
  const S = o.scale ?? 1
  G.one = PX / S
  const tint = o.tint
  const col = (k) => tint || P[k]
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(face * S * p.sx, S * p.sy)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const hy = -p.hip * HIPK
  wLeg(ctx, -1.2, hy, p.t2, p.s2, col('cloak0'))
  wLeg(ctx, 1.4, hy, p.t1, p.s1, col('legF'))
  ctx.save()
  ctx.translate(0, hy)
  ctx.rotate(p.lean)
  wCloak(ctx, p, col, o)
  wHead(ctx, p, col, o)
  wArm(ctx, p, col, o)
  if (o.smear) drawSmear(ctx, o.smear)
  ctx.restore()
  ctx.restore()
}
function wLeg(ctx, x, y, a, b, color) {
  const kx = x + Math.sin(a) * 6.5
  const ky = y + Math.cos(a) * 6.5
  const fx = kx + Math.sin(b) * 6.9
  const fy = ky + Math.cos(b) * 6.9
  ctx.strokeStyle = color
  ctx.lineWidth = 3.8
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(kx, ky)
  ctx.lineTo(fx, fy)
  ctx.stroke()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(fx + 1.4, fy - 0.4, 2.9, 1.6, 0, 0, TAU)
  ctx.fill()
}
function wCloak(ctx, p, col, o) {
  const cf = p.cf
  const fl = Math.sin((o.time || 0) * 8) * cf * 1.4
  ctx.beginPath()
  ctx.moveTo(-5.4, -17.5)
  ctx.quadraticCurveTo(0, -21.5, 5.8, -17)
  ctx.quadraticCurveTo(9.2, -8, 8.4 + cf * 2, 4.5)
  ctx.quadraticCurveTo(0, 8 + cf, -11.5 - cf * 7, 5.5 - cf * 4 + fl)
  ctx.quadraticCurveTo(-10.4, -7, -5.4, -17.5)
  ctx.closePath()
  if (o.tint) {
    ctx.fillStyle = o.tint
    ctx.fill()
    return
  }
  const g = ctx.createLinearGradient(0, -20, 0, 4)
  g.addColorStop(0, P.cloak2)
  g.addColorStop(0.5, P.cloak1)
  g.addColorStop(1, P.cloak0)
  ctx.fillStyle = g
  ctx.fill()
  // one fold down the back
  ctx.strokeStyle = R.cloak[0]
  ctx.lineWidth = G.one * 1.1
  ctx.beginPath()
  ctx.moveTo(-1.5, -13)
  ctx.quadraticCurveTo(-3, -4, -5 - cf * 3, 5)
  ctx.stroke()
  // the front edge of the cloak catches a little light
  ctx.strokeStyle = R.cloak[5]
  ctx.beginPath()
  ctx.moveTo(5.4, -15.5)
  ctx.quadraticCurveTo(8.6, -8, 7.9 + cf * 2, 3.2)
  ctx.stroke()
}
function wHead(ctx, p, col, o) {
  ctx.save()
  ctx.translate(1.2, -20.5)
  ctx.rotate(p.hd)
  ctx.scale(1.2, 1.2)
  ctx.beginPath()
  ctx.moveTo(5.4, 1.6)
  ctx.quadraticCurveTo(8, -6.5, 2.6, -9.6)
  ctx.quadraticCurveTo(-4, -11.8, -9.6, -7.8)
  ctx.quadraticCurveTo(-6.6, -5, -5, 2)
  ctx.quadraticCurveTo(0, 4.2, 5.4, 1.6)
  ctx.closePath()
  ctx.fillStyle = col('cloak1')
  ctx.fill()
  if (o.tint) {
    ctx.restore()
    return
  }
  // the dark of the hood, then the mask goes in by hand once the sprite is in pixels
  ctx.fillStyle = R.cloak[0]
  ctx.beginPath()
  ctx.ellipse(3.0, -3, 3.1, 4.1, 0, 0, TAU)
  ctx.fill()
  pin(ctx, 3.5, -3.1, 'mask')
  glow(ctx, 4.8, -3.4, 3.5, P.day, 0.55)
  ctx.restore()
}
function wArm(ctx, p, col, o) {
  const sx = 1.5
  const sy = -15
  const ex = sx + Math.sin(p.ua) * 6
  const ey = sy + Math.cos(p.ua) * 6
  const hx = ex + Math.sin(p.fa) * 6
  const hy = ey + Math.cos(p.fa) * 6
  const bx = Math.sin(p.ba)
  const by = Math.cos(p.ba)
  const nx = -by
  const ny = bx
  // the blade
  ctx.strokeStyle = col('hilt')
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(hx - bx * 3.6, hy - by * 3.6)
  ctx.lineTo(hx + bx * 1.6, hy + by * 1.6)
  ctx.stroke()
  ctx.strokeStyle = col('bronze2')
  ctx.lineWidth = Math.max(1.4, G.one * 1.1)
  ctx.beginPath()
  ctx.moveTo(hx + bx * 1.8 + nx * 2.6, hy + by * 1.8 + ny * 2.6)
  ctx.lineTo(hx + bx * 1.8 - nx * 2.6, hy + by * 1.8 - ny * 2.6)
  ctx.stroke()
  const b0x = hx + bx * 2.2
  const b0y = hy + by * 2.2
  const L = 25
  const half = Math.max(1.1, G.one * 0.62)
  ctx.fillStyle = col('steel')
  ctx.beginPath()
  ctx.moveTo(b0x + nx * half, b0y + ny * half)
  ctx.lineTo(b0x + bx * (L - 3) + nx * half * 0.8, b0y + by * (L - 3) + ny * half * 0.8)
  ctx.lineTo(b0x + bx * L, b0y + by * L)
  ctx.lineTo(b0x - nx * half, b0y - ny * half)
  ctx.closePath()
  ctx.fill()
  // the sleeve and hand
  ctx.strokeStyle = col('cloak2')
  ctx.lineWidth = 2.9
  ctx.beginPath()
  ctx.moveTo(sx, sy)
  ctx.lineTo(ex, ey)
  ctx.lineTo(hx, hy)
  ctx.stroke()
  ctx.fillStyle = col('cloak0')
  ctx.beginPath()
  ctx.arc(hx, hy, 1.6, 0, TAU)
  ctx.fill()
}
// A slash smear: a solid crescent swept between two angles (from straight down, forward is
// positive). It thins out as it fades rather than turning see-through.
function drawSmear(ctx, sm) {
  const { cx, cy, a0, a1, R: rad, th, k, color = P.day, edge = R.day[5], flat = 1, w1 = G.one } = sm
  if (k <= 0.12) return
  const N = 22
  const outer = []
  const inner = []
  const thick = th * (0.4 + 0.6 * k)
  for (let i = 0; i <= N; i++) {
    const u = i / N
    const a = lerp(a0, a1, u)
    const w = thick * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 0.75) * (0.35 + 0.65 * u)
    outer.push([cx + Math.sin(a) * rad, cy + Math.cos(a) * rad * flat])
    inner.push([cx + Math.sin(a) * (rad - w), cy + Math.cos(a) * (rad - w) * flat])
  }
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(...outer[0])
  for (const pt of outer) ctx.lineTo(...pt)
  for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(...inner[i])
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = edge
  ctx.lineWidth = w1 * 1.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(...outer[Math.floor(N * 0.25)])
  for (const pt of outer.slice(Math.floor(N * 0.25))) ctx.lineTo(...pt)
  ctx.stroke()
  ctx.restore()
}

const WA = {
  idle: anim(WB, [[0, {}], [0.8, { sy: 0.972, sx: 1.015, hip: 16.6, cf: 0.32, ua: 0.18, fa: 0.46, ba: 0.58, hd: 0.04 }], [1.6, {}]], true),
  rise: { ...WB, hip: 17.5, lean: 0.12, t1: 1.05, s1: -0.2, t2: -0.1, s2: -0.5, ua: 0.7, fa: 1.4, ba: 2.2, cf: 0.45, sy: 1.07, sx: 0.95 },
  apex: { ...WB, hip: 17.5, lean: 0.06, t1: 0.7, s1: -0.5, t2: 0.15, s2: -0.7, ua: 0.9, fa: 1.6, ba: 2.0, cf: 0.6, hd: 0.08 },
  fall: { ...WB, hip: 17.5, lean: -0.02, t1: 0.3, s1: 0.18, t2: -0.2, s2: 0, ua: 1.2, fa: 1.9, ba: 2.4, cf: 0.05, sy: 1.04, sx: 0.97 },
  land: { ...WB, hip: 11.5, lean: 0.22, t1: 0.7, s1: -0.6, t2: -0.5, s2: -1.5, ua: 0.9, fa: 0.4, ba: 0.7, cf: 0.9, sy: 0.8, sx: 1.16 },
  dash: { ...WB, hip: 15, lean: 0.62, t1: -0.4, s1: -1.3, t2: -1.0, s2: -1.7, ua: -0.9, fa: -1.4, ba: -1.62, cf: 1.1, sy: 0.9, sx: 1.22, hd: 0.1 },
  hurt: { ...WB, lean: -0.45, t1: 0.55, s1: 0.65, t2: -0.35, s2: 0.25, ua: 2.3, fa: 2.7, ba: 2.9, hd: -0.45, cf: 1 },
}
// The run: one step is four poses; the next step swaps the legs.
;(function buildRun() {
  const upper = { lean: 0.3, ua: -0.55, fa: -1.0, ba: -1.78, cf: 0.85, hd: 0.06 }
  const steps = [
    { hip: 16.4, t1: 0.62, s1: 0.32, t2: -0.5, s2: -0.95 },
    { hip: 14.8, t1: 0.16, s1: -0.26, t2: -0.18, s2: -1.45 },
    { hip: 16.6, t1: -0.18, s1: -0.35, t2: 0.75, s2: 0.0 },
    { hip: 17.6, t1: -0.48, s1: -0.95, t2: 0.82, s2: 0.42 },
  ]
  const swap = (q) => ({ ...q, t1: q.t2, s1: q.s2, t2: q.t1, s2: q.s1 })
  const keys = []
  const seq = [...steps, ...steps.map(swap), steps[0]]
  seq.forEach((q, i) => keys.push([i * 0.0625, { ...upper, ...q, sy: i % 2 ? 0.97 : 1.02 }, E.lin]))
  WA.run = anim(WB, keys, true)
})()
WA.slashSide = anim(WB, [
  [0, { lean: -0.06, ua: -2.4, fa: -2.1, ba: -2.0, t1: 0.35, s1: 0.1, t2: -0.35, s2: -0.5, cf: 0.3 }],
  [0.045, { lean: 0.26, ua: 1.5, fa: 1.62, ba: 1.6, t1: 0.6, s1: 0.28, t2: -0.5, s2: -0.75, sx: 1.07, cf: 0.7 }, E.snap],
  [0.13, { lean: 0.2, ua: 1.0, fa: 0.85, ba: 0.6, t1: 0.55, s1: 0.25, t2: -0.45, s2: -0.7, cf: 0.6 }],
  [0.34, {}],
])
WA.slashUp = anim(WB, [
  [0, { lean: 0.08, ua: -0.4, fa: -0.8, ba: -0.6, sy: 0.94, hip: 15.5 }],
  [0.045, { lean: -0.12, ua: 2.95, fa: 3.05, ba: 3.12, sy: 1.08, sx: 0.95, hd: -0.25, cf: 0.5 }, E.snap],
  [0.13, { lean: -0.08, ua: 3.5, fa: 3.7, ba: 3.85, hd: -0.15, cf: 0.4 }],
  [0.34, {}],
])
WA.slashDown = anim(WB, [
  [0, { ...WA.apex, ua: 2.8, fa: 3.0, ba: 3.05 }],
  [0.045, { ...WA.apex, lean: 0.12, ua: 0.15, fa: 0.05, ba: 0.0, t1: 0.75, s1: -0.6, t2: 0.4, s2: -0.8, sy: 1.06 }, E.snap],
  [0.13, { ...WA.apex, lean: 0.1, ua: -0.3, fa: -0.5, ba: -0.8 }],
  [0.34, { ...WA.apex }],
])
WA.death = anim(WB, [
  [0, { ...WA.hurt }],
  [0.25, { hip: 9, lean: 0.55, t1: 1.25, s1: -0.2, t2: -0.15, s2: -1.55, ua: 0.4, fa: 0.25, ba: 0.08, hd: 0.55, cf: 0.4 }],
  [0.9, { hip: 8.5, lean: 0.62, t1: 1.25, s1: -0.2, t2: -0.15, s2: -1.55, ua: 0.3, fa: 0.15, ba: 0.05, hd: 0.7, cf: 0.3 }],
])
WA.win = anim(WB, [
  [0, {}],
  [0.18, { ua: 2.1, fa: 2.5, ba: 2.7, lean: -0.04, hd: -0.05 }],
  [0.32, { ua: 0.5, fa: 0.1, ba: -0.45, lean: 0.02 }, E.snap],
  [1.2, { ua: 0.45, fa: 0.1, ba: -0.4, lean: -0.03, hd: -0.08 }],
])
// The swing arcs that go with each slash. They hold a little longer than before, so that
// at drawn-frame timing the arc shows for two frames.
function slashSmear(kind, t) {
  const k = 1 - clamp((t - 0.03) / 0.15, 0, 1)
  if (t < 0.012) return null
  const grow = clamp((t - 0.01) / 0.04, 0, 1)
  if (kind === 'side') return { cx: 1, cy: -15, a0: 3.0, a1: lerp(3.0, 0.55, E.snap(grow)), R: 31, th: 13, k }
  if (kind === 'up') return { cx: 1, cy: -18, a0: 1.25, a1: lerp(1.25, 4.1, E.snap(grow)), R: 30, th: 12, k }
  return { cx: 0, cy: -6, a0: 1.95, a1: lerp(1.95, -1.35, E.snap(grow)), R: 29, th: 12, k }
}

export { WB, HIPK, wNeck, wanderNeckWorld, drawWanderer, wLeg, wCloak, wHead, wArm, drawSmear, WA, slashSmear }
