import { useEffect, useState } from 'react';
import { useStorageValue } from './useStorageValue.js';
import { appColor } from '../shared/apps.js';
import { formatDuration, runningSeconds } from '../shared/time.js';

const NO_USAGE = null;
const NO_SESSION = null;

// The current time, refreshed every second while `running` is true.
// (Only re-renders while something is being watched.)
function useNow(running) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  return now;
}

// Shows how long you've spent on distracting apps today: a live total, a bar
// split by app, and per app the pages you spent it on.
//
// Two storage keys, both written by the background script:
//   usage   = time already saved:   { date, appSeconds, pageSeconds }
//   session = what's on screen now: { app, page, title, startedAt }
// Live total = saved time + seconds since session.startedAt.
export default function TodayMinutes() {
  const usage = useStorageValue('usage', NO_USAGE);
  const session = useStorageValue('session', NO_SESSION);
  const now = useNow(Boolean(session));

  // A record from yesterday can still be in storage until the next save. Treat it as zero.
  const today = new Date().toLocaleDateString('en-CA');
  const isToday = usage?.date === today && usage.appSeconds;

  // Copy the saved totals, then add the running session on top.
  const appSeconds = { ...(isToday ? usage.appSeconds : {}) };
  const pageSeconds = {};
  for (const [app, pages] of Object.entries(isToday ? usage.pageSeconds : {})) {
    pageSeconds[app] = { ...pages };
  }

  const running = runningSeconds(session, now);
  if (session && running > 0) {
    appSeconds[session.app] = (appSeconds[session.app] ?? 0) + running;
    const pages = (pageSeconds[session.app] ??= {});
    const saved = pages[session.page]?.seconds ?? 0;
    pages[session.page] = { title: session.title, seconds: saved + running };
  }

  // Biggest time-sink first.
  const apps = Object.entries(appSeconds).sort((a, b) => b[1] - a[1]);
  const total = apps.reduce((sum, [, seconds]) => sum + seconds, 0);

  return (
    <section className="today-minutes">
      <div className="today-header">
        <span>
          Today's distracted time
          {session && <span className="live-dot" title={`Counting: ${session.app}`} />}
        </span>
        <span className="today-total">{formatDuration(total)}</span>
      </div>

      {/* One coloured segment per app, sized by its share of the total. */}
      <div
        className="today-bar"
        role="img"
        aria-label={apps.map(([n, s]) => `${n} ${formatDuration(s)}`).join(', ') || 'No distracted time yet'}
      >
        {apps.map(([name, seconds]) => (
          <span
            key={name}
            className="today-bar-segment"
            style={{ width: `${(seconds / total) * 100}%`, background: appColor(name) }}
            title={`${name}: ${formatDuration(seconds)}`}
          />
        ))}
      </div>

      {/* Each app expands (native <details>) to show the pages inside it. */}
      {apps.map(([name, seconds]) => {
        const pages = Object.entries(pageSeconds[name] ?? {}).sort(
          (a, b) => b[1].seconds - a[1].seconds,
        );

        return (
          <details key={name} className="today-app">
            <summary>
              <span className="today-dot" style={{ background: appColor(name) }} />
              <span className="today-app-name">{name}</span>
              <span>{formatDuration(seconds)}</span>
            </summary>

            {pages.length > 0 && (
              <ul className="today-pages">
                {pages.map(([path, page]) => (
                  <li key={path} title={path}>
                    <span className="today-page-title">{page.title}</span>
                    <span>{formatDuration(page.seconds)}</span>
                  </li>
                ))}
              </ul>
            )}
          </details>
        );
      })}
    </section>
  );
}
