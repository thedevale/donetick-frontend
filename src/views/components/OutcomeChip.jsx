// fork alexdev: "Outcome ready" on a task Claude or ChatGPT reported on. The
// text is in the details; here it is only the hint of the mark.
import { MarkChatRead } from '@mui/icons-material'
import { Chip } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { readyOutcomes } from '../../utils/Outcome'

const OutcomeChip = ({ chore, sx }) => {
  const { t } = useTranslation('chores')
  const [latest] = readyOutcomes(chore)
  if (!latest) return null

  return (
    <Chip
      size='sm'
      variant='soft'
      color='success'
      startDecorator={<MarkChatRead />}
      title={latest.text}
      sx={{ alignSelf: 'flex-start', ...sx }}
    >
      {t('outcome.ready')}
    </Chip>
  )
}

export default OutcomeChip
