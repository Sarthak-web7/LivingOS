import { useEffect, useRef } from 'react';
import { useStorageValue } from './useStorageValue.js';
import { timeAgo } from './format.js';
import { ChevronLeftIcon } from './icons.jsx';

const NO_SUGGESTIONS = [];

// Shows every suggestion Gemini has given (not the quotes), newest first.
export default function SuggestionsPage({ onBack }) {
  const suggestions = useStorageValue('suggestions', NO_SUGGESTIONS);
  const headingRef = useRef(null);

  // Move focus to the page title so keyboard and screen-reader users land here.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const handleClear = () => {
    chrome.storage.local.set({ suggestions: [] });
  };

  return (
    <div className="page">
      <div className="page-head">
        <button type="button" className="back-button" onClick={onBack}>
          <ChevronLeftIcon size={15} />
          Back
        </button>
        <h1 className="page-title" ref={headingRef} tabIndex={-1}>
          Suggestions
        </h1>
        {suggestions.length > 0 && (
          <p className="page-sub">
            {suggestions.length === 1 ? '1 suggestion' : `${suggestions.length} suggestions`} from Gemini,
            newest first
          </p>
        )}
      </div>

      {suggestions.length === 0 ? (
        <p className="hint">
          No suggestions yet. They appear after you spend a while on a distracting site.
        </p>
      ) : (
        <>
          <ul className="group suggestion-list">
            {suggestions.map((s) => (
              <li key={s.id} className="suggestion-row">
                <p className="suggestion-text">{s.text}</p>
                <p className="suggestion-goal">For “{s.goal}”</p>
                <p className="suggestion-foot">
                  <span>After {s.minutes} min on {s.site}</span>
                  <span className="suggestion-when">{timeAgo(s.createdAt)}</span>
                </p>
              </li>
            ))}
          </ul>
          <button type="button" className="button button-danger" onClick={handleClear}>
            Clear all suggestions
          </button>
        </>
      )}
    </div>
  );
}
