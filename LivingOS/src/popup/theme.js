// Light / dark / system theme for the panel.
//
// Kept in localStorage (not chrome.storage) because it is read synchronously
// before the first render, so the panel never flashes the wrong theme.
// The colours themselves live in popup.css: every token uses light-dark(),
// and <html data-theme> pins color-scheme to one side. No attribute = follow
// the operating system.

const KEY = 'livingos-theme';
export const THEMES = ['light', 'dark', 'system'];

export function readTheme() {
  const saved = localStorage.getItem(KEY);
  return THEMES.includes(saved) ? saved : 'system';
}

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

export function saveTheme(theme) {
  localStorage.setItem(KEY, theme);
  applyTheme(theme);
}

// Other open panels (one per window) fire this when the theme changes in one.
export function onThemeChange(callback) {
  const listener = (event) => {
    if (event.key === KEY) callback(readTheme());
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
