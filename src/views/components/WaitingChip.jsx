// fork alexdev: "Waiting" on a task put aside, with when it comes back and the
// two ways out; then "It's back", until somebody deals with it.
import { Close, HourglassBottom, Replay, Undo } from '@mui/icons-material'
import { Box, Button, Chip, IconButton, Typography } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { useChorePermissions } from '../../hooks/useChorePermissions'
import { useDayLabel, useWaiting } from '../../hooks/useWaiting'
import {
  isWaiting,
  openWaitingDialog,
  returnDay,
  waitingDays,
} from '../../utils/Waiting'

const BUTTON_SX = {
  '--Button-gap': '4px',
  '@media (pointer: coarse)': { minHeight: 32 },
  fontSize: 'xs',
  minHeight: 24,
  px: 0.75,
  py: 0,
  whiteSpace: 'nowrap',
}

const WaitingChip = ({ chore, sx }) => {
  const { t } = useTranslation('chores')
  const permissions = useChorePermissions(chore)
  const dayLabel = useDayLabel()
  const { cancel, dismiss, isPending, resumeNow } = useWaiting(chore)

  const active = isWaiting(chore)
  const awaited = chore.waiting.for
  const day = active && returnDay(chore)
  const days = active && waitingDays(chore)
  const on = action => event => {
    event.preventDefault()
    event.stopPropagation()
    action()
  }
  const button = (action, label, Icon) => (
    <Button
      size='sm'
      variant='plain'
      color='neutral'
      disabled={isPending}
      startDecorator={<Icon sx={{ fontSize: 14 }} />}
      aria-label={`${label}: ${chore.name}`}
      onClick={on(action)}
      sx={BUTTON_SX}
    >
      {label}
    </Button>
  )

  return (
    <Box
      component='span'
      sx={{
        alignItems: 'center',
        alignSelf: 'flex-start',
        display: 'inline-flex',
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
        color={active ? 'neutral' : 'primary'}
        startDecorator={active ? <HourglassBottom /> : <Replay />}
        {...(active &&
          permissions.complete && {
            onClick: on(() => openWaitingDialog(chore)),
            slotProps: {
              action: {
                'aria-label': `${t('waiting.change')}: ${chore.name}`,
                title: t('waiting.change'),
              },
            },
          })}
      >
        {active
          ? day
            ? t('waiting.until', { date: dayLabel(day) })
            : t('waiting.open')
          : t('waiting.returned')}
      </Chip>
      {active && (
        <Typography level='body-xs' noWrap>
          {days ? t('waiting.since', { count: days }) : t('waiting.sinceToday')}
        </Typography>
      )}
      {awaited && (
        <Typography
          level='body-xs'
          title={awaited}
          noWrap
          sx={{ maxWidth: 'min(100%, 260px)' }}
        >
          {t(active ? 'waiting.forWhom' : 'waiting.wasFor', { who: awaited })}
        </Typography>
      )}
      {permissions.complete &&
        (active ? (
          <>
            {button(resumeNow, t('waiting.resume'), Replay)}
            {button(cancel, t('waiting.cancel'), Undo)}
          </>
        ) : (
          <IconButton
            size='sm'
            variant='plain'
            color='neutral'
            disabled={isPending}
            aria-label={`${t('waiting.dismiss')}: ${chore.name}`}
            title={t('waiting.dismiss')}
            onClick={on(dismiss)}
            sx={{
              '--IconButton-size': '24px',
              '@media (pointer: coarse)': { '--IconButton-size': '32px' },
            }}
          >
            <Close sx={{ fontSize: 14 }} />
          </IconButton>
        ))}
    </Box>
  )
}

export default WaitingChip
