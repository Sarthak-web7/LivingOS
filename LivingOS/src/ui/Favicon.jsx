import { useState } from 'react'
import { faviconUrl, hostOf, pageFaviconUrl, siteName } from '../shared/sites.js'

// A site's icon from Chrome's favicon cache, or its first letter when there is none.
// Give `domain` for a site, or `url` for one page of it (a bookmark).
export function Favicon({ domain, url, size = 20 }) {
  const [failed, setFailed] = useState(false)
  const style = { width: size, height: size, borderRadius: size / 4, flex: 'none' }
  const px = size > 16 ? 64 : 32
  const src = url ? pageFaviconUrl(url, px) : domain ? faviconUrl(domain, px) : ''
  if (failed || !src) {
    const letter = url ? hostOf(url) : siteName(domain || '')
    return (
      <span
        style={{ ...style, display: 'grid', placeItems: 'center', background: 'var(--line)', fontSize: size * 0.55, color: 'var(--paper)' }}
        aria-hidden="true"
      >
        {(letter || '?').slice(0, 1).toUpperCase()}
      </span>
    )
  }
  return <img src={src} alt="" style={style} onError={() => setFailed(true)} />
}
