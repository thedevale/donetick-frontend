// fork alexdev: the three kinds of work of a task: to talk through, to program,
// to do by hand. The chosen one is a label on the task; without a choice the
// rules of the server suggest one, which is shown but never saved.
export const WORK_TYPES = ['chat', 'code', 'manual']
export const NO_WORK_TYPE = 'none'

// The last settings read from the server. Filters and label lists are plain
// functions called from everywhere, so they look here instead of asking every
// caller to pass the settings along. Kept up to date by useAiLaunchSettings.
let current = null

export const setWorkTypeSettings = settings => {
  current = settings || null
}

const labelIdOf = (key, settings) =>
  settings?.workTypes?.find(type => type.key === key)?.labelId

export const isWorkTypeLabel = (label, settings = current) =>
  Boolean(
    label?.id &&
    settings?.workTypes?.some(
      type => type.labelId && String(type.labelId) === String(label.id),
    ),
  )

/** The kind somebody chose, or null. */
export const chosenWorkType = (chore, settings = current) =>
  WORK_TYPES.find(key => {
    const id = labelIdOf(key, settings)
    return (
      id &&
      (chore?.labelsV2 || []).some(label => String(label.id) === String(id))
    )
  }) || null

const normalize = text =>
  String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

// From the start of a word: "bug" finds "bugs", not "debug".
const hasWord = (title, word) => {
  const wanted = normalize(word).trim()
  if (!wanted) return false
  let at = title.indexOf(wanted)
  while (at !== -1) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(title[at - 1])) return true
    at = title.indexOf(wanted, at + 1)
  }
  return false
}

const matches = (chore, { projectIds, sources, words }) => {
  if (!projectIds?.length && !sources?.length && !words?.length) return false
  if (
    projectIds?.length &&
    !projectIds.some(id => String(id) === String(chore?.projectId))
  )
    return false
  if (
    sources?.length &&
    !sources.some(
      source => normalize(source) === normalize(chore?.source?.system),
    )
  )
    return false
  const title = normalize(chore?.name)
  return !words?.length || words.some(word => hasWord(title, word))
}

/** The kind the first matching rule suggests, or null. */
export const suggestedWorkType = (chore, settings = current) =>
  settings?.workTypeRules?.find(
    rule => WORK_TYPES.includes(rule.type) && matches(chore, rule),
  )?.type || null

/** What the task counts as: the choice first, then the suggestion. */
export const workTypeOf = (chore, settings = current) =>
  chosenWorkType(chore, settings) || suggestedWorkType(chore, settings)

export const workTypeFilter = key => ({
  conditions: [{ type: 'workType', operator: 'is', value: [key] }],
  operator: 'AND',
})

/** Reachable as /chores?filterId=type-<kind>, like the working views. */
export const WORK_TYPE_FILTER_DEFS = Object.fromEntries(
  [...WORK_TYPES, NO_WORK_TYPE].map(key => [
    `type-${key}`,
    {
      filter: workTypeFilter(key),
      name: `type-${key}`,
      nameKey: `workTypes.${key}`,
    },
  ]),
)
