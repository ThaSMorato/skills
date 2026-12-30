// When a ticket's implementation counts as finished, read from its progress file's status.

// `done` is the second value versions before 0.7.0 wrote. This list is the one definition of finished.
const FINISHED = ['completed', 'done']

export function isFinished(ticket) {
  return FINISHED.includes(ticket.progress?.status)
}
