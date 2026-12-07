// The "distracting" apps. Used by both the background script (to match URLs)
// and the panel (names and colours for the breakdown bar).
//
// Every URL on any of an app's domains counts toward that app, including
// subdomains: www.youtube.com, m.youtube.com, youtube.com/shorts/... -> YouTube.
export const DISTRACTING_APPS = [
  { name: 'YouTube', domains: ['youtube.com', 'youtu.be'], color: '#ff0000' },
  // light-dark(): near-black in the light theme, near-white in the dark one.
  { name: 'X', domains: ['x.com', 'twitter.com'], color: 'light-dark(#14171a, #e7e9ea)' },
  { name: 'Reddit', domains: ['reddit.com'], color: '#ff8717' },
  { name: 'Instagram', domains: ['instagram.com'], color: '#c13584' },
  { name: 'TikTok', domains: ['tiktok.com'], color: '#20b2aa' },
];

export const appColor = (name) =>
  DISTRACTING_APPS.find((app) => app.name === name)?.color ?? '#999999';
