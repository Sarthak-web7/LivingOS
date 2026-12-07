// Settings for the distraction tracker. Change these to tune how LivingOS nudges you.

// The list of distracting apps (and their domains) lives in src/shared/apps.js,
// because the panel needs it too.

// After this many distracted minutes, ask Gemini for a nudge.
// TESTING: 1 minute. Raise this (e.g. 15) for real use.
export const NUDGE_AFTER_MINUTES = 1;

// What each nudge contains:
//   'random' - TESTING: a coin flip picks either a quote OR a suggestion.
//   'both'   - a quote AND a suggestion every time.
export const NUDGE_MODE = 'random';

// If the Gemini call fails, try again after this many more distracted minutes.
export const RETRY_AFTER_MINUTES = 2;

// Keep at most this many quotes and suggestions in storage.
export const MAX_SAVED = 100;
