// The fight's pictures: a sheet of frames for you and for the boss, and the room behind them.
// They ship in public/boss (scripts/boss-art/build.py makes the fighters).
import { BOSSES } from './bosses.js'
import { SHEETS } from './sheets.js'

const waiting = new Map()

function picture(src) {
  if (!waiting.has(src)) {
    const img = new Image()
    img.src = src
    waiting.set(
      src,
      img.decode().then(
        () => img,
        (e) => {
          waiting.delete(src) // the next fight tries again
          throw e
        },
      ),
    )
  }
  return waiting.get(src)
}

export const bustOf = (boss) => `/boss/${(BOSSES[boss] ?? BOSSES.hard).art}-bust.webp`

// Everything `boss`'s fight draws with. Called early, during the draw, it is ready by the fight.
export async function loadArt(boss) {
  const { art, room } = BOSSES[boss] ?? BOSSES.hard
  const [you, foe, back] = await Promise.all([picture(SHEETS.duelist.src), picture(SHEETS[art].src), picture(`/boss/${room}.webp`)])
  return { you: { img: you, sheet: SHEETS.duelist }, foe: { img: foe, sheet: SHEETS[art] }, back }
}
