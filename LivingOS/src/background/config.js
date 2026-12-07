// Settings for the distraction tracker. Change these to tune how LivingOS nudges you.

// Sites that count as "distracting". Subdomains match too (www.youtube.com, m.youtube.com).
export const DISTRACTING_SITES = [
  'youtube.com',
  'instagram.com',
  'facebook.com',
  'x.com',
  'twitter.com',
  'reddit.com',
  'tiktok.com',
];

// After this many distracted minutes, ask Gemini for a nudge.
export const NUDGE_AFTER_MINUTES = 15;

// If the Gemini call fails, try again after this many more distracted minutes.
export const RETRY_AFTER_MINUTES = 5;

// Keep at most this many quotes and suggestions in storage.
export const MAX_SAVED = 100;
