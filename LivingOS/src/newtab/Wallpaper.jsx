import { useEffect, useLayoutEffect, useState } from 'react'
import { bootWall, builtinSrc, lookVars, normalizeLook, wallKey, wallpaperChoice } from '../shared/wallpaper.js'
import { loadUpload } from '../ui/wallStore.js'

// The photo and its look, kept for public/wall-boot.js (same name there) to put up in the next tab's first frame.
const BOOT_KEY = 'livingos:wall'

function readBoot() {
  try {
    return JSON.parse(localStorage.getItem(BOOT_KEY))
  } catch {
    return null
  }
}

// Every tab opens with this already kept, and an upload can be a megabyte: write only what's changed.
function keepBoot(entry) {
  try {
    const text = entry && JSON.stringify(entry)
    if (localStorage.getItem(BOOT_KEY) === text) return
    if (text) localStorage.setItem(BOOT_KEY, text)
    else localStorage.removeItem(BOOT_KEY)
  } catch {
    // Too big to keep (a very large upload): the next tab loads it the slow way rather than show an old one.
    try {
      localStorage.removeItem(BOOT_KEY)
    } catch {
      // localStorage is unavailable: every tab loads the photo the slow way.
    }
  }
}

const readAsDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

// Your upload from IndexedDB, as a data: URL so the same text can be kept for wall-boot.js; a tab that
// opened with it already up takes it from there. `missing` means "upload" is chosen but nothing is stored.
function useUploadSrc(key) {
  const [upload, setUpload] = useState(() => {
    const boot = key && readBoot()
    return boot?.key === key ? { key, src: boot.image, missing: false } : null
  })
  const have = upload?.key

  useEffect(() => {
    if (!key || have === key) return
    let cancelled = false
    loadUpload()
      .then((blob) => blob && readAsDataUrl(blob))
      .then((src) => !cancelled && setUpload({ key, src: src || null, missing: !src }))
      .catch(() => !cancelled && setUpload({ key, src: null, missing: true }))
    return () => {
      cancelled = true
    }
  }, [key, have])

  return key && have === key ? upload : { src: null, missing: false }
}

// The photo lives on <html>, where wall-boot.js put the last one up before this script loaded.
function useHtmlWall(walled, src, vars) {
  const varsKey = JSON.stringify(vars)

  // The class and the look, set before the browser paints this render.
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!walled) {
      root.classList.remove('walled')
      return
    }
    for (const [name, value] of Object.entries(JSON.parse(varsKey))) root.style.setProperty(name, value)
    root.classList.add('walled')
    return () => root.classList.remove('walled')
  }, [walled, varsKey])

  // A new photo goes up once it's decoded, so the one before stays until then instead of a black gap.
  useEffect(() => {
    if (!src) return
    const root = document.documentElement
    const value = `url("${src}")`
    if (root.style.getPropertyValue('--wall-image') === value) return
    let cancelled = false
    const img = new Image()
    img.src = src
    img
      .decode()
      .catch(() => {})
      .then(() => !cancelled && root.style.setProperty('--wall-image', value))
    return () => {
      cancelled = true
    }
  }, [src])
}

// The photo behind the new tab: puts it up, and keeps it for the next tab. `preview` is the look while a
// slider is being dragged. Returns whether a photo is showing, for the glass, and the look in force.
export function useWallpaper(ntp, preview) {
  const choice = wallpaperChoice(ntp.wallpaper)
  const upload = useUploadSrc(choice === 'upload' ? wallKey(ntp) : null)
  const { src, missing } = choice === 'upload' ? upload : { src: builtinSrc(choice), missing: false }
  const walled = choice !== 'none' && !missing
  const look = { ...normalizeLook(ntp), ...preview }
  useHtmlWall(walled, src, lookVars(look))

  const kept = bootWall(ntp, src)
  const keptVars = kept && JSON.stringify(kept.vars)
  useEffect(() => {
    keepBoot(kept)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kept?.key, kept?.image, keptVars])

  return { walled, look }
}

// Edge bending for the glass: a displacement map that pushes the backdrop inward near each edge,
// like light through the rim of a lens. Red moves pixels sideways, green up and down; mid-grey stays put.
const ramp = (dir, channel) => {
  const c = (v) => (channel === 'r' ? `rgb(${v},0,0)` : `rgb(0,${v},0)`)
  const [x2, y2] = dir === 'x' ? [1, 0] : [0, 1]
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' preserveAspectRatio='none'><linearGradient id='g' x1='0' y1='0' x2='${x2}' y2='${y2}'><stop offset='0' stop-color='${c(255)}'/><stop offset='0.035' stop-color='${c(190)}'/><stop offset='0.09' stop-color='${c(128)}'/><stop offset='0.91' stop-color='${c(128)}'/><stop offset='0.965' stop-color='${c(66)}'/><stop offset='1' stop-color='${c(0)}'/></linearGradient><rect width='100' height='100' fill='url(#g)'/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
const MAP_X = ramp('x', 'r')
const MAP_Y = ramp('y', 'g')

// The filter "Bend edges" puts on the glass (url(#lg-bend) in wallpaper.css).
export function GlassDefs() {
  return (
    <svg className="wall-defs" width="0" height="0" focusable="false" aria-hidden="true">
      <filter id="lg-bend" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage href={MAP_X} preserveAspectRatio="none" result="mx" />
        <feImage href={MAP_Y} preserveAspectRatio="none" result="my" />
        <feComposite in="mx" in2="my" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="20" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}
