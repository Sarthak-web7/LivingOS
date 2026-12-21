// The new tab's wallpaper: which photo sits behind it, and how the photo and the glass panels look.
// Built-ins ship with the extension (Unsplash License); an upload lives in IndexedDB (src/ui/wallStore.js).

export const WALLPAPERS = [
  { id: 'joshua-tree', name: 'Joshua Tree', by: 'Wallace Henry', page: 'https://unsplash.com/photos/7Jkp4or_J68' },
  { id: 'foggy-beach', name: 'Foggy beach', by: 'Inc inductgroup', page: 'https://unsplash.com/photos/Gh4OK9XYXXQ' },
  { id: 'moon-wave', name: 'Moon over a wave', by: 'Garrett Schmid', page: 'https://unsplash.com/photos/HMnWtsGsUMg' },
  { id: 'sintra-forest', name: 'Sintra forest', by: 'Daniel Angele', page: 'https://unsplash.com/photos/gKYrC6ozs6A' },
  { id: 'ocean-wave', name: 'Ocean wave', by: 'Tim Marshall', page: 'https://unsplash.com/photos/qKlD2QlK-CY' },
  { id: 'monument-valley', name: 'Monument Valley', by: 'Joseph Corl', page: 'https://unsplash.com/photos/rExvwnPLG8w' },
]

// Dim and tint are fractions (0.3 = 30%); blur and frost are pixels.
export const LOOK_RANGES = { dim: [0, 0.8], blur: [0, 20], frost: [0, 40], tint: [0, 0.7] }
// Defaults tuned so every text passes WCAG contrast on all six built-ins and a bright fog photo.
// Bend edges starts off: it roughly tripled frame time while scrolling the schedule.
export const LOOK_DEFAULTS = { dim: 0.3, blur: 0, frost: 24, tint: 0.6, bend: false }

export const MAX_UPLOAD_WIDTH = 2560

const known = (id) => WALLPAPERS.some((w) => w.id === id)

export function wallpaperChoice(value) {
  if (value === 'upload' || known(value)) return value
  return 'none'
}

export function normalizeLook(ntp = {}) {
  const look = {}
  for (const [key, [min, max]] of Object.entries(LOOK_RANGES)) {
    const v = ntp[key]
    look[key] = typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, min), max) : LOOK_DEFAULTS[key]
  }
  look.bend = typeof ntp.bend === 'boolean' ? ntp.bend : LOOK_DEFAULTS.bend
  return look
}

export const builtinSrc = (id) => (known(id) ? `/wallpapers/${id}.webp` : null)
export const thumbSrc = (id) => (known(id) ? `/wallpapers/${id}-thumb.webp` : null)

export function fitWithin(width, height, maxW = MAX_UPLOAD_WIDTH) {
  if (width <= maxW) return { width, height }
  return { width: maxW, height: Math.round((height * maxW) / width) }
}

export function lookVars(look) {
  return {
    '--wall-dim': String(look.dim),
    '--wall-blur': `${look.blur}px`,
    '--glass-frost': `${look.frost}px`,
    '--glass-tint': String(look.tint),
  }
}

// Which picture is up: a built-in's id, or your upload as of when it was saved. A new upload is a new picture.
export function wallKey(ntp) {
  const choice = wallpaperChoice(ntp.wallpaper)
  return choice === 'upload' ? `upload:${ntp.uploadedAt}` : choice
}

// What public/wall-boot.js puts up in the next new tab before its script runs: the picture and the
// saved look. Null with no photo to show, so a removed or missing one never comes back.
export function bootWall(ntp, src) {
  const key = wallKey(ntp)
  if (key === 'none' || !src) return null
  return { key, image: src, vars: lookVars(normalizeLook(ntp)) }
}
