// fork alexdev: "Outcome". What Claude or ChatGPT leaves on a task when the
// work is done (internal/chore/model/outcome.go on the server): a couple of
// lines and an https link, to read before closing it. It comes from outside:
// plain text, never HTML, and only https links open.
import { linkFromHref } from './ExternalLinks.js'

export const OUTCOME_READY = 'ready'

const list = chore => (Array.isArray(chore?.outcomes) ? chore.outcomes : [])

/** Still to be read, the newest first. */
export const readyOutcomes = chore =>
  list(chore)
    .filter(outcome => !outcome.closed)
    .reverse()

/** Those of the times it was already completed or skipped, the newest first. */
export const pastOutcomes = chore =>
  list(chore)
    .filter(outcome => outcome.closed)
    .reverse()

export const hasOutcome = chore => readyOutcomes(chore).length > 0

/** The link of an outcome, shown with its site, or null. */
export const outcomeLink = outcome => {
  const href = outcome?.link
  if (typeof href !== 'string' || !/^https:\/\//i.test(href)) return null
  try {
    return linkFromHref(href, new URL(href).host)
  } catch {
    return null
  }
}
