// fork alexdev: what Claude or ChatGPT left on the task, next to the button
// that completes it. The text comes from outside and is shown as it is.
import { MarkChatRead } from '@mui/icons-material'
import { Box, Button, Sheet, Typography } from '@mui/joy'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import ExternalLinkChip from '../../components/common/ExternalLinkChip'
import { useLocalization } from '../../contexts/LocalizationContext'
import { outcomeLink, pastOutcomes, readyOutcomes } from '../../utils/Outcome'

const AUTHORS = { chatgpt: 'ChatGPT', claude: 'Claude' }

const OutcomePanel = ({ chore }) => {
  const { t } = useTranslation('chores')
  const { fmt } = useLocalization()
  const [showPast, setShowPast] = useState(false)
  const ready = readyOutcomes(chore)
  const past = pastOutcomes(chore)
  if (ready.length + past.length === 0) return null

  const row = (outcome, index) => {
    const link = outcomeLink(outcome)
    return (
      <Box key={`${outcome.at}-${index}`} sx={{ minWidth: 0 }}>
        <Typography
          level='body-md'
          sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}
        >
          {outcome.text}
        </Typography>
        <Box
          sx={{
            alignItems: 'center',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 0.75,
            mt: 0.25,
          }}
        >
          {link && (
            <ExternalLinkChip
              link={link}
              size='md'
              showCopy
              sx={{ maxWidth: '100%' }}
            />
          )}
          <Typography level='body-xs'>
            {[AUTHORS[outcome.by], fmt.dateTime(outcome.at)]
              .filter(Boolean)
              .join(' · ')}
          </Typography>
        </Box>
      </Box>
    )
  }

  return (
    <Sheet
      component='section'
      aria-label={t('outcome.title')}
      variant='outlined'
      color={ready.length ? 'success' : 'neutral'}
      sx={{
        borderRadius: 'md',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
        my: 1,
        p: 1.5,
      }}
    >
      {ready.length > 0 && (
        <Typography
          level='title-sm'
          color='success'
          startDecorator={<MarkChatRead sx={{ fontSize: 18 }} />}
        >
          {t('outcome.title')}
        </Typography>
      )}
      {ready.map(row)}
      {past.length > 0 && (
        <Button
          size='sm'
          variant='plain'
          color='neutral'
          aria-expanded={showPast}
          onClick={() => setShowPast(!showPast)}
          sx={{ alignSelf: 'flex-start', minHeight: 32, px: 0.75 }}
        >
          {t(showPast ? 'outcome.hidePast' : 'outcome.showPast', {
            count: past.length,
          })}
        </Button>
      )}
      {showPast && past.map(row)}
    </Sheet>
  )
}

export default OutcomePanel
