// Background service worker
import { getNudge } from './gemini.js';
import { DISTRACTING_APPS } from '../shared/apps.js';
import { MAX_GAP_SECONDS } from '../shared/time.js';
import {
  NUDGE_AFTER_MINUTES,
  NUDGE_MODE,
  RETRY_AFTER_MINUTES,
  MAX_SAVED,
} from './config.js';

const CHECKPOINT_ALARM = 'livingos-checkpoint';

// Open the side panel when the toolbar icon is clicked.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error('[LivingOS] side panel setup failed:', error));

// ---------------------------------------------------------------------------
// How time is tracked: a stopwatch, not a once-a-minute sample.
//
// `session` in storage = what you're watching right now and when it started:
//   { app: 'YouTube', page: '/watch?v=abc', title: '...', startedAt: 1765000000000 }
//
// Whenever something changes (you switch tab, the page changes, you switch
// window) we call sync(): it adds the seconds since `startedAt` to today's
// totals, then starts a new session for whatever is on screen now.
//
// The panel reads `session` too and adds the running seconds itself, so the
// number goes up every second without the background writing every second.
// ---------------------------------------------------------------------------

// Tab/window events: these fire the moment something changes.
// Listeners must be registered at the top level so Chrome knows about them
// when it wakes the worker.
chrome.tabs.onActivated.addListener(() => queueSync('switched tab'));
chrome.tabs.onRemoved.addListener(() => queueSync('closed tab'));
chrome.windows.onFocusChanged.addListener(() => queueSync('switched window'));
chrome.tabs.onUpdated.addListener((_tabId, change, tab) => {
  // YouTube changes video without a full page load; the URL change still fires here.
  if (tab.active && (change.url || change.title)) queueSync('page changed');
});

// A checkpoint alarm every minute. Service workers are shut down after ~30s
// idle, and events can be missed, so once a minute we also save the running
// session and check whether it's time for a Gemini nudge.
// Chrome can drop alarms on browser restart, so re-create it if missing.
chrome.alarms.get(CHECKPOINT_ALARM).then((alarm) => {
  if (!alarm) chrome.alarms.create(CHECKPOINT_ALARM, { periodInMinutes: 1 });
  console.log(`[LivingOS] worker started, checkpoint alarm ${alarm ? 'already existed' : 'created'}`);
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === CHECKPOINT_ALARM) queueSync('checkpoint');
});

// A session left over from before Chrome was closed is not real watching time.
chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.set({ session: null });
});

// Several events can fire at once (switching tab also fires a title change...).
// Each sync reads and writes storage, so run them one at a time, in order.
let queue = Promise.resolve();
function queueSync(reason) {
  queue = queue
    .then(() => sync(reason))
    .catch((error) => console.error('[LivingOS] sync failed:', error));
}

async function sync(reason) {
  const now = Date.now();
  const { session } = await chrome.storage.local.get('session');

  // 1. Credit the time since the current session started.
  let usage = null;
  if (session) {
    // If the computer slept or the worker was dead, the gap can be huge.
    // Checkpoints run every minute, so anything longer wasn't observed: cap it.
    const seconds = Math.min(Math.round((now - session.startedAt) / 1000), MAX_GAP_SECONDS);
    if (seconds > 0) {
      usage = await updateUsage((u) => {
        u.appSeconds[session.app] = (u.appSeconds[session.app] ?? 0) + seconds;
        const pages = (u.pageSeconds[session.app] ??= {});
        const entry = (pages[session.page] ??= { title: session.title, seconds: 0 });
        entry.title = session.title;
        entry.seconds += seconds;
        u.secondsSinceNudge += seconds;
      });
      console.log(`[LivingOS] ${reason}: +${seconds}s on ${session.app} ${session.page} (today: ${usage.appSeconds[session.app]}s)`);
    }
  }

  // 2. Start a new session for whatever is on screen now (or none).
  const watched = await getWatched();
  await chrome.storage.local.set({
    session: watched ? { ...watched, startedAt: now } : null,
  });
  if (watched && watched.page !== session?.page) {
    console.log(`[LivingOS] ${reason}: now watching ${watched.app} ${watched.page}`);
  }

  // 3. Enough distracted time since the last nudge? Ask Gemini.
  if (usage && usage.secondsSinceNudge >= NUDGE_AFTER_MINUTES * 60) {
    await nudge(session.app, Math.round(usage.secondsSinceNudge / 60));
  }
}

// What you're looking at, if it's a distracting app:
// { app: 'YouTube', page: '/watch?v=abc', title: 'Some video - YouTube' } or null.
// "Looking at" = the active tab of the last focused Chrome window, unless minimized.
async function getWatched() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.url) return null;

  const app = findDistractingApp(tab.url);
  if (!app) return null;

  const win = await chrome.windows.get(tab.windowId);
  if (win.state === 'minimized') return null;

  return { app: app.name, page: pageOf(tab.url), title: tab.title || pageOf(tab.url) };
}

