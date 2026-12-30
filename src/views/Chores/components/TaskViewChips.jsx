// fork alexdev: "To do now", "In progress" and "Coming up", with how many.
import { Bolt, PlayCircleOutline, Upcoming } from '@mui/icons-material'
import { Box, Chip } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { applyFilter } from '../../../utils/FilterEngine'
import { TASK_VIEWS, taskViewFilter } from '../../../utils/TaskViews'

const ICONS = {
  'in-progress': PlayCircleOutline,
  'todo-now': Bolt,
  upcoming: Upcoming,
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
        return (
          <Chip
            key={view.id}
            size='md'
            variant={isActive ? 'solid' : 'soft'}
            color={isActive ? 'primary' : 'neutral'}
            startDecorator={<Icon sx={{ fontSize: 16 }} />}
            endDecorator={String(
              applyFilter(chores, taskViewFilter(view)).length,
            )}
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
