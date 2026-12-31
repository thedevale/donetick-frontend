// fork alexdev: "Waiting". A task that depends on somebody else is put aside
// until a day, when it comes back by itself, or with no day until somebody
// takes it back: whether it still waits is worked out
// from the dates each time. The server does the same sums in
// internal/chore/model/waiting.go, and both run the same examples.

/** The status filters use for a task put aside; it is never stored. */
export const WAITING_STATUS = 4

const pad = part => String(part).padStart(2, '0')

/** Local calendar day as YYYY-MM-DD, `days` from the given one. */
export const dayText = (date, days = 0) => {
  const day = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
  )
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

/** YYYY-MM-DD as a local date. */
export const dayDate = text => {
  const [year, month, day] = text.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/**
 * When the due date brings the task back, or null. Due on a later day than the
 * one the wait began: as that day starts. Due the same day, or moved to the
 * past since: once it has passed. Already overdue when put aside: never.
 */
const dueReturn = ({ due: dueThen, since }, nextDueDate) => {
  if (!nextDueDate) return null
  const due = new Date(nextDueDate)
  const began = new Date(since)
  if (dueThen && new Date(dueThen).getTime() === due.getTime() && due <= began)
    return null
  if (dayText(due) > dayText(began)) return dayDate(dayText(due))
  return new Date(due.getTime() + 1000)
}

/** Still put aside. */
export const isWaiting = (chore, now = new Date()) => {
  const waiting = chore?.waiting
  if (!waiting || (waiting.until && dayText(now) >= waiting.until)) return false
  const back = dueReturn(waiting, chore.nextDueDate)
  return back === null || now < back
}

/**
 * The day it comes back: the one chosen, or an earlier one if it is due; ''
 * when only the user brings it back.
 */
export const returnDay = chore => {
  const back = dueReturn(chore.waiting, chore.nextDueDate)
  const day = back && dayText(back)
  const { until } = chore.waiting
  return day && (!until || day < until) ? day : until
}

/** Whole days since the wait began. */
export const waitingDays = (chore, now = new Date()) =>
  Math.max(
    0,
    Math.round(
      (dayDate(dayText(now)) -
        dayDate(dayText(new Date(chore.waiting.since)))) /
        86400000,
    ),
  )

/** Those with no day first, the longest wait on top; then who is back sooner. */
export const waitingOrder = (a, b) => {
  const [dayA, dayB] = [a, b].map(chore =>
    chore.waiting.until ? returnDay(chore) : '',
  )
  if (dayA !== dayB) return dayA < dayB ? -1 : 1
  return new Date(a.waiting.since) - new Date(b.waiting.since)
}

/** The day a task put aside now until `until` would come back. */
export const plannedReturn = (chore, until, now = new Date()) =>
  returnDay({
    ...chore,
    waiting: { due: chore.nextDueDate, since: now.toISOString(), until },
  })

/**
 * Came back, and nobody has dealt with it yet. Planning it for a later day
 * is dealing with it: from then on that day counts.
 */
export const hasReturned = (chore, now = new Date()) => {
  const waiting = chore?.waiting
  if (!waiting || isWaiting(chore, now)) return false
  const planned = chore.plannedDate
  return !(planned && planned > dayText(now) && planned !== waiting.planned)
}

/** The due date comes before the chosen day, so the task returns earlier. */
export const dueBeforeReturn = (chore, until, now = new Date()) => {
  if (!chore?.nextDueDate) return false
  const due = new Date(chore.nextDueDate)
  return due > now && (!until || dayText(due) < until)
}

/** Changes when a task goes back to be seen: a new day, or a due date passed. */
export const waitingKey = (chores, now = new Date()) =>
  [
    dayText(now),
    ...(chores || [])
      .filter(chore => isWaiting(chore, now))
      .map(({ id }) => id),
  ].join()

// One dialog for the whole app, mounted in App, like "Move to a group".
let listener = null

export const openWaitingDialog = chore => listener?.(chore)

export const registerWaitingDialog = handler => {
  listener = handler
  return () => {
    if (listener === handler) listener = null
  }
}
