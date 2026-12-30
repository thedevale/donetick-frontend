// fork alexdev: how much work of each kind is open, one tap from its list.
import { Box, Sheet, Typography } from '@mui/joy'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import { useAiLaunchSettings } from '../../../queries/AiLaunchQueries'
import { NO_WORK_TYPE, WORK_TYPES, workTypeOf } from '../../../utils/WorkTypes'
import {
  WORK_TYPE_COLORS,
  WORK_TYPE_ICONS,
} from '../../components/WorkTypeChip'

const WorkTypeStrip = ({ chores }) => {
  const { t } = useTranslation('chores')
  const navigate = useNavigate()
  const { data: settings } = useAiLaunchSettings()
  if (!settings?.workTypes) return null

  const counts = {}
  chores.forEach(chore => {
    const key = workTypeOf(chore, settings) || NO_WORK_TYPE
    counts[key] = (counts[key] || 0) + 1
  })
  // Nothing left to sort: the fourth entry goes away.
  const entries = [...WORK_TYPES, ...(counts[NO_WORK_TYPE] ? ['none'] : [])]

  return (
    <Box
      role='group'
      aria-label={t('workTypes.label')}
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: {
          xs: '1fr 1fr',
          sm: `repeat(${entries.length}, 1fr)`,
        },
        mt: 1.5,
        // Three on a phone: the last one takes the whole row.
        '& > :last-child:nth-of-type(odd)': {
          gridColumn: { xs: '1 / -1', sm: 'auto' },
        },
      }}
    >
      {entries.map(key => {
        const Icon = WORK_TYPE_ICONS[key]
        return (
          <Sheet
            key={key}
            component='button'
            type='button'
            variant='soft'
            color={WORK_TYPE_COLORS[key]}
            onClick={() => navigate(`/chores?filterId=type-${key}`)}
            sx={{
              alignItems: 'center',
              border: 'none',
              borderRadius: 'lg',
              cursor: 'pointer',
              display: 'flex',
              font: 'inherit',
              gap: 1,
              minHeight: 48,
              px: 1.5,
              py: 1,
              textAlign: 'start',
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.solidBg',
                outlineOffset: 2,
              },
            }}
          >
            <Icon sx={{ flexShrink: 0, fontSize: 20 }} />
            <Typography level='title-sm' noWrap sx={{ flex: 1, minWidth: 0 }}>
              {t(`workTypes.${key}`)}
            </Typography>
            <Typography
              level='title-md'
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {String(counts[key] || 0)}
            </Typography>
          </Sheet>
        )
      })}
    </Box>
  )
}

WorkTypeStrip.propTypes = {
  chores: PropTypes.array.isRequired,
}

export default WorkTypeStrip
