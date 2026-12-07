// Date wording for the panel.

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Today's date as YYYY-MM-DD in local time (the format <input type="date"> uses).
export const todayISO = () => new Date().toLocaleDateString('en-CA');

// A goal's deadline ("2026-12-14") in words, plus a tone for colouring it:
// 'late' (overdue), 'soon' (today or tomorrow) or 'normal'.
export function dueLabel(deadline) {
  if (!deadline) return { text: 'No date', tone: 'normal' };

  const due = new Date(`${deadline}T00:00`); // local midnight, not UTC
  const days = Math.round((due - startOfToday()) / DAY_MS);

  if (days < -1) return { text: `${-days} days overdue`, tone: 'late' };
  if (days === -1) return { text: 'Due yesterday', tone: 'late' };
  if (days === 0) return { text: 'Due today', tone: 'soon' };
  if (days === 1) return { text: 'Tomorrow', tone: 'soon' };
  if (days < 7) return { text: due.toLocaleDateString(undefined, { weekday: 'long' }), tone: 'normal' };

  const sameYear = due.getFullYear() === new Date().getFullYear();
  return {
    text: due.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      ...(sameYear ? {} : { year: 'numeric' }),
    }),
    tone: 'normal',
  };
}

// A past timestamp, short: "Just now", "12 min ago", "3 h ago", "Dec 6, 4:05 PM".
export function timeAgo(ms) {
  const minutes = Math.floor((Date.now() - ms) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 12 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// Strip the site name browsers put at the end of a tab title:
// "Some video - YouTube" -> "Some video", "Home / X" -> "Home".
export function pageTitle(title, appName) {
  const suffix = new RegExp(`\\s[-–—|/]\\s${appName}$`);
  return title.replace(suffix, '') || title;
}

// Gemini sometimes wraps its quote in quotation marks; the panel adds its own.
export const unquote = (text) => text.replace(/^["“”]+|["“”]+$/g, '').trim();
