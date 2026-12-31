// fork alexdev: "In progress" on a started task, with a visible way back.
import { Close, PlayCircleOutline } from '@mui/icons-material'
import { Box, Button, Chip } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { useCancelInProgress } from '../../hooks/useAiLaunch'
import { useChorePermissions } from '../../hooks/useChorePermissions'
import { isForToday } from '../../utils/ChoreAgenda'

const InProgressChip = ({ chore, sx }) => {
  const { t } = useTranslation('chores')
  const permissions = useChorePermissions(chore)
  const { cancel, isCancelling } = useCancelInProgress()

  return (
    <Box
      component='span'
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        alignSelf: 'flex-start',
        flexWrap: 'wrap',
        gap: 0.5,
        maxWidth: '100%',
        position: 'relative',
        zIndex: 1,
        ...sx,
      }}
    >
      <Chip
        size='sm'
        variant='soft'
        color='warning'
        startDecorator={<PlayCircleOutline />}
      >
        {t(
          isForToday(chore)
            ? 'taskStatus.inProgressToday'
            : 'taskStatus.inProgress',
        )}
      </Chip>
      {permissions.complete && (
        <Button
          size='sm'
          variant='plain'
          color='neutral'
          loading={isCancelling}
          startDecorator={<Close sx={{ fontSize: 14 }} />}
          aria-label={`${t('aiLaunch.cancelStart')}: ${chore.name}`}
          title={t('aiLaunch.cancelStart')}
          onClick={event => {
            event.stopPropagation()
            cancel(chore.id)
          }}
          sx={{
            minHeight: 24,
            px: 0.75,
            py: 0,
            fontSize: 'xs',
            '--Button-gap': '4px',
            '@media (pointer: coarse)': { minHeight: 32 },
          }}
        >
          {t('aiLaunch.cancel')}
        </Button>
      )}
    </Box>
  )
}

export default InProgressChip
