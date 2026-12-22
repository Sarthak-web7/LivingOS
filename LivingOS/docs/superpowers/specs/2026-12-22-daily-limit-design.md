# Daily limit: free until it's used, then the gate

December 22, 2026. Changes when the gate from `2026-12-22-gate-redesign-design.md` applies.

## Intent

The user: pick a daily limit for scrolling (60 minutes or so), know it's there, and "if you cross the limit then you face the consequences".

## Approaches

1. **Free until the limit, then the gate and boss fights.** Picked by the user. Gives up the gate's moment of choice early in the day.
2. Gate all day, then a hard stop until tomorrow. The old rule, only made clearer.

## Rules

- Listed sites open freely until `settings.budgetMin` minutes of distracted time are used today. All listed sites share it.
- Then every listed site is shut. A break takes the 10-second pause and a boss fight, and isn't capped by minutes. There is no "spent" wall.
- A locked block shuts the sites whatever is left. A new day, or the block's end, opens them again, and gate tabs left open move on to their site.
- Raising the limit waits until tomorrow; lowering it applies now. A limit of 0 means the gate is always on.
- Warnings show on the page at 80%, and with 5 minutes left when the limit is over 25 minutes, at any hour.
- The island shows on every listed site and counts down what's left.
- Before the limit, a YouTube task visit (video checks, not counted as distraction) starts from the island's task list, with no pause.

## How

- `gateFlow.js` `sitesShut` decides; `background/gate.js` `sweepLimit` runs after each tick and heartbeat and rebuilds the redirect rules only on a change.
- `gatedDomains` in local storage is the list of sites shut right now. The gate page and search's "Gated" tag read it.
- The storage key stays `budgetMin`, so saved settings carry over.
