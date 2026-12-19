// Every write the worker makes runs through this queue, one after another,
// so two events that read-modify-write the same record can't overwrite each other.
let tail = Promise.resolve()

export function run(task, label = 'task') {
  const result = tail.then(task)
  tail = result.catch((error) => console.error(`[LivingOS] ${label} failed:`, error))
  return result
}
