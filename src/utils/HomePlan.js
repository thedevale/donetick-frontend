// fork alexdev: what each list of Home holds. A task is in one list only, the
// first that wants it: in progress, to do now, with an outcome, put aside,
// coming in the next days, worth starting.
import {
  isInProgress,
  isToDoNow,
  isUpcoming,
  plannedDay,
  startOfDay,
} from './ChoreAgenda.js'
import { hasOutcome } from './Outcome.js'
import { dayText, isWaiting, waitingOrder } from './Waiting.js'

const PENDING_APPROVAL = 3
const PRIORITY_ORDER = [1, 2, 3, 4, 0]
export const START_LIMIT = 5

// A label that says "not now", in the languages of this fork.
const LATER_LABELS = ['più avanti', 'later', 'someday']

const isForLater = chore =>
  (chore?.labelsV2 || []).some(label =>
    LATER_LABELS.includes(
      String(label?.name || '')
        .normalize('NFC')
        .trim()
        .toLowerCase(),
    ),
  )

const isOneOff = chore =>
  !chore?.frequencyType || ['no_repeat', 'once'].includes(chore.frequencyType)

const dueTime = chore =>
  chore.nextDueDate ? new Date(chore.nextDueDate).getTime() : Infinity

const byPriority = (a, b) =>
  PRIORITY_ORDER.indexOf(a.priority || 0) -
  PRIORITY_ORDER.indexOf(b.priority || 0)

const byDue = (a, b) => {
  const [dueA, dueB] = [dueTime(a), dueTime(b)]
  return dueA === dueB ? 0 : dueA - dueB
}

const createdTime = chore => new Date(chore.createdAt || 0).getTime()

/** The day to work on it, or the day it is due: whichever comes first. */
export const comingDay = (chore, now = new Date()) => {
  const today = dayText(now)
  return [plannedDay(chore), chore.nextDueDate && new Date(chore.nextDueDate)]
    .filter(Boolean)
    .map(day => dayText(day))
    .filter(day => day > today)
    .sort()[0]
}

/** The tasks of the next seven days as [{ day, chores }], a day at a time. */
export const comingDays = (chores, now = new Date()) => {
  const days = new Map()
  chores.forEach(chore => {
    const day = comingDay(chore, now)
    days.set(day, [...(days.get(day) || []), chore])
  })
  return [...days.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, list]) => ({
      chores: list.sort((a, b) => byPriority(a, b) || byDue(a, b)),
      day,
    }))
}

/**
 * Useful and not urgent: priority 1 and 2 first, then those with no date, the
 * oldest on top. Left out: repeating tasks, those put aside or labelled for
 * later, and those with a day of their own ahead.
 */
export const worthStarting = (chores, now = new Date()) => {
  const free = chores.filter(
    chore =>
      isOneOff(chore) &&
      !isWaiting(chore, now) &&
      !isForLater(chore) &&
      !(plannedDay(chore) > startOfDay(now)),
  )
  const isImportant = chore => chore.priority === 1 || chore.priority === 2
  return [
    ...free
      .filter(isImportant)
      .sort(
        (a, b) =>
          byPriority(a, b) || byDue(a, b) || createdTime(a) - createdTime(b),
      ),
    ...free
      .filter(chore => !isImportant(chore) && !chore.nextDueDate)
      .sort((a, b) => createdTime(a) - createdTime(b)),
  ].slice(0, START_LIMIT)
}

/** Whole days since the task was created, or null. */
export const openDays = (chore, now = new Date()) =>
  chore.createdAt
    ? Math.max(
        0,
        Math.round(
          (startOfDay(now) - startOfDay(new Date(chore.createdAt))) / 86400000,
        ),
      )
    : null

/**
 * Every list of Home. `isOn` tells which sections are visible: a task leaves
 * the other lists only for one that can be seen.
 */
export const homePlan = (chores, isOn = () => true, now = new Date()) => {
  let left = chores
  const take = (wanted, isVisible = true) => {
    if (!isVisible) return []
    const taken = left.filter(wanted)
    left = left.filter(chore => !taken.includes(chore))
    return taken
  }
  const isPending = chore => chore.status === PENDING_APPROVAL
  take(isPending, isOn('review'))
  const inProgress = take(isInProgress)
  const toDoNow = take(chore => isToDoNow(chore, now))
  const withOutcome = take(hasOutcome, isOn('outcome'))
  const waiting = take(chore => isWaiting(chore, now), isOn('waiting')).sort(
    waitingOrder,
  )
  take(isPending)
  const coming = comingDays(
    take(chore => isUpcoming(chore, now)),
    now,
  )
  return {
    coming,
    inProgress,
    start: worthStarting(left, now),
    toDoNow,
    waiting,
    withOutcome,
  }
}

/** The first due date ahead among some tasks, those put aside left out. */
export const nextDue = (chores, now = new Date()) =>
  chores
    .filter(
      chore =>
        chore.nextDueDate &&
        new Date(chore.nextDueDate) >= now &&
        !isWaiting(chore, now),
    )
    .sort(byDue)[0]?.nextDueDate || null
