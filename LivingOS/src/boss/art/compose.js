// Frame helpers: effect and glow layers, shadows, and the characters as sprites.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

import { P, PX, R, bay, blit, glowSprite, pixelize, renderSlot, slot } from './pixel.js'
import { drawRibbon, makeChain, stepChain } from './rig.js'
import { drawWanderer, wanderNeckWorld } from './wanderer.js'
import { drawWarden } from './warden.js'

// Effects are drawn smooth on two layers, then turned into pixels and laid on the frame:
// the soft layer dissolves in dots, the hard layer keeps crisp edges.
// A tracked layer nothing painted on is empty, so its pixel pass is skipped.
function flushFx(it) {
  for (const [L, mode] of [[it.soft, 'dither'], [it.hard, 'cut']]) {
    const g = L.g
    g.setTransform(1, 0, 0, 1, 0, 0)
    if (L.inked !== false) {
      pixelize(g, L.w, L.h, mode)
      it.F.drawImage(L.c, 0, 0)
      g.clearRect(0, 0, L.w, L.h)
      if (L.inked) L.inked = false
    }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    g.setTransform(1 / PX, 0, 0, 1 / PX, 0, 0)
  }
}
// Light is added last, in a few hard bands.
function flushGlow(it) {
  const g = it.glow.g
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, it.aw, it.ah)
  g.globalCompositeOperation = 'lighter'
  for (const q of it.G) {
    g.globalAlpha = Math.min(1, q.a)
    g.drawImage(glowSprite(q.color), q.x - q.r, q.y - q.r, q.r * 2, q.r * 2)
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  pixelize(g, it.aw, it.ah, 'glow')
  it.F.globalCompositeOperation = 'lighter'
  it.F.drawImage(it.glow.c, 0, 0)
  it.F.globalCompositeOperation = 'source-over'
  it.G.length = 0
}
function pixShadow(it, wx, wy, halfW, k = 1) {
  const F = it.F
  const cx = Math.round(wx / PX)
  const cy = Math.round(wy / PX)
  const hw = Math.max(2, Math.round((halfW * k) / PX))
  F.fillStyle = R.ink[0]
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -hw; dx <= hw; dx++) {
      const e = (dx / (hw + 0.5)) ** 2 + (dy / 1.6) ** 2
      if (e > 1) continue
      if ((0.8 - e * 0.55) * k > bay(cx + dx, cy + dy)) F.fillRect(cx + dx, cy + dy, 1, 1)
    }
  }
}

// ============================================================ the characters as sprites
const PS = 1.4 // the Wanderer's size in the world
const BS = 1.2 // the Warden's
function wanderer(it, st, o) {
  const { x, y, p, t, dt } = o
  const face = o.face ?? 1
  const [nx, ny] = wanderNeckWorld(x, y, face, p, PS)
  if (!st.scarf) st.scarf = makeChain(9, 4.4 * PS)
  stepChain(st.scarf, nx, ny, dt, o.wind ?? -300, 0, t)
  const alpha = Math.round((o.alpha ?? 1) * 8) / 8
  if (alpha <= 0) return
  const sl = slot(it, st.name || 'w', 220, 170, 110, 128)
  const key = `${Math.floor(t * (o.fps || 12))}|${o.key || ''}|${alpha}|${o.flash ? 1 : 0}`
  renderSlot(
    sl,
    key,
    (g) => {
      g.translate(-x, -y)
      if (!o.hideScarf && !o.flash) drawRibbon(g, st.scarf, 4.2 * PS, Math.max(0.9 * PS, 1.3 * PX), P.day, P.dayDeep)
      drawWanderer(g, x, y, face, p, { scale: PS, time: t, smear: o.smear, tint: o.flash ? '#ffffff' : null })
    },
    { alpha, flash: o.flash, rimSide: o.rimSide || 0 },
  )
  blit(it, sl, x, y)
}
function ghost(it, name, x, y, p, a) {
  const sl = slot(it, name, 220, 170, 110, 128)
  const al = Math.max(0.125, Math.round(a * 8) / 8)
  renderSlot(sl, 'ghost' + al, (g) => drawWanderer(g, 0, 0, 1, p, { scale: PS, tint: P.dayDeep }), { alpha: al, rim: false, outline: false })
  blit(it, sl, x, y)
}
function warden(it, name, o) {
  const alpha = Math.round((o.alpha ?? 1) * 8) / 8
  if (alpha <= 0) return
  const lift = o.lift || 0
  const sl = slot(it, name, 460, 420, 230, 360)
  const key = `${Math.floor(o.t * (o.fps || 12))}|${o.phase || 1}|${o.key || ''}|${alpha}|${o.flash ? 1 : 0}`
  renderSlot(
    sl,
    key,
    (g) => drawWarden(g, 0, 0, o.face ?? 1, o.p, { phase: o.phase || 1, time: o.t, scale: BS, lift, tint: o.flash ? '#ffffff' : null }),
    { alpha, flash: o.flash, rimSide: o.rimSide || 0 },
  )
  blit(it, sl, o.x, o.y - lift)
}

export { flushFx, flushGlow, pixShadow, PS, BS, wanderer, ghost, warden }
