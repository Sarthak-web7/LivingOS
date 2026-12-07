# LivingOS

A Chromium (Manifest V3) browser extension built with Vite and React.

## Layout

```
public/manifest.json        Extension manifest (copied to dist/ as-is)
popup.html                  Toolbar popup  -> src/popup/
src/background/index.js     Service worker (output: dist/background.js)
src/content/index.js        Content script (output: dist/content.js)
```

## Develop

```sh
npm install
npm run dev      # rebuilds dist/ on every change
```

Load it in Chrome, Edge or Brave:

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the `dist` folder.

After a rebuild, click the reload icon on the extension card. Reload open tabs to pick up content-script changes.

## Build

```sh
npm run build    # production build in dist/
npm run lint
```

Zip the contents of `dist/` to upload to the Chrome Web Store.

## Notes

- The content script is loaded as a classic script, so it must not `import` other modules.
- The service worker stops when idle; keep state in `chrome.storage`, not in variables.
- `<all_urls>` in the content-script match list is broad; narrow it before publishing.
- No nudge notifications on Windows? Chrome shows them through Windows, so check
  Settings > System > Notifications: notifications on, **Google Chrome** on, and Do not disturb off.
  Windows also turns on Do not disturb by itself during full-screen video.
