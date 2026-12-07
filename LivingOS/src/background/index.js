// Background service worker
import { getNudge } from './gemini.js';
import {
  DISTRACTING_SITES,
  NUDGE_AFTER_MINUTES,
  RETRY_AFTER_MINUTES,
  MAX_SAVED,
} from './config.js';

const TICK_ALARM = 'livingos-tick';

// Open the side panel when the toolbar icon is clicked.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error('[LivingOS] side panel setup failed:', error));

// ---------------------------------------------------------------------------
// The alarm: a once-a-minute "tick".
// Service workers are shut down after ~30s idle, so setInterval would die.
// chrome.alarms lives outside the worker and wakes it up each time it fires.
// Chrome can drop alarms on browser restart, so we re-create it whenever the
// worker starts if it is missing.
// ---------------------------------------------------------------------------
chrome.alarms.get(TICK_ALARM).then((alarm) => {
  if (!alarm) chrome.alarms.create(TICK_ALARM, { periodInMinutes: 1 });
});

// Listeners must be registered at the top level, synchronously, so Chrome
// knows about them when it wakes the worker.
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== TICK_ALARM) return;
  tick().catch((error) => console.error('[LivingOS] tick failed:', error));
});

// Runs once a minute: if you're on a distracting site, count one minute.
async function tick() {
  const tab = await getWatchedTab();
  if (!tab) return;

  const site = findDistractingSite(tab.url);
  if (!site) return;

  const usage = await updateUsage((u) => {
    u.bySite[site] = (u.bySite[site] ?? 0) + 1;
    u.sinceNudge += 1;
  });
  console.log(`[LivingOS] ${site}: ${usage.bySite[site]} min today, ${usage.sinceNudge} min since last nudge`);

  if (usage.sinceNudge >= NUDGE_AFTER_MINUTES) {
    await nudge(site, usage.sinceNudge);
  }
}

// The tab you're looking at: the active tab of the last focused window,
// unless that window is minimized.
async function getWatchedTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.url) return null;

  const win = await chrome.windows.get(tab.windowId);
  if (win.state === 'minimized') return null;

  return tab;
}

// "https://www.youtube.com/watch?v=..." -> "youtube.com" (or null if not distracting).
function findDistractingSite(url) {
  let hostname;
  try {
    hostname = new URL(url).hostname;
  } catch {
    return null;
  }
  return DISTRACTING_SITES.find(
    (site) => hostname === site || hostname.endsWith(`.${site}`),
  ) ?? null;
}

// Read-modify-write the usage record. Starts fresh each new day.
// Shape: { date: 'YYYY-MM-DD', bySite: { 'youtube.com': 12 }, sinceNudge: 12 }
async function updateUsage(change) {
  const today = new Date().toLocaleDateString('en-CA');
  const { usage } = await chrome.storage.local.get('usage');

  const next = usage?.date === today
    ? usage
    : { date: today, bySite: {}, sinceNudge: 0 };

  change(next);
  await chrome.storage.local.set({ usage: next });
  return next;
}

// Ask Gemini for a quote + suggestion, save both, and show a notification.
async function nudge(site, minutes) {
  const { goals } = await chrome.storage.local.get({ goals: [] });
  const openGoals = goals.filter((g) => g.status !== 'completed');

  let result;
  try {
    result = await getNudge({ goals: openGoals, site, minutes });
  } catch (error) {
    console.error('[LivingOS] Gemini call failed:', error);
    // Try again after a few more distracted minutes instead of every minute.
    await updateUsage((u) => {
      u.sinceNudge = NUDGE_AFTER_MINUTES - RETRY_AFTER_MINUTES;
    });
    return;
  }

  // Two separate lists ("docs"): quotes and suggestions. Newest first.
  const now = Date.now();
  const { quotes, suggestions } = await chrome.storage.local.get({ quotes: [], suggestions: [] });

  await chrome.storage.local.set({
    quotes: [
      { id: crypto.randomUUID(), text: result.quote, site, createdAt: now },
      ...quotes,
    ].slice(0, MAX_SAVED),
    suggestions: [
      { id: crypto.randomUUID(), text: result.suggestion, goal: result.goal, site, minutes, createdAt: now },
      ...suggestions,
    ].slice(0, MAX_SAVED),
  });

  await updateUsage((u) => {
    u.sinceNudge = 0;
  });

  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icon128.png',
    title: `${minutes} min on ${site}. Back to your goals?`,
    message: result.suggestion,
    contextMessage: `"${result.quote}"`,
    priority: 2,
  });
}
