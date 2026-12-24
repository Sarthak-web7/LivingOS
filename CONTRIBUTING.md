# Contributing

Bug reports, ideas and pull requests are welcome. For anything big, open an [issue](https://github.com/Sarthak-web7/LivingOS/issues) first so we can agree on it before you build it.

## Set up

You need [Node.js](https://nodejs.org) 22.12 or newer. The extension is in the `LivingOS` folder:

```
cd LivingOS
npm install
npm run dev
```

`npm run dev` rebuilds `dist` whenever you save. Load that folder from `chrome://extensions` (Developer mode, Load unpacked). After a change to the background worker or the scripts that run on websites, press reload on the LivingOS card, and reload any open tabs.

## Before you open a pull request

```
npm test
npm run build
```

Both run on every pull request too.

- Rules go in `src/shared/`, as plain functions with a test beside them (`plan.js`, `plan.test.js`). Pages and the worker call them.
- Try your change in Chrome. The tests don't cover the pages themselves.
- If something new leaves the computer, say so in [PRIVACY.md](PRIVACY.md) in the same pull request.
- Never commit a key. `.env.local` is ignored by git, and the Gemini key belongs in the extension's Settings.
- Only add art, sounds or photos you made or have the right to share, and credit them in [CREDITS.md](CREDITS.md).

[The full guide](LivingOS/README.md#how-it-works) explains how the code is laid out.

## Releasing

Set the same version in `LivingOS/package.json` and `LivingOS/public/manifest.json`, commit, then push a tag with that version:

```
git tag v0.2.0
git push origin v0.2.0
```

GitHub builds it and publishes a release with `livingos.zip`.
