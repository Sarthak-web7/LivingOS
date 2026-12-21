import { useEffect, useRef, useState } from 'react'
import { normalizeUrl } from '../shared/bookmarks.js'
import { addBookmark, addFolder, updateNode } from '../ui/bookmarkStore.js'
import { Dialog } from '../ui/Dialog.jsx'

const TITLES = {
  add: 'Add bookmark',
  'add-folder': 'Add folder',
  edit: 'Edit bookmark',
  rename: 'Rename folder',
}

// Adding, editing and renaming bookmarks and folders, and the "Open 23 tabs?" question.
// A URL without a scheme gets https://, and Save waits until the URL makes sense.
export function BookmarkDialog({ mode, node, place, count, onOpen, onClose }) {
  const hasUrl = mode === 'add' || mode === 'edit'
  const ask = mode === 'open-all'
  const [name, setName] = useState(mode === 'edit' || mode === 'rename' ? node.title : mode === 'add-folder' ? 'New folder' : '')
  const [url, setUrl] = useState(mode === 'edit' ? node.url : '')
  const [failed, setFailed] = useState(false)
  const nameRef = useRef(null)
  const href = hasUrl ? normalizeUrl(url) : null
  const ok = ask || (hasUrl ? Boolean(href) : name.trim().length > 0)

  useEffect(() => {
    nameRef.current?.focus()
    nameRef.current?.select()
  }, [])

  const save = async () => {
    if (!ok) return
    const title = name.trim()
    try {
      if (ask) onOpen()
      else if (mode === 'add') await addBookmark({ ...place, title, url: href })
      else if (mode === 'add-folder') await addFolder({ ...place, title })
      else if (mode === 'edit') await updateNode(node.id, { title, url: href })
      else if (mode === 'rename') await updateNode(node.id, { title })
    } catch {
      // The folder went away meanwhile (deleted in another window): stay open, so what was typed isn't lost.
      setFailed(true)
      return
    }
    onClose()
  }
  const onEnter = (e) => e.key === 'Enter' && save()

  const footer = (
    <>
      <span className="grow" />
      <button type="button" className="pill quiet" onClick={onClose}>
        Cancel
      </button>
      <button type="button" className="pill" disabled={!ok} onClick={save}>
        {ask ? 'Open' : 'Save'}
      </button>
    </>
  )

  return (
    <Dialog title={ask ? `Open ${count} tabs?` : TITLES[mode]} onClose={onClose} className={`bm-dialog${ask ? ' bm-ask' : ''}`} footer={footer}>
      {!ask && (
        <label className="bm-field">
          <span>Name</span>
          <input ref={nameRef} className="field" value={name} spellCheck={false} onChange={(e) => setName(e.target.value)} onKeyDown={onEnter} />
        </label>
      )}
      {hasUrl && (
        <label className="bm-field">
          <span>URL</span>
          <input className="field" value={url} spellCheck={false} inputMode="url" onChange={(e) => setUrl(e.target.value)} onKeyDown={onEnter} />
        </label>
      )}
      {failed && (
        <p className="bm-error" role="alert">
          Couldn't save. The folder may have been deleted.
        </p>
      )}
    </Dialog>
  )
}
