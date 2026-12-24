# LivingOS

A Chrome extension that runs your day. It replaces the new tab with your schedule, counts the time you spend on each task, and puts a daily limit on the sites that pull you away. Past the limit, every break takes a boss fight.

![The new tab: a search box, today's schedule, productive time, priorities and deadlines](LivingOS/docs/images/home.webp)

| Plan your week | Fight for a break |
|---|---|
| ![The week planner](LivingOS/docs/images/plan.webp) | ![A boss fight at the gate](LivingOS/docs/images/fight.webp) |

It's free, it has no account and no server, and your data stays in your browser. An AI key is optional.

## What it does

- **Home** replaces the new tab: search, today's schedule, priorities and deadlines.
- **Plan** is your day or week on a grid. Drag to make, move and stretch blocks, and right-click for the rest.
- **Timer and Time** count what you spend on each task and each site.
- **The overlay** shows your current task on every page, and reminds you before the next one.
- **The daily limit** is 60 minutes, unless you change it, across the sites you list. After that a gate goes up, and a break means beating one of three bosses.

## Install

### Download it

1. Download `livingos.zip` from the [latest release](https://github.com/Sarthak-web7/LivingOS/releases/latest) and unzip it somewhere you'll keep it. If there's no release yet, [build it yourself](#or-build-it-yourself).
2. In Chrome, open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped `livingos` folder.

Setup opens by itself and takes you through the rest.

**Keep the folder where it is.** Chrome ties your tasks and history to its location, so moving or deleting it loses them. To update, replace the files inside that same folder, then press the reload icon on the LivingOS card in `chrome://extensions`.

### Or build it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
git clone https://github.com/Sarthak-web7/LivingOS.git
cd LivingOS/LivingOS
npm install
npm run build
```

Then follow steps 2 and 3 above, picking the `LivingOS/LivingOS/dist` folder.

It's made for Chrome 127 or newer. Other Chromium browsers may run it, but they aren't tested.

## AI, with your own key

LivingOS works without AI. Two features need a Gemini key, and stay off until you add one:

| | With a key | Without one |
|---|---|---|
| **Tell LivingOS**, in the overlay on every page | Say "too tired, I'll do this later" or "add an essay tomorrow at 5" and it changes your plan | It isn't shown |
| **Video check**, when you open YouTube for a task | Videos that don't fit the task are held back | It asks you whether each video is for the task |

To add one:

1. Get a key from [Google AI Studio](https://aistudio.google.com/apikey).
2. In LivingOS, open **Settings**, find **AI**, click **Add key** and paste it. Setup offers this too.

The key stays in your browser and is sent only to Google. **Remove**, in the same place, deletes it. On a free key, Google [may use what's sent](https://ai.google.dev/gemini-api/terms) to improve its products, and people may read it, so keep private things out of your task names or use a paid key.

## Google Calendar

Two-way sync is optional too. Google only allows it with a client ID tied to your own copy of the extension, so you have to build it yourself: [how to set it up](LivingOS/docs/google-calendar.md).

## Why it asks for so much

Chrome warns that LivingOS can read and change data on all websites, and read your history. Here is what that's for:

| Permission | Used for |
|---|---|
| All websites | The overlay, counting time per site, and the gate in front of the sites you list |
| History, bookmarks | Search suggestions, the bookmarks bar, and suggesting sites to limit during setup |
| Tabs, idle | Knowing which site you're on, and when you've stepped away |
| Notifications, alarms | Reminders before a block starts |
| Identity | Signing in to Google Calendar, if you set it up |

[The privacy policy](PRIVACY.md) lists everything that leaves your computer, and when.

## More

- [The full guide](LivingOS/README.md): every page, keyboard shortcut and boss, and how the code is laid out.
- [Contributing](CONTRIBUTING.md)
- [Report a bug or suggest something](https://github.com/Sarthak-web7/LivingOS/issues)

## Licence

The code, the fighters and the rooms are under the [MIT licence](LICENSE). The wallpapers are photos from Unsplash under the [Unsplash licence](https://unsplash.com/license), not MIT: [who took them](CREDITS.md).
