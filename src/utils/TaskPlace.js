// fork alexdev: which project a task belongs to, and who has it only when it is
// somebody else: on your own list your own name says nothing.
export const taskPlace = (chore, { members, projects, userId }) => {
  const project =
    (projects || []).find(
      item => chore?.projectId && String(item.id) === String(chore.projectId),
    ) || null
  if (!userId || chore?.assignedTo === undefined) {
    return { anyone: false, assignee: null, project }
  }
  const mine = String(chore.assignedTo) === String(userId)
  return {
    anyone: chore.assignedTo === null,
    assignee: mine
      ? null
      : (members || []).find(
          member => String(member.userId) === String(chore.assignedTo),
        ) || null,
    project,
  }
}
