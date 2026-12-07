// Talks to the Gemini API. Exports one function: getNudge().

// Vite replaces import.meta.env.* with the values from .env.local at build time.
const API_KEY = import.meta.env.VITE_GEMINI_KEY;
const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-flash-latest';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

// Structured output: Gemini must answer with exactly this JSON shape.
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    quote: { type: 'STRING' },
    suggestion: { type: 'STRING' },
    goal: { type: 'STRING' },
  },
  required: ['quote', 'suggestion', 'goal'],
};

function buildPrompt({ goals, site, minutes }) {
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

  const goalLines = goals.length > 0
    ? goals
        .map((g) => `- "${g.goal}" (status: ${g.status}, deadline: ${g.deadline || 'none'})`)
        .join('\n')
    : '- (no goals set yet)';

  return `You are a warm but direct productivity coach inside a browser extension.
The user has spent ${minutes} minutes on ${site} instead of working on their goals.
Today is ${today}.

Their unfinished goals:
${goalLines}

Reply with:
- quote: one original motivational line, at most 15 words, tied to their goals. No author attribution.
- suggestion: one concrete action they can start in the next 10 minutes for their most urgent goal (closest deadline). One sentence, at most 25 words.
- goal: the exact text of the goal the suggestion is for, or "Set a goal" if they have none.
If they have no goals, the suggestion should be to write down one goal in LivingOS.`;
}

export async function getNudge({ goals, site, minutes }) {
  if (!API_KEY || API_KEY.startsWith('paste-')) {
    throw new Error('VITE_GEMINI_KEY is missing. Put your key in .env.local and rebuild.');
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': API_KEY,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt({ goals, site, minutes }) }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Gemini ${res.status}: ${data.error?.message ?? 'unknown error'}`);
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini returned no text (the response may have been blocked).');
  }

  return JSON.parse(text); // { quote, suggestion, goal }
}
