// The new tab's wallpaper: the built-in photos, the look sliders, and how uploads shrink. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withNtpDefaults } from './ntp.js'
import {
  bootWall,
  builtinSrc,
  fitWithin,
  LOOK_DEFAULTS,
  LOOK_RANGES,
  lookVars,
  normalizeLook,
  thumbSrc,
  wallKey,
  WALLPAPER_GROUPS,
  wallpaperAfter,
  wallpaperChoice,
  WALLPAPERS,
} from './wallpaper.js'

test('33 built-ins with unique ids, names, photographers and Unsplash pages', () => {
  assert.equal(WALLPAPERS.length, 33)
  assert.equal(new Set(WALLPAPERS.map((w) => w.id)).size, 33)
  assert.equal(new Set(WALLPAPERS.map((w) => w.name)).size, 33)
  for (const w of WALLPAPERS) {
    assert.ok(w.name && w.by, `${w.id} has a name and a photographer`)
    assert.match(w.page, /^https:\/\/unsplash\.com\/photos\//)
  }
})

test('every built-in sits in a group, and every group has some', () => {
  const groups = WALLPAPER_GROUPS.map((g) => g.id)
  assert.deepEqual(groups, ['nature', 'city', 'abstract'])
  for (const w of WALLPAPERS) assert.ok(groups.includes(w.group), `${w.id} is in a known group`)
  for (const g of WALLPAPER_GROUPS) {
    assert.ok(g.name, `${g.id} has a name`)
    assert.ok(WALLPAPERS.some((w) => w.group === g.id), `${g.id} has photos`)
  }
})

test('the retired photos are gone, so a saved choice of one falls back to none', () => {
  for (const id of ['joshua-tree', 'foggy-beach', 'monument-valley']) assert.equal(wallpaperChoice(id), 'none')
})

test('the choice is none, upload or a known built-in', () => {
  assert.equal(wallpaperChoice('moon-wave'), 'moon-wave')
  assert.equal(wallpaperChoice('upload'), 'upload')
  assert.equal(wallpaperChoice('nope'), 'none')
  assert.equal(wallpaperChoice(undefined), 'none')
  assert.equal(wallpaperChoice(42), 'none')
})

test('defaults sit inside their ranges', () => {
  for (const [key, [min, max]] of Object.entries(LOOK_RANGES)) {
    assert.ok(LOOK_DEFAULTS[key] >= min && LOOK_DEFAULTS[key] <= max, `${key} default in range`)
  }
  assert.equal(typeof LOOK_DEFAULTS.bend, 'boolean')
})

test('look values are clamped and junk falls back to defaults', () => {
  assert.deepEqual(normalizeLook({ dim: 2, blur: -5, frost: 'x', tint: NaN, bend: 'yes' }), {
    dim: 0.8,
    blur: 0,
    frost: LOOK_DEFAULTS.frost,
    tint: LOOK_DEFAULTS.tint,
    bend: LOOK_DEFAULTS.bend,
  })
  assert.deepEqual(normalizeLook({}), LOOK_DEFAULTS)
})

test('built-in files live under /wallpapers', () => {
  assert.equal(builtinSrc('ocean-wave'), '/wallpapers/ocean-wave.avif')
  assert.equal(thumbSrc('ocean-wave'), '/wallpapers/ocean-wave-thumb.avif')
  for (const id of ['upload', 'nope']) {
    assert.equal(builtinSrc(id), null)
    assert.equal(thumbSrc(id), null)
  }
})

test('uploads only shrink, keeping their shape', () => {
  assert.deepEqual(fitWithin(6000, 4000), { width: 2560, height: 1707 })
  assert.deepEqual(fitWithin(5120, 2880), { width: 2560, height: 1440 })
  assert.deepEqual(fitWithin(1920, 1080), { width: 1920, height: 1080 })
  assert.deepEqual(fitWithin(3000, 6000), { width: 2560, height: 5120 })
})

test('the look becomes CSS variables', () => {
  assert.deepEqual(lookVars({ dim: 0.45, blur: 6, frost: 30, tint: 0, bend: false }), {
    '--wall-dim': '0.45',
    '--wall-blur': '6px',
    '--glass-frost': '30px',
    '--glass-tint': '0',
  })
})

test('new-tab prefs start with no wallpaper and the default look', () => {
  const ntp = withNtpDefaults({})
  assert.equal(ntp.wallpaper, 'none')
  assert.equal(ntp.uploadedAt, 0)
  for (const [key, value] of Object.entries(LOOK_DEFAULTS)) assert.equal(ntp[key], value, key)
})

test('each picture has its own key: a new upload is a new picture', () => {
  assert.equal(wallKey({ wallpaper: 'moon-wave' }), 'moon-wave')
  assert.equal(wallKey({ wallpaper: 'upload', uploadedAt: 123 }), 'upload:123')
  assert.equal(wallKey({ wallpaper: 'gone' }), 'none')
})

test('the next tab gets the photo and the saved look to put up before its script runs', () => {
  const ntp = withNtpDefaults({ wallpaper: 'moon-wave', dim: 0.5, blur: 99 })
  assert.deepEqual(bootWall(ntp, '/wallpapers/moon-wave.avif'), {
    key: 'moon-wave',
    image: '/wallpapers/moon-wave.avif',
    vars: { '--wall-dim': '0.5', '--wall-blur': '20px', '--glass-frost': '24px', '--glass-tint': '0.6' },
  })
})

test('nothing is kept for the next tab without a photo to show', () => {
  assert.equal(bootWall(withNtpDefaults({}), null), null)
  assert.equal(bootWall(withNtpDefaults({ wallpaper: 'none' }), '/wallpapers/moon-wave.avif'), null)
  assert.equal(bootWall(withNtpDefaults({ wallpaper: 'upload', uploadedAt: 5 }), null), null) // still loading, or gone
})

test('the next wallpaper goes through the built-ins and round again', () => {
  const ids = WALLPAPERS.map((w) => w.id)
  assert.equal(wallpaperAfter('none').id, ids[0])
  assert.equal(wallpaperAfter('upload').id, ids[0])
  assert.equal(wallpaperAfter(ids[0]).id, ids[1])
  assert.equal(wallpaperAfter(ids.at(-1)).id, ids[0])
})
