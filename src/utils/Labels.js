import { isWorkTypeLabel } from './WorkTypes'

// Underscore-prefixed labels are reserved for system/filter conditions.
export const isSystemLabel = label => label?.name?.startsWith('_') === true

export const visibleLabels = labels =>
  // fork alexdev: the kind of work has its own chip.
  (labels || []).filter(
    label => !isSystemLabel(label) && !isWorkTypeLabel(label),
  )
