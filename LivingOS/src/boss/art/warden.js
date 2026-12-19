// The Warden (the boss): rig, poses and talismans.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

import { G, P, PAL, PX, R, TAU, glow, lerp, mixHex, pin, rgb, snap, snapHex } from './pixel.js'
import { anim } from './rig.js'

// ============================================================ the Warden
const BB = { px: 0, py: 0, hip: 58, crouch: 0, lean: 0, sx: 1, sy: 1, a1: 0.12, f1: 0.62, a2: -0.28, f2: 0.1, ga: 3.02, gp: 0.45, hd: 0, halo: 0, core: 0, edge: 0, fA: 0, fB: 0 }

function drawWarden(ctx, x, y, face, p, o = {}) {
  const ph = o.phase || 1
  const t = o.time || 0
  const S = o.scale ?? 1
  G.one = PX / S
  const tint = o.tint
  const col = (k) => tint || P[k]
  const coreCol = snapHex(ph === 3 ? mixHex(P.amber, P.rose, Math.max(0.65, p.core)) : mixHex(P.amber, P.rose, p.core))
  ctx.save()
  ctx.translate(x + p.px, y + p.py)
  ctx.scale(face * S * p.sx, S * p.sy)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const hy = -(p.hip - p.crouch * 20)
  const torso = () => {
    ctx.translate(0, hy)
    ctx.rotate(p.lean)
  }
  // halo of talismans, behind everything
  ctx.save()
  torso()
  bHalo(ctx, p, ph, t, col, tint)
  ctx.restore()
  // back arm and back pauldron
  ctx.save()
  torso()
  bArm(ctx, -16, -45, p.a2, p.f2, tint || P.bronze0, tint || R.bronze[2], tint)
  if (ph < 2) bPauldron(ctx, -19, -48, tint || R.bronze[2], tint, 0.9, -1)
  else bBrokenPauldron(ctx, -17, -47, tint || R.bronze[2], tint)
  ctx.restore()
  // feet
  bFoot(ctx, -12 + p.fB, 0, col('bronze0'), tint)
  bFoot(ctx, 12 + p.fA, 0, col('bronze0'), tint)
  // the armored skirt
  bSkirt(ctx, hy, p, ph, t, col, tint)
  // body and head
  ctx.save()
  torso()
  bBody(ctx, p, ph, t, col, tint, coreCol)
  ctx.save()
  ctx.translate(2, -50)
  ctx.rotate(p.hd)
  bHead(ctx, ph, col, tint, coreCol)
  ctx.restore()
  ctx.restore()
  // glaive and front arm
  const hand = armHand(14, -45, p.a1, p.f1)
  ctx.save()
  ctx.beginPath()
  ctx.rect(-500, -700, 1000, 700 + (o.lift || 0) / (S * p.sy) + 1)
  ctx.clip()
  torso()
  bGlaive(ctx, hand, p, col, tint, t)
  ctx.restore()
  ctx.save()
  torso()
  bArm(ctx, 14, -45, p.a1, p.f1, tint || P.bronze1, tint || P.bronze2, tint)
  if (ph < 3) bPauldron(ctx, 17, -48, tint || P.bronze1, tint, 1)
  else bPauldron(ctx, 17, -46, tint || P.bronze1, tint, 0.7)
  ctx.restore()
  ctx.restore()
}
function armHand(sx, sy, a, f) {
  const ex = sx + Math.sin(a) * 24
  const ey = sy + Math.cos(a) * 24
  return [ex + Math.sin(f) * 24, ey + Math.cos(f) * 24, ex, ey]
}
function bArm(ctx, sx, sy, a, f, c0, c1, tint) {
  const [hx, hy, ex, ey] = armHand(sx, sy, a, f)
  ctx.strokeStyle = c0
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.moveTo(sx, sy)
  ctx.lineTo(ex, ey)
  ctx.stroke()
  ctx.lineWidth = 7.5
  ctx.beginPath()
  ctx.moveTo(ex, ey)
  ctx.lineTo(hx, hy)
  ctx.stroke()
  ctx.fillStyle = c1
  ctx.beginPath()
  ctx.arc(ex, ey, 5, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(hx, hy, 5.2, 0, TAU)
  ctx.fill()
  if (!tint) pin(ctx, ex, ey, 'dot', P.gold)
  return [hx, hy]
}
// Shoulder plates that sweep up at the tip, like a temple roof corner, trimmed in gold.
function bPauldron(ctx, x, y, c, tint, scale, dir = 1) {
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = tint || (i === 0 ? c : PAL[PAL[snap(...rgb(c))].dn].hex)
    const w = (22 - i * 3.5) * scale
    const yy = y + i * 6.5
    const X = (v) => x + v * dir
    ctx.beginPath()
    ctx.moveTo(X(-w * 0.5), yy + 6)
    ctx.quadraticCurveTo(X(-w * 0.45), yy - 8, X(w * 0.12), yy - 8.5)
    ctx.quadraticCurveTo(X(w * 0.7), yy - 8.5, X(w * 1.0), yy - 15)
    ctx.quadraticCurveTo(X(w * 0.85), yy - 2, X(w * 0.5), yy + 5)
    ctx.closePath()
    ctx.fill()
    if (!tint) {
      ctx.strokeStyle = P.gold
      ctx.lineWidth = G.one * 1.1
      ctx.beginPath()
      ctx.moveTo(X(-w * 0.5), yy + 6)
      ctx.quadraticCurveTo(X(-w * 0.45), yy - 8, X(w * 0.12), yy - 8.5)
      ctx.quadraticCurveTo(X(w * 0.7), yy - 8.5, X(w * 1.0), yy - 15)
      ctx.stroke()
    }
  }
}
function bBrokenPauldron(ctx, x, y, c, tint) {
  ctx.fillStyle = tint || c
  ctx.beginPath()
  ctx.moveTo(x - 10, y + 4)
  ctx.lineTo(x - 7, y - 4)
  ctx.lineTo(x - 1, y - 7)
  ctx.lineTo(x + 2, y - 2)
  ctx.lineTo(x + 6, y - 6)
  ctx.lineTo(x + 8, y + 5)
  ctx.closePath()
  ctx.fill()
}
function bFoot(ctx, x, y, c, tint) {
  ctx.fillStyle = c
  ctx.beginPath()
  ctx.moveTo(x - 9, y)
  ctx.lineTo(x - 8, y - 7)
  ctx.quadraticCurveTo(x + 1, y - 11, x + 10, y - 5)
  ctx.lineTo(x + 12, y)
  ctx.closePath()
  ctx.fill()
  if (!tint) {
    ctx.strokeStyle = P.gold
    ctx.lineWidth = G.one * 1.1
    ctx.beginPath()
    ctx.moveTo(x - 8, y - 2.5)
    ctx.lineTo(x + 11, y - 2.5)
    ctx.stroke()
  }
}
function bSkirt(ctx, hy, p, ph, t, col, tint) {
  const N = 5
  const top = hy + 4
  const hem = -5
  const spread = 40 + p.crouch * 7
  for (let i = 0; i < N; i++) {
    const u0 = i / N
    const u1 = (i + 1) / N
    const sw0 = Math.sin(t * 1.8 + i * 0.8) * 1.3 - p.lean * 10
    const sw1 = Math.sin(t * 1.8 + (i + 1) * 0.8) * 1.3 - p.lean * 10
    const x0 = lerp(-21, 21, u0)
    const x1 = lerp(-21, 21, u1)
    const b0 = lerp(-spread, spread, u0) + sw0
    const b1 = lerp(-spread, spread, u1) + sw1
    const jag = ph === 3 ? (i % 2 ? -7 : -2) : 0
    ctx.fillStyle = tint || (i % 2 ? P.stone2 : P.bronze1)
    ctx.beginPath()
    ctx.moveTo(x0, top)
    ctx.lineTo(x1, top)
    ctx.lineTo(b1, hem + (ph === 3 ? (i % 2 ? -2 : -6) : 0))
    if (ph === 3) ctx.lineTo((b0 + b1) / 2, hem + jag)
    ctx.lineTo(b0, hem)
    ctx.closePath()
    ctx.fill()
    if (!tint) {
      ctx.strokeStyle = R.stone[0]
      ctx.lineWidth = G.one
      ctx.stroke()
      if (ph < 3) {
        ctx.strokeStyle = P.gold
        ctx.lineWidth = G.one * 1.1
        ctx.beginPath()
        ctx.moveTo(b0 + 1, hem - 3)
        ctx.lineTo(b1 - 1, hem - 3)
        ctx.stroke()
      }
    }
  }
  // a cloth tabard down the front
  const sw = Math.sin(t * 1.6) * 1.5 - p.lean * 8
  ctx.beginPath()
  ctx.moveTo(-6, top - 2)
  ctx.lineTo(9, top - 2)
  ctx.lineTo(10 + sw, hem - 2)
  if (ph === 3) {
    ctx.lineTo(6 + sw, hem - 9)
    ctx.lineTo(2 + sw, hem - 3)
    ctx.lineTo(-2 + sw, hem - 11)
  }
  ctx.lineTo(-7 + sw, hem - 2)
  ctx.closePath()
  if (tint) ctx.fillStyle = tint
  else {
    const tg = ctx.createLinearGradient(0, top, 0, hem)
    tg.addColorStop(0, R.cloak[5])
    tg.addColorStop(1, R.cloak[3])
    ctx.fillStyle = tg
  }
  ctx.fill()
  if (!tint) {
    ctx.strokeStyle = P.gold
    ctx.lineWidth = G.one * 1.1
    // a seal on the tabard: a gold diamond over a short tassel line
    const ex = 1.5 + sw * 0.45
    const ey = top + 13
    ctx.beginPath()
    ctx.moveTo(ex, ey - 5)
    ctx.lineTo(ex + 4, ey)
    ctx.lineTo(ex, ey + 5)
    ctx.lineTo(ex - 4, ey)
    ctx.closePath()
    ctx.moveTo(ex + sw * 0.1, ey + 8)
    ctx.lineTo(ex + sw * 0.2, ey + 15)
    ctx.stroke()
    pin(ctx, ex, ey, 'dot', R.amber[4])
  }
  // the belt
  ctx.fillStyle = tint || P.bronze2
  ctx.beginPath()
  ctx.roundRect(-18, top - 6, 36, 7, 2)
  ctx.fill()
  if (!tint) pin(ctx, 1.5, top - 2.5, 'dot', R.bronze[6])
}
function bBody(ctx, p, ph, t, col, tint, coreCol) {
  ctx.beginPath()
  ctx.moveTo(-13, 0)
  ctx.bezierCurveTo(-24, -16, -34, -34, -28, -48)
  ctx.lineTo(-12, -55)
  ctx.lineTo(13, -55)
  ctx.bezierCurveTo(31, -48, 33, -30, 19, -12)
  ctx.lineTo(13, 0)
  ctx.closePath()
  if (tint) {
    ctx.fillStyle = tint
    ctx.fill()
    return
  }
  const g = ctx.createLinearGradient(0, -53, 0, 0)
  g.addColorStop(0, P.stone4)
  g.addColorStop(0.45, P.stone3)
  g.addColorStop(1, P.bronze0)
  ctx.fillStyle = g
  ctx.fill()
  const cx = 8
  const cy = -30
  const ci = snap(...rgb(coreCol))
  const hot = PAL[PAL[PAL[ci].up].up].hex
  if (ph < 3) {
    // chest plate
    ctx.fillStyle = P.bronze1
    ctx.beginPath()
    ctx.moveTo(-12, -48)
    ctx.lineTo(20, -48)
    ctx.quadraticCurveTo(22, -26, 6, -10)
    ctx.quadraticCurveTo(-10, -22, -12, -48)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = P.gold
    ctx.lineWidth = G.one * 1.1
    ctx.stroke()
    ctx.fillStyle = R.lacq[0]
    ctx.beginPath()
    ctx.arc(cx, cy, 7.5, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = P.gold
    ctx.lineWidth = G.one * 1.2
    ctx.stroke()
    ctx.fillStyle = coreCol
    ctx.beginPath()
    ctx.arc(cx, cy, 4.6, 0, TAU)
    ctx.fill()
    pin(ctx, cx, cy, 'core', PAL[PAL[ci].up].hex, hot)
    glow(ctx, cx, cy, 26 + p.core * 10, coreCol, 0.55 + p.core * 0.3)
  } else {
    // phase III: the plate is gone, the core is bare
    ctx.fillStyle = R.lacq[0]
    ctx.beginPath()
    ctx.moveTo(-6, -44)
    ctx.lineTo(4, -48)
    ctx.lineTo(18, -43)
    ctx.lineTo(20, -26)
    ctx.lineTo(12, -14)
    ctx.lineTo(-2, -18)
    ctx.lineTo(-8, -30)
    ctx.closePath()
    ctx.fill()
    const pulse = 0.85 + 0.15 * Math.sin(t * 14)
    ctx.fillStyle = coreCol
    ctx.beginPath()
    ctx.arc(cx, cy, 9 * pulse, 0, TAU)
    ctx.fill()
    ctx.fillStyle = P.roseHot
    ctx.beginPath()
    ctx.arc(cx, cy, 4.2 * pulse, 0, TAU)
    ctx.fill()
    glow(ctx, cx, cy, 46 * pulse, coreCol, 0.9)
  }
  if (ph >= 2) {
    ctx.strokeStyle = ph === 2 ? P.amber : P.rose
    ctx.lineWidth = G.one * 1.1
    const cracks = [
      [[cx - 6, cy - 3], [-6, -38], [-13, -41], [-20, -46]],
      [[cx + 5, cy + 4], [14, -18], [12, -11], [16, -4]],
      [[cx - 4, cy + 5], [-4, -16], [-12, -10]],
    ]
    for (const line of cracks) {
      ctx.beginPath()
      ctx.moveTo(...line[0])
      for (const pt of line.slice(1)) ctx.lineTo(...pt)
      ctx.stroke()
    }
  }
}
function bHead(ctx, ph, col, tint, coreCol) {
  // swept fins behind the helm
  ctx.fillStyle = tint || P.bronze1
  ctx.beginPath()
  ctx.moveTo(-6, -14)
  ctx.lineTo(-24, -27)
  ctx.lineTo(-17, -16)
  ctx.lineTo(-26, -16)
  ctx.lineTo(-6, -6)
  ctx.closePath()
  ctx.fill()
  // the helm
  ctx.beginPath()
  ctx.moveTo(-8, 3)
  ctx.lineTo(-10, -9)
  ctx.quadraticCurveTo(-9, -21, 1, -23)
  ctx.quadraticCurveTo(11, -22, 12, -9)
  ctx.lineTo(11, 3)
  ctx.closePath()
  if (tint) {
    ctx.fillStyle = tint
    ctx.fill()
    return
  }
  const g = ctx.createLinearGradient(0, -23, 0, 3)
  g.addColorStop(0, R.stone[6])
  g.addColorStop(1, P.stone2)
  ctx.fillStyle = g
  ctx.fill()
  // a tall crown plate with a gem that burns with the core
  ctx.fillStyle = P.bronze1
  ctx.beginPath()
  ctx.moveTo(-6, -20)
  ctx.lineTo(-13, -33)
  ctx.quadraticCurveTo(1, -38, 15, -33)
  ctx.lineTo(8, -20)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = P.gold
  ctx.lineWidth = G.one * 1.1
  ctx.stroke()
  ctx.fillStyle = coreCol
  ctx.beginPath()
  ctx.arc(1, -27.5, 2.3, 0, TAU)
  ctx.fill()
  const ci = snap(...rgb(coreCol))
  pin(ctx, 1, -27.5, 'dot', PAL[PAL[ci].up].up >= 0 ? PAL[PAL[PAL[ci].up].up].hex : coreCol)
  glow(ctx, 1, -27.5, 10, coreCol, 0.5)
  // faceplate and the eye slit
  ctx.fillStyle = R.stone[0]
  ctx.beginPath()
  ctx.roundRect(1, -12, 11, 11, 2)
  ctx.fill()
  ctx.fillStyle = coreCol
  ctx.fillRect(3, -8.5, 9, Math.max(2.2, G.one * 1.05))
  glow(ctx, 8, -7, 14, coreCol, 0.6)
  if (ph >= 2) {
    ctx.strokeStyle = P.amber
    ctx.lineWidth = G.one * 1.1
    ctx.beginPath()
    ctx.moveTo(-6, -18)
    ctx.lineTo(-2, -12)
    ctx.lineTo(-4, -6)
    ctx.stroke()
  }
}
function bHalo(ctx, p, ph, t, col, tint) {
  const cx = -6
  const cy = -72
  const R0 = 31 + p.halo * 7
  const spin = t * (0.35 + p.halo * 2.2)
  ctx.strokeStyle = tint || P.bronze1
  ctx.lineWidth = Math.max(2.6, G.one * 1.6)
  const arcs = ph === 1 ? [[0, TAU]] : ph === 2 ? [[0.2, 1.7], [2.2, 3.9], [4.4, 5.9]] : [[0.6, 1.6], [3.4, 4.6]]
  for (const [a0, a1] of arcs) {
    ctx.beginPath()
    ctx.arc(cx, cy, 31, a0 + t * 0.1, a1 + t * 0.1)
    ctx.stroke()
  }
  if (!tint) {
    ctx.strokeStyle = R.bronze[4]
    ctx.lineWidth = G.one * 1.1
    for (let i = 0; i < 12; i++) {
      if (ph > 1 && i % 3 === 0) continue
      const a = (i / 12) * TAU + t * 0.1
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28)
      ctx.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34)
      ctx.stroke()
    }
  }
  const n = ph === 1 ? 8 : ph === 2 ? 6 : 4
  const danger = p.halo > 0.35
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + spin
    const jit = ph > 1 ? Math.sin(t * 13 + i * 3) * (ph - 1) * 1.2 : 0
    const x = cx + Math.cos(a) * (R0 + jit)
    const y = cy + Math.sin(a) * (R0 + jit)
    drawTag(ctx, x, y, a + Math.PI / 2, 1, danger ? p.halo : 0, tint)
  }
}
// A paper talisman. heat 0 = calm (gold mark), 1 = about to fly (red mark, glowing).
// `one` is one art pixel in the caller's units, so the mark is always a single pixel wide.
function drawTag(ctx, x, y, rot, s, heat, tint, one = G.one) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(s, s)
  if (heat > 0 && !tint) glow(ctx, 0, 0, 16, P.rose, 0.6 * heat)
  ctx.fillStyle = tint || P.paper
  ctx.fillRect(-3.2, -6.5, 6.4, 13)
  if (!tint) {
    ctx.strokeStyle = heat > 0.5 ? P.roseDeep : P.gold
    ctx.lineWidth = (one / s) * 1.1
    ctx.beginPath()
    ctx.moveTo(0, -4.5)
    ctx.lineTo(0, 4.5)
    ctx.moveTo(-1.8, -1.5)
    ctx.lineTo(1.8, -1.5)
    ctx.stroke()
  }
  ctx.restore()
}
function bGlaive(ctx, hand, p, col, tint, t) {
  const [hx, hy] = hand
  const dx = Math.sin(p.ga)
  const dy = Math.cos(p.ga)
  const L = 132
  const bx = hx - dx * L * p.gp
  const by = hy - dy * L * p.gp
  const tx = hx + dx * L * (1 - p.gp)
  const ty = hy + dy * L * (1 - p.gp)
  ctx.strokeStyle = tint || P.lacquer
  ctx.lineWidth = 3.6
  ctx.beginPath()
  ctx.moveTo(bx, by)
  ctx.lineTo(tx, ty)
  ctx.stroke()
  if (!tint) {
    ctx.strokeStyle = P.gold
    ctx.lineWidth = 4.6
    for (const u of [0.02, 0.9, 0.96]) {
      const x = lerp(bx, tx, u)
      const y = lerp(by, ty, u)
      ctx.beginPath()
      ctx.moveTo(x - dx * 1.2, y - dy * 1.2)
      ctx.lineTo(x + dx * 1.2, y + dy * 1.2)
      ctx.stroke()
    }
  }
  // the blade: a long curved crescent, and a hook on the other side
  const nx = dy
  const ny = -dx
  const B = (a, n) => [tx + dx * a + nx * n, ty + dy * a + ny * n]
  ctx.beginPath()
  ctx.moveTo(...B(0, -3.5))
  ctx.quadraticCurveTo(...B(16, -14), ...B(40, -3))
  ctx.quadraticCurveTo(...B(18, -4), ...B(2, 3.5))
  ctx.closePath()
  if (tint) ctx.fillStyle = tint
  else {
    const g = ctx.createLinearGradient(...B(0, 0), ...B(40, 0))
    g.addColorStop(0, R.bone[1])
    g.addColorStop(1, R.bone[3])
    ctx.fillStyle = g
  }
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(...B(2, 2))
  ctx.lineTo(...B(9, 10))
  ctx.lineTo(...B(7, 2))
  ctx.closePath()
  ctx.fill()
  if (!tint && p.edge > 0.3) {
    ctx.strokeStyle = P.rose
    ctx.lineWidth = G.one * 1.4
    ctx.beginPath()
    ctx.moveTo(...B(0, -3.5))
    ctx.quadraticCurveTo(...B(16, -14), ...B(40, -3))
    ctx.stroke()
    const [gx, gy] = B(20, -9)
    glow(ctx, gx, gy, 30, P.rose, 0.5 * p.edge)
  }
  // a tassel under the blade
  if (!tint) {
    ctx.strokeStyle = P.amber
    ctx.lineWidth = Math.max(1.4, G.one * 1.1)
    const sway = Math.sin(t * 2.6) * 3
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.quadraticCurveTo(tx + sway, ty + 7, tx + sway * 1.5 - 2, ty + 14)
    ctx.stroke()
  }
}

