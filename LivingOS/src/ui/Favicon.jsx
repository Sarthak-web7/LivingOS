import { useState } from 'react'
import { faviconUrl, siteName } from '../shared/sites.js'

// A site's icon from Chrome's favicon cache, or its first letter when there is none.
export function Favicon({ domain, size = 20 }) {
  const [failed, setFailed] = useState(false)
  const style = { width: size, height: size, borderRadius: size / 4, flex: 'none' }
  if (failed || !domain) {
    return (
      <span
        style={{ ...style, display: 'grid', placeItems: 'center', background: 'var(--line)', fontSize: size * 0.55, color: 'var(--paper)' }}
        aria-hidden="true"
      >
        {siteName(domain || '?').slice(0, 1).toUpperCase()}
      </span>
    )
  }
  return <img src={faviconUrl(domain, size > 16 ? 64 : 32)} alt="" style={style} onError={() => setFailed(true)} />
}
