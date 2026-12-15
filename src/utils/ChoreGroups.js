// fork alexdev: chore groups in the task list. A group is one expandable
// entry that gathers the chores of the same group that are in the list after
// the filters; each chore keeps its own card, buttons and lifecycle.
import { isOverdue, plannedDay } from './ChoreAgenda.js'

/** Key of the per-user preferences in localStorage. */
export const groupPrefsKey = userId => `choreGroupsPrefs:${userId || 'anon'}`

export const readGroupPrefs = (storage, userId) => {
  try {
    const parsed = JSON.parse(storage?.getItem(groupPrefsKey(userId)) || '{}')
    return {
      enabled: parsed.enabled !== false,
      expanded:
        parsed.expanded && typeof parsed.expanded === 'object'
          ? parsed.expanded
          : {},
    }
  } catch {
    return { enabled: true, expanded: {} }
  }
}

export const writeGroupPrefs = (storage, userId, prefs) => {
  try {
    storage?.setItem(groupPrefsKey(userId), JSON.stringify(prefs))
  } catch {
    // storage full or unavailable: the preference only lasts this session
  }
}

const toDay = date =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/**
 * What a group row shows about the chores it holds in the list: how many are
 * open and overdue, the next due date and the next planned day. completed
 * comes from the server (finished chores are not in the list).
 */
export const summarizeGroup = (chores, group, now = new Date()) => {
  let overdue = 0
  let nextDue = null
  let nextPlanned = null
  for (const chore of chores) {
    if (isOverdue(chore, now)) overdue += 1
    if (chore.nextDueDate) {
      const due = new Date(chore.nextDueDate)
      if (!nextDue || due < nextDue) nextDue = due
    }
    const planned = plannedDay(chore)
    if (planned && (!nextPlanned || planned < nextPlanned))
      nextPlanned = planned
  }
  return {
    open: chores.length,
    completed: group?.completed ?? 0,
    overdue,
    nextDueDate: nextDue ? nextDue.toISOString() : null,
    nextPlannedDate: nextPlanned ? toDay(nextPlanned) : null,
  }
}

/**
 * Turns list sections ({name, content: chores}) into sections whose items
 * are chores or groups ({type: 'group', group, chores, summary}). A group
 * appears once, where its first chore would be, and gathers the chores of
 * the group from every section; a group with no chore in the list is not
 * shown. Without groups (or when grouping is off) every item is a chore.
 */
export const groupSections = (
  sections,
  groups,
  { enabled = true, now = new Date() } = {},
) => {
  const byId = new Map((groups || []).map(group => [group.id, group]))
  const wrap = chore => ({ type: 'chore', chore, key: `chore-${chore.id}` })
  if (!enabled || byId.size === 0) {
    return sections.map(section => ({
      ...section,
      items: section.content.map(wrap),
    }))
  }

  const members = new Map()
  for (const section of sections) {
    for (const chore of section.content) {
      if (!byId.has(chore.groupId)) continue
      const list = members.get(chore.groupId) || []
      if (!list.some(other => other.id === chore.id)) list.push(chore)
      members.set(chore.groupId, list)
    }
  }

  const placed = new Set()
  return sections.map(section => {
    const items = []
    for (const chore of section.content) {
      if (!byId.has(chore.groupId)) {
        items.push(wrap(chore))
        continue
      }
      if (placed.has(chore.groupId)) continue
      placed.add(chore.groupId)
      const group = byId.get(chore.groupId)
      const chores = members.get(chore.groupId)
      items.push({
        type: 'group',
        key: `group-${group.id}`,
        group,
        chores,
        summary: summarizeGroup(chores, group, now),
      })
    }
    // A section may end up with no items when its chores belong to groups
    // placed earlier; it is kept so section indexes stay the same.
    return { ...section, items }
  })
}

/** The chores behind a list of items, groups opened up. */
export const itemChores = items =>
  items.flatMap(item => (item.type === 'group' ? item.chores : [item.chore]))
