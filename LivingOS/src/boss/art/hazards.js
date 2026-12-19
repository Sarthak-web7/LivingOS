// Hazards, drawn on the effect layers in world units.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

import { E, P, PX, TAU, clamp, glow, rgba } from './pixel.js'
import { drawTag } from './warden.js'

// ============================================================ hazards (world units, drawn on the effect layers)
function drawWave(ctx, x, y, dir, t, s = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir * s, s)
  glow(ctx, 0, -2, 40, P.rose, 0.55)
  const f = Math.sin(t * 40) * 1.5
  ctx.beginPath()
  ctx.moveTo(-12, 0)
  ctx.bezierCurveTo(-13, -12, -6, -22, 4 + f, -30)
  ctx.bezierCurveTo(1, -18, 9, -10, 12, 0)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, -30, 0, 0)
  g.addColorStop(0, rgba(P.rose, 0.15))
  g.addColorStop(0.45, P.rose)
  g.addColorStop(1, P.roseDeep)
  ctx.fillStyle = g
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-5, 0)
  ctx.bezierCurveTo(-5, -8, -1, -14, 3 + f, -19)
  ctx.bezierCurveTo(2, -11, 6, -6, 6, 0)
  ctx.closePath()
  ctx.fillStyle = P.roseHot
  ctx.fill()
  ctx.restore()
}
function drawPillar(ctx, x, w, floor, state, k, t) {
  const cx = x + w / 2
  if (state === 'warn') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 26)
    ctx.fillStyle = rgba(P.rose, 0.1 + 0.08 * pulse)
    ctx.fillRect(x, floor - 210, w, 210)
    ctx.strokeStyle = rgba(P.rose, 0.6 + 0.4 * pulse)
    ctx.lineWidth = Math.max(1.6, PX * 1.1)
    ctx.beginPath()
    ctx.ellipse(cx, floor - 1, w / 2 + 4, 4.5, 0, 0, TAU)
    ctx.stroke()
    glow(ctx, cx, floor - 2, w, P.rose, 0.3 + 0.3 * pulse)
    // a seal on the floor that fills in as the strike comes
    ctx.fillStyle = P.rose
    ctx.fillRect(x, floor - 3, w * k, Math.max(3, PX))
    return
  }
  const h = 210 * E.snap(clamp(k * 6, 0, 1))
  const fade = clamp((1 - k) * 3, 0, 1)
  glow(ctx, cx, floor - h / 2, h * 0.65, P.rose, 0.5 * fade)
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, rgba(P.rose, 0.15 * fade))
  g.addColorStop(0.2, rgba(P.rose, 0.9 * fade))
  g.addColorStop(0.5, rgba(P.roseHot, fade))
  g.addColorStop(0.8, rgba(P.rose, 0.9 * fade))
  g.addColorStop(1, rgba(P.rose, 0.15 * fade))
  ctx.fillStyle = g
  ctx.fillRect(x + 3, floor - h, w - 6, h)
  ctx.fillStyle = rgba('#FFFFFF', fade)
  ctx.fillRect(cx - 2, floor - h, Math.max(4, PX), h)
  ctx.strokeStyle = rgba(P.rose, 0.85 * fade)
  ctx.lineWidth = Math.max(1.5, PX)
  for (let i = 0; i < 3; i++) {
    const yy = floor - h * (0.25 + i * 0.28) + Math.sin(t * 10 + i) * 4
    ctx.beginPath()
    ctx.ellipse(cx, yy, w / 2 + 2, 3, 0, 0, TAU)
    ctx.stroke()
  }
}
function drawMarker(ctx, x, w, floor, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 30)
  ctx.strokeStyle = rgba(P.rose, 0.55 + 0.45 * pulse)
  ctx.lineWidth = Math.max(2, PX * 1.1)
  ctx.beginPath()
  ctx.ellipse(x, floor - 1, w / 2, 5, 0, 0, TAU)
  ctx.stroke()
  ctx.fillStyle = rgba(P.rose, 0.16 + 0.12 * pulse)
  ctx.fill()
  glow(ctx, x, floor, w * 0.7, P.rose, 0.35 * pulse)
}
function drawRainWarn(ctx, x, floor, t, k) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 24)
  ctx.save()
  ctx.setLineDash([6, 7])
  ctx.lineDashOffset = -t * 60
  ctx.strokeStyle = rgba(P.rose, 0.5 + 0.4 * pulse)
  ctx.lineWidth = Math.max(1.2, PX * 1.05)
  ctx.beginPath()
  ctx.moveTo(x, 8)
  ctx.lineTo(x, floor)
  ctx.stroke()
  ctx.restore()
  drawTag(ctx, x, 14, 0, 1.4 * (0.6 + 0.4 * k), k, null, PX)
}

export { drawWave, drawPillar, drawMarker, drawRainWarn }
