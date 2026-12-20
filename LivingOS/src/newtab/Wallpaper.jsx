import { useEffect, useState } from 'react'
import { builtinSrc } from '../shared/wallpaper.js'
import { loadUpload } from '../ui/wallStore.js'

// Where the chosen wallpaper's image comes from: a file in the extension, or your upload from
// IndexedDB as an object URL. `missing` means "upload" is chosen but nothing is stored.
export function useWallpaperSrc(choice, uploadedAt) {
  const [upload, setUpload] = useState({ src: null, missing: false })

  useEffect(() => {
    if (choice !== 'upload') return
    let url = null
    let cancelled = false
    loadUpload()
      .then((blob) => {
        if (cancelled) return
        if (!blob) return setUpload({ src: null, missing: true })
        url = URL.createObjectURL(blob)
        setUpload({ src: url, missing: false })
      })
      .catch(() => !cancelled && setUpload({ src: null, missing: true }))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
      setUpload({ src: null, missing: false })
    }
  }, [choice, uploadedAt])

  if (choice === 'none') return { src: null, missing: false }
  if (choice !== 'upload') return { src: builtinSrc(choice), missing: false }
  return upload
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

// The photo behind the new tab, fading in once it has loaded, with the dim layer over it (CSS).
export function Wallpaper({ src }) {
  return (
    <div className="wall" aria-hidden="true">
      {src && (
        <img
          key={src}
          src={src}
          alt=""
          decoding="async"
          ref={(img) => img?.complete && img.naturalWidth && img.classList.add('ready')}
          onLoad={(e) => e.currentTarget.classList.add('ready')}
        />
      )}
      <svg className="wall-defs" width="0" height="0" focusable="false">
        <filter id="lg-bend" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage href={MAP_X} preserveAspectRatio="none" result="mx" />
          <feImage href={MAP_Y} preserveAspectRatio="none" result="my" />
          <feComposite in="mx" in2="my" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="20" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </div>
  )
}
