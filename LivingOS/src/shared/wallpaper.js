// The new tab's wallpaper: which photo sits behind it, and how the photo and the glass panels look.
// Built-ins ship with the extension (Unsplash License); an upload lives in IndexedDB (src/ui/wallStore.js).
// Mostly dark and misty, so the dashboard reads on top of them.

export const WALLPAPER_GROUPS = [
  { id: 'nature', name: 'Nature' },
  { id: 'city', name: 'City' },
  { id: 'abstract', name: 'Abstract' },
]

const photo = (group, id, name, by, slug) => ({ id, group, name, by, page: `https://unsplash.com/photos/${slug}` })

export const WALLPAPERS = [
  photo('nature', 'sintra-forest', 'Sintra forest', 'Daniel Angele', 'gKYrC6ozs6A'),
  photo('nature', 'misty-woods', 'Misty woods', 'Derek Davalos', 'IeyOQ-cuyko'),
  photo('nature', 'moss-forest', 'Moss forest', 'Masaaki Komori', 'hFH1bK2CYSE'),
  photo('nature', 'rainforest-mist', 'Rainforest mist', 'Christina Victoria Craft', 'bjVoK4pDMj4'),
  photo('nature', 'jungle-valley', 'Misty jungle valley', 'Ambati Cherubim', 'Bn4NbqOpvFk'),
  photo('nature', 'rainy-ferns', 'Ferns in the rain', 'Alexandra', '6HE9J1q1FUk'),
  photo('nature', 'pines-in-mist', 'Pines in mist', 'Dan Otis', 'OYFHT4X5isg'),
  photo('nature', 'dark-pines', 'Dark pines', 'Marek Bukovan', '1SSWlA7JeAA'),
  photo('nature', 'forest-path', 'Foggy forest path', 'Marek Szturc', '4CDdd1RCt6w'),
  photo('nature', 'mountain-haze', 'Mountain haze', 'Fabrizio Conti', '9CfajiGQL0o'),
  photo('nature', 'ocean-wave', 'Ocean wave', 'Tim Marshall', 'qKlD2QlK-CY'),
  photo('nature', 'moon-wave', 'Moon over a wave', 'Garrett Schmid', 'HMnWtsGsUMg'),
  photo('nature', 'black-water', 'Black water', 'Jack B', 'o1radglopDA'),
  photo('nature', 'black-sand', 'Black sand shore', 'Jeremy Bishop', 'DFJahLoBHK4'),
  photo('city', 'foggy-towers', 'Foggy towers', 'Caroline Ross', '16M_QXEDjio'),
  photo('city', 'grey-city', 'Grey city', 'B.T. Dansby', 'hhjlQb8KGeE'),
  photo('city', 'teal-skyline', 'Teal skyline', 'Ivan Cheremisin', 'p6aN1YXZ1Vc'),
  photo('city', 'headlights', 'Headlights in fog', 'Jaykumar Bherwani', 'v7C3ij43wtU'),
  photo('city', 'wet-street', 'Wet night street', 'Tudor Croitoru', 'R9wiKs0USP8'),
  photo('city', 'amber-fog', 'Amber fog', 'Dawid Tkocz', '6x_8PNzB_z0'),
  photo('city', 'night-park', 'Park at night', '67street. art', 'RVLTS6zdcZo'),
  photo('city', 'streetlights', 'Streetlights', 'Marvin Zettl', 'X2QoecwW9vQ'),
  photo('city', 'foggy-platform', 'Foggy platform', 'Saa R', '3KAd8dU42mM'),
  photo('city', 'rain-on-glass', 'Rain on glass', 'masahiro miyagi', 'AHR-X0DusKo'),
  photo('abstract', 'teal-silk', 'Teal silk', 'Pawel Czerwinski', 'V558Lx_ji6I'),
  photo('abstract', 'blue-orbit', 'Blue orbit', 'Christian Boragine', 'iY5PkjEra88'),
  photo('abstract', 'black-ribbons', 'Black ribbons', 'Andrew Kliatskyi', '7og8GybWcZw'),
  photo('abstract', 'violet-wave', 'Violet wave', 'Pawel Czerwinski', 'ZkzobNDayXo'),
  photo('abstract', 'amber-curves', 'Amber curves', 'Pawel Czerwinski', 'Li56AhRlcI8'),
  photo('abstract', 'blue-fluid', 'Blue fluid', 'Pawel Czerwinski', 'IcOg3D9yh0o'),
  photo('abstract', 'violet-grain', 'Violet grain', 'MagicPattern', '8h_tctpq4h0'),
  photo('abstract', 'ember', 'Ember', 'Mohammed Kara', 'Uqkdpahs-ew'),
  photo('abstract', 'smoke', 'Smoke', 'CHUTTERSNAP', 'Bo5n-c70hfs'),
]

// Dim and tint are fractions (0.3 = 30%); blur and frost are pixels.
export const LOOK_RANGES = { dim: [0, 0.8], blur: [0, 20], frost: [0, 40], tint: [0, 0.7] }
// Defaults tuned so every text passes WCAG contrast on all the built-ins and a bright fog photo.
// Bend edges starts off: it roughly tripled frame time while scrolling the schedule.
export const LOOK_DEFAULTS = { dim: 0.3, blur: 0, frost: 24, tint: 0.6, bend: false }

export const MAX_UPLOAD_WIDTH = 2560

const known = (id) => WALLPAPERS.some((w) => w.id === id)

export function wallpaperChoice(value) {
  if (value === 'upload' || known(value)) return value
  return 'none'
}

// The built-in after `value`, round to the first again; the first when it's none of them.
export function wallpaperAfter(value) {
  const at = WALLPAPERS.findIndex((w) => w.id === value)
  return WALLPAPERS[(at + 1) % WALLPAPERS.length]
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

// AVIF: it keeps the texture in dark shadows and the smooth gradients that WebP smears or bands.
export const builtinSrc = (id) => (known(id) ? `/wallpapers/${id}.avif` : null)
export const thumbSrc = (id) => (known(id) ? `/wallpapers/${id}-thumb.avif` : null)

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
