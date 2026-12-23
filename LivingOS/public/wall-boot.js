// Puts your wallpaper up in the new tab's first frame, before the page's own script has loaded:
// without it the page is plain black until React has read storage, then the photo arrives late.
// The page keeps the photo and its look in localStorage for this (src/newtab/Wallpaper.jsx), and
// this sets the same class and variables on <html> the page sets once it's running.
try {
  const route = (location.hash.replace(/^#/, '') || '/').split('?')[0]
  // The new tab, Settings (a panel on it), and the planner and Time, which sit on the same photo. So does the
  // gate, whose hash is the site you were opening.
  const wall = (location.pathname === '/gate.html' || ['/', '/settings', '/plan', '/time'].includes(route)) && JSON.parse(localStorage.getItem('livingos:wall'))
  if (wall) {
    const root = document.documentElement
    for (const [name, value] of Object.entries(wall.vars)) root.style.setProperty(name, value)
    root.style.setProperty('--wall-image', `url("${wall.image}")`)
    root.classList.add('walled')
    new Image().src = wall.image // start loading it now rather than when the stylesheet arrives
  }
} catch {
  // Nothing kept, or unreadable: the page puts the photo up itself once it's running.
}
