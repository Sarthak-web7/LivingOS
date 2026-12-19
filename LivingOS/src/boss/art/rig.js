// Poses, the scarf chain and particles.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

import { E, P, PAL, PX, R, TAU, artDot, artLine, clamp, glow, lerp, rgb, rgba, snap } from './pixel.js'

// ============================================================ poses
// An animation is a list of [time, pose overrides, easing into this key].
function anim(base, keys, loop = false) {
  return { loop, dur: keys[keys.length - 1][0], keys: keys.map(([t, p, e]) => ({ t, p: { ...base, ...p }, e: e || E.io })) }
}
function poseAt(a, t) {
  const tt = a.loop ? ((t % a.dur) + a.dur) % a.dur : clamp(t, 0, a.dur)
  const k = a.keys
  let i = 0
  while (i < k.length - 2 && tt >= k[i + 1].t) i++
  const A = k[i]
  const B = k[Math.min(i + 1, k.length - 1)]
  const u = B.t > A.t ? clamp((tt - A.t) / (B.t - A.t), 0, 1) : 1
  const e = B.e(u)
  const out = {}
  for (const key in A.p) out[key] = lerp(A.p[key], B.p[key], e)
  return out
}
function mixPose(a, b, u) {
  const o = {}
  for (const k in a) o[k] = lerp(a[k], b[k], u)
  return o
}

// ============================================================ chains (the scarf)
function makeChain(n, seg) {
  return { n, seg, pts: Array.from({ length: n }, () => ({ x: 0, y: 0, px: 0, py: 0 })), init: false }
}
function stepChain(ch, ax, ay, dt, wx = 0, wy = 0, time = 0) {
  const p = ch.pts
  if (!ch.init) {
    p.forEach((q, i) => {
      q.x = q.px = ax - i * ch.seg
      q.y = q.py = ay + i * 0.5
    })
    ch.init = true
  }
  p[0].x = p[0].px = ax
  p[0].y = p[0].py = ay
  const d2 = dt * dt
  for (let i = 1; i < p.length; i++) {
    const q = p[i]
    const vx = (q.x - q.px) * 0.9
    const vy = (q.y - q.py) * 0.9
    q.px = q.x
    q.py = q.y
    const flutter = Math.sin(time * 9 + i * 0.9) * 260
    q.x += vx + (wx + flutter * 0.3) * d2
    q.y += vy + (wy + 230 + flutter * 0.5) * d2
  }
  for (let k = 0; k < 5; k++) {
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1]
      const b = p[i]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy) || 1
      const diff = (d - ch.seg) / d
      b.x -= dx * diff
      b.y -= dy * diff
    }
  }
}
function drawRibbon(ctx, ch, w0, w1, c0, c1) {
  const p = ch.pts
  const left = []
  const right = []
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)]
    const b = p[Math.min(p.length - 1, i + 1)]
    let nx = -(b.y - a.y)
    let ny = b.x - a.x
    const d = Math.hypot(nx, ny) || 1
    nx /= d
    ny /= d
    const w = lerp(w0, w1, i / (p.length - 1)) / 2
    left.push([p[i].x + nx * w, p[i].y + ny * w])
    right.push([p[i].x - nx * w, p[i].y - ny * w])
  }
  const g = ctx.createLinearGradient(p[0].x, p[0].y, p[p.length - 1].x, p[p.length - 1].y)
  g.addColorStop(0, c0)
  g.addColorStop(1, c1)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(left[0][0], left[0][1])
  for (let i = 1; i < left.length; i++) {
    const [x0, y0] = left[i - 1]
    const [x1, y1] = left[i]
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
  }
  ctx.lineTo(...left[left.length - 1])
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1])
  ctx.closePath()
  ctx.fill()
}

// ============================================================ particles
// Soft things (dust, steam, rings) dissolve in a dot pattern; hard things (sparks, debris) stay crisp.
function makeFx() {
  const list = []
  return {
    list,
    add(p) {
      list.push({ life: 0.5, max: p.life ?? 0.5, vx: 0, vy: 0, g: 0, drag: 1, size: 2, rot: 0, vr: 0, ...p })
    },
    step(dt) {
      for (const p of list) {
        p.life -= dt
        p.vy += p.g * dt
        p.vx *= Math.pow(p.drag, dt * 60)
        p.vy *= Math.pow(p.drag, dt * 60)
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.vr * dt
      }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].life <= 0) list.splice(i, 1)
    },
    draw(it) {
      for (const p of list) FXDRAW[p.kind](it, p, clamp(p.life / p.max, 0, 1))
    },
  }
}
const FXDRAW = {
  dust(it, p, k) {
    const c = it.S
    c.fillStyle = rgba(R.stone[5], 0.55 * k)
    c.beginPath()
    c.arc(p.x, p.y, p.size * (1.8 - k), 0, TAU)
    c.fill()
  },
  spark(it, p, k) {
    const s = 0.012 + 0.022 * k
    artLine(it.H, p.x, p.y, p.x - p.vx * s, p.y - p.vy * s, k > 0.5 ? p.color : PAL[PAL[snap(...rgb(p.color))].dn].hex)
  },
  ember(it, p, k) {
    glow(it.H, p.x, p.y, p.size * 5, p.color, 0.5 * k)
    artDot(it.H, p.x, p.y, p.color === P.rose ? P.roseHot : P.amberHot)
  },
  mote(it, p, k) {
    glow(it.H, p.x, p.y, p.size * 6, P.day, 0.7 * k)
    artDot(it.H, p.x, p.y, k > 0.5 ? P.dayHot : P.day)
  },
  debris(it, p, k) {
    const c = it.H
    const s = Math.max(PX * 0.8, p.size * (0.45 + 0.55 * k))
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.rot)
    c.fillStyle = p.color || P.stone3
    c.beginPath()
    c.moveTo(-s, -s * 0.6)
    c.lineTo(s * 0.8, -s)
    c.lineTo(s, s * 0.7)
    c.lineTo(-s * 0.5, s)
    c.closePath()
    c.fill()
    c.restore()
  },
  paper(it, p, k) {
    if (k < 0.15) return
    const c = it.H
    const s = Math.max(PX * 0.7, p.size)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.rot)
    c.fillStyle = P.paper
    c.fillRect(-s, -s * 0.6, s * 2, s * 1.2)
    c.restore()
  },
  steam(it, p, k) {
    const c = it.S
    c.fillStyle = rgba(R.haze[2], 0.4 * k)
    c.beginPath()
    c.arc(p.x, p.y, p.size * (2.4 - k * 1.4), 0, TAU)
    c.fill()
  },
  ring(it, p, k) {
    const c = it.S
    c.strokeStyle = rgba(p.color, 0.85 * k)
    c.lineWidth = Math.max(1 + 5 * k, PX * 1.2)
    c.beginPath()
    c.ellipse(p.x, p.y, p.size * (1 - k) + 6, (p.size * (1 - k) + 6) * (p.flat ?? 1), 0, 0, TAU)
    c.stroke()
  },
}

export { anim, poseAt, mixPose, makeChain, stepChain, drawRibbon, makeFx, FXDRAW }
