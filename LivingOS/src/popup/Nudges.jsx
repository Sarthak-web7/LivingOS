import { useStorageValue } from './useStorageValue.js';
import { timeAgo, unquote } from './format.js';
import { ChevronRightIcon } from './icons.jsx';

const NO_ITEMS = [];

// The latest quote and suggestion from Gemini, with a way into the full list.
export default function Nudges({ onOpenSuggestions }) {
  // Written by the background script; these update live. Newest first.
  const quotes = useStorageValue('quotes', NO_ITEMS);
  const suggestions = useStorageValue('suggestions', NO_ITEMS);

  const quote = quotes[0];
  const latest = suggestions[0];

  return (
    <section className="nudges" aria-labelledby="nudges-title">
      <div className="section-head">
        <h2 id="nudges-title" className="section-title">Nudges</h2>
      </div>

      {!quote && !latest && (
        <p className="hint">
          After a few minutes on a distracting site, Gemini sends a nudge as a notification. The latest
          one stays here.
        </p>
      )}

      {quote && (
        <blockquote className="quote">
          <p>{unquote(quote.text)}</p>
        </blockquote>
      )}

      {latest && (
        <button type="button" className="group suggestion-card" onClick={onOpenSuggestions}>
          <span className="suggestion-text">{latest.text}</span>
          <span className="suggestion-foot">
            <span className="suggestion-when">{timeAgo(latest.createdAt)}</span>
            <span className="suggestion-all">
              {suggestions.length === 1 ? 'Open' : `All ${suggestions.length} suggestions`}
              <ChevronRightIcon size={14} />
            </span>
          </span>
        </button>
      )}
    </section>
  );
}
