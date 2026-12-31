// fork alexdev: "In progress" is a mark, not a stopwatch. The server still keeps
// a time session under it, but the clock stays hidden on this device until asked.
const STORAGE_KEY = 'showTaskTimer'

export const isTimerVisible = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export const saveTimerVisible = visible =>
  localStorage.setItem(STORAGE_KEY, visible ? 'true' : 'false')

/**
 * Status that decides the one-tap button of a card. With the clock hidden a
 * started task keeps "Complete" there instead of turning it into "Pause".
 */
export const quickActionStatus = (chore, timerVisible = isTimerVisible()) =>
  (!timerVisible || chore.waiting) && (chore.status === 1 || chore.status === 2)
    ? 0
    : chore.status
