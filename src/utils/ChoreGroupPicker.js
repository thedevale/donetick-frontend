// fork alexdev: one "Move to a group" dialog for the whole app. Menus call
// openChoreGroupPicker; the dialog mounted in App registers itself here.
let listener = null

export const openChoreGroupPicker = (choreIds, currentGroupId = null) => {
  const ids = [...new Set((choreIds || []).filter(id => Number.isInteger(id)))]
  if (ids.length === 0 || !listener) return false
  listener({ choreIds: ids, currentGroupId: currentGroupId ?? null })
  return true
}

export const registerChoreGroupPicker = handler => {
  listener = handler
  return () => {
    if (listener === handler) listener = null
  }
}
