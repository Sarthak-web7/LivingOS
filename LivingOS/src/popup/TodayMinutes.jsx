import { useStorageValue } from './useStorageValue.js';

const NO_USAGE = null;

// Shows how many minutes you've spent on distracting sites today.
// Reads the `usage` record the background script updates every minute:
// { date: 'YYYY-MM-DD', bySite: { 'youtube.com': 12 }, sinceNudge: 12 }
export default function TodayMinutes() {
  const usage = useStorageValue('usage', NO_USAGE);

  // The background only resets `usage` when it counts a new minute, so a record
  // from yesterday can still be in storage. Treat it as zero.
  const today = new Date().toLocaleDateString('en-CA');
  const bySite = usage?.date === today ? usage.bySite : {};

  // Biggest time-sink first.
  const sites = Object.entries(bySite).sort((a, b) => b[1] - a[1]);
  const total = sites.reduce((sum, [, minutes]) => sum + minutes, 0);

  return (
    <section className="today-minutes">
      <div className="today-header">
        <span>Today's distracted minutes</span>
        <span className="today-total">{total} min</span>
      </div>

      {sites.length > 0 && (
        <ul className="today-sites">
          {sites.map(([site, minutes]) => (
            <li key={site}>
              <span>{site}</span>
              <span>{minutes} min</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
