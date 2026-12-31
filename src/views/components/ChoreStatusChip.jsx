import { HourglassEmpty, Schedule } from '@mui/icons-material'
import { Chip } from '@mui/joy'
import moment from 'moment'
import { useTranslation } from 'react-i18next'

import { useLocalization } from '../../contexts/LocalizationContext'
import { isInProgress } from '../../utils/ChoreAgenda'
import { notInCompletionWindow } from '../../utils/Chores'
import { hasReturned, isWaiting } from '../../utils/Waiting'
import InProgressChip from './InProgressChip'
import WaitingChip from './WaitingChip'

// Status belongs in task summaries; permission explanations belong in details.
// This is deliberately non-interactive, not a disabled action or a tooltip.
export default function ChoreStatusChip({ chore }) {
  const { t } = useTranslation('chores')
  const { timeFormat } = useLocalization()
  if (chore.isActive === false) return null
  // fork alexdev: a task put aside, one that came back and a started one say
  // so, and can be put back.
  if (isWaiting(chore) || hasReturned(chore))
    return <WaitingChip chore={chore} />
  if (isInProgress(chore)) return <InProgressChip chore={chore} />

  const pending = chore.status === 3
  if (!pending && !notInCompletionWindow(chore)) return null

  return (
    <Chip
      size='sm'
      variant='soft'
      color='neutral'
      startDecorator={pending ? <HourglassEmpty /> : <Schedule />}
      sx={{
        alignSelf: 'flex-start',
        width: 'fit-content',
        maxWidth: '100%',
        '& .MuiChip-label': { whiteSpace: 'normal' },
      }}
    >
      {pending
        ? t('taskStatus.awaitingApproval')
        : t('taskStatus.availableAt', {
            date: moment(chore.nextDueDate)
              .subtract(chore.completionWindow, 'hours')
              .format(`MMM D, ${timeFormat || 'h:mm A'}`),
          })}
    </Chip>
  )
}
