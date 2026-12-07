import { useStorageValue } from './useStorageValue.js';

const NO_SUGGESTIONS = [];

const formatTime = (ms) =>
  new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

// Shows every suggestion Gemini has given (not the quotes), newest first.
export default function SuggestionsPage({ onBack }) {
  const suggestions = useStorageValue('suggestions', NO_SUGGESTIONS);

  const handleClear = () => {
    chrome.storage.local.set({ suggestions: [] });
  };

  return (
    <div className="page">
      <div className="page-header">
        <button type="button" className="link-button" onClick={onBack}>
          ← Back
        </button>
        <h2>Gemini suggestions</h2>
      </div>

      {suggestions.length === 0 ? (
        <p className="empty">
          No suggestions yet. They appear here after you spend a while on a distracting site.
        </p>
      ) : (
        <>
          <ul className="goal-list">
            {suggestions.map((s) => (
              <li key={s.id} className="goal-item suggestion-item">
                <p className="goal-title">{s.text}</p>
                <p className="suggestion-meta">
                  For: {s.goal} · after {s.minutes} min on {s.site} · {formatTime(s.createdAt)}
                </p>
              </li>
            ))}
          </ul>
          <button type="button" className="link-button clear-button" onClick={handleClear}>
            Clear all
          </button>
        </>
      )}
    </div>
  );
}
