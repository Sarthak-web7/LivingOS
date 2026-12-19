// The boss is named after what you're avoiding, and taunts you with your own plan.
import { daysUntil } from '../shared/dates.js'

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth']

function titleCase(text) {
  return text
    .split(/\s+/)
    .slice(0, 5)
    .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ')
}

export function bossName(task, passNo) {
  const ordinal = ORDINALS[Math.min(passNo, ORDINALS.length) - 1]
  const subject = task ? `The ${titleCase(task.title.replace(/^the\s+/i, ''))}` : 'The Warden'
  return `${subject}, ${ordinal} of Its Name`
}

export function bossTaunt({ task, deadline, openCount, usedMin, budgetMin, passNo, today }) {
  const lines = []
  if (deadline) {
    const d = daysUntil(deadline.due, today)
    if (d <= 0) lines.push(`${deadline.title} is due today. And you came here.`)
    else if (d === 1) lines.push(`${deadline.title} is due tomorrow. Interesting choice.`)
    else lines.push(`${d} days to the deadline and you came here.`)
  }
  if (passNo > 1) lines.push(`Pass ${passNo} today. I remember the others.`)
  if (openCount > 0) lines.push(`${openCount} ${openCount === 1 ? 'task' : 'tasks'} left. I can wait.`)
  if (usedMin > budgetMin / 2) lines.push(`${usedMin} minutes gone already. Let's make it more.`)
  if (task) lines.push(`${task.title} isn't going anywhere. Neither am I.`)
  lines.push('Earn it.')
  return lines[(passNo - 1) % lines.length]
}
