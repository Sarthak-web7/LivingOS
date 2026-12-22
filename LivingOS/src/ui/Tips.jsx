import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import './tips.css'

const WAIT_MS = 300 // a pointer passing over doesn't flash tips

// The page's tooltips. Any element with data-tip="what it does" shows it while the pointer rests on it, or
// when the keyboard reaches it. Put one <Tips /> on a page. The tip is a popover, so it lies over dialogs
// and isn't cut off by a panel that scrolls.
export function Tips() {
  const [el, setEl] = useState(null)
  const box = useRef(null)
  const id = useId()

  useEffect(() => {
    let at = null // the element the pointer or the keyboard is on
    let timer = 0
    let press = null // where the last press was: what a press puts under a still pointer shows no tip
    const show = (next, ms) => {
      if (next === at) return
      clearTimeout(timer)
      at = next
      setEl(null)
      if (next) timer = setTimeout(() => setEl(next), ms)
    }
    const hide = () => {
      clearTimeout(timer)
      setEl(null)
    }
    const tipOf = (e) => e.target.closest?.('[data-tip]') ?? null
    const onOver = (e) => {
      const still = press && e.clientX === press.x && e.clientY === press.y
      if (e.pointerType !== 'touch') show(still ? null : tipOf(e), WAIT_MS)
    }
    const onDown = (e) => {
      press = { x: e.clientX, y: e.clientY }
      hide()
    }
    const onLeave = () => show(null)
    const onFocus = (e) => e.target.matches?.(':focus-visible') && show(tipOf(e), 0)
    const page = document.documentElement
    document.addEventListener('pointerover', onOver)
    page.addEventListener('pointerleave', onLeave)
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onLeave)
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', hide, true)
    document.addEventListener('scroll', hide, true)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerover', onOver)
      page.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onLeave)
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', hide, true)
      document.removeEventListener('scroll', hide, true)
    }
  }, [])

  // Under its element, or over it when there's no room, and always inside the window.
  useLayoutEffect(() => {
    const tip = box.current
    if (!el?.isConnected || !tip) return
    tip.showPopover()
    const r = el.getBoundingClientRect()
    const below = r.bottom + 6
    const top = below + tip.offsetHeight > innerHeight - 6 ? r.top - tip.offsetHeight - 6 : below
    const left = r.left + r.width / 2 - tip.offsetWidth / 2
    tip.style.top = `${Math.max(6, top)}px`
    tip.style.left = `${Math.max(6, Math.min(left, innerWidth - tip.offsetWidth - 6))}px`
    el.setAttribute('aria-describedby', id)
    return () => el.removeAttribute('aria-describedby')
  }, [el, id])

  if (!el) return null
  return (
    <div ref={box} id={id} className="tip" role="tooltip" popover="manual">
      {el.dataset.tip}
    </div>
  )
}
