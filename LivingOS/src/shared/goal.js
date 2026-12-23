// The one thing you said you're working toward (settings.goal, goalDue): the countdown before a
// fight and the morning plan show it.
import { daysLeft, leftText } from './tally.js'

// 'Finish CS50, 12 days left'; the goal alone without a date or once it has passed; '' for no goal.
export function goalText({ goal, goalDue } = {}, today) {
  const text = (goal ?? '').trim()
  if (!text) return ''
  const left = daysLeft({ due: goalDue }, today)
  if (left === null || left < 0) return text
  return `${text}, ${leftText(left).toLowerCase()}`
}
