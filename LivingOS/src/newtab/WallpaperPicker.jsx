import { Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { saveNtp } from '../shared/ntp.js'
import { LOOK_DEFAULTS, LOOK_RANGES, normalizeLook, thumbSrc, wallpaperChoice, WALLPAPER_GROUPS, WALLPAPERS } from '../shared/wallpaper.js'
import { Toggle } from '../ui/Toggle.jsx'
import { loadUpload, removeUpload, saveUpload } from '../ui/wallStore.js'

const pct = (v) => `${Math.round(v * 100)}%`
const px = (v) => `${v} px`

// Customize → Background: pick a photo (or upload one), then tune how it and the glass look.
// Sliders show their change live through onPreview and save when you let go.
export function WallpaperPicker({ ntp, onPreview }) {
  const choice = wallpaperChoice(ntp.wallpaper)
  const look = normalizeLook(ntp)
  const [mine, setMine] = useState(null) // your upload, as an object URL for its tile
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const file = useRef(null)

  useEffect(() => {
    let url = null
    let cancelled = false
    loadUpload()
      .then((blob) => {
        if (cancelled) return
        url = blob ? URL.createObjectURL(blob) : null
        setMine(url) // null once it's been removed, here or in another tab
      })
      .catch(() => {})
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [ntp.uploadedAt])

  const choose = (wallpaper) => {
    setError(null)
    saveNtp({ wallpaper })
  }

  async function upload(e) {
    const picked = e.target.files?.[0]
    e.target.value = '' // so picking the same file again still counts
    if (!picked) return
    setBusy(true)
    setError(null)
    try {
      await saveUpload(picked)
      await saveNtp({ wallpaper: 'upload', uploadedAt: Date.now() })
    } catch {
      setError("Couldn't read that image.")
    } finally {
      setBusy(false)
    }
  }

  // Removing the photo that's showing puts the plain page back; saving uploadedAt tells every open tab.
  async function removeMine() {
    try {
      await removeUpload()
      await saveNtp({ uploadedAt: Date.now(), ...(choice === 'upload' ? { wallpaper: 'none' } : {}) })
    } catch {
      setError("Couldn't remove your photo.")
    }
  }

  const resetLook = () => {
    onPreview(null)
    saveNtp({ ...LOOK_DEFAULTS })
  }

  return (
    <>
      <p className="sheet-label">Background</p>
      <div className="wall-tiles">
        <Tile label="None" on={choice === 'none'} onClick={() => choose('none')}>
          None
        </Tile>
        <Tile label="Upload" className="add" onClick={() => file.current?.click()} disabled={busy}>
          <Plus size={16} strokeWidth={1.75} />
        </Tile>
        {mine && (
          // The × is a sibling laid over the tile: a button can't hold another button.
          <div className="wall-tile-wrap">
            <Tile label="Your photo" on={choice === 'upload'} img={mine} onClick={() => choose('upload')} />
            <button type="button" className="wall-remove" aria-label="Remove your photo" title="Remove your photo" onClick={removeMine}>
              <X size={12} strokeWidth={2} />
            </button>
          </div>
        )}
      </div>
      {WALLPAPER_GROUPS.map((g) => (
        <section key={g.id} className="wall-group" aria-label={g.name}>
          <p className="wall-group-label">{g.name}</p>
          <div className="wall-tiles">
            {WALLPAPERS.filter((w) => w.group === g.id).map((w) => (
              <Tile key={w.id} label={w.name} title={`${w.name} · Photo by ${w.by}`} on={choice === w.id} img={thumbSrc(w.id)} onClick={() => choose(w.id)} />
            ))}
          </div>
        </section>
      ))}
      <input ref={file} className="wall-file" type="file" accept="image/*" hidden onChange={upload} />
      {error && (
        <p className="wall-error" role="alert">
          {error}
        </p>
      )}

      {choice !== 'none' && (
        <>
          <p className="sheet-label">Photo</p>
          <div className="sheet-group">
            <Slider name="dim" label="Dim" value={look.dim} step={0.01} format={pct} onPreview={onPreview} />
            <Slider name="blur" label="Blur" value={look.blur} step={1} format={px} onPreview={onPreview} />
          </div>
          <p className="sheet-label">Glass</p>
          <div className="sheet-group">
            <Slider name="frost" label="Frost" value={look.frost} step={1} format={px} onPreview={onPreview} />
            <Slider name="tint" label="Tint" value={look.tint} step={0.01} format={pct} onPreview={onPreview} />
            <Toggle label="Bend edges" on={look.bend} onChange={(bend) => saveNtp({ bend })} />
          </div>
          <button className="link small wall-reset" onClick={resetLook}>
            Reset look
          </button>
        </>
      )}
    </>
  )
}

function Tile({ label, title, on, img, className = '', onClick, disabled, children }) {
  return (
    <button
      type="button"
      className={`wall-tile ${className}`}
      aria-label={label}
      aria-pressed={on === undefined ? undefined : on}
      title={title ?? label}
      onClick={onClick}
      disabled={disabled}
    >
      {img ? <img src={img} alt="" draggable="false" loading="lazy" decoding="async" /> : children}
    </button>
  )
}

function Slider({ name, label, value, step, format, onPreview }) {
  const [min, max] = LOOK_RANGES[name]
  const input = useRef(null)
  // Save on the native change event: it fires when a drag ends, on each arrow key, and when a
  // screen reader steps the value. React's onChange is the input event, which fires while dragging.
  useEffect(() => {
    const el = input.current
    const save = () => saveNtp({ [name]: Number(el.value) })
    el.addEventListener('change', save)
    return () => el.removeEventListener('change', save)
  }, [name])
  return (
    <label className="sheet-row wall-slider">
      <span className="wall-slider-head">
        <span>{label}</span>
        <span className="num wall-slider-val">{format(value)}</span>
      </span>
      <input
        ref={input}
        type="range"
        name={name}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` }}
        onChange={(e) => onPreview({ [name]: Number(e.target.value) })}
      />
    </label>
  )
}