const BA = {
  idle: anim(BB, [[0, {}], [1.2, { crouch: 0.06, a1: 0.16, f1: 0.66, gp: 0.43, lean: 0.02, hd: 0.04 }], [2.4, {}]], true),
}
BA.walk = anim(BB, [
  [0, { fA: -7, fB: 7, crouch: 0.02, lean: 0.06 }],
  [0.3, { fA: 0, fB: 0, crouch: 0.1, lean: 0.07 }],
  [0.6, { fA: 7, fB: -7, crouch: 0.02, lean: 0.06 }],
  [0.9, { fA: 0, fB: 0, crouch: 0.1, lean: 0.07 }],
  [1.2, { fA: -7, fB: 7, crouch: 0.02, lean: 0.06 }],
], true)
const B_POSE = {
  recover: { ...BB, crouch: 0.4, lean: 0.32, hd: 0.45, a1: 0.9, f1: 0.75, ga: 0.42, gp: 0.62, a2: 0.2, f2: 0.4, core: 0 },
  lungeTell: { ...BB, crouch: 0.5, lean: -0.18, a1: -0.75, f1: 1.25, ga: 1.62, gp: 0.6, a2: -0.6, f2: -0.2, core: 1, edge: 1, fA: 8, fB: -8, hd: -0.05 },
  lungeAct: { ...BB, crouch: 0.28, lean: 0.42, a1: 1.35, f1: 1.5, ga: 1.58, gp: 0.42, a2: -1.0, f2: -0.8, core: 1, edge: 1, fA: 14, fB: -12, hd: 0.1 },
  slamTell: { ...BB, crouch: 0.8, lean: 0.12, a1: 2.75, f1: 3.0, ga: 3.75, gp: 0.45, a2: 2.4, f2: 2.9, core: 1, edge: 1, hd: -0.1 },
  slamAir: { ...BB, crouch: 0.35, lean: 0.05, a1: 2.95, f1: 3.25, ga: 4.0, gp: 0.45, a2: 2.7, f2: 3.1, core: 1, edge: 1, hd: -0.15, fA: 4, fB: -4 },
  slamLand: { ...BB, crouch: 0.7, lean: 0.36, a1: 1.25, f1: 0.95, ga: 0.72, gp: 0.42, a2: 0.9, f2: 0.6, core: 1, edge: 0.6, hd: 0.25, fA: 10, fB: -10 },
  volleyTell: { ...BB, crouch: 0.15, lean: -0.12, a1: 0.25, f1: 0.9, a2: 2.75, f2: 3.0, halo: 1, core: 1, hd: -0.2 },
  sweepTell: { ...BB, crouch: 0.5, lean: -0.22, a1: -1.05, f1: -1.35, ga: -1.62, gp: 0.42, a2: -0.6, f2: -0.2, core: 1, edge: 1, fA: 9, fB: -9 },
  sweepAct: { ...BB, crouch: 0.55, lean: 0.25, a1: 1.3, f1: 1.65, ga: 1.95, gp: 0.42, a2: -0.8, f2: -0.6, core: 1, edge: 1, fA: 12, fB: -10 },
  pillarTell: { ...BB, crouch: 0.78, lean: 0.18, a1: 2.1, f1: 1.6, ga: 0.04, gp: 0.86, a2: 0.6, f2: 1.4, core: 1, edge: 0.5, hd: 0.2, fA: 6, fB: -8 },
  rainTell: { ...BB, crouch: 0.1, lean: -0.08, a1: 0.25, f1: 0.95, a2: 3.0, f2: 3.12, halo: 1, core: 1, hd: -0.3 },
  roar: { ...BB, crouch: 0.2, lean: -0.36, a1: 2.0, f1: 2.5, ga: 3.3, gp: 0.45, a2: -2.1, f2: -2.6, hd: -0.5, core: 1, fA: 8, fB: -8 },
  hurt: { ...BB, lean: -0.12, hd: -0.12, crouch: 0.05 },
  kneel: { ...BB, crouch: 1.15, lean: 0.5, hd: 0.65, a1: 0.9, f1: 0.35, ga: 0.1, gp: 0.75, a2: 0.4, f2: 0.6, core: 0.4, fA: 6, fB: -10 },
}

export { BB, drawWarden, armHand, bArm, bPauldron, bBrokenPauldron, bFoot, bSkirt, bBody, bHead, bHalo, drawTag, bGlaive, BA, B_POSE }
