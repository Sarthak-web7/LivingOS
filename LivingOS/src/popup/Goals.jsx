import { useEffect, useState } from 'react';
import { dueLabel, todayISO } from './format.js';
import { CloseIcon, PlusIcon } from './icons.jsx';

// Starting values for the form; reused to clear it after a goal is added.
const EMPTY_FORM = { goal: '', deadline: '' };

// Clicking a goal's circle moves it to the next status.
const STATUSES = ['pending', 'in progress', 'completed'];
const STATUS_LABEL = {
  pending: 'Not started',
  'in progress': 'In progress',
  completed: 'Done',
};
const nextStatus = (status) => STATUSES[(STATUSES.indexOf(status) + 1) % STATUSES.length];

// Open goals first, closest deadline at the top; finished goals sink to the bottom.
// (Only the display order: storage keeps the order goals were added in.)
function sortForDisplay(goals) {
  return [...goals].sort((a, b) => {
    const aDone = a.status === 'completed';
    const bDone = b.status === 'completed';
    if (aDone !== bDone) return aDone ? 1 : -1;
    return (a.deadline || '9999').localeCompare(b.deadline || '9999');
  });
}

// The ring next to each goal. Empty = not started, half = in progress, filled with a tick = done.
function StatusRing({ status }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <circle cx="9" cy="9" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {status === 'in progress' && <path d="M9 4.5a4.5 4.5 0 0 1 0 9Z" fill="currentColor" />}
      {status === 'completed' && (
        <>
          <circle cx="9" cy="9" r="7.25" fill="currentColor" />
          <path
            d="M5.75 9.25 8 11.5l4.25-4.75"
            fill="none"
            stroke="var(--on-accent)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

export default function Goals() {
  // Goal format: { id, goal: description, status, deadline: 'YYYY-MM-DD' }
  const [goals, setGoals] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  // Load saved goals once, when the panel opens.
  useEffect(() => {
    chrome.storage.local.get({ goals: [] }).then((result) => {
      setGoals(result.goals);
      setLoaded(true);
    });
  }, []);

  // Save goals whenever they change (after the first load).
  useEffect(() => {
    if (!loaded) return;
    chrome.storage.local.set({ goals });
  }, [goals, loaded]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const closeForm = () => {
    setAdding(false);
    setFormData(EMPTY_FORM);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const goal = formData.goal.trim();
    if (!goal) return;

    setGoals((prev) => [
      ...prev,
      { id: crypto.randomUUID(), goal, status: 'pending', deadline: formData.deadline },
    ]);
    // Stay open so several goals can be added in a row.
    setFormData(EMPTY_FORM);
  };

  const cycleStatus = (id) => {
    setGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, status: nextStatus(g.status) } : g)),
    );
  };

  const handleRemove = (id) => {
    setGoals((prev) => prev.filter((goal) => goal.id !== id));
  };

  const openCount = goals.filter((g) => g.status !== 'completed').length;

  return (
    <section className="goals" aria-labelledby="goals-title">
      <div className="section-head">
        <h2 id="goals-title" className="section-title">Goals</h2>
        {goals.length > 0 && <span className="section-aside">{openCount} open</span>}
      </div>

      <div className="group">
        {goals.length > 0 && (
          <ul className="goal-list">
            {sortForDisplay(goals).map((goal) => {
              const done = goal.status === 'completed';
              const due = dueLabel(goal.deadline);
              const next = STATUS_LABEL[nextStatus(goal.status)];

              return (
                <li key={goal.id} className="goal" data-status={goal.status}>
                  <button
                    type="button"
                    className="goal-status"
                    onClick={() => cycleStatus(goal.id)}
                    aria-label={`${goal.goal}: ${STATUS_LABEL[goal.status]}. Mark as ${next.toLowerCase()}`}
                    title={`${STATUS_LABEL[goal.status]}. Click for ${next.toLowerCase()}`}
                  >
                    <StatusRing status={goal.status} />
                  </button>

                  <div className="goal-body">
                    <p className="goal-title">{goal.goal}</p>
                    <p className="goal-meta">
                      {goal.status === 'in progress' && <span className="goal-progress">In progress</span>}
                      <span className="goal-due" data-tone={done ? 'normal' : due.tone}>
                        {due.text}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    className="icon-button goal-remove"
                    onClick={() => handleRemove(goal.id)}
                    aria-label={`Delete goal: ${goal.goal}`}
                    title="Delete goal"
                  >
                    <CloseIcon size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {adding ? (
          <form
            className="composer"
            onSubmit={handleSubmit}
            onKeyDown={(e) => e.key === 'Escape' && closeForm()}
          >
            <label className="visually-hidden" htmlFor="goal">Goal</label>
            <input
              type="text"
              id="goal"
              name="goal"
              className="composer-input"
              placeholder="What do you want to get done?"
              autoComplete="off"
              value={formData.goal}
              onChange={handleChange}
              required
              autoFocus
            />

            <div className="composer-row">
              <label className="composer-date" title="Due date">
                <span className="visually-hidden">Due date</span>
                <input
                  type="date"
                  name="deadline"
                  min={todayISO()}
                  value={formData.deadline}
                  onChange={handleChange}
                  required
                />
              </label>
              <div className="composer-actions">
                <button type="button" className="button button-quiet" onClick={closeForm}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary">
                  Add goal
                </button>
              </div>
            </div>
          </form>
        ) : (
          <button type="button" className="goal-add" onClick={() => setAdding(true)}>
            <PlusIcon size={15} />
            {goals.length === 0 ? 'Add your first goal' : 'Add a goal'}
          </button>
        )}
      </div>

      {goals.length === 0 && !adding && (
        <p className="hint">Gemini uses your goals and their deadlines to decide what to nudge you toward.</p>
      )}
    </section>
  );
}
