// fork alexdev: structured chore metadata (source, due origin, event,
// planned day). Informational only: nothing here changes how a chore is
// completed or scheduled.
import { linkFromHref } from './ExternalLinks'

export const SOURCE_LABELS = Object.freeze({
  anytype: 'AnyType',
  'google-tasks': 'Google Tasks',
  'my-invoices': 'My-Invoices',
  n8n: 'n8n',
  notion: 'Notion',
  'review-server': 'Review Server',
})

export const COMPLETION_MODES = ['manual', 'source_verified', 'bidirectional']
export const DUE_ORIGINS = ['explicit', 'derived', 'manual']
export const SYNC_STATUSES = ['ok', 'pending', 'error', 'stale']

const PLANNED_DATE = /^\d{4}-\d{2}-\d{2}$/

export const sourceLabel = system => {
  if (!system) return ''
  if (SOURCE_LABELS[system]) return SOURCE_LABELS[system]
  return system
    .split(/[-_.]/)
    .filter(Boolean)
    .map(part => part[0].toUpperCase() + part.slice(1))
    .join(' ')
}

/** Local calendar day of a planned date, without the UTC shift of new Date(). */
export const parsePlannedDate = value => {
  if (typeof value !== 'string' || !PLANNED_DATE.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 ? date : null
}

/**
 * Everything the task view shows about the metadata, or null when the chore
 * has none. Values the client does not know are left out, not guessed.
 */
export const describeChoreMetadata = chore => {
  if (!chore) return null
  const source = chore.source?.system ? chore.source : null
  const result = {
    dueOrigin: DUE_ORIGINS.includes(chore.dueOrigin) ? chore.dueOrigin : null,
    dueReason: chore.dueReason?.trim() || null,
    event: chore.eventAt
      ? { allDay: Boolean(chore.eventAllDay), at: chore.eventAt }
      : null,
    plannedDate: parsePlannedDate(chore.plannedDate) ? chore.plannedDate : null,
    source: null,
  }
  if (source) {
    const label = sourceLabel(source.system)
    result.source = {
      completionMode: COMPLETION_MODES.includes(source.completionMode)
        ? source.completionMode
        : null,
      externalId: source.externalId || null,
      label,
      link: source.url ? linkFromHref(source.url, label) : null,
      sync:
        source.sync && SYNC_STATUSES.includes(source.sync.status)
          ? {
              at: source.sync.at || null,
              error: source.sync.error || null,
              status: source.sync.status,
            }
          : null,
      system: source.system,
    }
  }
  const empty =
    !result.source &&
    !result.dueOrigin &&
    !result.dueReason &&
    !result.event &&
    !result.plannedDate
  return empty ? null : result
}

/** Value for a datetime-local input from an RFC 3339 timestamp. */
export const toDateTimeInput = value => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** RFC 3339 timestamp from a datetime-local or date input, '' when empty. */
export const fromDateTimeInput = (value, allDay = false) => {
  if (!value) return ''
  const day = value.slice(0, 10)
  const date = allDay
    ? parsePlannedDate(day)
    : new Date(value.length === 10 ? `${value}T00:00` : value)
  if (!date || Number.isNaN(date.getTime())) return ''
  return date.toISOString()
}

/**
 * The editor's part of a chore request. Empty strings clear a stored value;
 * the source is left out, so the editor never touches it.
 */
export const toMetadataPayload = ({ eventAllDay, eventAt, plannedDate }) => ({
  eventAllDay: Boolean(eventAt) && Boolean(eventAllDay),
  eventAt: fromDateTimeInput(eventAt, eventAllDay),
  plannedDate: parsePlannedDate(plannedDate) ? plannedDate : '',
})
