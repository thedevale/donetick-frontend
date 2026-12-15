// fork alexdev: Google Tasks integration — the pure parts of the settings
// page (what is sent, how the dry-run is grouped), kept here to be tested.

export const EXCLUSION_REASONS = [
  'not_assigned',
  'private',
  'project',
  'undated',
  'recurring',
  'horizon',
]

// The settings form as the server expects it. The server refuses enabled
// without a connected account.
export const toSettingsPayload = form => {
  const horizon = String(form?.horizonDays ?? '').trim()
  const days = horizon === '' ? null : Number(horizon)
  return {
    enabled: form?.enabled === true,
    horizonDays: Number.isInteger(days) && days > 0 ? days : null,
    includeRecurring: Boolean(form?.includeRecurring),
    includeUndated: Boolean(form?.includeUndated),
    notesExcerpt: Boolean(form?.notesExcerpt),
    projectIds: Array.from(
      new Set(
        (form?.projectIds || [])
          .map(Number)
          .filter(id => Number.isInteger(id) && id > 0),
      ),
    ),
  }
}

export const isValidHorizon = value => {
  const text = String(value ?? '').trim()
  if (text === '') return true
  const days = Number(text)
  return Number.isInteger(days) && days >= 1 && days <= 3650
}

// Excluded chores grouped by reason, in a stable order, unknown reasons last.
export const groupExcluded = excluded => {
  const groups = new Map()
  for (const item of excluded || []) {
    if (!groups.has(item.reason)) groups.set(item.reason, [])
    groups.get(item.reason).push(item)
  }
  const rank = reason => {
    const index = EXCLUSION_REASONS.indexOf(reason)
    return index === -1 ? EXCLUSION_REASONS.length : index
  }
  return Array.from(groups, ([reason, items]) => ({ items, reason })).sort(
    (a, b) => rank(a.reason) - rank(b.reason),
  )
}

// Tasks of the dry-run grouped by day (YYYY-MM-DD), undated last.
export const groupTasksByDay = tasks => {
  const groups = new Map()
  for (const task of tasks || []) {
    const key = task.due || ''
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(task)
  }
  return Array.from(groups, ([day, items]) => ({
    day: day || null,
    items,
  })).sort((a, b) => {
    if (!a.day) return 1
    if (!b.day) return -1
    return a.day.localeCompare(b.day)
  })
}

// What the server says on the way back from Google
// (/settings/google-tasks?googleTasks=connected|error&reason=...).
export const parseCallbackResult = search => {
  const params = {}
  for (const pair of String(search || '')
    .replace(/^\?/, '')
    .split('&')) {
    const [key, value = ''] = pair.split('=')
    if (!key) continue
    try {
      params[decodeURIComponent(key)] = decodeURIComponent(
        value.replace(/\+/g, ' '),
      )
    } catch {
      /* a malformed parameter is ignored */
    }
  }
  const result = params.googleTasks
  if (result !== 'connected' && result !== 'error') return null
  const reason = (params.reason || '').replace(/[^a-z_]/g, '')
  return { reason: result === 'error' ? reason || 'unknown' : null, result }
}

// "1.2" seconds from the server's milliseconds, or null.
export const formatPushSeconds = ms =>
  Number.isFinite(ms) && ms >= 0 ? (ms / 1000).toFixed(1) : null
