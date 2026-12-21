import { Folder } from 'lucide-react'
import { isBookmarklet, isFolder, openWhere } from '../shared/bookmarks.js'
import { hostOf } from '../shared/sites.js'
import { openUrl } from '../ui/bookmarkStore.js'
import { Favicon } from '../ui/Favicon.jsx'

// One thing on the bar or in a dropdown: a bookmark (favicon and title) or a folder.
// Bookmarks open like Chrome's: click here, Ctrl/Cmd/middle in a background tab, Shift in a window.
// Bookmarklets are shown but can't run on the new tab. `drop` marks where a drag would land:
// 'before' or 'after' draw an insertion line, 'into' lights the folder up.
export function BookmarkButton({ node, className = 'bm-item', label, drop, children, ...rest }) {
  const folder = isFolder(node)
  const script = !folder && isBookmarklet(node.url)
  const text = label ?? node.title
  const tip = folder ? node.title : script ? 'Runs on a web page' : node.title ? `${node.title}\n${node.url}` : node.url
  const open = (e, where) => {
    if (folder || script) return
    openUrl(node.url, where ?? openWhere(e))
  }
  return (
    <button
      type="button"
      className={`${className}${folder ? ' folder' : ''}${drop === 'into' ? ' drop-into' : ''}`}
      data-id={node.id}
      title={tip}
      aria-label={text ? undefined : hostOf(node.url) || node.url}
      aria-disabled={script ? 'true' : undefined}
      onClick={(e) => open(e)}
      onAuxClick={(e) => e.button === 1 && open(e, 'tab')}
      onMouseDown={(e) => e.button === 1 && e.preventDefault()}
      {...rest}
    >
      {folder ? <Folder size={16} strokeWidth={1.5} aria-hidden="true" /> : <Favicon url={node.url} size={16} />}
      {text && <span className="bm-title">{text}</span>}
      {children}
      {drop && drop !== 'into' && <span className={`bm-drop-line ${drop}`} aria-hidden="true" />}
    </button>
  )
}
