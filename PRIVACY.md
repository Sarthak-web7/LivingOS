# LivingOS privacy policy

Last updated: 23 December 2026

LivingOS is a Chrome extension that plans your day, tracks your time and gates distracting sites. It has no server. Everything it keeps stays in your browser.

## What LivingOS keeps, and where

- **Your tasks, plans, time per site, timers and settings** are stored in your browser's own extension storage.
- **Whether you're typing, scrolling or playing a video on a page, and when**, to count productive time. Never what you type or watch, except the video checks below. It stays in your browser.
- **Your name, your goal, what you'd rather do than scroll, and your guess at your screen time**, if you give them in setup. They stay in your browser. If your goal is also a task, it is treated like any other task.
- **A wallpaper you upload** is stored in your browser.
- **Bookmarks and history** are read in your browser to show the bookmarks bar and search suggestions. Setup also reads the last 7 days of history to count how often you opened well-known sites, so it can suggest which to limit and which you work on. The counts are not stored. None of this is ever sent anywhere.

## Google Calendar

When you connect Google Calendar, LivingOS reads and writes events in your calendar through Google's Calendar API. These requests go straight from your browser to Google. LivingOS keeps a copy of your events in your browser only to show them and keep both sides in step.

Your calendar data is not sold, not shared with anyone, not used for advertising, and not sent to any server other than Google's.

LivingOS's use of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

## Search

Text you type in the new tab's search box is sent to Google to fetch search suggestions, as Chrome's address bar does.

## Video checks on YouTube

When a task visit to YouTube is running, LivingOS sends the title and channel of each video you open, with that task's title, notes and next step, to Google's Gemini API to check whether the video belongs to the task. Nothing else is sent, and answers are kept on your computer for 7 days.

## Telling LivingOS in the overlay

When you type a message in the overlay's "Tell LivingOS" box, LivingOS sends that message, the last few messages before it, and the titles and times of your tasks for today and the next two weeks to Google's Gemini API, to work out what to change. Notes, sites and the page you're on are not sent. The conversation is kept in your browser until you close it. Nothing is sent unless you send a message.

## Removing your data

- To disconnect Google Calendar, remove LivingOS at [myaccount.google.com/permissions](https://myaccount.google.com/permissions).
- Uninstalling the extension deletes everything it stored in your browser.

## Changes

If a future version sends data to any other service, this page will say so before that version ships.

## Contact

Open an issue at [github.com/Sarthak-web7/LivingOS/issues](https://github.com/Sarthak-web7/LivingOS/issues).
