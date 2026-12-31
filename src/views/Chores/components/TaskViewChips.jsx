// fork alexdev: "To do now", "In progress" and "Coming up", with how many, and
// "With outcome" and "Waiting" while there is something in them.
import {
  Bolt,
  HourglassEmpty,
  MarkChatRead,
  PlayCircleOutline,
  Upcoming,
} from '@mui/icons-material'
import { Box, Chip } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { applyFilter } from '../../../utils/FilterEngine'
import { TASK_VIEWS, taskViewFilter } from '../../../utils/TaskViews'

const ICONS = {
  'in-progress': PlayCircleOutline,
  'todo-now': Bolt,
  upcoming: Upcoming,
  waiting: HourglassEmpty,
  'with-outcome': MarkChatRead,
}

const TaskViewChips = ({ activeId, chores, onSelect }) => {
  const { t } = useTranslation('chores')

  return (
    <Box
      role='group'
      aria-label={t('taskViews.label')}
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1 }}
    >
      {TASK_VIEWS.map(view => {
        const Icon = ICONS[view.id]
        const isActive = activeId === view.id
        const count = applyFilter(chores, taskViewFilter(view)).length
        if (view.hideEmpty && count === 0 && !isActive) return null
        return (
          <Chip
            key={view.id}
            size='md'
            variant={isActive ? 'solid' : 'soft'}
            color={isActive ? 'primary' : 'neutral'}
            startDecorator={<Icon sx={{ fontSize: 16 }} />}
            endDecorator={String(count)}
            onClick={() => onSelect(view.id)}
            slotProps={{ action: { 'aria-pressed': isActive } }}
            sx={{ height: 34, px: 1.25, fontWeight: isActive ? 600 : 500 }}
          >
            {t(view.labelKey)}
          </Chip>
        )
      })}
    </Box>
  )
}

export default TaskViewChips
