// The deadline tally: one mark for every day from when the countdown began to the deadline,
// scratched out each evening the way a prisoner counts days on a wall.
import { addDays, dayKey, daysUntil } from './dates.js'

const START_OF = (task, today) => task.tallyFrom ?? (task.createdAt ? dayKey(task.createdAt) : today)

// One entry per day: 'crossed' (you marked it), 'missed' (it went by unmarked),
// 'today' (yours to mark tonight), 'left' (still to come).
export function tallySlots(task, today = dayKey()) {
  if (!task?.due) return []
  const crossed = new Set(task.tally ?? [])
  let day = START_OF(task, today)
  if (day > task.due) day = task.due
  const slots = []
  for (; day <= task.due; day = addDays(day, 1)) {
    if (crossed.has(day)) slots.push('crossed')
    else if (day < today) slots.push('missed')
    else if (day === today) slots.push('today')
    else slots.push('left')
  }
  return slots
}

// Whole days from today to the deadline: 0 on the day, negative once it has passed.
export function daysLeft(task, today = dayKey()) {
  return task?.due ? daysUntil(task.due, today) : null
}

// Amber territory: two days or fewer, or overdue.
export function isUrgent(task, today = dayKey()) {
  const left = daysLeft(task, today)
  return left !== null && left <= 2
}

export function crossedToday(task, today = dayKey()) {
  return (task?.tally ?? []).includes(today)
}

// '6 days left', '1 day left', 'Due today', '3 days over'
export function leftText(left) {
  if (left === null) return 'No deadline'
  if (left === 0) return 'Due today'
  if (left < 0) return `${-left} ${left === -1 ? 'day' : 'days'} over`
  return `${left} ${left === 1 ? 'day' : 'days'} left`
}
