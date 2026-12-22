// The first screen on a listed site past the day's limit: the limit, your current task, a few lines about it, and the easiest choice
// on the page, going back to it. "I still want in" is a quiet link with "Your call." under it.
import { useEffect, useRef, useState } from 'react'
import { duration } from '../shared/format.js'
import { breakNo, cardLines, nextStepFor } from '../shared/gateFlow.js'
import { goalText } from '../shared/goal.js'
import { send } from '../shared/store.js'
import { worthLine } from '../shared/worth.js'
import { backLabel, Frame, placeOf, TaskRing, useBack } from './parts.jsx'

export function Card({ domain, data, task, nowMin, usedMin, used, onIn }) {
  const { settings, day, tasks, today, worth, nextSteps } = data
  const [visitNo] = useState(() => day.gate.visits + 1) // fixed for this card, so its lines don't shift
  const logged = useRef(false)
  const { ack, back } = useBack(day)

  useEffect(() => {
    if (logged.current) return
    logged.current = true
    send('gate:log', { field: 'visits' })
  }, [])

  const goal = goalText(settings, today)
  const lines = cardLines({
    goal,
    task,
    nextStep: nextStepFor(nextSteps, today, task?.id),
    tasks,
    today,
    nowMin,
    visitNo,
    usedMin,
    worthLine: worthLine(worth, domain),
  })
  const offerStart = task && breakNo(day) >= 3

  async function start() {
    await send('start:begin', { taskId: task.id })
    location.href = placeOf(task)
  }

  return (
    <Frame tone="day">
      <TaskRing task={task} value={used} label={`${Math.round(used * 100)}% of today's limit used`} />
      <h1 className="gate-q num">{settings.budgetMin ? `Your ${duration(settings.budgetMin * 60)} is up.` : 'No scrolling today.'}</h1>
      <p className="gate-sub">A break takes a boss fight now.</p>
      <ul className="gate-slot gate-lines">
        {lines.map((line, i) => (
          <li key={line} className={goal && i === 0 ? 'gate-goal' : undefined}>
            {line}
          </li>
        ))}
      </ul>
      <div className="gate-actions">
        {ack ? (
          <p className="gate-ack" role="status">
            {ack}
          </p>
        ) : (
          <>
            <button className="pill wide" onClick={() => back(task, { acknowledge: true })}>
              {backLabel(task)}
            </button>
            {offerStart && (
              <button className="pill wide" onClick={start}>
                Start 2 minutes on {task.title}
              </button>
            )}
            <div className="gate-in">
              <button className="link" onClick={onIn}>
                I still want in
              </button>
              <p className="small muted">Your call.</p>
            </div>
          </>
        )}
      </div>
    </Frame>
  )
}
