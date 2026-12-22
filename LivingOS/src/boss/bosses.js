// The three bosses the gate's draw picks from. Each is one plain shape on the same attack code, and
// its numbers are fixed: the level and the break of the day change only the odds of drawing it
// (gateFlow.js), never how strong it is. Tuned with scripts/boss-sim.mjs against these targets
// (reactive bot): easy wins 65-75% in 25-45 s, medium 40-50% in 45-75 s, hard 20-30% in 70-110 s.
// The bot's win rate turns sharply on tellScale (between about 0.8 and 0.9); hp moves it gently.
//
// attacks: what it can do; phases: the health fractions where a new phase starts (an attack joins
// the pool once its own phase is reached); hp: slashes to win; pace: how fast it moves and
// recovers; tellScale: how long its warnings last (never under 0.35 s); timeLimit: seconds.
export const BOSSES = {
  easy: {
    name: 'Square',
    shape: 'square',
    attacks: ['lunge', 'slam'],
    phases: [],
    hp: 23,
    pace: 1.4,
    tellScale: 0.85,
    timeLimit: 75,
  },
  medium: {
    name: 'Column',
    shape: 'column',
    attacks: ['lunge', 'slam', 'volley', 'pillars'],
    phases: [0.5],
    hp: 34,
    pace: 1.3,
    tellScale: 0.9,
    timeLimit: 110,
  },
  hard: {
    name: 'Diamond',
    shape: 'diamond',
    attacks: ['lunge', 'slam', 'volley', 'sweep', 'pillars', 'rain'],
    phases: [0.65, 0.3],
    hp: 44,
    pace: 1.3,
    tellScale: 1.0,
    timeLimit: 150,
  },
}
