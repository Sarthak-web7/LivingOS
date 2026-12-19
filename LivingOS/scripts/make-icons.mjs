// Draws the LivingOS icon (the Day Line: a line with a "now" dot) as PNGs.
// No dependencies: pixels are drawn by hand and encoded with node:zlib.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const INK = [11, 11, 12]
const LINE = [38, 38, 43]
const PAPER = [237, 237, 237]
const DAYLIGHT = [157, 189, 255]

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// Shape test in unit coordinates (0..1). Returns a color or null.
function shade(x, y) {
  const r = 0.22
  const inRounded = (() => {
    const cx = Math.min(Math.max(x, r), 1 - r)
    const cy = Math.min(Math.max(y, r), 1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
  })()
  if (!inRounded) return null
  const dot = { x: 0.62, y: 0.5, r: 0.1 }
  if ((x - dot.x) ** 2 + (y - dot.y) ** 2 <= dot.r ** 2) return DAYLIGHT
  const t = 0.045
  if (Math.abs(y - 0.5) <= t && x >= 0.2 && x <= 0.8) return x < dot.x ? PAPER : LINE
  return INK
}

function draw(size) {
  const ss = 4
  const out = Buffer.alloc(size * size * 4)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = shade((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size)
          if (c) { r += c[0]; g += c[1]; b += c[2]; a += 1 }
        }
      }
      const i = (py * size + px) * 4
      out[i] = a ? Math.round(r / a) : 0
      out[i + 1] = a ? Math.round(g / a) : 0
      out[i + 2] = a ? Math.round(b / a) : 0
      out[i + 3] = Math.round((a / (ss * ss)) * 255)
    }
  }
  return png(size, out)
}

const dir = resolve(import.meta.dirname, '../public/icons')
mkdirSync(dir, { recursive: true })
for (const size of [16, 32, 48, 128]) writeFileSync(resolve(dir, `icon${size}.png`), draw(size))
console.log('icons written to', dir)
