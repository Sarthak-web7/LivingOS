# LivingOS privacy policy

Last updated: 24 December 2026

LivingOS is a Chrome extension that plans your day, tracks your time and gates distracting sites. It has no server and no analytics. What it keeps stays in your browser, and it sends data to Google only in the cases below.

## What LivingOS keeps, and where

- **Your tasks, plans, time per site, timers and settings** are stored in your browser's own extension storage.
- **Whether you're typing, scrolling or playing a video on a page, and when**, to count productive time. Never what you type or watch, except the video checks below. It stays in your browser.
- **Your name, your goal, what you'd rather do than scroll, and your guess at your screen time**, if you give them in setup. They stay in your browser. If your goal is also a task, it is treated like any other task.
- **A wallpaper you upload** is stored in your browser.
- **Bookmarks and history** are read in your browser to show the bookmarks bar and search suggestions. Setup also reads the last 7 days of history to count how often you opened well-known sites, so it can suggest which to limit and which you work on. The counts are not stored. None of this is ever sent anywhere.

## Google Calendar

This is off unless the copy you use was built with a Google client ID and you connect it. When you connect Google Calendar, LivingOS reads and writes events in your calendar through Google's Calendar API. These requests go straight from your browser to Google. LivingOS keeps a copy of your events in your browser only to show them and keep both sides in step.

Your calendar data is not sold, not shared with anyone, not used for advertising, and not sent to any server other than Google's.

LivingOS's use of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

## Search

Text you type in the new tab's search box is sent to Google to fetch search suggestions, as Chrome's address bar does. You can turn suggestions off in Customize.

## AI features

LivingOS comes without an AI key, and with none saved nothing is ever sent to Google's Gemini API. If you add your own Gemini key (Settings, AI), the two features below turn on. The key is kept in your browser, in storage that websites and LivingOS's scripts on them can't read, and is sent only to Google, with each request. Remove it in Settings at any time.

What Google does with these requests depends on your key. On a free key, Google may use what's sent to improve its products, and human reviewers may read it; on a paid one it says it doesn't. See the [Gemini API terms](https://ai.google.dev/gemini-api/terms).

### Video checks on YouTube

When a task visit to YouTube is running, LivingOS sends the title and channel of each video you open, with that task's title and the start of its notes, to Google's Gemini API to check whether the video belongs to the task. Nothing else is sent, and answers are kept on your computer for 7 days.

### Telling LivingOS in the overlay

When you type a message in the overlay's "Tell LivingOS" box, LivingOS sends that message, the last few messages before it, and the titles and times of your tasks for today and the next two weeks to Google's Gemini API, to work out what to change. Notes, sites and the page you're on are not sent. The conversation is kept in your browser until you close it. Nothing is sent unless you send a message.

## Removing your data

- To disconnect Google Calendar, use Disconnect in Settings, or remove LivingOS at [myaccount.google.com/permissions](https://myaccount.google.com/permissions).
- Uninstalling the extension deletes everything it stored in your browser.

## Changes

If a future version sends data to any other service, this page will say so before that version ships.

## Contact

Open an issue at [github.com/Sarthak-web7/LivingOS/issues](https://github.com/Sarthak-web7/LivingOS/issues).
