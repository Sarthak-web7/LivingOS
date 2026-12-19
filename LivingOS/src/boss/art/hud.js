// Health pips, the boss bar, the timer and the intro card.
// Ported from the approved boss-fight mockup; drawing code is unchanged.

import { INK, R, bay, diamond, newLayer, pbuf } from './pixel.js'
import { drawText } from './font.js'

// ============================================================ HUD
function drawHud(it, o) {
  const F = it.F
  const W = it.aw
  const m = 8
  // your hits left: three diamonds
  for (let i = 0; i < 3; i++) {
    const cx = m + 4 + i * 10
    const cy = m + 4
    diamond(F, cx, cy, 4, R.ink[0])
    if (i < o.hp) {
      diamond(F, cx, cy, 3, R.day[3])
      F.fillStyle = R.day[4]
      F.fillRect(cx - 1, cy - 1, 1, 1)
      F.fillStyle = R.day[5]
      F.fillRect(cx, cy, 1, 1)
    } else {
      diamond(F, cx, cy, 3, R.stone[5])
      diamond(F, cx, cy, 2, R.ink[0])
    }
  }
  const x0 = m + 36
  const x1 = W - m - 30
  drawText(F, o.name.toUpperCase(), x0, m, R.bone[3], 1, 1, 'left', R.ink[0])
  const by = m + 10
  const len = x1 - x0
  F.fillStyle = R.ink[0]
  F.fillRect(x0 - 1, by - 1, len + 2, 5)
  F.fillStyle = R.stone[2]
  F.fillRect(x0, by, len, 3)
  const fill = Math.round(len * o.boss)
  F.fillStyle = o.phase === 1 ? R.bone[2] : R.rose[3]
  F.fillRect(x0, by, fill, 3)
  F.fillStyle = o.phase === 1 ? R.bone[4] : R.rose[4]
  F.fillRect(x0, by, fill, 1)
  drawText(F, ['', 'PHASE I', 'PHASE II', 'PHASE III'][o.phase], x1, by + 7, R.stone[6], 1, 1, 'right', R.ink[0])
  drawText(F, o.time, W - m, m, R.stone[6], 1, 1, 'right', R.ink[0])
}
function ditherLayer(it, key, test) {
  if (!it.cache[key]) {
    const L = newLayer(it.aw, it.ah)
    const b = pbuf(L)
    for (let y = 0; y < it.ah; y++) for (let x = 0; x < it.aw; x++) if (test(x, y)) b.set(x, y, INK)
    b.put()
    it.cache[key] = L
  }
  return it.cache[key].c
}
function drawIntro(it, k, name, sub) {
  if (k <= 0) return
  const F = it.F
  const W = it.aw
  const H = it.ah
  const lv = Math.round(k * 8) / 8
  const cy = Math.round(H * 0.74)
  const half = 26
  F.drawImage(ditherLayer(it, 'dim' + lv, (x, y) => lv * 0.4 > bay(x, y)), 0, 0)
  F.drawImage(ditherLayer(it, 'band' + lv, (x, y) => lv * 0.95 * Math.max(0, 1 - ((y - cy) / half) ** 2) > bay(x, y)), 0, 0)
  if (k < 0.35) return
  drawText(F, sub.toUpperCase().split('').join(' '), W / 2, cy - 15, R.stone[6], 1, 1, 'center')
  drawText(F, name.toUpperCase(), W / 2, cy - 5, R.bone[3], 2, 1, 'center', R.ink[0])
  F.fillStyle = R.bone[1]
  for (let x = -64; x <= 64; x++) if (1 - Math.abs(x) / 64 > bay(x + 64, 1)) F.fillRect(Math.round(W / 2) + x, cy + 14, 1, 1)
}

export { drawHud, ditherLayer, drawIntro }
