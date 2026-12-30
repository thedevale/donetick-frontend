// fork alexdev: when a new version may replace the open one by itself. Only on
// pages that are read, never on a form, and never while something is open or
// has been typed: whatever is in doubt waits for the next page.
const READING_ROUTES = [
  /^\/$/,
  /^\/home\/?$/,
  /^\/(my\/)?chores\/?$/,
  /^\/chores\/\d+\/?$/,
  /^\/chores\/\d+\/history\/?$/,
  /^\/(activities|archived|filters|labels|points|projects)\/?$/,
]

// Long enough to finish what a tap has just started.
export const QUIET_MS = 3000
export const SWITCH_PAUSE_MS = 60 * 1000

export const isReadingRoute = path =>
  READING_ROUTES.some(route => route.test(path))

/** True when switching now would interrupt or lose something. */
export const isUserBusy = ({
  hasOpenDialog = false,
  hasTyped = false,
  isEditing = false,
  isSaving = false,
  lastInteraction = 0,
  now = Date.now(),
  path = '/',
}) =>
  hasOpenDialog ||
  hasTyped ||
  isEditing ||
  isSaving ||
  !isReadingRoute(path) ||
  now - lastInteraction < QUIET_MS

/** One switch a minute at most: a failed one must not reload in a loop. */
export const canSwitchAgain = (lastSwitch, now = Date.now()) =>
  !lastSwitch || now - Number(lastSwitch) > SWITCH_PAUSE_MS
