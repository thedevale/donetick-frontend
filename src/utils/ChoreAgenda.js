// fork alexdev: the "Today" and "This week" views look at both the due date
// and the planned day (plannedDate, YYYY-MM-DD, a local calendar day). A task
// put aside is in none of them until it comes back, and then it is for today.
import { hasReturned, isWaiting } from './Waiting.js'

const PLANNED_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Local calendar day of a planned date, or null. */
export const plannedDay = chore => {
  const value = chore?.plannedDate
  if (typeof value !== 'string' || !PLANNED_DATE.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 ? date : null
}

export const startOfDay = now =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate())

const addDays = (day, days) => {
  const next = new Date(day)
  next.setDate(next.getDate() + days)
  return next
}

const dueDate = chore =>
  chore?.nextDueDate ? new Date(chore.nextDueDate) : null

/** The due date has passed, and the task was not put aside. */
export const isOverdue = (chore, now = new Date()) => {
  if (isWaiting(chore, now)) return false
  const due = dueDate(chore)
  return due !== null && due < now
}

/** Started, or started and paused; putting it aside takes it out of here. */
export const isInProgress = chore =>
  !chore?.waiting && (chore?.status === 1 || chore?.status === 2)

/**
 * Today: planned for today, overdue, or due today. What is in progress stays
 * for today until it is done, unless it was planned for a later day.
 */
export const isForToday = (chore, now = new Date()) => {
  if (isWaiting(chore, now)) return false
  if (hasReturned(chore, now)) return true
  const today = startOfDay(now)
  const planned = plannedDay(chore)
  if (isInProgress(chore) && (!planned || planned <= today)) return true
  if (planned && planned.getTime() === today.getTime()) return true
  const due = dueDate(chore)
  if (!due) return false
  return due < now || due.toDateString() === today.toDateString()
}

/** This week: planned or due between today and six days from now. */
export const isForThisWeek = (chore, now = new Date()) => {
  if (isWaiting(chore, now)) return false
  if (hasReturned(chore, now)) return true
  const today = startOfDay(now)
  const end = addDays(today, 7)
  const planned = plannedDay(chore)
  if (planned && planned >= today && planned < end) return true
  const due = dueDate(chore)
  return due !== null && due >= today && due < end
}

/** To do now: overdue, for today or priority 1, and not already started. */
export const isToDoNow = (chore, now = new Date()) =>
  !isInProgress(chore) &&
  !isWaiting(chore, now) &&
  (chore?.priority === 1 || isForToday(chore, now))

/** Planned or due in the next seven days, leaving out what is for today. */
export const isUpcoming = (chore, now = new Date()) => {
  if (isWaiting(chore, now) || isForToday(chore, now)) return false
  const from = addDays(startOfDay(now), 1)
  const end = addDays(from, 7)
  return [plannedDay(chore), dueDate(chore)].some(
    day => day !== null && day >= from && day < end,
  )
}
