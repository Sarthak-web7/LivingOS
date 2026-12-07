import { useEffect, useState } from 'react';
import { useStorageValue } from './useStorageValue.js';
import { appColor } from '../shared/apps.js';
import { durationParts, formatDuration, runningSeconds } from '../shared/time.js';
import { pageTitle } from './format.js';
import { ChevronRightIcon } from './icons.jsx';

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

// Shows how long you've spent on distracting apps today: a large live total,
// then one row per app with a bar sized against the biggest app. Each row
// opens to list the pages the time went to.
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
  const largest = apps[0]?.[1] ?? 0;

  return (
    <section className="today" aria-labelledby="today-title">
      <div className="today-head">
        <h2 id="today-title" className="section-title">Distracted today</h2>
        {session && (
          <span className="live">
            <span className="live-dot" aria-hidden="true" />
            Counting {session.app}
          </span>
        )}
      </div>

      <p className="today-total">
        <span className="visually-hidden">{formatDuration(total)}</span>
        {(total === 0 ? [[0, 'm']] : durationParts(total)).map(([value, unit], i) => (
          <span key={unit} className="today-part" aria-hidden="true">
            <span className="today-number">{i > 0 ? String(value).padStart(2, '0') : value}</span>
            <span className="today-unit">{unit}</span>
          </span>
        ))}
      </p>

      {apps.length === 0 ? (
        <p className="hint">
          Time on YouTube, X, Reddit, Instagram and TikTok adds up here while you browse.
        </p>
      ) : (
        <ul className="ledger">
          {apps.map(([name, seconds]) => {
            const pages = Object.entries(pageSeconds[name] ?? {}).sort(
              (a, b) => b[1].seconds - a[1].seconds,
            );

            return (
              <li key={name}>
                <details className="ledger-app">
                  <summary>
                    <span className="ledger-name">{name}</span>
                    <span className="ledger-time">{formatDuration(seconds)}</span>
                    <ChevronRightIcon size={14} className="ledger-chevron" />
                    <span className="ledger-bar" aria-hidden="true">
                      <span
                        style={{ width: `${(seconds / largest) * 100}%`, background: appColor(name) }}
                      />
                    </span>
                  </summary>

                  {pages.length > 0 && (
                    <ul className="ledger-pages">
                      {pages.map(([path, page]) => (
                        <li key={path} title={page.title}>
                          <span className="ledger-page-title">{pageTitle(page.title, name)}</span>
                          <span className="ledger-page-time">{formatDuration(page.seconds)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