// "https://m.youtube.com/watch?v=..." -> the YouTube entry from DISTRACTING_APPS (or null).
function findDistractingApp(url) {
  let hostname;
  try {
    hostname = new URL(url).hostname;
  } catch {
    return null;
  }
  return DISTRACTING_APPS.find((app) =>
    app.domains.some((d) => hostname === d || hostname.endsWith(`.${d}`)),
  ) ?? null;
}

// The page inside the app: the path, plus the video id for YouTube-style ?v= links.
// "https://www.youtube.com/watch?v=abc&t=30" -> "/watch?v=abc"
function pageOf(url) {
  const u = new URL(url);
  const v = u.searchParams.get('v');
  return v ? `${u.pathname}?v=${v}` : u.pathname;
}

// Read-modify-write today's totals. Starts fresh each new day.
// Shape: {
//   date: 'YYYY-MM-DD',
//   appSeconds:  { YouTube: 754 },
//   pageSeconds: { YouTube: { '/watch?v=abc': { title: 'Some video - YouTube', seconds: 420 } } },
//   secondsSinceNudge: 754,
// }
async function updateUsage(change) {
  const today = new Date().toLocaleDateString('en-CA');
  const { usage } = await chrome.storage.local.get('usage');

  const next = usage?.date === today && usage.appSeconds
    ? usage
    : { date: today, appSeconds: {}, pageSeconds: {}, secondsSinceNudge: 0 };

  change(next);
  await chrome.storage.local.set({ usage: next });
  return next;
}

// Ask Gemini for a quote + suggestion, save what NUDGE_MODE picks, and notify.
async function nudge(site, minutes) {
  const { goals } = await chrome.storage.local.get({ goals: [] });
  const openGoals = goals.filter((g) => g.status !== 'completed');

  let result;
  try {
    result = await getNudge({ goals: openGoals, site, minutes });
  } catch (error) {
    console.error('[LivingOS] Gemini call failed:', error);
    // Try again after a few more distracted minutes instead of at every checkpoint.
    // (This can go below zero when NUDGE_AFTER < RETRY_AFTER; it just counts back up.)
    await updateUsage((u) => {
      u.secondsSinceNudge = (NUDGE_AFTER_MINUTES - RETRY_AFTER_MINUTES) * 60;
    });
    return;
  }

  // Decide what this nudge includes. In 'random' mode it's a coin flip.
  let includeQuote = true;
  let includeSuggestion = true;
  if (NUDGE_MODE === 'random') {
    includeQuote = Math.random() < 0.5;
    includeSuggestion = !includeQuote;
  }

  // Two separate lists ("docs"): quotes and suggestions. Newest first.
  // Only the list(s) chosen above get a new entry.
  const now = Date.now();
  const { quotes, suggestions } = await chrome.storage.local.get({ quotes: [], suggestions: [] });
  const updates = {};

  if (includeQuote) {
    updates.quotes = [
      { id: crypto.randomUUID(), text: result.quote, site, createdAt: now },
      ...quotes,
    ].slice(0, MAX_SAVED);
  }
  if (includeSuggestion) {
    updates.suggestions = [
      { id: crypto.randomUUID(), text: result.suggestion, goal: result.goal, site, minutes, createdAt: now },
      ...suggestions,
    ].slice(0, MAX_SAVED);
  }
  await chrome.storage.local.set(updates);

  await updateUsage((u) => {
    u.secondsSinceNudge = 0;
  });

  // Chrome accepting the notification is all the extension can see. On Windows,
  // Chrome hands it to Windows, which drops it silently when notifications for
  // Google Chrome are off (Settings > System > Notifications) or Do not disturb is on.
  try {
    const id = await chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon128.png'),
      title: `${minutes} min on ${site}. Back to your goals?`,
      // Suggestion goes in the main line; a quote-only nudge puts the quote there.
      message: includeSuggestion ? result.suggestion : `"${result.quote}"`,
      // The small line underneath: the quote, only when both are shown.
      contextMessage: includeQuote && includeSuggestion ? `"${result.quote}"` : '',
      priority: 2,
    });
    console.log(`[LivingOS] nudge notification ${id}: ${includeQuote ? 'quote ' : ''}${includeSuggestion ? 'suggestion' : ''}`);
  } catch (error) {
    console.error('[LivingOS] notification failed:', error);
  }

  // Chrome-level block: the user picked "Turn off notifications" for LivingOS.
  const level = await chrome.notifications.getPermissionLevel();
  if (level !== 'granted') console.warn(`[LivingOS] Chrome notification permission: ${level}`);
}
