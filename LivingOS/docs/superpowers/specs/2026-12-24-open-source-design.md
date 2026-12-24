# Open source, with your own AI key

**Why.** Anyone should be able to download LivingOS and run it, with their own Gemini key or without one. Without one, the AI features are off and everything else works.

**Approaches to the key**
- *In the build (`.env.local`), as before.* Needs Node, and any shared `dist` carries the key.
- *In `chrome.storage`.* Simple, but Chrome gives it to the content scripts in every website's process.
- *In IndexedDB, added in Settings (chosen).* Only LivingOS's pages and worker can open it. `chrome.storage` holds `ai: { on }`, nothing more.

**The key.** `src/shared/aiKey.js` stores it and `src/ui/AiKey.jsx` is the row in Settings and in setup's "With you on every page". It's checked with Google before it's saved, by reading about the model, which uses no quota. It goes in a header, never in an address.

**Without a key.** No request is made. The overlay has no Tell LivingOS, and a YouTube visit asks you about each video. A key that Google later refuses, or that runs out, says so in the chat.

**Google Calendar.** Google ties a client to one extension ID, so a shared client can't work. `GOOGLE_CLIENT_ID` in `.env.local` goes into the built manifest; without it the calendar is hidden, and Settings links to the guide.

**The rooms.** The three boss backdrops were Team Cherry's. `scripts/boss-art/rooms.py` paints original ones.

**Not done.** The Chrome Web Store, a stable extension ID (it would cut existing installs off from their data), and clearing the old backdrops out of git history.
